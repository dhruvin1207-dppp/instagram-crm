import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { imageStorageService, ImageStorageService } from '../src/services/image-storage.service.js';
import { MetaApiService } from '../src/services/meta-api.service.js';

describe('Instagram Image Node - Storage & API Functionality', () => {
  const createdFiles: string[] = [];

  afterEach(() => {
    // Clean up any test images created
    for (const file of createdFiles) {
      try {
        const fullPath = path.join(process.cwd(), 'uploads', 'images', file);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      } catch {
        // ignore
      }
    }
  });

  describe('Image Format & Size Validation', () => {
    // 1x1 transparent PNG base64
    const validPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    // 1x1 black JPG base64
    const validJpgBase64 =
      'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    it('should successfully store a valid PNG image and return public URL', async () => {
      const result = await imageStorageService.uploadBase64Image(
        validPngBase64,
        'test-image.png',
        'http://localhost:5000'
      );

      expect(result).toBeDefined();
      expect(result.imageUrl).toContain('/uploads/images/');
      expect(result.mimeType).toBe('image/png');
      expect(result.storageKey).toMatch(/\.png$/);
      expect(result.size).toBeGreaterThan(0);

      createdFiles.push(result.storageKey);

      // Verify file exists on disk
      const filePath = path.join(process.cwd(), 'uploads', 'images', result.storageKey);
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should successfully store a valid JPG image', async () => {
      const result = await imageStorageService.uploadBase64Image(
        validJpgBase64,
        'photo.jpg',
        'https://app.instaflow.io'
      );

      expect(result.imageUrl).toContain('https://app.instaflow.io/uploads/images/');
      expect(result.mimeType).toBe('image/jpeg');
      expect(result.storageKey).toMatch(/\.jpg$/);

      createdFiles.push(result.storageKey);
    });

    it('should reject unsupported formats such as GIF, SVG, or text files', async () => {
      const gifData = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      await expect(
        imageStorageService.uploadBase64Image(gifData, 'animation.gif')
      ).rejects.toThrow(/Unsupported image format/);

      const svgData = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==';
      await expect(
        imageStorageService.uploadBase64Image(svgData, 'vector.svg')
      ).rejects.toThrow(/Unsupported image format/);
    });

    it('should reject files exceeding the 8MB limit for Instagram Graph API', async () => {
      // Create mock buffer larger than 8MB
      const oversizedBuffer = Buffer.alloc(8 * 1024 * 1024 + 1024);
      const oversizedBase64 = `data:image/jpeg;base64,${oversizedBuffer.toString('base64')}`;

      await expect(
        imageStorageService.uploadBase64Image(oversizedBase64, 'large.jpg')
      ).rejects.toThrow(/exceeds the maximum allowed 8MB limit/);
    });
  });

  describe('External URL Validation', () => {
    it('should accept valid HTTPS image URLs', async () => {
      const res = await imageStorageService.validateExternalImageUrl(
        'https://images.unsplash.com/photo-1579783902614-a3fb3927b675.jpg'
      );
      // Since live network might be restricted in sandbox or image URL format check
      expect(res.isValid).toBe(true);
      expect(res.mimeType).toBe('image/jpeg');
    });

    it('should reject non-HTTPS URLs for Instagram API compatibility', async () => {
      const res = await imageStorageService.validateExternalImageUrl('http://insecure.example.com/pic.jpg');
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('HTTPS image URL');
    });

    it('should reject unsafe URL schemes', async () => {
      const res1 = await imageStorageService.validateExternalImageUrl('javascript:alert(1)');
      expect(res1.isValid).toBe(false);

      const res2 = await imageStorageService.validateExternalImageUrl('data:text/html,<script></script>');
      expect(res2.isValid).toBe(false);
    });

    it('should reject empty or malformed URLs', async () => {
      const res = await imageStorageService.validateExternalImageUrl('');
      expect(res.isValid).toBe(false);
    });
  });

  describe('Instagram Graph API Image Payload Structure', () => {
    it('should build the exact compliant Instagram attachment payload', async () => {
      const metaService = new MetaApiService('mock_test_token');
      // Mock axios post on the client
      let capturedUrl = '';
      let capturedPayload: any = null;

      (metaService as any).client = {
        post: async (url: string, payload: any) => {
          capturedUrl = url;
          capturedPayload = payload;
          return { data: { recipient_id: payload.recipient.id, message_id: 'mid_test_123' } };
        },
      };

      const result = await metaService.sendImageMessage(
        '17841400000000001',
        'igsid_998877',
        'https://example.com/uploads/images/sample.jpg'
      );

      expect(capturedUrl).toBe('/17841400000000001/messages');
      expect(capturedPayload).toEqual({
        recipient: {
          id: 'igsid_998877',
        },
        message: {
          attachment: {
            type: 'image',
            payload: {
              url: 'https://example.com/uploads/images/sample.jpg',
            },
          },
        },
      });
      expect(result.message_id).toBe('mid_test_123');
    });
  });
});

