import { Request, Response, NextFunction } from 'express';
import { sequenceService } from './sequence.service.js';
import { sendSuccess } from '../../utils/response.js';
import { BadRequestError } from '../../utils/errors.js';

export class SequenceController {
  async getSequences(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const search = (req.query.search as string) || undefined;
      const sequences = await sequenceService.getSequences(workspaceId, search);
      return sendSuccess(res, sequences, 'Sequences retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSequenceById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const sequence = await sequenceService.getSequenceById(workspaceId, req.params.id);
      return sendSuccess(res, sequence, 'Sequence retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const { name, instagramAccountId } = req.body;

      const sequence = await sequenceService.createSequence(workspaceId, userId, name, instagramAccountId);
      return sendSuccess(res, sequence, 'Sequence created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async renameSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { name } = req.body;
      const updated = await sequenceService.renameSequence(workspaceId, req.params.id, name);
      return sendSuccess(res, updated, 'Sequence renamed successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const updated = await sequenceService.updateSequence(workspaceId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Sequence updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async toggleSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { status } = req.body;
      const updated = await sequenceService.toggleSequence(workspaceId, req.params.id, status);
      return sendSuccess(res, updated, `Sequence ${updated.status === 'active' ? 'activated' : 'paused'}`);
    } catch (error) {
      next(error);
    }
  }

  async deleteSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const result = await sequenceService.deleteSequence(workspaceId, req.params.id);
      return sendSuccess(res, result, 'Sequence deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async duplicateSequence(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const duplicated = await sequenceService.duplicateSequence(workspaceId, userId, req.params.id);
      return sendSuccess(res, duplicated, 'Sequence duplicated successfully');
    } catch (error) {
      next(error);
    }
  }

  // Messages
  async getMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const messages = await sequenceService.getMessages(workspaceId, req.params.id);
      return sendSuccess(res, messages, 'Sequence messages retrieved');
    } catch (error) {
      next(error);
    }
  }

  async addMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const message = await sequenceService.addMessage(workspaceId, userId, req.params.id, req.body);
      return sendSuccess(res, message, 'Sequence message created', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const updated = await sequenceService.updateMessage(
        workspaceId,
        req.params.id,
        req.params.messageId,
        req.body
      );
      return sendSuccess(res, updated, 'Sequence message updated');
    } catch (error) {
      next(error);
    }
  }

  async toggleMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { enabled } = req.body;
      const updated = await sequenceService.toggleMessage(
        workspaceId,
        req.params.id,
        req.params.messageId,
        Boolean(enabled)
      );
      return sendSuccess(res, updated, `Message ${enabled ? 'activated' : 'paused'}`);
    } catch (error) {
      next(error);
    }
  }

  async deleteMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const result = await sequenceService.deleteMessage(workspaceId, req.params.id, req.params.messageId);
      return sendSuccess(res, result, 'Sequence message deleted');
    } catch (error) {
      next(error);
    }
  }

  // Enrollment
  async enrollContact(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = req.user!._id.toString();
      const { contactId, instagramAccountId } = req.body;

      if (!contactId) {
        throw new BadRequestError('contactId is required');
      }

      const enrollment = await sequenceService.enrollContact(
        workspaceId,
        userId,
        req.params.id,
        contactId,
        instagramAccountId
      );
      return sendSuccess(res, enrollment, 'Contact enrolled in sequence');
    } catch (error) {
      next(error);
    }
  }
}

export const sequenceController = new SequenceController();

