import { Router } from 'express';
import { customFieldController } from './custom-field.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', customFieldController.getCustomFields);
router.get('/:id', customFieldController.getCustomFieldById);
router.post('/evaluate', customFieldController.evaluateCondition);
router.post('/', customFieldController.createCustomField);
router.put('/:id', customFieldController.updateCustomField);
router.delete('/:id', customFieldController.deleteCustomField);

export default router;
