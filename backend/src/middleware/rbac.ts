import { Request, Response, NextFunction } from 'express';
import { WorkspaceRole, getDefaultPermissions } from '../models/WorkspaceMember.js';
import { ForbiddenError } from '../utils/errors.js';

const ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

export function requireRole(minimumRole: WorkspaceRole) {
  return (req: Request, res: Response, next: NextFunction) => {
    // If the authenticated user is the workspace owner, always grant full permissions
    if (
      req.workspace &&
      req.user &&
      req.workspace.ownerId &&
      req.workspace.ownerId.toString() === req.user._id.toString()
    ) {
      return next();
    }

    if (!req.membership) {
      return next(new ForbiddenError('No workspace membership found on request'));
    }

    if (req.membership.role === 'owner') {
      return next();
    }

    const userRoleWeight = ROLE_HIERARCHY[req.membership.role] || 0;
    const requiredRoleWeight = ROLE_HIERARCHY[minimumRole] || 99;

    if (userRoleWeight < requiredRoleWeight) {
      return next(
        new ForbiddenError(
          `Insufficient permissions. Requires '${minimumRole}' role or higher, but your role is '${req.membership.role}'.`
        )
      );
    }

    next();
  };
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    // If the authenticated user is the workspace owner, always grant full permissions
    if (
      req.workspace &&
      req.user &&
      req.workspace.ownerId &&
      req.workspace.ownerId.toString() === req.user._id.toString()
    ) {
      return next();
    }

    if (!req.membership) {
      return next(new ForbiddenError('No workspace membership found on request'));
    }

    // Owner and Admin always have access to all modules
    if (req.membership.role === 'owner' || req.membership.role === 'admin') {
      return next();
    }

    const effectivePermissions =
      req.membership.permissions && req.membership.permissions.length > 0
        ? req.membership.permissions
        : getDefaultPermissions(req.membership.role);

    if (effectivePermissions.includes(permission)) {
      return next();
    }

    return next(
      new ForbiddenError(
        `Access denied. You do not have permission to access the '${permission}' module.`
      )
    );
  };
}

