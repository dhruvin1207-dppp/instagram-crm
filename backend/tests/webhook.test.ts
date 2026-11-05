import { describe, it, expect } from 'vitest';
import { WebhookService } from '../src/modules/webhooks/webhook.service.js';
import { env } from '../src/config/env.js';
import { computeHmacSha256 } from '../src/utils/crypto.js';

describe('Meta Webhook Integration & Verification', () => {
  const service = new WebhookService();

  it('should return challenge on valid GET verification handshake', () => {
    const mode = 'subscribe';
    const verifyToken = env.WEBHOOK_VERIFY_TOKEN;
    const challenge = '1158201244';

    const result = service.verifyWebhook(mode, verifyToken, challenge);
    expect(result).toBe(challenge);
  });

  it('should throw ForbiddenError on invalid GET verify token', () => {
    const mode = 'subscribe';
    const verifyToken = 'wrong_invalid_token';
    const challenge = '1158201244';

    expect(() => service.verifyWebhook(mode, verifyToken, challenge)).toThrow();
  });

  it('should validate valid X-Hub-Signature-256 header using configured App Secret', () => {
    const rawBody = JSON.stringify({
      object: 'instagram',
      entry: [{ id: '17841405309211999', time: 1700000000 }],
    });

    // Compute legitimate Meta signature using configured app secret
    const appSecret = env.META_APP_SECRET || 'test_secret';
    (env as any).META_APP_SECRET = appSecret;

    const signatureHex = computeHmacSha256(rawBody, appSecret);
    const signatureHeader = `sha256=${signatureHex}`;

    const isValid = service.verifySignature(signatureHeader, rawBody);
    expect(isValid).toBe(true);
  });

  it('should reject tampered or forged webhook payload', () => {
    const rawBody = JSON.stringify({ object: 'instagram' });
    const forgedHeader = 'sha256=abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

    const isValid = service.verifySignature(forgedHeader, rawBody);
    expect(isValid).toBe(false);
  });
});

