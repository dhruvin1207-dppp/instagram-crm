import { Request, Response, NextFunction } from 'express';
import { engagementService } from './engagement.service.js';
import { sendPaginated, sendSuccess } from '../../utils/response.js';

export class EngagementController {
  async getEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const {
        instagramAccountId,
        eventType,
        status,
        page = '1',
        limit = '25',
      } = req.query;

      const result = await engagementService.getEvents({
        workspaceId,
        instagramAccountId: instagramAccountId as string,
        eventType: eventType as string,
        status: status as string,
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
      });

      return sendPaginated(res, result.events, result.total, result.page, result.limit);
    } catch (error) {
      next(error);
    }
  }

  async getComments(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const {
        instagramAccountId,
        replyStatus,
        search,
        page = '1',
        limit = '25',
      } = req.query;

      const result = await engagementService.getComments({
        workspaceId,
        instagramAccountId: instagramAccountId as string,
        replyStatus: replyStatus as string,
        search: search as string,
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
      });

      return sendPaginated(res, result.comments, result.total, result.page, result.limit);
    } catch (error) {
      next(error);
    }
  }

  async replyToComment(req: Request, res: Response, next: NextFunction) {
    try {
      const { message } = req.body;
      const comment = await engagementService.replyToComment(
        req.workspace!._id.toString(),
        req.params.id,
        req.user!._id.toString(),
        message
      );
      return sendSuccess(res, comment, 'Comment reply posted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const engagementController = new EngagementController();

