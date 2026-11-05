import { Request, Response, NextFunction } from 'express';
import { botFieldService } from './bot-field.service.js';

export class BotFieldController {
  async getBotFields(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const accountId = (req.query.accountId as string) || (req.query.instagramAccountId as string);
      const fields = await botFieldService.getBotFields(workspaceId, accountId);
      res.status(200).json({
        success: true,
        data: fields,
      });
    } catch (err) {
      next(err);
    }
  }

  async createBotField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const userId = (req.user as any)?._id?.toString() || (req.user as any)?.id;
      const field = await botFieldService.createBotField(workspaceId, userId, req.body);
      res.status(201).json({
        success: true,
        data: field,
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  async updateBotField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const field = await botFieldService.updateBotField(workspaceId, req.params.id, req.body);
      res.status(200).json({
        success: true,
        data: field,
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  async deleteBotField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      await botFieldService.deleteBotField(workspaceId, req.params.id);
      res.status(200).json({
        success: true,
        message: 'Bot Field deleted successfully.',
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  async executeSetBotField(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const result = await botFieldService.executeSetBotField({
        workspaceId,
        ...req.body,
      });
      res.status(200).json({
        success: result.success,
        data: result,
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  async getExecutionLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace?._id?.toString() || (req as any).workspaceId;
      const logs = await botFieldService.getExecutionLogs(workspaceId, {
        botFieldId: req.query.botFieldId as string,
        automationId: req.query.automationId as string,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
      });
      res.status(200).json({
        success: true,
        data: logs,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const botFieldController = new BotFieldController();

