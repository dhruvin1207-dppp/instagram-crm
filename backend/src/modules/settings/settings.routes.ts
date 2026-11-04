import { Router } from 'express';
import { settingsController } from './settings.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);

// Profile update does not strictly need workspace
router.patch('/profile', settingsController.updateProfile);

// Workspace-scoped settings endpoints
router.get('/audit-logs', requireWorkspace, settingsController.getAuditLogs);
router.get('/notifications', requireWorkspace, settingsController.getNotifications);
router.patch('/notifications/:id/read', requireWorkspace, settingsController.markNotificationRead);

export default router;

