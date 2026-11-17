import { Request, Response, NextFunction } from 'express';
import { tagService } from './tag.service.js';
import { sendSuccess } from '../../utils/response.js';

export class TagController {
  async getTags(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const instagramAccountId = req.query.instagramAccountId as string | undefined;
      const tags = await tagService.getTags(workspaceId, userId, instagramAccountId);
      return sendSuccess(res, tags);
    } catch (error) {
      next(error);
    }
  }

  async createTag(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const tag = await tagService.createTag(workspaceId, userId, req.body);
      return sendSuccess(res, tag, 'Tag created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async deleteTag(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      await tagService.deleteTag(workspaceId, req.params.id, userId);
      return sendSuccess(res, { deleted: true }, 'Tag deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const tagController = new TagController();
