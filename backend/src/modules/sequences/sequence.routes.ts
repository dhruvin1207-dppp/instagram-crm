import { Router } from 'express';
import { sequenceController } from './sequence.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

// Sequence listing & creation
router.get('/', sequenceController.getSequences);
router.post('/', sequenceController.createSequence);
router.get('/:id', sequenceController.getSequenceById);
router.put('/:id', sequenceController.updateSequence);
router.post('/:id/toggle', sequenceController.toggleSequence);
router.delete('/:id', sequenceController.deleteSequence);
router.post('/:id/duplicate', sequenceController.duplicateSequence);

// Sequence messages
router.get('/:id/messages', sequenceController.getMessages);
router.post('/:id/messages', sequenceController.addMessage);
router.put('/:id/messages/:messageId', sequenceController.updateMessage);
router.post('/:id/messages/:messageId/toggle', sequenceController.toggleMessage);
router.delete('/:id/messages/:messageId', sequenceController.deleteMessage);

// Enrollment
router.post('/:id/enroll', sequenceController.enrollContact);

export default router;

