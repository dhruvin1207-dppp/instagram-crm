import { Router } from 'express';
import { botFieldController } from './bot-field.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', botFieldController.getBotFields);
router.post('/', botFieldController.createBotField);
router.put('/:id', botFieldController.updateBotField);
router.delete('/:id', botFieldController.deleteBotField);
router.post('/execute', botFieldController.executeSetBotField);
router.get('/logs', botFieldController.getExecutionLogs);

export default router;

