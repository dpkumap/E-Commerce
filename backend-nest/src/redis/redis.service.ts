import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export type RedisHealthStatus = 'connected' | 'disabled' | 'degraded';

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
}

const CATALOG_VERSION_KEY = 'chat:catalog_version';

// Atomic fixed-window counter: increments key, sets expiry on first hit, returns [count, ttl].
const RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis | null = null;
  private lastErrorLogAt = 0;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = (this.configService.get<string>('REDIS_URL') ?? '').trim();

    if (!redisUrl) {
      this.logger.warn(
        'REDIS_URL is not configured; chat response caching is disabled and rate limiting will use in-memory fallback.',
      );
      return;
    }

    const useTls = redisUrl.startsWith('rediss://');

    const client = new Redis(redisUrl, {
      lazyConnect: true,
      connectTimeout: 2000,
      commandTimeout: 1000,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 15_000),
      ...(useTls ? { tls: {} } : {}),
    });

    // Attach immediately so ioredis never crashes Node with an unhandled 'error' event.
    client.on('error', (error: Error) => {
      const now = Date.now();
      if (now - this.lastErrorLogAt > 15_000) {
        this.lastErrorLogAt = now;
        this.logger.warn(`Redis connection warning: ${error.message}`);
      }
    });

    client.on('ready', () => {
      this.logger.log('Redis connection ready');
    });

    this.client = client;
  }

  onModuleInit(): void {
    if (!this.client) {
      return;
    }
    // Kick off non-blocking connect so TLS handshake happens before the first request.
    void this.client.connect().catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Initial Redis connect failed (continuing with fail-open fallback): ${detail}`,
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.client) {
      return;
    }
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  private isReady(): boolean {
    return this.client !== null && this.client.status === 'ready';
  }

  async ping(): Promise<RedisHealthStatus> {
    if (!this.client) {
      return 'disabled';
    }
    if (this.client.status !== 'ready') {
      return 'degraded';
    }
    try {
      const pong = await this.client.ping();
      return pong === 'PONG' ? 'connected' : 'degraded';
    } catch {
      return 'degraded';
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (!this.isReady() || !this.client) {
      return null;
    }
    try {
      const raw = await this.client.get(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as T;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Redis getJson failed for key "${key}": ${detail}`);
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSec: number): Promise<void> {
    if (!this.isReady() || !this.client) {
      return;
    }
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSec);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Redis setJson failed for key "${key}": ${detail}`);
    }
  }

  async getCatalogVersion(): Promise<string> {
    if (!this.isReady() || !this.client) {
      return '1';
    }
    try {
      const version = await this.client.get(CATALOG_VERSION_KEY);
      return version ?? '1';
    } catch {
      return '1';
    }
  }

  // Strictly non-blocking/fail-open so product CRUD never fails if Redis is offline.
  async bumpCatalogVersion(): Promise<void> {
    if (!this.isReady() || !this.client) {
      return;
    }
    try {
      await this.client.incr(CATALOG_VERSION_KEY);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Redis bumpCatalogVersion failed: ${detail}`);
    }
  }

  async consumeRateLimit(
    key: string,
    limit: number,
    windowSec: number,
  ): Promise<RateLimitResult | null> {
    if (!this.isReady() || !this.client) {
      return null;
    }
    try {
      const result = (await this.client.eval(
        RATE_LIMIT_LUA,
        1,
        key,
        String(windowSec),
      )) as [number, number];

      const count = Number(result[0]);
      const ttl = Math.max(Number(result[1]), 1);
      return {
        allowed: count <= limit,
        count,
        remaining: Math.max(limit - count, 0),
        retryAfterSec: ttl,
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Redis rate limit check failed for "${key}", falling back to in-memory: ${detail}`,
      );
      return null;
    }
  }
}
