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

// Third-Party API Key Management endpoints
router.get('/api-keys', requireWorkspace, settingsController.getApiKeys);
router.post('/api-keys', requireWorkspace, settingsController.createApiKey);
router.delete('/api-keys/:id', requireWorkspace, settingsController.deleteApiKey);
router.post('/api-keys/:id/regenerate', requireWorkspace, settingsController.regenerateApiKey);

// WhatsApp Configuration endpoints (X-API-Key starting with ic_)
router.get('/whatsapp-config', requireWorkspace, settingsController.getWhatsAppConfig);
router.patch('/whatsapp-config', requireWorkspace, settingsController.updateWhatsAppConfig);

export default router;

