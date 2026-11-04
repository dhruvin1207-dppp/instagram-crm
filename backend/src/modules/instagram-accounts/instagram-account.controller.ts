import { Request, Response, NextFunction } from 'express';
import { instagramAccountService } from './instagram-account.service.js';
import { sendSuccess } from '../../utils/response.js';

export class InstagramAccountController {
  async getAccounts(req: Request, res: Response, next: NextFunction) {
    try {
      const accounts = await instagramAccountService.getAccountsForWorkspace(
        req.workspace!._id.toString()
      );
      return sendSuccess(res, accounts);
    } catch (error) {
      next(error);
    }
  }

  async getAccountById(req: Request, res: Response, next: NextFunction) {
    try {
      const account = await instagramAccountService.getAccountById(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, account);
    } catch (error) {
      next(error);
    }
  }

  async createAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const account = await instagramAccountService.createAccount(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        req.body
      );
      return sendSuccess(res, account, 'Instagram account connected successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const account = await instagramAccountService.updateAccount(
        req.workspace!._id.toString(),
        req.params.id,
        req.user!._id.toString(),
        req.body
      );
      return sendSuccess(res, account, 'Instagram account updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async testConnection(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await instagramAccountService.testConnection(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'Connection verified successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await instagramAccountService.deleteAccount(
        req.workspace!._id.toString(),
        req.params.id,
        req.user!._id.toString()
      );
      return sendSuccess(res, result, 'Instagram account disconnected');
    } catch (error) {
      next(error);
    }
  }

  async getMedia(req: Request, res: Response, next: NextFunction) {
    try {
      const { accountId } = req.query;
      const media = await instagramAccountService.getAccountMedia(
        req.workspace!._id.toString(),
        (accountId as string) || req.params.id
      );
      return sendSuccess(res, media);
    } catch (error) {
      next(error);
    }
  }

  async getStories(req: Request, res: Response, next: NextFunction) {
    try {
      const { accountId } = req.query;
      const stories = await instagramAccountService.getAccountStories(
        req.workspace!._id.toString(),
        (accountId as string) || req.params.id
      );
      return sendSuccess(res, stories);
    } catch (error) {
      next(error);
    }
  }
}

export const instagramAccountController = new InstagramAccountController();

