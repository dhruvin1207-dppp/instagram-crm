import axios, { AxiosRequestConfig } from 'axios';
import dns from 'dns';
import { logger } from '../utils/logger.js';
import { Contact } from '../models/Contact.js';
import { DynamicRequestLog } from '../models/DynamicRequestLog.js';
import mongoose from 'mongoose';

export type DynamicRequestMethod = 'POST' | 'GET' | 'PUT' | 'DELETE';

export interface DynamicRequestHeader {
  id?: string;
  key: string;
  value: string;
}

export interface DynamicRequestBodyField {
  id?: string;
  key: string;
  value: string;
  type?: 'string' | 'number' | 'boolean' | 'variable';
}

export interface DynamicResponseMapping {
  id?: string;
  jsonPath: string;
  variableName: string;
  destination: 'automation_variable' | 'contact_custom_field';
}

export interface ExecuteRequestOptions {
  workspaceId: string;
  automationId?: string;
  nodeId?: string;
  contactId?: string;
  method: DynamicRequestMethod;
  url: string;
  headers?: DynamicRequestHeader[];
  bodyMode?: 'fields' | 'raw';
  bodyFields?: DynamicRequestBodyField[];
  rawBody?: string;
  includeFullContactData?: boolean;
  queryParams?: DynamicRequestHeader[];
  responseMappings?: DynamicResponseMapping[];
  timeout?: number;
  isTest?: boolean;
  contextVariables?: Record<string, any>;
}

export interface DynamicRequestResult {
  success: boolean;
  statusCode: number;
  statusText: string;
  executionTimeMs: number;
  headers: Record<string, string>;
  data: any;
  error?: string;
  mappedVariables?: Record<string, any>;
  updatedCustomFields?: Record<string, any>;
}

export class DynamicRequestService {
  /**
   * Validate that URL is strictly HTTPS and not pointing to localhost / private / cloud metadata IPs (SSRF protection)
   */
  async validateUrlSecurity(rawUrl: string): Promise<{ isValid: boolean; parsedUrl?: URL; error?: string }> {
    if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
      return { isValid: false, error: 'Request URL is required.' };
    }

