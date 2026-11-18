import { Request, Response, NextFunction } from 'express';
import { adsResponseService } from './ads-response.service.js';
import { instagramAdsReplyService } from './instagram-ads-reply.service.js';
import { instagramAdSyncService } from './instagram-ad-sync.service.js';
import { sendSuccess } from '../../utils/response.js';
import { ForbiddenError } from '../../utils/errors.js';

export class AdsResponseController {
  async getResponses(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const result = await adsResponseService.getResponses(workspaceId, req.query as any);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const stats = await adsResponseService.getStats(workspaceId);
      return sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }

  async getCampaigns(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const data = await instagramAdSyncService.getCampaignsAndAds(workspaceId);
      return sendSuccess(res, data);
    } catch (error) {
      next(error);
    }
  }

  async syncAds(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { accountId } = req.body || {};
      const result = await instagramAdSyncService.syncAdsForWorkspace(workspaceId, accountId);
      return sendSuccess(res, result, 'Meta Ads synchronized successfully');
    } catch (error) {
      next(error);
    }
  }

  async getResponseById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const result = await adsResponseService.getResponseById(workspaceId, id);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getConversation(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const result = await adsResponseService.getConversationForResponse(workspaceId, id);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const { status } = req.body;
      const result = await adsResponseService.updateLeadStatus(workspaceId, id, status);
      return sendSuccess(res, result, 'Lead status updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async assign(req: Request, res: Response, next: NextFunction) {
    try {
      const isOwnerOrAdmin =
        (req.workspace && req.workspace.ownerId && req.workspace.ownerId.toString() === req.user?._id?.toString()) ||
        req.membership?.role === 'owner' ||
        req.membership?.role === 'admin';

      if (!isOwnerOrAdmin) {
        throw new ForbiddenError('Only workspace admins can assign leads to team members.');
      }

      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const { assignedTo } = req.body;
      const result = await adsResponseService.assignResponse(workspaceId, id, assignedTo);
      return sendSuccess(res, result, 'Response assigned successfully');
    } catch (error) {
      next(error);
    }
  }

  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const { isRead = true } = req.body;
      const result = await adsResponseService.markRead(workspaceId, id, isRead);
      return sendSuccess(res, result, 'Response read status updated');
    } catch (error) {
      next(error);
    }
  }

  async publicReply(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const { id } = req.params;
      const { message } = req.body;
      const result = await instagramAdsReplyService.sendPublicCommentReply(
        workspaceId,
        id,
        userId,
        message
      );
      return sendSuccess(res, result, 'Public reply posted to Instagram comment successfully');
    } catch (error) {
      next(error);
    }
  }

  async privateReply(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const { id } = req.params;
      const { text } = req.body;
      const result = await instagramAdsReplyService.sendPrivateCommentReply(
        workspaceId,
        id,
        userId,
        text
      );
      return sendSuccess(res, result, 'Private reply sent to commenter successfully');
    } catch (error) {
      next(error);
    }
  }

  async dmReply(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const { id } = req.params;
      const { text, attachments } = req.body;
      const result = await instagramAdsReplyService.sendDirectMessageReply(
        workspaceId,
        id,
        userId,
        text,
        attachments
      );
      return sendSuccess(res, result, 'Direct message reply sent successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const adsResponseController = new AdsResponseController();

