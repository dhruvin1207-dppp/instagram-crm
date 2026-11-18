import { Request, Response, NextFunction } from 'express';
import { conversationService } from './conversation.service.js';
import { sendPaginated, sendSuccess } from '../../utils/response.js';
import { ForbiddenError } from '../../utils/errors.js';

export class ConversationController {
  async getConversations(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const {
        instagramAccountId,
        status,
        assignedTo,
        search,
        page = '1',
        limit = '20',
      } = req.query;

      const result = await conversationService.getConversations({
        workspaceId,
        instagramAccountId: instagramAccountId as string,
        status: status as string,
        assignedTo: assignedTo as string,
        search: search as string,
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
      });

      return sendPaginated(
        res,
        result.conversations,
        result.total,
        result.page,
        result.limit
      );
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const conversation = await conversationService.getConversationById(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, conversation);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const isOwnerOrAdmin =
        (req.workspace && req.workspace.ownerId && req.workspace.ownerId.toString() === req.user?._id?.toString()) ||
        req.membership?.role === 'owner' ||
        req.membership?.role === 'admin';

      if (req.body.assignedTo !== undefined && !isOwnerOrAdmin) {
        throw new ForbiddenError('Only workspace admins can assign leads to team members.');
      }

      if (!isOwnerOrAdmin) {
        if (req.body.followUpDate !== undefined || req.body.followUpNotes !== undefined) {
          throw new ForbiddenError('Only workspace admins can schedule or edit follow-up reminders.');
        }
        if (req.body.followUpStatus !== undefined && req.body.followUpStatus !== 'completed') {
          throw new ForbiddenError('Team members can only mark follow-ups as completed.');
        }
      }

      const conversation = await conversationService.updateConversation(
        req.workspace!._id.toString(),
        req.params.id,
        req.body
      );
      return sendSuccess(res, conversation, 'Conversation updated');
    } catch (error) {
      next(error);
    }
  }

  async getMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const { page = '1', limit = '50' } = req.query;
      const result = await conversationService.getMessages(
        req.workspace!._id.toString(),
        req.params.id,
        parseInt(page as string, 10),
        parseInt(limit as string, 10)
      );
      return sendPaginated(res, result.messages, result.total, result.page, result.limit);
    } catch (error) {
      next(error);
    }
  }

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const { text, attachments } = req.body;
      const message = await conversationService.sendMessage(
        req.workspace!._id.toString(),
        req.params.id,
        req.user!._id.toString(),
        text,
        attachments
      );
      return sendSuccess(res, message, 'Message sent successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async addNote(req: Request, res: Response, next: NextFunction) {
    try {
      const { contactId, content } = req.body;
      const contact = await conversationService.addContactNote(
        req.workspace!._id.toString(),
        contactId,
        req.user!._id.toString(),
        content
      );
      return sendSuccess(res, contact, 'Note added successfully', 201);
    } catch (error) {
      next(error);
    }
  }
  async clearMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await conversationService.clearConversationMessages(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'Chat messages cleared successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteConversation(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await conversationService.deleteConversation(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'Conversation deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const conversationController = new ConversationController();

