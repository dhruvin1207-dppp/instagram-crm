import { Router } from 'express';
import { analyticsController } from './analytics.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requirePermission } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);
router.use(requirePermission('analytics'));

router.get('/overview', analyticsController.getOverview);

export default router;

