import crypto from 'crypto';
import { WebhookEvent, IWebhookEvent } from '../models/WebhookEvent.js';
import { InstagramAccount } from '../models/InstagramAccount.js';
import { logger } from '../utils/logger.js';
import { eventDispatcher } from '../services/event-dispatcher.service.js';

interface QueueItem {
  webhookEventId: string;
  retryCount: number;
}

class EventQueueService {
  private queue: QueueItem[] = [];
  private isProcessing = false;
  private maxRetries = 3;

  /**
   * Generates a deterministic idempotency fingerprint for a webhook event payload
   */
  generateFingerprint(payload: any): string {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto.createHash('sha256').update(serialized).digest('hex');
  }

  /**
   * Enqueues a webhook event for asynchronous background processing
   */
  async enqueue(webhookEventId: string) {
    this.queue.push({ webhookEventId, retryCount: 0 });
    this.processNext();
  }

  /**
   * Processes the queue sequentially with concurrency control and safe retries
   */
  private async processNext() {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const item = this.queue.shift();

    if (!item) {
      this.isProcessing = false;
      return;
    }

    try {
      const eventDoc = await WebhookEvent.findById(item.webhookEventId);
      if (!eventDoc || eventDoc.processingStatus === 'processed') {
        this.isProcessing = false;
        this.processNext();
        return;
      }

      await this.processEvent(eventDoc);

      eventDoc.processingStatus = 'processed';
      eventDoc.processedAt = new Date();
      await eventDoc.save();
    } catch (error: any) {
      logger.error(`Error processing webhook event ${item.webhookEventId}:`, error.message);

      const eventDoc = await WebhookEvent.findById(item.webhookEventId);
      if (eventDoc) {
        eventDoc.retryCount += 1;
        eventDoc.processingError = error.message;

        if (eventDoc.retryCount >= this.maxRetries) {
          eventDoc.processingStatus = 'failed';
        } else {
          // Re-queue with exponential backoff delay
          setTimeout(() => {
            this.queue.push({
              webhookEventId: item.webhookEventId,
              retryCount: item.retryCount + 1,
            });
            this.processNext();
          }, Math.pow(2, eventDoc.retryCount) * 1000);
        }
        await eventDoc.save();
      }
    } finally {
      this.isProcessing = false;
      this.processNext();
    }
  }

  /**
   * Resolves Instagram account, workspace, and passes normalized payload to dispatcher
   */
  private async processEvent(eventDoc: IWebhookEvent) {
    const payload = eventDoc.sanitizedPayload;
    const entry = payload.entry?.[0];
    if (!entry) return;

    // Instagram account ID from Meta payload
    const igAccountId = entry.id;

    // Resolve matching connected account in our database
    const igAccount = await InstagramAccount.findOne({
      instagramAccountId: igAccountId,
      connectionStatus: { $in: ['connected', 'connecting', 'webhook_not_verified'] },
    });

    if (igAccount) {
      // Mark webhook as verified now that incoming event delivery is verified!
      if (igAccount.webhookVerificationStatus !== 'verified') {
        igAccount.webhookVerificationStatus = 'verified';
        if (igAccount.connectionStatus === 'webhook_not_verified' || igAccount.connectionStatus === 'connecting') {
          igAccount.connectionStatus = 'connected';
        }
        await igAccount.save();
        logger.info(`✅ Webhook verified for Instagram account @${igAccount.username} from incoming Meta event`);
      }

      eventDoc.instagramAccountId = igAccount._id;
      eventDoc.workspaceId = igAccount.workspaceId;
      await eventDoc.save();

      // Dispatch to application modules (Messaging, Engagement, Automations)
      await eventDispatcher.dispatch({
        workspaceId: igAccount.workspaceId.toString(),
        instagramAccountId: igAccount._id.toString(),
        officialAccountId: igAccountId,
        eventType: eventDoc.eventType,
        payload,
        eventDocId: eventDoc._id.toString(),
      });
    } else {
      logger.warn(`No connected Instagram account found for Meta ID ${igAccountId}`);
      eventDoc.processingStatus = 'ignored';
      await eventDoc.save();
    }
  }
}

export const eventQueue = new EventQueueService();

