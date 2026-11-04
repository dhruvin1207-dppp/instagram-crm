import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dynamicRequestService } from '../src/services/dynamic-request.service.js';

describe('DynamicRequestService - Security & Validation', () => {
  it('should reject URLs with non-HTTPS protocol', async () => {
    const res1 = await dynamicRequestService.validateUrlSecurity('http://example.com/api');
    expect(res1.isValid).toBe(false);
    expect(res1.error).toContain('Only HTTPS URLs are allowed');

    const res2 = await dynamicRequestService.validateUrlSecurity('ftp://example.com/api');
    expect(res2.isValid).toBe(false);
  });

  it('should block localhost and private loopback addresses (SSRF Protection)', async () => {
    const targets = [
      'https://localhost/api',
      'https://127.0.0.1:8080/api',
      'https://0.0.0.0:3000/api',
      'https://169.254.169.254/latest/meta-data/',
      'https://metadata.google.internal/computeMetadata/v1/',
    ];

    for (const target of targets) {
      const res = await dynamicRequestService.validateUrlSecurity(target);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('SSRF');
    }
  });

  it('should detect private IPv4 and IPv6 addresses', () => {
    expect(dynamicRequestService.isPrivateOrLoopbackIp('127.0.0.1')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('10.0.5.1')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('172.16.0.1')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('172.31.255.255')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('192.168.1.1')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('169.254.169.254')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('::1')).toBe(true);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('fc00::1')).toBe(true);

    // Public IPs should not be considered private
    expect(dynamicRequestService.isPrivateOrLoopbackIp('8.8.8.8')).toBe(false);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('1.1.1.1')).toBe(false);
    expect(dynamicRequestService.isPrivateOrLoopbackIp('172.32.0.1')).toBe(false);
  });

  it('should accept valid HTTPS public URLs', async () => {
    const res = await dynamicRequestService.validateUrlSecurity('https://api.github.com/users');
    expect(res.isValid).toBe(true);
    expect(res.parsedUrl?.hostname).toBe('api.github.com');
  });
});

describe('DynamicRequestService - Variable Interpolation', () => {
  it('should interpolate contact and custom variables in strings and objects', () => {
    const context = {
      contact: {
        first_name: 'Alex',
        username: 'alex_99',
        instagram_id: 'igsid_123',
      },
      order_id: 'ord_987',
    };

    const templateString = 'https://example.com/api?user={{contact.username}}&order={{order_id}}';
    const interpolatedString = dynamicRequestService.interpolateVariables(templateString, context);
    expect(interpolatedString).toBe('https://example.com/api?user=alex_99&order=ord_987');

    const templateObj = {
      recipient: '{{contact.first_name}}',
      id: '{{contact.instagram_id}}',
      meta: {
        order: '{{order_id}}',
      },
    };
    const interpolatedObj = dynamicRequestService.interpolateVariables(templateObj, context);
    expect(interpolatedObj).toEqual({
      recipient: 'Alex',
      id: 'igsid_123',
      meta: {
        order: 'ord_987',
      },
    });
  });
});

describe('DynamicRequestService - JSON Path Extraction & Header Masking', () => {
  it('should extract values using dot notation and array index paths', () => {
    const responsePayload = {
      status: 'active',
      data: {
        customer_id: 4567,
        profile: {
          display_name: 'Sarah Connor',
        },
        tags: ['lead', 'vip'],
        orders: [
          { id: 'ord_1', total: 100 },
          { id: 'ord_2', total: 250 },
        ],
      },
    };

    expect(dynamicRequestService.extractJsonPath(responsePayload, 'status')).toBe('active');
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'data.customer_id')).toBe(4567);
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'data.profile.display_name')).toBe('Sarah Connor');
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'data.tags[1]')).toBe('vip');
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'data.orders[0].id')).toBe('ord_1');
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'data.orders[1].total')).toBe(250);
    expect(dynamicRequestService.extractJsonPath(responsePayload, 'non.existent.path')).toBeUndefined();
  });

  it('should mask sensitive authorization and token headers', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer secret_token_12345',
      'X-API-KEY': 'super_secret_key',
      'User-Agent': 'InstaFlow CRM',
    };

    const masked = dynamicRequestService.maskSensitiveHeaders(headers);
    expect(masked['Content-Type']).toBe('application/json');
    expect(masked['Authorization']).toBe('••••••••••••');
    expect(masked['X-API-KEY']).toBe('••••••••••••');
    expect(masked['User-Agent']).toBe('InstaFlow CRM');
  });
});

