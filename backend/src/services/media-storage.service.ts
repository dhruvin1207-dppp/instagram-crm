import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { getPublicBaseUrl } from '../utils/public-url.js';
import { BadRequestError } from '../utils/errors.js';

export type MediaType = 'pdf' | 'audio' | 'video' | 'image';

export interface UploadMediaResult {
  fileUrl: string;
  url: string;
  storageKey: string;
  fileName: string;
  fileSize: number;
  size: number;
  mimeType: string;
  duration?: number;
  thumbnailUrl?: string;
}

export class MediaStorageService {
  private baseUploadDir: string;
  public static readonly MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB ManyChat/Instagram limit

  public static readonly ALLOWED_MIME_TYPES: Record<MediaType, string[]> = {
    pdf: ['application/pdf'],
    audio: [
      'audio/mpeg',
      'audio/mp3',
      'audio/mp4',
      'audio/m4a',
      'audio/x-m4a',
      'audio/wav',
      'audio/x-wav',
      'audio/wave',
      'audio/aac',
      'audio/x-aac',
      'audio/ogg',
    ],
    video: [
      'video/mp4',
      'video/quicktime', // .mov
      'video/webm',
      'video/x-msvideo',
      'video/3gpp',
    ],
    image: [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ],
  };

  constructor() {
    this.baseUploadDir = path.join(process.cwd(), 'uploads');
    this.ensureDirs();
  }

  private ensureDirs(): void {
    const dirs = ['pdf', 'audio', 'video', 'images', 'thumbnails'];
    for (const d of dirs) {
      const full = path.join(this.baseUploadDir, d);
      if (!fs.existsSync(full)) {
        try {
          fs.mkdirSync(full, { recursive: true });
          logger.info(`[MediaStorage] Created directory: ${full}`);
        } catch (err: any) {
          logger.error(`[MediaStorage] Failed to create directory ${full}: ${err.message}`);
        }
      }
    }
  }

