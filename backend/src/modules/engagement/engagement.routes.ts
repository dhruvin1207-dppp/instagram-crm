import { Router } from 'express';
import { engagementController } from './engagement.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requirePermission } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);
router.use(requirePermission('engagement'));

router.get('/events', engagementController.getEvents);
router.get('/comments', engagementController.getComments);
router.post('/comments/:id/reply', engagementController.replyToComment);

export default router;

