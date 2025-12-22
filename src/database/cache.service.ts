import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: RedisClientType;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.get<string>('redis.host');
    const port = this.configService.get<number>('redis.port');
    const password = this.configService.get<string>('redis.password');
    const db = this.configService.get<number>('redis.db');

    this.client = createClient({
      socket: {
        host,
        port,
      },
      password: password || undefined,
      database: db,
    });

    this.client.on('error', (err) => {
      this.logger.error('Redis client error', err);
    });

    this.client.on('connect', () => {
      this.logger.log('Redis client connected');
    });

    try {
      await this.client.connect();
      this.logger.log('Redis connection established');
    } catch (error) {
      this.logger.error('Failed to connect to Redis', error);
      // Non-fatal: app can run without cache
    }
  }

  async onModuleDestroy() {
    if (this.client?.isOpen) {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    }
  }

  isReady(): boolean {
    return this.client?.isOpen || false;
  }

  /**
   * Get a value from cache
   */
  async get<T = any>(key: string): Promise<T | null> {
    if (!this.isReady()) return null;

    try {
      const value = await this.client.get(key);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return value ? JSON.parse(value) : null;
    } catch (error) {
      this.logger.error(`Failed to get key ${key}`, error);
      return null;
    }
  }

  /**
   * Set a value in cache with optional TTL (in seconds)
   */
  async set(key: string, value: any, ttl?: number): Promise<boolean> {
    if (!this.isReady()) return false;

    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setEx(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      return true;
    } catch (error) {
      this.logger.error(`Failed to set key ${key}`, error);
      return false;
    }
  }

  /**
   * Delete a key from cache
   */
  async del(key: string): Promise<boolean> {
    if (!this.isReady()) return false;

    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      this.logger.error(`Failed to delete key ${key}`, error);
      return false;
    }
  }

  /**
   * Delete keys matching a pattern
   */
  async delPattern(pattern: string): Promise<number> {
    if (!this.isReady()) return 0;

    try {
      const keys = await this.client.keys(pattern);
      if (keys.length === 0) return 0;
      return await this.client.del(keys);
    } catch (error) {
      this.logger.error(`Failed to delete pattern ${pattern}`, error);
      return 0;
    }
  }

  /**
   * Check if a key exists
   */
  async exists(key: string): Promise<boolean> {
    if (!this.isReady()) return false;

    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Failed to check existence of key ${key}`, error);
      return false;
    }
  }

  /**
   * Increment a counter
   */
  async incr(key: string): Promise<number> {
    if (!this.isReady()) return 0;

    try {
      return await this.client.incr(key);
    } catch (error) {
      this.logger.error(`Failed to increment key ${key}`, error);
      return 0;
    }
  }

  /**
   * Set expiry on a key
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    if (!this.isReady()) return false;

    try {
      await this.client.expire(key, seconds);
      return true;
    } catch (error) {
      this.logger.error(`Failed to set expiry on key ${key}`, error);
      return false;
    }
  }

  /**
   * Get TTL for a key
   */
  async ttl(key: string): Promise<number> {
    if (!this.isReady()) return -1;

    try {
      return await this.client.ttl(key);
    } catch (error) {
      this.logger.error(`Failed to get TTL for key ${key}`, error);
      return -1;
    }
  }

  /**
   * Rate limiting: check if action is allowed
   * Returns true if allowed, false if rate limit exceeded
   */
  async checkRateLimit(
    identifier: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<boolean> {
    if (!this.isReady()) return true; // Allow if cache is down

    const key = `ratelimit:${identifier}`;

    try {
      const count = await this.incr(key);
      if (count === 1) {
        await this.expire(key, windowSeconds);
      }
      return count <= maxRequests;
    } catch (error) {
      this.logger.error(`Failed to check rate limit for ${identifier}`, error);
      return true; // Allow on error
    }
  }

  /**
   * Get rate limit info
   */
  async getRateLimitInfo(identifier: string): Promise<{
    count: number;
    ttl: number;
  }> {
    if (!this.isReady()) return { count: 0, ttl: -1 };

    const key = `ratelimit:${identifier}`;

    try {
      const count = await this.get<number>(key);
      const ttl = await this.ttl(key);
      return { count: count || 0, ttl };
    } catch (error) {
      this.logger.error(
        `Failed to get rate limit info for ${identifier}`,
        error,
      );
      return { count: 0, ttl: -1 };
    }
  }
}
