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

  async getApiKeys(req: Request, res: Response, next: NextFunction) {
    try {
      const keys = await settingsService.getApiKeys(req.workspace!._id.toString());
      return sendSuccess(res, keys, 'API keys retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createApiKey(req: Request, res: Response, next: NextFunction) {
    try {
      const apiKey = await settingsService.createApiKey(
        req.workspace!._id.toString(),
        req.user?._id?.toString(),
        req.body?.name
      );
      return sendSuccess(res, apiKey, 'API key created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async deleteApiKey(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await settingsService.deleteApiKey(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'API key revoked successfully');
    } catch (error) {
      next(error);
    }
  }

  async regenerateApiKey(req: Request, res: Response, next: NextFunction) {
    try {
      const apiKey = await settingsService.regenerateApiKey(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, apiKey, 'API key regenerated successfully');
    } catch (error) {
      next(error);
    }
  }

  async getWhatsAppConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const config = await settingsService.getWhatsAppConfig(req.workspace!._id.toString());
      return sendSuccess(res, config, 'WhatsApp configuration retrieved');
    } catch (error) {
      next(error);
    }
  }

  async updateWhatsAppConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const { whatsappApiKey } = req.body;
      const config = await settingsService.updateWhatsAppConfig(
        req.workspace!._id.toString(),
        whatsappApiKey
      );
      return sendSuccess(res, config, 'WhatsApp configuration saved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const settingsController = new SettingsController();

