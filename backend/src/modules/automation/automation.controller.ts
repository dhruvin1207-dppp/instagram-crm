import { Request, Response, NextFunction } from 'express';
import { automationService } from './automation.service.js';
import { imageStorageService } from '../../services/image-storage.service.js';
import { mediaStorageService, MediaType } from '../../services/media-storage.service.js';
import { dynamicRequestService } from '../../services/dynamic-request.service.js';
import { conversionEventService } from '../../services/conversion-event.service.js';
import { Contact } from '../../models/Contact.js';
import { DynamicRequestLog } from '../../models/DynamicRequestLog.js';
import { sendSuccess } from '../../utils/response.js';

export class AutomationController {
  async getFolders(req: Request, res: Response, next: NextFunction) {
    try {
      const folders = await automationService.getFolders(req.workspace!._id.toString());
      return sendSuccess(res, folders);
    } catch (error) {
      next(error);
    }
  }

  async createFolder(req: Request, res: Response, next: NextFunction) {
    try {
      const { name } = req.body;
      const folder = await automationService.createFolder(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        name
      );
      return sendSuccess(res, folder, 'Folder created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async deleteFolder(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await automationService.deleteFolder(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, result, 'Folder removed');
    } catch (error) {
      next(error);
    }
  }

  async getAutomations(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, folderId, triggerType, search, isTrash } = req.query;
      const automations = await automationService.getAutomations(
        req.workspace!._id.toString(),
        {
          status: status as string,
          folderId: folderId as string,
          triggerType: triggerType as string,
          search: search as string,
          isTrash: isTrash as string,
        }
      );
      return sendSuccess(res, automations);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const automation = await automationService.getAutomationById(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, automation);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const automation = await automationService.createAutomation(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        req.body
      );
      return sendSuccess(res, automation, 'Automation created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const automation = await automationService.updateAutomation(
        req.workspace!._id.toString(),
        req.params.id,
        req.body
      );
      return sendSuccess(res, automation, 'Automation updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async duplicate(req: Request, res: Response, next: NextFunction) {
    try {
      const copy = await automationService.duplicateAutomation(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, copy, 'Automation duplicated successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async toggle(req: Request, res: Response, next: NextFunction) {
    try {
      const automation = await automationService.toggleStatus(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, automation, `Automation ${automation.status}`);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const permanent = req.query.permanent === 'true';
      const result = await automationService.deleteAutomation(
        req.workspace!._id.toString(),
        req.params.id,
        permanent
      );
      return sendSuccess(res, result, result.permanent ? 'Automation permanently deleted' : 'Moved to Trash');
    } catch (error) {
      next(error);
    }
  }

  async restore(req: Request, res: Response, next: NextFunction) {
    try {
      const automation = await automationService.restoreAutomation(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, automation, 'Automation restored from Trash');
    } catch (error) {
      next(error);
    }
  }

  async getExecutions(req: Request, res: Response, next: NextFunction) {
    try {
      const executions = await automationService.getExecutions(
        req.workspace!._id.toString(),
        req.params.id
      );
      return sendSuccess(res, executions);
    } catch (error) {
      next(error);
    }
  }

  async uploadMedia(req: Request, res: Response, next: NextFunction) {
    try {
      const { file, filename, mediaType, duration, thumbnail } = req.body;
      const hostUrl = `${req.protocol}://${req.get('host')}`;
      const result = await mediaStorageService.uploadBase64Media(
        (mediaType || 'pdf') as MediaType,
        file,
        filename,
        hostUrl,
        { duration, thumbnail }
      );
      return sendSuccess(res, result, `${mediaType || 'Media'} uploaded successfully`);
    } catch (error) {
      next(error);
    }
  }

  async deleteMedia(req: Request, res: Response, next: NextFunction) {
    try {
      const { fileUrl } = req.body;
      const success = await mediaStorageService.deleteMediaFile(fileUrl);
      return sendSuccess(res, { success }, 'Media file deleted');
    } catch (error) {
      next(error);
    }
  }

  async uploadImage(req: Request, res: Response, next: NextFunction) {
    try {
      const { image, filename } = req.body;
      const hostUrl = `${req.protocol}://${req.get('host')}`;
      const result = await imageStorageService.uploadBase64Image(image, filename, hostUrl);
      return sendSuccess(res, result, 'Image uploaded successfully');
    } catch (error) {
      next(error);
    }
  }

  async validateImageUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const { url } = req.body;
      const result = await imageStorageService.validateExternalImageUrl(url);
      if (!result.isValid) {
        return res.status(400).json({
          success: false,
          error: result.error || 'Invalid or inaccessible image URL',
        });
      }
      return sendSuccess(res, result, 'Image URL validated successfully');
    } catch (error) {
      next(error);
    }
  }

  async testDynamicRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        method,
        url,
        headers,
        bodyMode,
        bodyFields,
        rawBody,
        includeFullContactData,
        queryParams,
        responseMappings,
        timeout,
        testContactId,
        automationId,
        nodeId,
      } = req.body;

      let contextVariables: Record<string, any> = {};

      if (testContactId) {
        const contact = await Contact.findOne({
          _id: testContactId,
          workspaceId: req.workspace!._id,
        });
        if (contact) {
          contextVariables = dynamicRequestService.buildContactContext(contact);
        }
      }

      const result = await dynamicRequestService.executeRequest({
        workspaceId: req.workspace!._id.toString(),
        automationId,
        nodeId,
        contactId: testContactId,
        method: method || 'POST',
        url,
        headers: headers || [],
        bodyMode: bodyMode || 'fields',
        bodyFields: bodyFields || [],
        rawBody: rawBody || '',
        includeFullContactData: Boolean(includeFullContactData),
        queryParams: queryParams || [],
        responseMappings: responseMappings || [],
        timeout: timeout ? Number(timeout) : 30000,
        isTest: true,
        contextVariables,
      });

      return sendSuccess(res, result, 'Dynamic request executed');
    } catch (error) {
      next(error);
    }
  }

  async getDynamicRequestLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const query: any = { workspaceId: req.workspace!._id };
      if (req.query.automationId) {
        query.automationId = req.query.automationId;
      }
      if (req.query.nodeId) {
        query.nodeId = req.query.nodeId;
      }

      const logs = await DynamicRequestLog.find(query)
        .sort({ createdAt: -1 })
        .limit(Number(req.query.limit) || 50)
        .populate('contactId', 'username fullName email phone instagramScopedId');

      return sendSuccess(res, logs);
    } catch (error) {
      next(error);
    }
  }

  async getConversionEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const events = conversionEventService.getStandardEvents();
      return sendSuccess(res, events, 'Standard conversion events retrieved');
    } catch (error) {
      next(error);
    }
  }

  async execute(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const result = await automationService.executeManual(workspaceId, id, req.body || {});
      return sendSuccess(res, result, 'Automation executed successfully');
    } catch (error) {
      next(error);
    }
  }

  async getDependencies(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const result = await automationService.getAutomationDependencies(workspaceId, id);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getExecutionById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { id } = req.params;
      const result = await automationService.getExecutionById(workspaceId, id);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
}

export const automationController = new AutomationController();

