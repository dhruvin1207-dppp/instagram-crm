import { Request, Response, NextFunction } from 'express';
import { webhookService } from './webhook.service.js';
import { sendSuccess } from '../../utils/response.js';
import { UnauthorizedError } from '../../utils/errors.js';

export class WebhookController {
  /**
   * Meta GET verification handshake
   */
  verify(req: Request, res: Response, next: NextFunction) {
    try {
      const mode = req.query['hub.mode'] as string;
      const verifyToken = req.query['hub.verify_token'] as string;
      const challenge = req.query['hub.challenge'] as string;

      const responseChallenge = webhookService.verifyWebhook(mode, verifyToken, challenge);
      // Meta expects raw challenge string with HTTP 200
      return res.status(200).send(responseChallenge);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Meta POST event delivery
   */
  async handleEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const signature = req.headers['x-hub-signature-256'] as string;
      const rawBody = (req as any).rawBody || JSON.stringify(req.body);

      const isValidSignature = webhookService.verifySignature(signature, rawBody);
      if (!isValidSignature && process.env.NODE_ENV === 'production') {
        throw new UnauthorizedError('Invalid Meta webhook signature');
      }

      // Return 200 OK immediately to Meta to prevent timeout/retries
      res.status(200).json({ status: 'received' });

      // Ingest and background-process
      await webhookService.handleIncomingEvent(req.body, isValidSignature);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Webhook health status for Settings UI
   */
  async getHealth(req: Request, res: Response, next: NextFunction) {
    try {
      const health = await webhookService.getWebhookHealth(req.workspace!._id.toString());
      return sendSuccess(res, health);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Diagnostic / Test endpoint: simulate an incoming test event to verify
   * that webhook pipeline, event queue, and account mapping are working.
   */
  async simulateTest(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const { accountId } = req.body || {};

      const result = await webhookService.simulateTestEvent(workspaceId, accountId);
      return sendSuccess(res, result, 'Webhook simulation event processed successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const webhookController = new WebhookController();

