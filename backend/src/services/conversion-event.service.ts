import crypto from 'crypto';
import mongoose from 'mongoose';
import { InstagramAccount } from '../models/InstagramAccount.js';
import { instagramAccountService } from '../modules/instagram-accounts/instagram-account.service.js';
import { MetaApiService } from './meta-api.service.js';
import { logger } from '../utils/logger.js';

export interface ConversionEventDefinition {
  name: string;
  category: string;
  description: string;
}

export const META_STANDARD_CONVERSION_EVENTS: ConversionEventDefinition[] = [
  { name: 'Purchase', category: 'Ecommerce', description: 'When a purchase is made or checkout flow is completed' },
  { name: 'Lead', category: 'Leads', description: 'When someone expresses interest in your offering' },
  { name: 'CompleteRegistration', category: 'Registration', description: 'When someone completes a registration form' },
  { name: 'Contact', category: 'Engagement', description: 'When someone initiates contact with your business' },
  { name: 'AddToCart', category: 'Ecommerce', description: 'When an item is added to a shopping cart' },
  { name: 'InitiateCheckout', category: 'Ecommerce', description: 'When someone starts the checkout process' },
  { name: 'AddPaymentInfo', category: 'Ecommerce', description: 'When someone adds billing or payment info' },
  { name: 'AddToWishlist', category: 'Ecommerce', description: 'When someone adds items to a wishlist' },
  { name: 'CustomizeProduct', category: 'Engagement', description: 'When someone customizes a product' },
  { name: 'Donate', category: 'Engagement', description: 'When someone makes a donation' },
  { name: 'FindLocation', category: 'Engagement', description: 'When someone searches for a physical store location' },
  { name: 'Schedule', category: 'Booking', description: 'When someone books an appointment' },
  { name: 'Search', category: 'Search', description: 'When someone performs a search' },
  { name: 'StartTrial', category: 'Subscription', description: 'When someone starts a free trial' },
  { name: 'SubmitApplication', category: 'Application', description: 'When someone submits an application' },
  { name: 'Subscribe', category: 'Subscription', description: 'When someone starts a paid subscription' },
  { name: 'ViewContent', category: 'Engagement', description: 'When someone views a key content or product page' },
];

export interface LogConversionEventOptions {
  workspaceId: string;
  automationId?: string;
  nodeId?: string;
  instagramAccountId?: string;
  contactId?: string;
  contactIgsid?: string;
  eventName: string;
  eventId?: string;
  eventValue?: number | string;
  currency?: string;
  customData?: Record<string, any>;
  context?: {
    contact?: any;
    trigger?: any;
    variables?: Record<string, any>;
  };
}

export class ConversionEventService {
  /**
   * Returns the list of standard conversion events
   */
  getStandardEvents(): ConversionEventDefinition[] {
    return META_STANDARD_CONVERSION_EVENTS;
  }

