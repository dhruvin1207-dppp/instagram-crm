import { Request, Response, NextFunction } from 'express';
import { googleSheetsService } from '../../services/google-sheets.service.js';
import { sendSuccess } from '../../utils/response.js';
import { env } from '../../config/env.js';

export class GoogleSheetsController {
  /**
   * Retrieves OAuth app credentials status for the workspace
   */
  async getConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const config = await googleSheetsService.getConfig(workspaceId);
      return sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Saves Google OAuth App credentials (Client ID and Secret)
   */
  async saveConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { clientId, clientSecret } = req.body;

      if (!clientId) {
        return res.status(400).json({ success: false, message: 'Google Client ID is required' });
      }

      await googleSheetsService.saveOAuthCredentials(workspaceId, clientId, clientSecret || '');
      const updatedConfig = await googleSheetsService.getConfig(workspaceId);
      return sendSuccess(res, updatedConfig, 'Google OAuth credentials saved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Connects Google account directly via custom email (ideal for testing/development)
   */
  async connectCustomAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const { email, name } = req.body;

      if (!email || !email.includes('@')) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid Google email address',
        });
      }

      const account = await googleSheetsService.connectCustomAccount({
        userId,
        workspaceId,
        email,
        name,
      });

      return sendSuccess(
        res,
        {
          connected: true,
          email: account.email,
          name: account.name,
        },
        'Google account connected successfully'
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Generates Google OAuth authorization URL
   */
  async getAuthUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const result = await googleSheetsService.getAuthUrl(userId, workspaceId);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles Google OAuth callback and redirects to frontend callback page on port 5173
   */
  async handleOAuthCallback(req: Request, res: Response, next: NextFunction) {
    const frontendUrl = env.FRONTEND_URL || 'http://localhost:5173';
    try {
      const { code, state, mock } = req.query;

      if (!state) {
        return res.redirect(
          `${frontendUrl}/google-sheets-callback?status=error&error=${encodeURIComponent(
            'Missing state parameter from OAuth response'
          )}`
        );
      }

      const account = await googleSheetsService.handleOAuthCallback(
        (code as string) || 'mock_code',
        state as string,
        mock === 'true'
      );

      const email = account?.email || '';
      return res.redirect(
        `${frontendUrl}/google-sheets-callback?status=success&email=${encodeURIComponent(email)}`
      );
    } catch (error: any) {
      return res.redirect(
        `${frontendUrl}/google-sheets-callback?status=error&error=${encodeURIComponent(
          error?.message || 'Authentication failed'
        )}`
      );
    }
  }

  /**
   * Checks current user's Google connection
   */
  async getConnection(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const connection = await googleSheetsService.getConnection(userId, workspaceId);
      return sendSuccess(res, connection);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Disconnects Google account
   */
  async disconnect(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const success = await googleSheetsService.disconnect(userId, workspaceId);
      return sendSuccess(res, { disconnected: success });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Lists user spreadsheets
   */
  async listSpreadsheets(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const spreadsheets = await googleSheetsService.listSpreadsheets(userId, workspaceId);
      return sendSuccess(res, spreadsheets);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Lists worksheets inside spreadsheet
   */
  async listWorksheets(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const { spreadsheetId } = req.params;
      const worksheets = await googleSheetsService.listWorksheets(userId, workspaceId, spreadsheetId);
      return sendSuccess(res, worksheets);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Fetches headers for worksheet
   */
  async getWorksheetHeaders(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const { spreadsheetId, sheetName } = req.params;
      const headers = await googleSheetsService.getWorksheetHeaders(
        userId,
        workspaceId,
        spreadsheetId,
        sheetName
      );
      return sendSuccess(res, { headers });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Test executes a Google Sheets action
   */
  async testAction(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const {
        actionType,
        spreadsheetId,
        sheetName,
        rowData,
        searchColumn,
        searchValue,
        columnUpdates,
        matchType,
      } = req.body;

      if (!spreadsheetId || !sheetName) {
        return res
          .status(400)
          .json({ success: false, message: 'spreadsheetId and sheetName are required' });
      }

      if (
        actionType === 'google_sheets_insert_row' ||
        actionType === 'gsheets_insert_row' ||
        actionType === 'insert_row'
      ) {
        const result = await googleSheetsService.insertRow({
          userId,
          workspaceId,
          spreadsheetId,
          sheetName,
          rowData: rowData || {},
        });
        return sendSuccess(res, result);
      }

      if (actionType === 'google_sheets_get_row' || actionType === 'get_row') {
        const result = await googleSheetsService.getRowByValue({
          userId,
          workspaceId,
          spreadsheetId,
          sheetName,
          searchColumn,
          searchValue,
          matchType,
        });
        return sendSuccess(res, result);
      }

      if (
        actionType === 'google_sheets_update_row' ||
        actionType === 'gsheets_update_row' ||
        actionType === 'update_row'
      ) {
        const result = await googleSheetsService.updateRow({
          userId,
          workspaceId,
          spreadsheetId,
          sheetName,
          searchColumn,
          searchValue,
          columnUpdates: columnUpdates || {},
          matchType,
        });
        return sendSuccess(res, result);
      }

      return res
        .status(400)
        .json({ success: false, message: `Unsupported actionType: ${actionType}` });
    } catch (error) {
      next(error);
    }
  }
}

export const googleSheetsController = new GoogleSheetsController();
