import { Router } from 'express';
import { workspaceController } from './workspace.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requireRole } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);

// List user's workspaces
router.get('/', workspaceController.getMyWorkspaces);
// Create a new workspace
router.post('/', workspaceController.create);

// Operations inside the active workspace
router.get('/:workspaceId', requireWorkspace, workspaceController.getById);
router.patch('/:workspaceId', requireWorkspace, requireRole('admin'), workspaceController.update);

// Team members management
router.get('/:workspaceId/members', requireWorkspace, workspaceController.getMembers);
router.post('/:workspaceId/members', requireWorkspace, requireRole('admin'), workspaceController.inviteMember);
router.patch('/:workspaceId/members/:memberId', requireWorkspace, requireRole('admin'), workspaceController.updateMember);
router.delete('/:workspaceId/members/:memberId', requireWorkspace, requireRole('admin'), workspaceController.removeMember);

export default router;

