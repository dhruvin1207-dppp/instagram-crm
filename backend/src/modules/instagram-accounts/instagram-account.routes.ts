import { Router } from 'express';
import { instagramAccountController } from './instagram-account.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';
import { requireRole } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import {
  createInstagramAccountSchema,
  updateInstagramAccountSchema,
} from './instagram-account.validation.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', instagramAccountController.getAccounts);
router.post(
  '/',
  requireRole('admin'),
  validate({ body: createInstagramAccountSchema }),
  instagramAccountController.createAccount
);
router.get('/media', instagramAccountController.getMedia);
router.get('/stories', instagramAccountController.getStories);
router.get('/:id/media', instagramAccountController.getMedia);
router.get('/:id/stories', instagramAccountController.getStories);
router.get('/:id', instagramAccountController.getAccountById);
router.patch(
  '/:id',
  requireRole('admin'),
  validate({ body: updateInstagramAccountSchema }),
  instagramAccountController.updateAccount
);
router.post('/:id/test', requireRole('admin'), instagramAccountController.testConnection);
router.post('/:id/reconnect', requireRole('admin'), instagramAccountController.testConnection);
router.delete('/:id', requireRole('admin'), instagramAccountController.deleteAccount);

export default router;

