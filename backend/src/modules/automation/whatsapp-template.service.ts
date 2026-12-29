import axios from 'axios';
import { logger } from '../../utils/logger.js';
import { BadRequestError } from '../../utils/errors.js';

export interface WhatsAppTemplateItem {
  id: string;
  templateId: string;
  name: string;
  category?: string;
  language?: string;
  status?: string;
  headerType: 'none' | 'text' | 'image' | 'video' | 'document';
  headerText?: string;
  requiresHeaderParam?: boolean;
  headerParamDescription?: string;
  bodyText: string;
  bodyParamsCount: number;
  sampleBodyParams?: string[];
  footerText?: string;
  buttons?: Array<{ type: string; text: string; url?: string }>;
  components?: any[];
  raw?: any;
}

export interface SendWhatsAppTemplateParams {
  apiKey: string;
  phone: string;
  templateId: string;
  bodyParams?: string[];
  headerParam?: {
    type: 'image' | 'video' | 'document' | 'text';
    url: string;
    fileName?: string;
  };
}

export class WhatsAppTemplateService {
  // private readonly templatesUrl = 'https://robyn-octennially-sustainedly.ngrok-free.dev/api/external/templates';
  private readonly templatesUrl = 'https://backend-crm.intency.in/api/external/templates';
  private readonly sendTemplateUrl = 'https://backend-crm.intency.in/api/external/send-template';

  /**
   * Fetch all WhatsApp templates from the external platform endpoint using the workspace's X-API-Key
   */
  async fetchTemplates(apiKey: string): Promise<{ success: boolean; count?: number; templates: WhatsAppTemplateItem[]; message?: string }> {
    if (!apiKey) {
      throw new BadRequestError('WhatsApp API Key is required to fetch templates.');
    }

    const cleanKey = apiKey.trim();

    try {
      logger.info(`[WhatsAppTemplateService] Fetching templates from ${this.templatesUrl} with key: ${cleanKey.substring(0, 6)}...`);
      const response = await axios.get(this.templatesUrl, {
        params: {
          apiKey: cleanKey,
        },
        headers: {
          'X-API-Key': cleanKey,
          'x-api-key': cleanKey,
          Authorization: `Bearer ${cleanKey}`,
          'ngrok-skip-browser-warning': 'true',
          Accept: 'application/json',
        },
        timeout: 15000,
      });

      const data = response.data;
      let rawTemplates: any[] = [];

      if (Array.isArray(data)) {
        rawTemplates = data;
      } else if (data && Array.isArray(data.templates)) {
        rawTemplates = data.templates;
      } else if (data && Array.isArray(data.data)) {
        rawTemplates = data.data;
      } else if (data && typeof data === 'object') {
        rawTemplates = [data];
      }

      const templates = rawTemplates.map((t) => this.normalizeTemplate(t));
      logger.info(`[WhatsAppTemplateService] Successfully fetched ${templates.length} templates from other platform.`);
      return { success: true, count: templates.length, templates };
    } catch (err: any) {
      const errMsg = err.response?.data?.error || err.response?.data?.message || err.message;
      logger.warn(`[WhatsAppTemplateService] Failed to fetch external templates: ${errMsg}`);
      return {
        success: false,
        message: errMsg,
        templates: [],
      };
    }
  }

  /**
   * Normalizes template response from external platform into standard WhatsAppTemplateItem
   */
  public normalizeTemplate(t: any): WhatsAppTemplateItem {
    // 1. Template Identifier: In external platform, samplePayload.templateId or name is used to dispatch
    const templateId = String(t.samplePayload?.templateId || t.name || t.templateId || t.id || '').trim();
    const name = String(t.name || templateId).trim();
    const category = t.category || 'UTILITY';
    const language = t.language || 'en_US';
    const status = t.status || 'APPROVED';

    // 2. Header parsing
    let headerType: 'none' | 'text' | 'image' | 'video' | 'document' = 'none';
    let headerText = '';
    let requiresHeaderParam = false;
    let headerParamDescription = '';

    if (t.header && typeof t.header === 'object') {
      const rawHeaderType = String(t.header.type || '').toUpperCase();
      if (rawHeaderType === 'IMAGE') headerType = 'image';
      else if (rawHeaderType === 'VIDEO') headerType = 'video';
      else if (rawHeaderType === 'DOCUMENT' || rawHeaderType === 'PDF') headerType = 'document';
      else if (rawHeaderType === 'TEXT') {
        headerType = 'text';
        headerText = t.header.text || '';
      }
      requiresHeaderParam = Boolean(t.header.requiresHeaderParam);
      headerParamDescription = t.header.paramDescription || '';
    } else if (Array.isArray(t.components)) {
      for (const comp of t.components) {
        const compType = String(comp.type || '').toUpperCase();
        if (compType === 'HEADER') {
          const format = String(comp.format || '').toLowerCase();
          if (format === 'image') headerType = 'image';
          else if (format === 'video') headerType = 'video';
          else if (format === 'document' || format === 'pdf') headerType = 'document';
          else if (format === 'text') {
            headerType = 'text';
            headerText = comp.text || '';
          }
        }
      }
    } else if (t.headerParam?.type) {
      headerType = t.headerParam.type;
    } else if (t.headerType) {
      headerType = t.headerType;
    }

    // 3. Body parsing
    let bodyText = '';
    let bodyParamsCount = 0;
    let sampleBodyParams: string[] = [];

    if (t.body && typeof t.body === 'object') {
      bodyText = t.body.text || '';
      bodyParamsCount =
        typeof t.body.parametersCount === 'number'
          ? t.body.parametersCount
          : (t.body.variables?.length || 0);
      sampleBodyParams = Array.isArray(t.body.sampleValues) ? t.body.sampleValues : [];
    } else if (typeof t.body === 'string') {
      bodyText = t.body;
    } else if (typeof t.bodyText === 'string') {
      bodyText = t.bodyText;
    } else if (Array.isArray(t.components)) {
      const bodyComp = t.components.find((c: any) => String(c.type || '').toUpperCase() === 'BODY');
      if (bodyComp) {
        bodyText = bodyComp.text || '';
      }
    }

    // Check samplePayload for bodyParams
    if (sampleBodyParams.length === 0 && Array.isArray(t.samplePayload?.bodyParams)) {
      sampleBodyParams = t.samplePayload.bodyParams;
    }
    if (bodyParamsCount === 0 && sampleBodyParams.length > 0) {
      bodyParamsCount = sampleBodyParams.length;
    }

    // Fallback regex detection on bodyText
    if (bodyParamsCount === 0 && bodyText) {
      const matches = bodyText.match(/\{\{([a-zA-Z0-9_.-]+)\}\}/g);
      if (matches) {
        bodyParamsCount = Array.from(new Set(matches)).length;
      }
    }

    // 4. Footer & Buttons
    const footerText = (typeof t.footer === 'object' ? t.footer?.text : t.footer) || '';
    const buttons: Array<{ type: string; text: string; url?: string }> = [];

    if (Array.isArray(t.buttons)) {
      t.buttons.forEach((b: any) => {
        buttons.push({
          type: b.type || 'QUICK_REPLY',
          text: b.text || '',
          url: b.url || undefined,
        });
      });
    }

    return {
      id: t.id || templateId,
      templateId,
      name,
      category,
      language,
      status,
      headerType,
      headerText,
      requiresHeaderParam,
      headerParamDescription,
      bodyText,
      bodyParamsCount,
      sampleBodyParams,
      footerText,
      buttons,
      components: t.components,
      raw: t,
    };
  }

