import { Request, Response, NextFunction } from 'express';
import { ApiKey } from '../models/ApiKey.js';
import { Workspace } from '../models/Workspace.js';
import { UnauthorizedError } from '../utils/errors.js';
import { redisService } from '../services/redis.service.js';

export async function verifyApiKey(req: Request, res: Response, next: NextFunction) {
  try {
    // 1. Extract API key from header 'x-api-key' (case-insensitive in Express)
    const headerKey = req.headers['x-api-key'] as string | undefined;
    const authHeader = req.headers.authorization;
    const queryKey = (req.query['apiKey'] || req.query['x-api-key']) as string | undefined;

    let rawKey = headerKey || queryKey;
    if (!rawKey && authHeader?.startsWith('Bearer ')) {
      rawKey = authHeader.substring(7);
    }

    if (!rawKey || typeof rawKey !== 'string') {
      throw new UnauthorizedError(
        'Missing API key. Please pass your 64-character hexadecimal API key in the x-api-key header.'
      );
    }

    const key = rawKey.trim();

    // 2. Validate format: must be 64 hexadecimal characters
    const is64Hex = /^[0-9a-fA-F]{64}$/.test(key);
    if (!is64Hex) {
      throw new UnauthorizedError(
        'Invalid API key format. API key must be a valid 64-character hexadecimal string.'
      );
    }

    // 3. Fast-path lookup via Redis cache
    const cacheKey = `apikey:${key}`;
    const cached = await redisService.get<{
      workspaceId: string;
      keyId: string;
      name: string;
    }>(cacheKey);

    let workspaceDoc: any = null;
    let apiKeyDoc: any = null;

    if (cached) {
      workspaceDoc = await Workspace.findById(cached.workspaceId);
      if (!workspaceDoc) {
        await redisService.del(cacheKey);
        throw new UnauthorizedError('The workspace associated with this API key no longer exists.');
      }
      // Update lastUsedAt asynchronously in the background
      ApiKey.findByIdAndUpdate(cached.keyId, { lastUsedAt: new Date() }).exec().catch(() => {});
      apiKeyDoc = { _id: cached.keyId, name: cached.name, key };
    } else {
      // 4. Query MongoDB Atlas
      apiKeyDoc = await ApiKey.findOne({ key, isActive: true }).populate('workspaceId');

      if (!apiKeyDoc) {
        throw new UnauthorizedError('Unauthorized. API key is invalid or has been revoked.');
      }

      if (!apiKeyDoc.workspaceId) {
        throw new UnauthorizedError('No active workspace associated with this API key.');
      }

      workspaceDoc = apiKeyDoc.workspaceId;

      // Cache verified key in Redis for 5 minutes
      redisService
        .set(
          cacheKey,
          {
            workspaceId: workspaceDoc._id.toString(),
            keyId: apiKeyDoc._id.toString(),
            name: apiKeyDoc.name,
          },
          300
        )
        .catch(() => {});

      // Update lastUsedAt timestamp
      apiKeyDoc.lastUsedAt = new Date();
      apiKeyDoc.save().catch(() => {});
    }

    // Attach workspace and apiKey details to Request for downstream handlers
    req.workspace = workspaceDoc;
    (req as any).apiKey = apiKeyDoc;

    next();
  } catch (error) {
    next(error);
  }
}

