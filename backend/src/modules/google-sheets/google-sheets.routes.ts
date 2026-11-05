import { Router } from 'express';
import { googleSheetsController } from './google-sheets.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireWorkspace } from '../../middleware/workspace.js';

const router = Router();

// Public OAuth callback route (invoked by browser redirect from Google)
router.get('/oauth/callback', googleSheetsController.handleOAuthCallback);

// Protected routes requiring user authentication and active workspace
router.use(authenticate);
router.use(requireWorkspace);

router.get('/config', googleSheetsController.getConfig);
router.post('/config', googleSheetsController.saveConfig);
router.post('/connect-custom', googleSheetsController.connectCustomAccount);
router.get('/auth-url', googleSheetsController.getAuthUrl);
router.get('/connection', googleSheetsController.getConnection);
router.post('/disconnect', googleSheetsController.disconnect);
router.get('/spreadsheets', googleSheetsController.listSpreadsheets);
router.get('/spreadsheets/:spreadsheetId/worksheets', googleSheetsController.listWorksheets);
router.get(
  '/spreadsheets/:spreadsheetId/worksheets/:sheetName/headers',
  googleSheetsController.getWorksheetHeaders
);
router.post('/test-action', googleSheetsController.testAction);

export default router;