  /**
   * Send WhatsApp Template via POST https://backend-crm.intency.in/api/external/send-template
   */
  async sendTemplate(params: SendWhatsAppTemplateParams): Promise<{ success: boolean; data: any; status: number }> {
    const { apiKey, phone, templateId, bodyParams, headerParam } = params;

    if (!apiKey) {
      throw new BadRequestError('WhatsApp API Key (X-API-Key) is missing.');
    }

    if (!phone) {
      throw new BadRequestError('Recipient phone number is required.');
    }

    if (!templateId) {
      throw new BadRequestError('Template ID is required.');
    }

    // Clean phone number: remove '+' or non-digit chars
    const cleanedPhone = phone.replace(/\D/g, '');
    if (!cleanedPhone) {
      throw new BadRequestError(`Invalid phone number format: "${phone}". Phone must contain numeric digits.`);
    }

    // Construct body according to the exact 4 formats requested:
    // 1. Without params: { phone, templateId }
    // 2. With bodyParams: { phone, templateId, bodyParams }
    // 3. With headerParam media: { phone, templateId, headerParam: { type, url } }
    // 4. With headerParam document & fileName: { phone, templateId, headerParam: { type, url, fileName } }
    const payload: Record<string, any> = {
      phone: cleanedPhone,
      templateId,
    };

    if (Array.isArray(bodyParams) && bodyParams.length > 0) {
      payload.bodyParams = bodyParams.map((p) => String(p ?? ''));
    }

    if (headerParam && headerParam.type && headerParam.url) {
      const headerObj: Record<string, any> = {
        type: headerParam.type,
        url: headerParam.url,
      };

      if (headerParam.type === 'document' && headerParam.fileName) {
        headerObj.fileName = headerParam.fileName;
        payload.headerFileName = headerParam.fileName;
      }

      payload.headerParam = headerObj;
    }

    logger.info(`[WhatsAppTemplateService] Sending template to ${this.sendTemplateUrl} for ${cleanedPhone}:`, payload);

    const cleanKey = apiKey.trim();
    const response = await axios.post(this.sendTemplateUrl, payload, {
      headers: {
        'X-API-Key': cleanKey,
        'x-api-key': cleanKey,
        Authorization: `Bearer ${cleanKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    return {
      success: true,
      data: response.data,
      status: response.status,
    };
  }

  /**
   * Sample templates provided as initial placeholder preview if no API key is configured yet
   */
  public getSampleTemplates(): WhatsAppTemplateItem[] {
    return [
      {
        id: 'tmpl_welcome_simple',
        templateId: 'welcome_greeting',
        name: 'Welcome Greeting (Simple)',
        category: 'MARKETING',
        language: 'en_US',
        status: 'APPROVED',
        headerType: 'none',
        bodyText: 'Hello! Welcome to our official WhatsApp channel. How can we help you today?',
        bodyParamsCount: 0,
      },
      {
        id: 'tmpl_order_confirmation',
        templateId: 'order_confirmation',
        name: 'Order Confirmation (With Body Parameters)',
        category: 'UTILITY',
        language: 'en_US',
        status: 'APPROVED',
        headerType: 'none',
        bodyText: 'Hi {{1}}, your order #{{2}} has been confirmed and is being processed.',
        bodyParamsCount: 2,
        sampleBodyParams: ['Dhruvin', 'ORD-9821'],
      },
    ];
  }
}

export const whatsAppTemplateService = new WhatsAppTemplateService();
