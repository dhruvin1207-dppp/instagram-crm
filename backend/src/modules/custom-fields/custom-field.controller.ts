import { Request, Response, NextFunction } from 'express';
import { customFieldService } from './custom-field.service.js';
import { sendSuccess } from '../../utils/response.js';

export class CustomFieldController {
  async getCustomFields(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const fields = await customFieldService.getCustomFields(workspaceId);
      return sendSuccess(res, fields);
    } catch (err) {
      next(err);
    }
  }

  async getCustomFieldById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const field = await customFieldService.getCustomFieldById(workspaceId, req.params.id);
      return sendSuccess(res, field);
    } catch (err) {
      next(err);
    }
  }

  async evaluateCondition(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const { contactId, condition } = req.body;
      const result = await customFieldService.evaluateCustomFieldCondition(workspaceId, contactId, condition);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async createCustomField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const userId = req.user?._id?.toString();
      const { name, type, description, defaultValue, instagramAccountId } = req.body;
      const field = await customFieldService.createCustomField(workspaceId, {
        name,
        type,
        description,
        defaultValue,
        userId,
        instagramAccountId,
      });
      return sendSuccess(res, field, 'Custom field created successfully', 201);
    } catch (err) {
      next(err);
    }
  }

  async updateCustomField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const field = await customFieldService.updateCustomField(workspaceId, req.params.id, req.body);
      return sendSuccess(res, field, 'Custom field updated successfully');
    } catch (err) {
      next(err);
    }
  }

  async deleteCustomField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      await customFieldService.deleteCustomField(workspaceId, req.params.id);
      return sendSuccess(res, { deleted: true }, 'Custom field deleted successfully');
    } catch (err) {
      next(err);
    }
  }
}

export const customFieldController = new CustomFieldController();
