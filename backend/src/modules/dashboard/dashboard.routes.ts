import { Router } from 'express';
import { dashboardController } from './dashboard.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requirePermission } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);
router.use(requirePermission('overview'));

router.get('/summary', dashboardController.getSummary);
router.get('/activity', dashboardController.getActivity);

export default router;

