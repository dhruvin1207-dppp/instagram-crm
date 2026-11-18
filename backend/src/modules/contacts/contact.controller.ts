import { Request, Response, NextFunction } from 'express';
import { contactService } from './contact.service.js';
import { sendPaginated, sendSuccess } from '../../utils/response.js';
import { ForbiddenError } from '../../utils/errors.js';

export class ContactController {
  async getContacts(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const {
        instagramAccountId,
        tag,
        search,
        status,
        assignedTo,
        followUpStatus,
        page = '1',
        limit = '25',
      } = req.query;

      const result = await contactService.getContacts({
        workspaceId,
        instagramAccountId: instagramAccountId as string,
        tag: tag as string,
        search: search as string,
        status: status as string,
        assignedTo: assignedTo as string,
        followUpStatus: followUpStatus as string,
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
      });

      return sendPaginated(res, result.contacts, result.total, result.page, result.limit);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const contactData = await contactService.getContactById(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, contactData);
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

      const contact = await contactService.updateContact(
        req.workspace!._id.toString(),
        req.params.id,
        req.body
      );
      return sendSuccess(res, contact, 'Contact updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async addTags(req: Request, res: Response, next: NextFunction) {
    try {
      const tags = Array.isArray(req.body.tags)
        ? req.body.tags
        : req.body.tag
          ? [req.body.tag]
          : [];
      const contact = await contactService.addTagsToContact(
        req.workspace!._id.toString(),
        req.params.contactId || req.params.id,
        tags
      );
      return sendSuccess(res, contact, 'Tags added successfully');
    } catch (error) {
      next(error);
    }
  }

  async removeTag(req: Request, res: Response, next: NextFunction) {
    try {
      const tagToRemove = req.params.tagId || req.params.tag || req.body?.tag;
      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags
        : tagToRemove
          ? [tagToRemove]
          : [];
      const contact = await contactService.removeTagsFromContact(
        req.workspace!._id.toString(),
        req.params.contactId || req.params.id,
        tags
      );
      return sendSuccess(res, contact, 'Tag removed successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateFields(req: Request, res: Response, next: NextFunction) {
    try {
      const fields = req.body.fields || req.body;
      const contact = await contactService.updateContactFields(
        req.workspace!._id.toString(),
        req.params.contactId || req.params.id,
        fields
      );
      return sendSuccess(res, contact, 'Contact fields updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await contactService.deleteContact(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'Contact removed');
    } catch (error) {
      next(error);
    }
  }

  async exportCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const { instagramAccountId } = req.query;
      const csv = await contactService.exportContactsCsv(
        req.workspace!._id.toString(),
        instagramAccountId as string
      );

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="instaflow-contacts-${Date.now()}.csv"`);
      return res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  }

  async getMessagingWindowStats(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const stats = await contactService.getMessagingWindowStats(workspaceId);
      return sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
}

export const contactController = new ContactController();

