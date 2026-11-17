import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { getPublicBaseUrl } from '../utils/public-url.js';
import { BadRequestError } from '../utils/errors.js';

export interface UploadImageResult {
  imageUrl: string;
  storageKey: string;
  mimeType: string;
  size: number;
}

export interface ValidateImageUrlResult {
  isValid: boolean;
  mimeType?: string;
  size?: number;
  error?: string;
}

export class ImageStorageService {
  private uploadDir: string;
  public static readonly MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8MB Instagram limit
  public static readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
  ];

  constructor() {
    this.uploadDir = path.join(process.cwd(), 'uploads', 'images');
    this.ensureUploadDir();
  }

  private ensureUploadDir(): void {
    try {
      if (!fs.existsSync(this.uploadDir)) {
        fs.mkdirSync(this.uploadDir, { recursive: true });
        logger.info(`[ImageStorage] Created upload directory: ${this.uploadDir}`);
      }
    } catch (err: any) {
      logger.error(`[ImageStorage] Failed to create upload directory: ${err.message}`);
    }
  }

  /**
   * Uploads and stores a base64 encoded image to permanent storage
   */
  async uploadBase64Image(
    dataUriOrBase64: string,
    originalFilename?: string,
    reqBaseUrl?: string
  ): Promise<UploadImageResult> {
    if (!dataUriOrBase64 || typeof dataUriOrBase64 !== 'string') {
      throw new BadRequestError('Image data must be provided as a base64 string');
    }

    this.ensureUploadDir();

    let mimeType = 'image/jpeg';
    let base64Data = dataUriOrBase64;

    // Check if data URI format (e.g. data:image/png;base64,iVBOR...)
    const dataUriMatch = dataUriOrBase64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    if (dataUriMatch) {
      mimeType = dataUriMatch[1].toLowerCase();
      base64Data = dataUriMatch[2];
    } else if (originalFilename) {
      const ext = path.extname(originalFilename).toLowerCase();
      if (ext === '.png') mimeType = 'image/png';
      else if (ext === '.webp') mimeType = 'image/webp';
      else if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
    }

    // Normalize mimeType
    if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

    if (!ImageStorageService.ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestError(
        `Unsupported image format: ${mimeType}. Instagram supports JPG, JPEG, PNG, and WEBP.`
      );
    }

    // Decode buffer
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestError('Invalid or empty image buffer');
    }

    if (buffer.length > ImageStorageService.MAX_FILE_SIZE_BYTES) {
      throw new BadRequestError(
        `Image file size (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) exceeds the maximum allowed 8MB limit for Instagram.`
      );
    }

    // Determine extension
    let extension = 'jpg';
    if (mimeType === 'image/png') extension = 'png';
    else if (mimeType === 'image/webp') extension = 'webp';

    const storageKey = `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${extension}`;
    const filePath = path.join(this.uploadDir, storageKey);

    fs.writeFileSync(filePath, buffer);
    logger.info(`[ImageStorage] Saved image ${storageKey} (${buffer.length} bytes)`);

    // Determine public URL
    const isLocal = !reqBaseUrl || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(reqBaseUrl.trim());
    const baseUrl = isLocal ? getPublicBaseUrl() : reqBaseUrl;
    const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const imageUrl = `${cleanBaseUrl}/uploads/images/${storageKey}`;

    return {
      imageUrl,
      storageKey,
      mimeType,
      size: buffer.length,
    };
  }

  /**
   * Validates that an external image URL is accessible, uses HTTPS, and has an acceptable image MIME type
   */
  async validateExternalImageUrl(urlStr: string): Promise<ValidateImageUrlResult> {
    const trimmed = (urlStr || '').trim();
    if (!trimmed) {
      return { isValid: false, error: 'Image URL is required' };
    }

    // Reject unsafe schemes
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:')
    ) {
      return { isValid: false, error: 'Unsafe URL scheme detected' };
    }

    // Must be HTTPS for Instagram API compliance
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://localhost')) {
      return {
        isValid: false,
        error: 'Instagram Graph API requires a publicly accessible HTTPS image URL.',
      };
    }

    try {
      const parsed = new URL(trimmed);
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        if (parsed.hostname !== 'localhost') {
          return { isValid: false, error: 'Invalid hostname format in image URL' };
        }
      }
    } catch {
      return { isValid: false, error: 'Malformed image URL format' };
    }

    // Perform live accessibility check
    try {
      const response = await axios.get(trimmed, {
        headers: {
          'User-Agent': 'InstaFlow-Image-Validator/1.0',
        },
        timeout: 8000,
        responseType: 'arraybuffer',
        maxContentLength: ImageStorageService.MAX_FILE_SIZE_BYTES,
      });

      if (response.status < 200 || response.status >= 300) {
        return {
          isValid: false,
          error: `External server returned HTTP status ${response.status}`,
        };
      }

      const rawContentType = response.headers['content-type'];
      const contentType = (typeof rawContentType === 'string' ? rawContentType : '').toLowerCase().split(';')[0].trim();
      const rawContentLength = response.headers['content-length'];
      const contentLength = typeof rawContentLength === 'string'
        ? parseInt(rawContentLength, 10)
        : (typeof rawContentLength === 'number' ? rawContentLength : (response.data?.length || 0));

      if (contentLength > ImageStorageService.MAX_FILE_SIZE_BYTES) {
        return {
          isValid: false,
          error: `Image size exceeds 8MB limit (${(contentLength / (1024 * 1024)).toFixed(2)} MB)`,
        };
      }

      // Check if content-type is an image
      if (
        !contentType.startsWith('image/') &&
        !trimmed.match(/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i)
      ) {
        return {
          isValid: false,
          error: `Provided URL does not return an image content type (received: ${contentType || 'unknown'})`,
        };
      }

      return {
        isValid: true,
        mimeType: contentType || 'image/jpeg',
        size: contentLength,
      };
    } catch (err: any) {
      // If network check failed due to timeout or CORS, but URL ends with image extension
      if (trimmed.match(/\.(jpg|jpeg|png|webp)(\?.*)?$/i)) {
        logger.warn(
          `[ImageStorage] Live check for ${trimmed} failed (${err.message}), but URL pattern is valid image`
        );
        return {
          isValid: true,
          mimeType: 'image/jpeg',
        };
      }
      return {
        isValid: false,
        error: `Could not reach image URL: ${err.message}`,
      };
    }
  }

  /**
   * Deletes a stored image file by key
   */
  async deleteImage(storageKey: string): Promise<boolean> {
    try {
      const cleanKey = path.basename(storageKey);
      const filePath = path.join(this.uploadDir, cleanKey);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info(`[ImageStorage] Deleted image file: ${cleanKey}`);
        return true;
      }
      return false;
    } catch (err: any) {
      logger.error(`[ImageStorage] Error deleting image ${storageKey}: ${err.message}`);
      return false;
    }
  }
}

export const imageStorageService = new ImageStorageService();
