import { Router } from 'express';
import { webhookController } from './webhook.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

// Public Meta Webhook endpoints
router.get('/instagram', webhookController.verify);
router.post('/instagram', webhookController.handleEvent);

// Protected Webhook health status for Settings -> Meta Webhooks UI
router.get('/health', authenticate, requireWorkspace, webhookController.getHealth);
router.post('/simulate-test', authenticate, requireWorkspace, webhookController.simulateTest);

export default router;

