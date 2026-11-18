import { Request, Response, NextFunction } from 'express';
import { workspaceService } from './workspace.service.js';
import { sendSuccess } from '../../utils/response.js';

export class WorkspaceController {
  async getMyWorkspaces(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaces = await workspaceService.getWorkspacesForUser(req.user!._id.toString());
      return sendSuccess(res, workspaces);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { name } = req.body;
      const workspace = await workspaceService.createWorkspace(req.user!._id.toString(), name);
      return sendSuccess(res, workspace, 'Workspace created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const workspace = await workspaceService.getWorkspaceById(req.workspace!._id.toString());
      return sendSuccess(res, workspace);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const workspace = await workspaceService.updateWorkspace(req.workspace!._id.toString(), req.body);
      return sendSuccess(res, workspace, 'Workspace updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async getMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const members = await workspaceService.getMembers(req.workspace!._id.toString());
      return sendSuccess(res, members);
    } catch (error) {
      next(error);
    }
  }

  async inviteMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, password, role, permissions } = req.body;
      const member = await workspaceService.addMember(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        {
          name,
          email,
          password,
          role: role || 'member',
          permissions,
        }
      );
      return sendSuccess(res, member, 'Team member added successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { memberId } = req.params;
      const { role, permissions, password, name } = req.body;
      const member = await workspaceService.updateMember(
        req.workspace!._id.toString(),
        memberId,
        { role, permissions, password, name }
      );
      return sendSuccess(res, member, 'Member updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async removeMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { memberId } = req.params;
      const result = await workspaceService.removeMember(req.workspace!._id.toString(), memberId);
      return sendSuccess(res, result, 'Member removed successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const workspaceController = new WorkspaceController();

