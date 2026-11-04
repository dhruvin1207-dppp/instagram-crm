import { Request, Response, NextFunction } from 'express';
import { googleSheetsService } from '../../services/google-sheets.service.js';
import { sendSuccess } from '../../utils/response.js';
import { env } from '../../config/env.js';

export class GoogleSheetsController {
  /**
   * Generates Google OAuth authorization URL
   */
  async getAuthUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!._id.toString();
      const workspaceId = req.workspace!._id.toString();
      const authUrl = googleSheetsService.getAuthUrl(userId, workspaceId);
      return sendSuccess(res, { authUrl });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles Google OAuth callback and redirects / closes popup
   */
  async handleOAuthCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, state, mock } = req.query;

      if (!state) {
        return res.status(400).send('Missing state parameter from OAuth response');
      }

      await googleSheetsService.handleOAuthCallback(
        (code as string) || 'mock_code',
        state as string,
        mock === 'true'
      );

      // Return friendly HTML that alerts the parent window and closes itself
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Google Sheets Connected</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; }
            .card { background: white; padding: 32px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); text-align: center; max-width: 400px; }
            h2 { color: #0f172a; margin-top: 0; font-size: 20px; }
            p { color: #64748b; font-size: 14px; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>Connected to Google Sheets!</h2>
            <p>Your Google account has been successfully linked. You can close this window now.</p>
          </div>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS' }, '*');
                setTimeout(() => window.close(), 1200);
              } else {
                window.location.href = '${env.FRONTEND_URL}/automation?google_auth=success';
              }
            } catch (e) {
              window.location.href = '${env.FRONTEND_URL}/automation?google_auth=success';
            }
          </script>
        </body>
        </html>
      `);
    } catch (error: any) {
      return res.status(500).send(`
        <!DOCTYPE html>
        <html>
        <head><title>Connection Error</title></head>
        <body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2 style="color: #ef4444;">Failed to connect Google account</h2>
          <p>${error.message || 'Unknown error occurred during authentication.'}</p>
        </body>
        </html>
      `);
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
      const { actionType, spreadsheetId, sheetName, rowData, searchColumn, searchValue, columnUpdates, matchType } =
        req.body;

      if (!spreadsheetId || !sheetName) {
        return res.status(400).json({ success: false, message: 'spreadsheetId and sheetName are required' });
      }

      if (actionType === 'google_sheets_insert_row' || actionType === 'gsheets_insert_row' || actionType === 'insert_row') {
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

      if (actionType === 'google_sheets_update_row' || actionType === 'gsheets_update_row' || actionType === 'update_row') {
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

      return res.status(400).json({ success: false, message: `Unsupported actionType: ${actionType}` });
    } catch (error) {
      next(error);
    }
  }
}

export const googleSheetsController = new GoogleSheetsController();

