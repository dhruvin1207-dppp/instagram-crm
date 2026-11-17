import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export class RedisService {
  private client: Redis | null = null;
  private isConnected = false;
  private isReady = false;
  private hasLoggedOfflineWarning = false;

  constructor() {
    this.initClient();
  }

  private initClient() {
    const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

    try {
      this.client = new Redis(redisUrl, {
        lazyConnect: true,
        enableOfflineQueue: false, // Fail fast to MongoDB Atlas fallback if Redis is down
        connectTimeout: 2500,
        maxRetriesPerRequest: 1, // Don't hang requests if Redis is unresponsive
        retryStrategy: (times) => {
          // Reconnect with exponential backoff up to 10 seconds, but don't crash
          if (times > 10) {
            if (!this.hasLoggedOfflineWarning) {
              logger.warn('[Redis] Redis server offline. Transparent MongoDB Atlas fallback active.');
              this.hasLoggedOfflineWarning = true;
            }
            return 10000;
          }
          return Math.min(times * 1000, 5000);
        },
      });

      this.client.on('connect', () => {
        this.isConnected = true;
        this.hasLoggedOfflineWarning = false;
        logger.info('[Redis] Connection established to Redis server');
      });

      this.client.on('ready', () => {
        this.isReady = true;
        logger.info('[Redis] Client is ready. Inbox caching enabled with MongoDB Atlas persistence.');
      });

      this.client.on('error', (err) => {
        this.isReady = false;
        if (!this.hasLoggedOfflineWarning) {
          logger.warn(`[Redis] Connection warning: ${err.message}. Seamlessly falling back to MongoDB Atlas.`);
          this.hasLoggedOfflineWarning = true;
        }
      });

      this.client.on('close', () => {
        this.isConnected = false;
        this.isReady = false;
      });

      this.client.on('reconnecting', () => {
        this.isReady = false;
      });

      // Initiate connection asynchronously
      this.client.connect().catch((err) => {
        this.isReady = false;
        if (!this.hasLoggedOfflineWarning) {
          logger.warn(`[Redis] Initial connection attempt: ${err.message}. Running in MongoDB Atlas fallback mode.`);
          this.hasLoggedOfflineWarning = true;
        }
      });
    } catch (err: any) {
      logger.warn(`[Redis] Failed to initialize Redis client: ${err.message}. All chat data will be served from MongoDB Atlas.`);
      this.client = null;
      this.isReady = false;
    }
  }

  /**
   * Check if Redis is connected and ready
   */
  public isAvailable(): boolean {
    return Boolean(this.client && this.isReady && this.client.status === 'ready');
  }

  /**
   * Safe GET with JSON parsing and fallback to null on any failure
   */
  public async get<T>(key: string): Promise<T | null> {
    if (!this.isAvailable()) return null;

    try {
      const data = await this.client!.get(key);
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch (err: any) {
      logger.debug(`[Redis] get(${key}) failed: ${err.message}. Falling back to MongoDB.`);
      return null;
    }
  }

  /**
   * Safe SET with TTL in seconds
   */
  public async set(key: string, value: any, ttlSeconds = 300): Promise<boolean> {
    if (!this.isAvailable()) return false;

    try {
      const serialized = JSON.stringify(value);
      if (ttlSeconds > 0) {
        await this.client!.set(key, serialized, 'EX', ttlSeconds);
      } else {
        await this.client!.set(key, serialized);
      }
      return true;
    } catch (err: any) {
      logger.debug(`[Redis] set(${key}) failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Safe DEL
   */
  public async del(...keys: string[]): Promise<boolean> {
    if (!this.isAvailable() || keys.length === 0) return false;

    try {
      await this.client!.del(...keys);
      return true;
    } catch (err: any) {
      logger.debug(`[Redis] del(${keys.join(',')}) failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Safe Pattern Invalidation using SCAN
   */
  public async delPattern(pattern: string): Promise<number> {
    if (!this.isAvailable()) return 0;

    return new Promise((resolve) => {
      try {
        const keysToDelete: string[] = [];
        const stream = this.client!.scanStream({
          match: pattern,
          count: 100,
        });

        stream.on('data', (keys: string[]) => {
          if (keys.length > 0) {
            keysToDelete.push(...keys);
          }
        });

        stream.on('end', async () => {
          try {
            if (keysToDelete.length > 0) {
              await this.client!.del(...keysToDelete);
            }
            resolve(keysToDelete.length);
          } catch {
            resolve(0);
          }
        });
        stream.on('error', () => resolve(0));
      } catch {
        resolve(0);
      }
    });
  }

  /**
   * Invalidate all inbox related caches for a workspace and optionally a specific conversation
   */
  public async flushInboxCache(workspaceId: string, conversationId?: string): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      // 1. Invalidate conversations lists for this workspace
      await this.delPattern(`inbox:convs:${workspaceId}:*`);

      // 2. Invalidate specific conversation messages or details if provided
      if (conversationId) {
        await this.del(`inbox:conv:${workspaceId}:${conversationId}`);
        await this.delPattern(`inbox:msgs:${workspaceId}:${conversationId}:*`);
      }
    } catch (err: any) {
      logger.debug(`[Redis] flushInboxCache failed: ${err.message}`);
    }
  }

  /**
   * Current diagnostic status
   */
  public getStatus() {
    return {
      isReady: this.isAvailable(),
      status: this.client ? this.client.status : 'uninitialized',
      redisUrl: (process.env.REDIS_URL || 'redis://127.0.0.1:6379').replace(/\/\/.*@/, '//***@'),
      databaseSource: 'MongoDB Atlas (Source of Truth)',
      cachingLayer: this.isAvailable() ? 'Redis (Active)' : 'Redis (Offline - Falling back to MongoDB Atlas)',
    };
  }
}

export const redisService = new RedisService();

