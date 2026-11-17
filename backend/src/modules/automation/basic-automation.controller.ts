import { Request, Response, NextFunction } from 'express';
import { basicAutomationService } from './basic-automation.service.js';
import { sendSuccess } from '../../utils/response.js';
import { BadRequestError } from '../../utils/errors.js';

export class BasicAutomationController {
  /**
   * GET /api/basic-automations
   */
  async getBasicAutomations(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const userId = req.user?._id?.toString();

      if (!workspaceId) {
        throw new BadRequestError('Workspace context is required');
      }

      const instagramAccountId = (req.query.instagramAccountId as string) || undefined;
      const automations = await basicAutomationService.seedAndGetAll(workspaceId, userId!, instagramAccountId);

      return sendSuccess(res, automations, 'Basic automations retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/basic-automations/pick-list
   */
  async getPickList(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      if (!workspaceId) {
        throw new BadRequestError('Workspace context is required');
      }

      const { search, triggerFilter, statusFilter } = req.query;
      const pickList = await basicAutomationService.getPickList(workspaceId, {
        search: search as string,
        triggerFilter: triggerFilter as string,
        statusFilter: statusFilter as string,
      });

      return sendSuccess(res, pickList, 'Automation pick list retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/basic-automations/:id
   */
  async getBasicAutomationById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const item = await basicAutomationService.getById(workspaceId, req.params.id);
      return sendSuccess(res, item, 'Basic automation retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/basic-automations/:id
   */
  async updateBasicAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const updated = await basicAutomationService.update(workspaceId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Basic automation updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/basic-automations/:id/toggle
   */
  async toggleBasicAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const { enabled } = req.body;
      if (enabled === undefined) {
        throw new BadRequestError('Enabled state is required');
      }
      const updated = await basicAutomationService.toggle(workspaceId, req.params.id, Boolean(enabled));
      return sendSuccess(res, updated, `Automation ${enabled ? 'enabled' : 'paused'} successfully`);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/basic-automations/:id/publish
   */
  async publishBasicAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const { configuration } = req.body;
      const result = await basicAutomationService.publish(workspaceId, req.params.id, configuration);
      return sendSuccess(res, result, 'Basic automation published successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/basic-automations/:id/track-click
   */
  async trackQuestionClick(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req.headers['x-workspace-id'] as string);
      const { questionId } = req.body;
      if (!questionId) {
        throw new BadRequestError('Question ID or title is required');
      }
      const tracked = await basicAutomationService.trackQuestionClick(workspaceId, questionId);
      return sendSuccess(res, { tracked }, 'Click tracked');
    } catch (error) {
      next(error);
    }
  }
}

export const basicAutomationController = new BasicAutomationController();
