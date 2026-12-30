import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { JwtPayload } from '../../common/interfaces/auth.interface';
import { RateLimitResult, RedisService } from '../../redis/redis.service';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const MAX_MEMORY_KEYS = 10_000;

@Injectable()
export class ChatRateLimitGuard implements CanActivate {
  private readonly limit: number;
  private readonly windowSec: number;
  private readonly memoryBuckets = new Map<string, MemoryBucket>();

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly jwtService: JwtService,
  ) {
    this.limit = this.configService.get<number>('CHAT_RATE_LIMIT_MAX', 15);
    this.windowSec = this.configService.get<number>(
      'CHAT_RATE_LIMIT_WINDOW_SEC',
      60,
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const identity = this.resolveIdentity(req);
    const key = `rl:chat:${identity}`;

    const result =
      (await this.redisService.consumeRateLimit(
        key,
        this.limit,
        this.windowSec,
      )) ?? this.consumeInMemory(key);

    res.setHeader('X-RateLimit-Limit', String(this.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          message: `Chat rate limit exceeded. Please retry in ${result.retryAfterSec} seconds.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private resolveIdentity(req: Request): string {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const payload = this.jwtService.verify<JwtPayload>(token);
          if (payload?.sub) {
            return `user:${payload.sub}`;
          }
        } catch {
          // Guest or expired/invalid token safely falls back to client IP.
        }
      }
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return `ip:${ip}`;
  }

  private consumeInMemory(key: string): RateLimitResult {
    const now = Date.now();
    const existing = this.memoryBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (this.memoryBuckets.size >= MAX_MEMORY_KEYS) {
        this.pruneExpired(now);
      }
      if (this.memoryBuckets.size >= MAX_MEMORY_KEYS) {
        const oldestKey = this.memoryBuckets.keys().next().value;
        if (oldestKey) {
          this.memoryBuckets.delete(oldestKey);
        }
      }
      const bucket: MemoryBucket = {
        count: 1,
        resetAt: now + this.windowSec * 1000,
      };
      this.memoryBuckets.set(key, bucket);
      return {
        allowed: true,
        count: 1,
        remaining: Math.max(this.limit - 1, 0),
        retryAfterSec: this.windowSec,
      };
    }

    existing.count += 1;
    const retryAfterSec = Math.max(
      Math.ceil((existing.resetAt - now) / 1000),
      1,
    );
    return {
      allowed: existing.count <= this.limit,
      count: existing.count,
      remaining: Math.max(this.limit - existing.count, 0),
      retryAfterSec,
    };
  }

  private pruneExpired(now: number): void {
    for (const [k, bucket] of this.memoryBuckets.entries()) {
      if (bucket.resetAt <= now) {
        this.memoryBuckets.delete(k);
      }
    }
  }
}
