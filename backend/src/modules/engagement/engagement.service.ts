import mongoose from 'mongoose';
import { EngagementEvent } from '../../models/EngagementEvent.js';
import { Comment } from '../../models/Comment.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { decrypt } from '../../utils/crypto.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export class EngagementService {
  async getEvents(options: {
    workspaceId: string;
    instagramAccountId?: string;
    eventType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const { workspaceId, instagramAccountId, eventType, status, page = 1, limit = 25 } = options;

    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    if (eventType && eventType !== 'all') {
      query.eventType = eventType;
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [events, total] = await Promise.all([
      EngagementEvent.find(query)
        .populate('instagramAccountId', 'accountName username profilePictureUrl')
        .sort({ occurredAt: -1 })
        .skip(skip)
        .limit(limit),
      EngagementEvent.countDocuments(query),
    ]);

    return { events, total, page, limit };
  }

  async getComments(options: {
    workspaceId: string;
    instagramAccountId?: string;
    replyStatus?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const { workspaceId, instagramAccountId, replyStatus, search, page = 1, limit = 25 } = options;

    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    if (replyStatus && replyStatus !== 'all') {
      query.replyStatus = replyStatus;
    }

    if (search && search.trim()) {
      query.$or = [
        { text: { $regex: search.trim(), $options: 'i' } },
        { 'from.username': { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
      Comment.find(query)
        .populate('instagramAccountId', 'accountName username')
        .populate('repliedBy', 'name avatarUrl')
        .sort({ postedAt: -1 })
        .skip(skip)
        .limit(limit),
      Comment.countDocuments(query),
    ]);

    return { comments, total, page, limit };
  }

  async replyToComment(
    workspaceId: string,
    commentId: string,
    userId: string,
    message: string
  ) {
    const comment = await Comment.findOne({
      _id: commentId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!comment) throw new NotFoundError('Comment not found');

    const account = await InstagramAccount.findById(comment.instagramAccountId);
    if (!account) throw new NotFoundError('Associated Instagram account not found');

    const plainToken = decrypt(account.encryptedAccessToken);

    if (plainToken.startsWith('mock_') || plainToken === 'test_access_token_mock') {
      // Mock mode for tests/dev
    } else {
      try {
        const metaApi = new MetaApiService(plainToken);
        await metaApi.replyToComment(comment.instagramCommentId, message);
      } catch (err: any) {
        throw new BadRequestError(`Meta failed to post comment reply: ${err.message}`);
      }
    }

    comment.replyStatus = 'replied';
    comment.replyText = message;
    comment.repliedAt = new Date();
    comment.repliedBy = new mongoose.Types.ObjectId(userId);
    await comment.save();

    return comment;
  }
}

export const engagementService = new EngagementService();

