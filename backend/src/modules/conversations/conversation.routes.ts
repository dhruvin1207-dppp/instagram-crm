import { Router } from 'express';
import { conversationController } from './conversation.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', conversationController.getConversations);
router.get('/:id', conversationController.getById);
router.patch('/:id', conversationController.update);
router.delete('/:id', conversationController.deleteConversation);
router.get('/:id/messages', conversationController.getMessages);
router.post('/:id/messages', conversationController.sendMessage);
router.delete('/:id/messages', conversationController.clearMessages);
router.post('/:id/notes', conversationController.addNote);

export default router;