  /**
   * Upload and persist base64-encoded media file (PDF, Audio, Video, Image)
   */
  async uploadBase64Media(
    mediaType: MediaType,
    dataUriOrBase64: string,
    originalFilename?: string,
    reqBaseUrl?: string,
    metadata?: { duration?: number; thumbnail?: string }
  ): Promise<UploadMediaResult> {
    if (!dataUriOrBase64 || typeof dataUriOrBase64 !== 'string') {
      throw new BadRequestError('Media data must be provided as a base64 string');
    }

    this.ensureDirs();

    let mimeType = '';
    let base64Data = dataUriOrBase64;

    // Parse Data URI if present using index search (fast, zero regex catastrophic backtracking)
    if (dataUriOrBase64.startsWith('data:')) {
      const commaIdx = dataUriOrBase64.indexOf(',');
      if (commaIdx !== -1) {
        const header = dataUriOrBase64.substring(0, commaIdx);
        base64Data = dataUriOrBase64.substring(commaIdx + 1);
        const mimeMatch = header.match(/^data:([^;]+)/);
        if (mimeMatch) {
          mimeType = mimeMatch[1].toLowerCase().trim();
        }
      }
    } else if (originalFilename) {
      const ext = path.extname(originalFilename).toLowerCase();
      if (ext === '.pdf') mimeType = 'application/pdf';
      else if (ext === '.mp3') mimeType = 'audio/mpeg';
      else if (ext === '.m4a') mimeType = 'audio/m4a';
      else if (ext === '.wav') mimeType = 'audio/wav';
      else if (ext === '.aac') mimeType = 'audio/aac';
      else if (ext === '.ogg') mimeType = 'audio/ogg';
      else if (ext === '.mp4') mimeType = 'video/mp4';
      else if (ext === '.mov') mimeType = 'video/quicktime';
      else if (ext === '.webm') mimeType = 'video/webm';
      else if (ext === '.png') mimeType = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
      else if (ext === '.webp') mimeType = 'image/webp';
    }

    // Default mimeType by mediaType if unknown
    if (!mimeType) {
      if (mediaType === 'pdf') mimeType = 'application/pdf';
      else if (mediaType === 'audio') mimeType = 'audio/mpeg';
      else if (mediaType === 'video') mimeType = 'video/mp4';
      else if (mediaType === 'image') mimeType = 'image/jpeg';
    }

    // Normalize
    if (mimeType === 'audio/mp3') mimeType = 'audio/mpeg';
    if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

    const allowedMimes = MediaStorageService.ALLOWED_MIME_TYPES[mediaType];
    if (!allowedMimes || !allowedMimes.includes(mimeType)) {
      throw new BadRequestError(
        `Unsupported format (${mimeType}) for ${mediaType.toUpperCase()} block. Allowed types: ${allowedMimes?.join(', ')}`
      );
    }

    // Fast check before memory allocation
    const approxBytes = (base64Data.length * 3) / 4;
    if (approxBytes > MediaStorageService.MAX_FILE_SIZE_BYTES + 1024 * 1024) {
      throw new BadRequestError(
        `File size exceeds maximum allowed 25 MB limit for Instagram.`
      );
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestError('Invalid or empty media buffer');
    }

    if (buffer.length > MediaStorageService.MAX_FILE_SIZE_BYTES) {
      const mb = (buffer.length / (1024 * 1024)).toFixed(2);
      throw new BadRequestError(
        `File size (${mb} MB) exceeds maximum allowed 25 MB limit for Instagram.`
      );
    }

    // Determine subfolder and extension
    let subfolder = 'pdf';
    let defaultExt = 'pdf';
    if (mediaType === 'audio') {
      subfolder = 'audio';
      defaultExt = mimeType.includes('m4a')
        ? 'm4a'
        : mimeType.includes('wav')
        ? 'wav'
        : mimeType.includes('aac')
        ? 'aac'
        : mimeType.includes('ogg')
        ? 'ogg'
        : 'mp3';
    } else if (mediaType === 'video') {
      subfolder = 'video';
      defaultExt = mimeType.includes('quicktime')
        ? 'mov'
        : mimeType.includes('webm')
        ? 'webm'
        : 'mp4';
    } else if (mediaType === 'image') {
      subfolder = 'images';
      defaultExt = mimeType.includes('png')
        ? 'png'
        : mimeType.includes('webp')
        ? 'webp'
        : 'jpg';
    }

    const extFromOriginal = originalFilename ? path.extname(originalFilename).replace('.', '') : defaultExt;
    const finalExt = extFromOriginal || defaultExt;
    const storageKey = `${mediaType}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${finalExt}`;
    const targetDir = path.join(this.baseUploadDir, subfolder);
    const targetPath = path.join(targetDir, storageKey);

    fs.writeFileSync(targetPath, buffer);
    logger.info(`[MediaStorage] Saved ${mediaType} file ${storageKey} (${buffer.length} bytes)`);

    // Handle video thumbnail if provided
    let thumbnailUrl: string | undefined = undefined;
    if (metadata?.thumbnail && metadata.thumbnail.startsWith('data:image')) {
      try {
        const thumbMatch = metadata.thumbnail.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
        if (thumbMatch) {
          const thumbBuffer = Buffer.from(thumbMatch[2], 'base64');
          const thumbKey = `thumb_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`;
          const thumbPath = path.join(this.baseUploadDir, 'thumbnails', thumbKey);
          fs.writeFileSync(thumbPath, thumbBuffer);
          const isLocal = !reqBaseUrl || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(reqBaseUrl.trim());
    const baseUrl = isLocal ? getPublicBaseUrl() : reqBaseUrl;
          const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
          thumbnailUrl = `${cleanBase}/uploads/thumbnails/${thumbKey}`;
        }
      } catch (thumbErr: any) {
        logger.warn(`[MediaStorage] Failed to save video thumbnail: ${thumbErr.message}`);
      }
    }

    const isLocal = !reqBaseUrl || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(reqBaseUrl.trim());
    const baseUrl = isLocal ? getPublicBaseUrl() : reqBaseUrl;
    const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const fileUrl = `${cleanBaseUrl}/uploads/${subfolder}/${storageKey}`;

    return {
      fileUrl,
      url: fileUrl,
      storageKey,
      fileName: originalFilename || storageKey,
      fileSize: buffer.length,
      size: buffer.length,
      mimeType,
      duration: metadata?.duration,
      thumbnailUrl,
    };
  }

  /**
   * Delete a stored media file by URL or storageKey
   */
  async deleteMediaFile(fileUrlOrKey: string): Promise<boolean> {
    if (!fileUrlOrKey) return false;
    try {
      const fileName = path.basename(fileUrlOrKey);
      const dirs = ['pdf', 'audio', 'video', 'images', 'thumbnails'];
      for (const d of dirs) {
        const full = path.join(this.baseUploadDir, d, fileName);
        if (fs.existsSync(full)) {
          fs.unlinkSync(full);
          logger.info(`[MediaStorage] Deleted file: ${full}`);
          return true;
        }
      }
    } catch (err: any) {
      logger.error(`[MediaStorage] Failed to delete file ${fileUrlOrKey}: ${err.message}`);
    }
    return false;
  }
}

export const mediaStorageService = new MediaStorageService();
