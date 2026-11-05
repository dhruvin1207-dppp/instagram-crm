import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, maskToken, computeHmacSha256 } from '../src/utils/crypto.js';

describe('Cryptographic Utilities (AES-256-GCM & Credential Protection)', () => {
  it('should encrypt and decrypt sensitive Instagram access tokens accurately', () => {
    const rawMetaToken = 'EAABwbK1234fakeinstagramaccesstokenLongString_9876543210';
    const encrypted = encrypt(rawMetaToken);

    expect(encrypted).toBeDefined();
    expect(encrypted).not.toEqual(rawMetaToken);
    expect(encrypted.split(':')).toHaveLength(3); // iv:authTag:ciphertext

    const decrypted = decrypt(encrypted);
    expect(decrypted).toEqual(rawMetaToken);
  });

  it('should fail decryption if encrypted payload is tampered with', () => {
    const raw = 'secret_token_123';
    const encrypted = encrypt(raw);
    const parts = encrypted.split(':');
    // Tamper with ciphertext
    const tampered = `${parts[0]}:${parts[1]}:${parts[2].slice(0, -4)}XXXX`;

    expect(() => decrypt(tampered)).toThrow();
  });

  it('should safely mask credentials for UI display without exposing full token', () => {
    const token = 'EAAG1234567890abcdef1234567890';
    const masked = maskToken(token);

    expect(masked).toContain('••••');
    expect(masked.startsWith('EAAG')).toBe(true);
    expect(masked.endsWith('7890')).toBe(true);
    expect(masked).not.toContain('1234567890abcdef');
  });

  it('should accurately compute HMAC-SHA256 signatures for Meta Webhooks', () => {
    const payload = JSON.stringify({ object: 'instagram', entry: [{ id: '123' }] });
    const secret = 'my_meta_app_secret_key';

    const sig = computeHmacSha256(payload, secret);
    expect(sig).toHaveLength(64); // 32-byte hex string
  });
});