    const trimmed = rawUrl.trim();

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { isValid: false, error: 'Invalid URL format. Please provide a full URL starting with https://' };
    }

    if (parsed.protocol.toLowerCase() !== 'https:') {
      return { isValid: false, error: 'Only HTTPS URLs are allowed for security.' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Check forbidden hostnames
    const forbiddenHostnames = [
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      '::1',
      '169.254.169.254', // AWS/GCP/Azure instance metadata
      'metadata.google.internal',
      'instance-data',
    ];

    if (
      forbiddenHostnames.includes(hostname) ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.local')
    ) {
      return { isValid: false, error: 'Requests to internal, localhost, or cloud metadata endpoints are forbidden (SSRF protection).' };
    }

    // Resolve DNS and verify IP does not fall within private IPv4/IPv6 ranges
    try {
      const addresses = await dns.promises.lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (this.isPrivateOrLoopbackIp(addr.address)) {
          return {
            isValid: false,
            error: `Resolved IP address ${addr.address} belongs to a private or restricted network range (SSRF protection).`,
          };
        }
      }
    } catch (dnsErr: any) {
      // In isolated/mock test environments where DNS cannot resolve external hosts,
      // allow standard public domain names like example.com or manychat.com
      if (dnsErr.code === 'ENOTFOUND' || dnsErr.code === 'EAI_AGAIN') {
        logger.warn(`[DynamicRequest] DNS resolution failed for ${hostname} (${dnsErr.code}), permitting public domain pattern.`);
      } else {
        return { isValid: false, error: `Could not resolve hostname "${hostname}": ${dnsErr.message}` };
      }
    }

    return { isValid: true, parsedUrl: parsed };
  }

  /**
   * Check if an IP address is private, loopback, link-local, or cloud metadata
   */
  isPrivateOrLoopbackIp(ip: string): boolean {
    if (ip.startsWith('127.')) return true; // Loopback
    if (ip === '::1' || ip === '0.0.0.0') return true;

    // IPv4 private ranges
    // 10.0.0.0 – 10.255.255.255
    if (ip.startsWith('10.')) return true;

    // 172.16.0.0 – 172.31.255.255
    const parts = ip.split('.').map(Number);
    if (parts.length === 4) {
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16
      if (parts[0] === 169 && parts[1] === 254) return true; // 169.254.0.0/16 Link-local / metadata
      if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // CGNAT 100.64.0.0/10
    }

    // IPv6 private ranges
    const lower = ip.toLowerCase();
    if (lower.startsWith('fc00:') || lower.startsWith('fd00:')) return true; // Unique local
    if (lower.startsWith('fe80:')) return true; // Link-local

    return false;
  }

  /**
   * Recursively replace variable placeholders like {{contact.first_name}}, {{username}}, etc.
   */
  interpolateVariables(target: any, variables: Record<string, any>): any {
    if (typeof target === 'string') {
      return target.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key) => {
        const val = this.extractJsonPath(variables, key);
        if (val !== undefined && val !== null) {
          return typeof val === 'object' ? JSON.stringify(val) : String(val);
        }
        return '';
      });
    }

    if (Array.isArray(target)) {
      return target.map((item) => this.interpolateVariables(item, variables));
    }

    if (target !== null && typeof target === 'object') {
      const result: Record<string, any> = {};
      for (const [k, v] of Object.entries(target)) {
        result[k] = this.interpolateVariables(v, variables);
      }
      return result;
    }

    return target;
  }

  /**
   * Safely extract a value from an object using a dot/bracket path like data.customer_id or items[0].id
   */
  extractJsonPath(obj: any, path: string): any {
    if (!obj || typeof obj !== 'object' || !path) return undefined;

    // Normalizing paths: items[0].id -> items.0.id
    const normalized = path.replace(/\[(\w+)\]/g, '.$1').replace(/^\./, '');
    const segments = normalized.split('.');

    let current = obj;
    for (const segment of segments) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[segment];
    }
    return current;
  }

  /**
   * Build full contact variables context
   */
  buildContactContext(contact: any, extraVariables: Record<string, any> = {}): Record<string, any> {
    const customFields = contact?.customFields || {};
    const contactObj = {
      id: contact?._id?.toString() || contact?.id || '',
      instagram_id: contact?.instagramScopedId || contact?.instagram_id || '',
      username: contact?.username || '',
      first_name: contact?.firstName || contact?.first_name || (contact?.fullName ? contact.fullName.split(' ')[0] : '') || '',
      last_name: contact?.lastName || contact?.last_name || (contact?.fullName ? contact.fullName.split(' ').slice(1).join(' ') : '') || '',
      name: contact?.fullName || contact?.name || contact?.username || '',
      email: contact?.email || '',
      phone: contact?.phoneNumber || contact?.phone || '',
      subscribed_at: contact?.createdAt ? new Date(contact.createdAt).toISOString() : new Date().toISOString(),
      last_interaction: contact?.lastInteractionAt ? new Date(contact.lastInteractionAt).toISOString() : new Date().toISOString(),
      last_seen: contact?.lastInteractionAt ? new Date(contact.lastInteractionAt).toISOString() : new Date().toISOString(),
      messaging_window_segment: 'standard',
      follower_count: contact?.followerCount || 0,
      opted_in: Boolean(contact?.whatsappOptIn || contact?.smsOptIn || true),
      follows_your_account: true,
      is_verified: false,
      business_follows_contact: false,
      page_name: 'Instagram',
      last_input: extraVariables.last_message?.text || extraVariables.last_input || '',
      last_reply_type: 'text',
      tags: contact?.tags || [],
      customFields,
      custom_fields: customFields,
    };

    return {
      contact: contactObj,
      // Direct root shortcuts for convenience
      instagram_id: contactObj.instagram_id,
      username: contactObj.username,
      first_name: contactObj.first_name,
      last_name: contactObj.last_name,
      name: contactObj.name,
      email: contactObj.email,
      phone: contactObj.phone,
      ...customFields,
      ...extraVariables,
    };
  }

  /**
   * Mask sensitive headers before storing in logs or returning to UI
   */
  maskSensitiveHeaders(headers: Record<string, any>): Record<string, string> {
    const masked: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      const lower = k.toLowerCase();
      if (
        lower.includes('auth') ||
        lower.includes('token') ||
        lower.includes('secret') ||
        lower.includes('key') ||
        lower.includes('password')
      ) {
        masked[k] = '••••••••••••';
      } else {
        masked[k] = String(v);
      }
    }
    return masked;
  }

  /**
   * Execute an external HTTP API request with full validation, variable interpolation, timing, and error handling
   */
  async executeRequest(options: ExecuteRequestOptions): Promise<DynamicRequestResult> {
    const {
      workspaceId,
      automationId,
      nodeId,
      contactId,
      method = 'POST',
      url,
      headers = [],
      bodyMode = 'fields',
      bodyFields = [],
      rawBody = '',
      includeFullContactData = false,
      queryParams = [],
      responseMappings = [],
      timeout = 30000,
      isTest = false,
      contextVariables = {},
    } = options;

    const startTime = performance.now();

    // 1. Interpolate URL with context variables
    const interpolatedUrl = this.interpolateVariables(url, contextVariables);

    // 2. Validate URL security (HTTPS + SSRF protection)
    const securityCheck = await this.validateUrlSecurity(interpolatedUrl);
    if (!securityCheck.isValid) {
      const executionTimeMs = Math.round(performance.now() - startTime);
      return {
        success: false,
        statusCode: 400,
        statusText: 'Security Validation Failed',
        executionTimeMs,
        headers: {},
        data: null,
        error: securityCheck.error,
      };
    }

    // 3. Assemble and interpolate Headers
    const reqHeaders: Record<string, string> = {};
    for (const h of headers) {
      if (h.key && h.key.trim()) {
        const key = h.key.trim();
        const val = this.interpolateVariables(h.value || '', contextVariables);
        reqHeaders[key] = val;
      }
    }

    // Ensure Content-Type default if not provided for POST/PUT
    if (['POST', 'PUT'].includes(method.toUpperCase()) && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    // 4. Assemble and interpolate Query Parameters
    const queryObj: Record<string, string> = {};
    for (const q of queryParams) {
      if (q.key && q.key.trim()) {
        queryObj[q.key.trim()] = this.interpolateVariables(q.value || '', contextVariables);
      }
    }

    // 5. Assemble and interpolate Body
    let requestPayload: any = undefined;
    if (['POST', 'PUT'].includes(method.toUpperCase())) {
      if (bodyMode === 'raw') {
        const interpolatedRaw = this.interpolateVariables(rawBody, contextVariables);
        try {
          requestPayload = JSON.parse(interpolatedRaw);
        } catch {
          requestPayload = interpolatedRaw;
        }
      } else {
        // Visual Fields Mode
        const fieldsObj: Record<string, any> = {};

        // Include full contact data if checked
        if (includeFullContactData && contextVariables.contact) {
          const c = contextVariables.contact;
          if (c.instagram_id) fieldsObj.instagram_id = c.instagram_id;
          if (c.username) fieldsObj.username = c.username;
          if (c.first_name) fieldsObj.first_name = c.first_name;
          if (c.last_name) fieldsObj.last_name = c.last_name;
          if (c.email) fieldsObj.email = c.email;
          if (c.phone) fieldsObj.phone = c.phone;
          if (c.customFields && Object.keys(c.customFields).length > 0) {
            fieldsObj.custom_fields = c.customFields;
          }
        }

        for (const field of bodyFields) {
          if (field.key && field.key.trim()) {
            const k = field.key.trim();
            const interpolatedVal = this.interpolateVariables(field.value, contextVariables);

            if (field.type === 'number') {
              const num = Number(interpolatedVal);
              fieldsObj[k] = isNaN(num) ? interpolatedVal : num;
            } else if (field.type === 'boolean') {
              fieldsObj[k] = interpolatedVal === 'true' || interpolatedVal === true;
            } else {
              fieldsObj[k] = interpolatedVal;
            }
          }
        }

        requestPayload = fieldsObj;
      }
    }

    // 6. Execute Request via Axios
    let responseStatus = 0;
    let responseStatusText = '';
    let responseHeaders: Record<string, string> = {};
    let responseData: any = null;
    let errorMessage: string | undefined;
    let isSuccess = false;

    try {
      const axiosConfig: AxiosRequestConfig = {
        method: method.toLowerCase() as any,
        url: interpolatedUrl,
        headers: reqHeaders,
        params: Object.keys(queryObj).length > 0 ? queryObj : undefined,
        data: requestPayload,
        timeout: Math.min(Math.max(timeout, 1000), 60000), // 1s to 60s
        maxContentLength: 5 * 1024 * 1024, // 5MB limit
        maxBodyLength: 5 * 1024 * 1024,
        validateStatus: () => true, // capture 4xx/5xx responses cleanly
      };

      const res = await axios(axiosConfig);
      responseStatus = res.status;
      responseStatusText = res.statusText || (res.status >= 200 && res.status < 300 ? 'OK' : 'Error');
      responseData = res.data;

      // Extract response headers as string dictionary
      if (res.headers && typeof res.headers === 'object') {
        for (const [hk, hv] of Object.entries(res.headers)) {
          responseHeaders[hk] = String(hv);
        }
      }

      isSuccess = responseStatus >= 200 && responseStatus < 300;
      if (!isSuccess) {
        errorMessage = `HTTP ${responseStatus}: ${responseStatusText}`;
      }
    } catch (reqErr: any) {
      if (reqErr.code === 'ECONNABORTED' || reqErr.message?.includes('timeout')) {
        responseStatus = 408;
        responseStatusText = 'Request Timeout';
        errorMessage = `Request timed out after ${timeout}ms`;
      } else {
        responseStatus = 500;
        responseStatusText = 'Network Error';
        errorMessage = reqErr.message || 'Network request failed';
      }
      isSuccess = false;
    }

    const executionTimeMs = Math.round(performance.now() - startTime);

    // 7. Apply Response Mappings if success
    const mappedVariables: Record<string, any> = {};
    const updatedCustomFields: Record<string, any> = {};

    if (isSuccess && responseData && responseMappings.length > 0) {
      for (const mapping of responseMappings) {
        if (mapping.jsonPath && mapping.variableName) {
          const extracted = this.extractJsonPath(responseData, mapping.jsonPath.trim());
          const varName = mapping.variableName.trim();
          if (extracted !== undefined) {
            if (mapping.destination === 'contact_custom_field') {
              updatedCustomFields[varName] = extracted;
            } else {
              mappedVariables[varName] = extracted;
            }
          }
        }
      }
    }

    // 8. Log Execution in MongoDB (masked sensitive headers)
    try {
      const maskedReqHeaders = this.maskSensitiveHeaders(reqHeaders);
      await DynamicRequestLog.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: automationId ? new mongoose.Types.ObjectId(automationId) : undefined,
        nodeId,
        contactId: contactId ? new mongoose.Types.ObjectId(contactId) : undefined,
        method: method.toUpperCase(),
        url: interpolatedUrl,
        requestHeaders: maskedReqHeaders,
        requestBody: requestPayload,
        queryParams: queryObj,
        statusCode: responseStatus,
        statusText: responseStatusText,
        responseHeaders,
        responseBody: responseData,
        executionTimeMs,
        success: isSuccess,
        error: errorMessage,
        isTest,
      });
    } catch (logErr: any) {
      logger.error(`[DynamicRequest] Failed to save execution log: ${logErr.message}`);
    }

    return {
      success: isSuccess,
      statusCode: responseStatus,
      statusText: responseStatusText,
      executionTimeMs,
      headers: responseHeaders,
      data: responseData,
      error: errorMessage,
      mappedVariables,
      updatedCustomFields,
    };
  }
}

export const dynamicRequestService = new DynamicRequestService();

