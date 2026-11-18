import { Router } from 'express';
import { contactController } from './contact.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requirePermission } from '../../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);
router.use(requirePermission('contacts'));

router.get('/export/csv', contactController.exportCsv);
router.get('/stats/messaging-window', contactController.getMessagingWindowStats);
router.get('/', contactController.getContacts);
router.get('/:id', contactController.getById);
router.patch('/:id', contactController.update);
router.delete('/:id', contactController.delete);

// Tag management on contacts
router.post('/:contactId/tags', contactController.addTags);
router.delete('/:contactId/tags/:tagId', contactController.removeTag);
router.delete('/:contactId/tags', contactController.removeTag);

// Custom fields management on contacts
router.patch('/:contactId/fields', contactController.updateFields);

export default router;

