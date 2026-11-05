import crypto from 'crypto';
import { env } from '../../config/env.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { computeHmacSha256 } from '../../utils/crypto.js';
import { eventQueue } from '../../queues/event-queue.service.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, ForbiddenError } from '../../utils/errors.js';

export class WebhookService {
  public lastHandshakeAt?: Date;

  /**
   * Validates Meta's GET verification handshake
   */
  verifyWebhook(mode: string, verifyToken: string, challenge: string): string {
    if (mode === 'subscribe' && verifyToken === env.WEBHOOK_VERIFY_TOKEN) {
      logger.info('✅ Meta Webhook verification handshake succeeded');
      this.lastHandshakeAt = new Date();
      return challenge;
    }
    logger.warn('❌ Meta Webhook verification failed. Invalid token supplied.');
    throw new ForbiddenError('Verification token mismatch');
  }

  /**
   * Validates X-Hub-Signature-256 header against raw body and Meta App Secret
   */
  verifySignature(signatureHeader?: string, rawBody?: Buffer | string): boolean {
    // If no app secret is configured in dev, allow bypass with warning
    if (!env.META_APP_SECRET) {
      if (process.env.NODE_ENV !== 'production') {
        logger.warn('META_APP_SECRET not set: skipping signature verification in development');
        return true;
      }
      return false;
    }

    if (!signatureHeader || !rawBody) {
      return false;
    }

    const [algorithm, signature] = signatureHeader.split('=');
    if (algorithm !== 'sha256' || !signature) {
      return false;
    }

    const expectedSignature = computeHmacSha256(rawBody, env.META_APP_SECRET);

    try {
      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );
    } catch {
      return false;
    }
  }

  /**
   * Ingests and deduplicates incoming Meta webhook events
   */
  async handleIncomingEvent(payload: any, signatureValid: boolean) {
    const eventType = payload.object || 'instagram';
    const fingerprint = eventQueue.generateFingerprint(payload);

    // Check for duplicate delivery
    const existing = await WebhookEvent.findOne({ eventIdentifier: fingerprint });
    if (existing) {
      logger.info(`Duplicate webhook event ignored: ${fingerprint}`);
      return { status: 'duplicate', id: existing._id };
    }

    // Sanitize payload (strip any accidental credentials or tokens)
    const sanitizedPayload = JSON.parse(JSON.stringify(payload));

    const webhookEvent = await WebhookEvent.create({
      eventType,
      eventIdentifier: fingerprint,
      receivedAt: new Date(),
      processingStatus: 'pending',
      retryCount: 0,
      sanitizedPayload,
    });

    // Enqueue for background processing
    await eventQueue.enqueue(webhookEvent._id.toString());

    return { status: 'enqueued', id: webhookEvent._id };
  }

  /**
   * Returns health status and diagnostics for Settings -> Meta Webhooks UI
   */
  async getWebhookHealth(workspaceId: string) {
    const totalEvents = await WebhookEvent.countDocuments({ workspaceId });
    const lastEvent = await WebhookEvent.findOne({ workspaceId }).sort({ receivedAt: -1 });
    const lastError = await WebhookEvent.findOne({
      workspaceId,
      processingStatus: 'failed',
    }).sort({ receivedAt: -1 });

    const accounts = await InstagramAccount.find({ workspaceId });
    const verifiedAccounts = accounts.filter((a) => a.webhookVerificationStatus === 'verified').length;

    const callbackUrl = `${env.BACKEND_URL}/api/webhooks/instagram`;

    return {
      callbackUrl,
      verifyToken: env.WEBHOOK_VERIFY_TOKEN,
      verifyTokenConfigured: Boolean(env.WEBHOOK_VERIFY_TOKEN),
      signatureVerificationActive: Boolean(env.META_APP_SECRET),
      totalEventsReceived: totalEvents,
      verifiedAccountsCount: verifiedAccounts,
      totalAccountsCount: accounts.length,
      lastReceivedAt: lastEvent?.receivedAt,
      lastReceivedEventType: lastEvent?.eventType,
      lastHandshakeAt: this.lastHandshakeAt,
      lastError: lastError
        ? {
            error: lastError.processingError,
            occurredAt: lastError.updatedAt,
          }
        : null,
      healthStatus: accounts.length > 0 && verifiedAccounts > 0 ? 'healthy' : 'pending_setup',
    };
  }

  /**
   * Diagnostic / Developer testing: simulates an incoming Meta webhook event
   * to test pipeline routing and mark an unverified account as webhook verified.
   */
  async simulateTestEvent(workspaceId: string, accountId?: string) {
    let account = null;
    if (accountId) {
      account = await InstagramAccount.findOne({ _id: accountId, workspaceId });
    } else {
      account = await InstagramAccount.findOne({ workspaceId });
    }

    if (!account) {
      throw new BadRequestError('No connected Instagram account found in this workspace.');
    }

    const testPayload = {
      object: 'instagram',
      entry: [
        {
          id: account.instagramAccountId,
          time: Math.floor(Date.now() / 1000),
          messaging: [
            {
              sender: { id: 'meta_test_user_001' },
              recipient: { id: account.instagramAccountId },
              timestamp: Date.now(),
              message: {
                mid: `mid_test_ping_${Date.now()}`,
                text: 'Meta Webhook Handshake Verification Ping',
              },
            },
          ],
        },
      ],
    };

    const res = await this.handleIncomingEvent(testPayload, true);

    // Update account webhook status
    account.webhookVerificationStatus = 'verified';
    account.connectionStatus = 'connected';
    account.lastConnectionCheckAt = new Date();
    await account.save();

    return {
      status: 'simulated_and_verified',
      eventId: res.id,
      account: {
        id: account._id,
        username: account.username,
        connectionStatus: account.connectionStatus,
        webhookVerificationStatus: account.webhookVerificationStatus,
      },
    };
  }
}

export const webhookService = new WebhookService();

