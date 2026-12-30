import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { RedisService } from '../redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly mongoConnection: Connection,
    private readonly redisService: RedisService,
  ) {}

  @Get()
  async check() {
    const isConnected = this.mongoConnection.readyState === 1;
    const redisStatus = await this.redisService.ping();

    return {
      status: isConnected ? 'ok' : 'degraded',
      service: 'crownmode-backend-nest',
      database: isConnected ? 'connected' : 'disconnected',
      redis: redisStatus,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
