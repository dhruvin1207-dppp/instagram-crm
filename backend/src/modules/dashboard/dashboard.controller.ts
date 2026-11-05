import { Request, Response, NextFunction } from 'express';
import { dashboardService } from './dashboard.service.js';
import { sendSuccess } from '../../utils/response.js';

export class DashboardController {
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const { instagramAccountId } = req.query;
      const summary = await dashboardService.getSummary(
        req.workspace!._id.toString(),
        instagramAccountId as string
      );
      return sendSuccess(res, summary);
    } catch (error) {
      next(error);
    }
  }

  async getActivity(req: Request, res: Response, next: NextFunction) {
    try {
      const { instagramAccountId } = req.query;
      const activity = await dashboardService.getRecentActivity(
        req.workspace!._id.toString(),
        instagramAccountId as string
      );
      return sendSuccess(res, activity);
    } catch (error) {
      next(error);
    }
  }
}

export const dashboardController = new DashboardController();

