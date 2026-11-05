import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';

/**
 * Middleware that extracts workspaceId from header (x-workspace-id), query, params, or body,
 * and strictly verifies that the authenticated user is an active member of that workspace.
 */
export async function requireWorkspace(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw new ForbiddenError('User must be authenticated before checking workspace membership.');
    }

    const rawWorkspaceId =
      req.headers['x-workspace-id'] ||
      req.query.workspaceId ||
      req.params.workspaceId ||
      req.body.workspaceId;

    if (!rawWorkspaceId) {
      // Fallback: If user has defaultWorkspaceId, resolve it
      if (req.user.defaultWorkspaceId) {
        const workspace = await Workspace.findById(req.user.defaultWorkspaceId);
        if (workspace) {
          const membership = await WorkspaceMember.findOne({
            workspaceId: workspace._id,
            userId: req.user._id,
            status: 'active',
          });
          if (membership) {
            req.workspace = workspace;
            req.membership = membership;
            return next();
          }
        }
      }
      throw new BadRequestError('Workspace ID is required. Please provide x-workspace-id header or workspaceId param.');
    }

    const workspaceIdStr = Array.isArray(rawWorkspaceId) ? rawWorkspaceId[0] : (rawWorkspaceId as string);

    if (!mongoose.Types.ObjectId.isValid(workspaceIdStr)) {
      throw new BadRequestError('Invalid Workspace ID format');
    }

    const workspace = await Workspace.findById(workspaceIdStr);
    if (!workspace) {
      throw new NotFoundError('Workspace not found');
    }

    // Verify active membership of authenticated user
    const membership = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: req.user._id,
      status: 'active',
    });

    if (!membership) {
      throw new ForbiddenError('You do not have access to this workspace');
    }

    req.workspace = workspace;
    req.membership = membership;
    next();
  } catch (error) {
    next(error);
  }
}

