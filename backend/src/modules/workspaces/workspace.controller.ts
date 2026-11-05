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
      const { email, role } = req.body;
      const member = await workspaceService.inviteMember(
        req.workspace!._id.toString(),
        req.user!._id.toString(),
        email,
        role || 'member'
      );
      return sendSuccess(res, member, 'Member added successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { memberId } = req.params;
      const { role } = req.body;
      const member = await workspaceService.updateMemberRole(req.workspace!._id.toString(), memberId, role);
      return sendSuccess(res, member, 'Member role updated successfully');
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

