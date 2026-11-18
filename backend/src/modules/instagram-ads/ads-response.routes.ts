import { Router } from 'express';
import { adsResponseController } from './ads-response.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requirePermission } from '../../middleware/rbac.js';

const router = Router();

// All Ads Responses routes require authenticated user, active workspace, and ads_responses permission
router.use(authenticate, requireWorkspace, requirePermission('ads_responses'));

// Dashboard & stats
router.get('/', adsResponseController.getResponses);
router.get('/stats', adsResponseController.getStats);
router.get('/campaigns', adsResponseController.getCampaigns);
router.post('/sync-ads', adsResponseController.syncAds);

// Single response & conversation history
router.get('/:id', adsResponseController.getResponseById);
router.get('/:id/conversation', adsResponseController.getConversation);

// Management
router.patch('/:id/status', adsResponseController.updateStatus);
router.patch('/:id/assign', adsResponseController.assign);
router.post('/:id/mark-read', adsResponseController.markRead);

// Replies
router.post('/:id/public-reply', adsResponseController.publicReply);
router.post('/:id/private-reply', adsResponseController.privateReply);
router.post('/:id/dm-reply', adsResponseController.dmReply);

export default router;

