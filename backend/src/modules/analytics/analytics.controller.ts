import { Request, Response, NextFunction } from 'express';
import { analyticsService } from './analytics.service.js';
import { sendSuccess } from '../../utils/response.js';

export class AnalyticsController {
  async getOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const { days = '7', instagramAccountId } = req.query;
      const overview = await analyticsService.getOverview(
        req.workspace!._id.toString(),
        parseInt(days as string, 10),
        instagramAccountId as string
      );
      return sendSuccess(res, overview);
    } catch (error) {
      next(error);
    }
  }
}

export const analyticsController = new AnalyticsController();

