import { Router } from 'express';
import { basicAutomationController } from './basic-automation.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

// List and pick list
router.get('/', basicAutomationController.getBasicAutomations);
router.get('/pick-list', basicAutomationController.getPickList);

// Single item CRUD and state transitions
router.get('/:id', basicAutomationController.getBasicAutomationById);
router.put('/:id', basicAutomationController.updateBasicAutomation);
router.post('/:id/toggle', basicAutomationController.toggleBasicAutomation);
router.post('/:id/publish', basicAutomationController.publishBasicAutomation);
router.post('/:id/track-click', basicAutomationController.trackQuestionClick);

export default router;

