import { Router } from 'express';
import { tagController } from './tag.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', tagController.getTags);
router.post('/', tagController.createTag);
router.delete('/:id', tagController.deleteTag);

export default router;

