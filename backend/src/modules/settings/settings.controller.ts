import { Request, Response, NextFunction } from 'express';
import { settingsService } from './settings.service.js';
import { sendSuccess } from '../../utils/response.js';

export class SettingsController {
  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await settingsService.updateProfile(req.user!._id.toString(), req.body);
      return sendSuccess(res, user, 'Profile updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const logs = await settingsService.getAuditLogs(req.workspace!._id.toString());
      return sendSuccess(res, logs);
    } catch (error) {
      next(error);
    }
  }

  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const notifs = await settingsService.getNotifications(
        req.workspace!._id.toString(),
        req.user!._id.toString()
      );
      return sendSuccess(res, notifs);
    } catch (error) {
      next(error);
    }
  }

  async markNotificationRead(req: Request, res: Response, next: NextFunction) {
    try {
      const notif = await settingsService.markNotificationRead(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, notif, 'Notification marked as read');
    } catch (error) {
      next(error);
    }
  }
}

export const settingsController = new SettingsController();

