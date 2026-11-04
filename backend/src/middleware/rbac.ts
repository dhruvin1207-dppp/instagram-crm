import { Request, Response, NextFunction } from 'express';
import { WorkspaceRole } from '../models/WorkspaceMember.js';
import { ForbiddenError } from '../utils/errors.js';

const ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

export function requireRole(minimumRole: WorkspaceRole) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.membership) {
      return next(new ForbiddenError('No workspace membership found on request'));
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