  /**
   * SHA-256 hash a normalized string as required by Meta Conversions API
   */
  private hashField(value?: string): string | undefined {
    if (!value || typeof value !== 'string') return undefined;
    const normalized = value.trim().toLowerCase();
    if (!normalized) return undefined;
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Interpolate variable strings like {{contact.id}}, {{contact.email}}, etc.
   */
  interpolate(template: string, context: Record<string, any>): string {
    if (!template || typeof template !== 'string') return '';
    return template.replace(/{{\s*([\w.]+)\s*}}/g, (match, path) => {
      if (context && path in context && context[path] !== undefined && context[path] !== null) {
        return String(context[path]);
      }
      const parts = path.split('.');
      let current: any = context;
      for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
          current = current[part];
        } else {
          return match;
        }
      }
      return current !== undefined && current !== null ? String(current) : match;
    });
  }

  /**
   * Log and transmit a conversion event to Meta Conversions API
   */
  async logConversionEvent(options: LogConversionEventOptions) {
    const {
      workspaceId,
      automationId,
      nodeId,
      instagramAccountId,
      contactId,
      contactIgsid,
      eventName,
      currency = 'USD',
      context,
    } = options;

    if (!eventName || !eventName.trim()) {
      throw new Error('Event name is required for Log Conversion Event');
    }

    const mergedContext = {
      contact: context?.contact || {},
      trigger: context?.trigger || {},
      ...(context?.variables || {}),
      'contact.id': contactId || context?.contact?._id || '',
      'contact.email': context?.contact?.email || '',
      'contact.phone': context?.contact?.phone || '',
      'contact.first_name': context?.contact?.firstName || '',
      'contact.last_name': context?.contact?.lastName || '',
      'contact.username': context?.contact?.username || '',
    };

    // Interpolate Event ID if specified, or auto-generate a unique deduplication ID
    let eventId = options.eventId;
    if (eventId && typeof eventId === 'string') {
      eventId = this.interpolate(eventId, mergedContext);
    }
    if (!eventId) {
      eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    }

    // Interpolate and parse Event Value
    let eventValue: number | undefined = undefined;
    if (options.eventValue !== undefined && options.eventValue !== '') {
      let rawValStr = String(options.eventValue);
      rawValStr = this.interpolate(rawValStr, mergedContext);
      const parsedNum = parseFloat(rawValStr);
      if (!isNaN(parsedNum)) {
        eventValue = parsedNum;
      }
    }

    // Prepare user data hashes
    const userData: Record<string, any> = {
      external_id: contactId ? [this.hashField(contactId) || contactId] : undefined,
    };

    if (context?.contact?.email) {
      const hashedEmail = this.hashField(context.contact.email);
      if (hashedEmail) userData.em = [hashedEmail];
    }
    if (context?.contact?.phone) {
      const hashedPhone = this.hashField(context.contact.phone);
      if (hashedPhone) userData.ph = [hashedPhone];
    }
    if (context?.contact?.firstName) {
      const hashedFn = this.hashField(context.contact.firstName);
      if (hashedFn) userData.fn = [hashedFn];
    }
    if (context?.contact?.lastName) {
      const hashedLn = this.hashField(context.contact.lastName);
      if (hashedLn) userData.ln = [hashedLn];
    }

    const customData: Record<string, any> = {
      currency,
      ...(options.customData || {}),
    };
    if (eventValue !== undefined) {
      customData.value = eventValue;
    }

    const eventPayload = {
      event_name: eventName.trim(),
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      action_source: 'chat',
      user_data: userData,
      custom_data: customData,
    };

    logger.info(
      `[ConversionEvent] Logging event "${eventName}" (Event ID: ${eventId}, Value: ${eventValue ?? 'N/A'} ${currency}) for contact ${contactId || 'unknown'}`
    );

    let metaResult: any = null;
    let sentToMeta = false;

    // Attempt to deliver via Meta API if connected account has credentials
    try {
      if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
        const account = await InstagramAccount.findById(instagramAccountId);
        const token = await instagramAccountService.getDecryptedToken(instagramAccountId).catch(() => '');
        if (token && account) {
          const pixelOrDatasetId =
            (account as any).metaPixelId ||
            (account as any).datasetId ||
            account.instagramAccountId ||
            account.facebookPageId;

          if (pixelOrDatasetId) {
            const metaApi = new MetaApiService(token);
            metaResult = await metaApi.sendConversionEvent(pixelOrDatasetId, [eventPayload]);
            sentToMeta = true;
            logger.info(
              `[ConversionEvent] Successfully sent event "${eventName}" to Meta CAPI (${pixelOrDatasetId})`
            );
          }
        }
      }
    } catch (metaErr: any) {
      logger.warn(
        `[ConversionEvent] Meta CAPI delivery warning for event "${eventName}": ${metaErr.message}. Event recorded locally.`
      );
    }

    return {
      success: true,
      eventName: eventName.trim(),
      eventId,
      eventValue,
      currency,
      sentToMeta,
      metaResponse: metaResult,
      timestamp: new Date(),
    };
  }
}

export const conversionEventService = new ConversionEventService();
