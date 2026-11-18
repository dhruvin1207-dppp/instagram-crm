import { Router } from 'express';
import { automationController } from './automation.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requireRole, requirePermission } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);
router.use(requirePermission('automation'));

// Folder routes
router.get('/folders', automationController.getFolders);
router.post('/folders', requireRole('admin'), automationController.createFolder);
router.delete('/folders/:id', requireRole('admin'), automationController.deleteFolder);

// Media upload and management routes
router.post('/upload-media', automationController.uploadMedia);
router.post('/delete-media', automationController.deleteMedia);

// Image upload and validation routes
router.post('/upload-image', automationController.uploadImage);
router.post('/validate-image-url', automationController.validateImageUrl);

// Dynamic Request routes
router.post('/test-dynamic-request', automationController.testDynamicRequest);
router.get('/dynamic-request-logs', automationController.getDynamicRequestLogs);

// WhatsApp Template endpoints
router.get('/whatsapp/templates', automationController.getWhatsAppTemplates);
router.post('/whatsapp/send-template', automationController.sendWhatsAppTemplate);

// Conversion Events routes
router.get('/conversion-events', automationController.getConversionEvents);

// Execution details & logs
router.get('/executions/:id', automationController.getExecutionById);

// Automation routes
router.get('/', automationController.getAutomations);
router.post('/bulk-delete', requireRole('member'), automationController.bulkDelete);
router.post('/bulk-restore', requireRole('member'), automationController.bulkRestore);
router.delete('/trash', requireRole('member'), automationController.emptyTrash);
router.post('/', requireRole('member'), automationController.create);
router.get('/:id', automationController.getById);
router.patch('/:id', requireRole('member'), automationController.update);
router.post('/:id/duplicate', requireRole('member'), automationController.duplicate);
router.post('/:id/toggle', requireRole('member'), automationController.toggle);
router.post('/:id/restore', requireRole('member'), automationController.restore);
router.delete('/:id', requireRole('member'), automationController.delete);
router.get('/:id/executions', automationController.getExecutions);
router.get('/:id/randomizer-stats', automationController.getRandomizerStats);
router.get('/:id/randomizer-stats/:nodeId', automationController.getRandomizerStats);
router.post('/:id/execute', automationController.execute);
router.get('/:id/dependencies', automationController.getDependencies);

export default router;

