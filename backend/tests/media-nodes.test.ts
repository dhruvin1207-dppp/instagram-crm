import { describe, it, expect, afterEach, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { mediaStorageService } from '../src/services/media-storage.service.js';
import { delaySchedulerService } from '../src/services/delay-scheduler.service.js';

describe('PDF, Audio, Video Storage & Delay Node Tests', () => {
  const createdFiles: { type: string; key: string }[] = [];

  afterAll(() => {
    delaySchedulerService.stop();
  });

  afterEach(() => {
    for (const item of createdFiles) {
      try {
        const fullPath = path.join(process.cwd(), 'uploads', item.type, item.key);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      } catch {
        // ignore
      }
    }
  });

  describe('Media Storage Service', () => {
    it('should validate and save a base64 PDF document', async () => {
      // Minimal valid base64 PDF "%PDF-1.4 ... %%EOF"
      const dummyPdfContent = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF').toString('base64');
      const base64Data = `data:application/pdf;base64,${dummyPdfContent}`;

      const res = await mediaStorageService.uploadBase64Media(
        'pdf',
        base64Data,
        'sample-catalog.pdf',
        'http://localhost:5000'
      );

      expect(res).toBeDefined();
      expect(res.url).toContain('/uploads/pdf/');
      expect(res.fileName).toBe('sample-catalog.pdf');
      expect(res.mimeType).toBe('application/pdf');
      expect(res.size).toBeGreaterThan(0);

      createdFiles.push({ type: 'pdf', key: res.storageKey });

      const onDisk = path.join(process.cwd(), 'uploads', 'pdf', res.storageKey);
      expect(fs.existsSync(onDisk)).toBe(true);
    });

    it('should reject file exceeding 25 MB max limit', async () => {
      const mockOver25MB = 'data:application/pdf;base64,' + 'A'.repeat(35 * 1024 * 1024);

      await expect(
        mediaStorageService.uploadBase64Media('pdf', mockOver25MB, 'huge.pdf', 'http://localhost:5000')
      ).rejects.toThrow(/exceeds/);
    });

    it('should reject invalid media type or extension mismatch', async () => {
      const dummyContent = Buffer.from('hello world').toString('base64');
      const base64Data = `data:text/plain;base64,${dummyContent}`;

      await expect(
        mediaStorageService.uploadBase64Media('pdf', base64Data, 'test.txt', 'http://localhost:5000')
      ).rejects.toThrow(/Unsupported format/);
    });

    it('should validate and save audio files', async () => {
      const dummyAudio = Buffer.from('ID3...dummy mp3 audio bytes...').toString('base64');
      const base64Data = `data:audio/mpeg;base64,${dummyAudio}`;

      const res = await mediaStorageService.uploadBase64Media(
        'audio',
        base64Data,
        'voice_note.mp3',
        'http://localhost:5000'
      );

      expect(res).toBeDefined();
      expect(res.url).toContain('/uploads/audio/');
      expect(res.fileName).toBe('voice_note.mp3');
      createdFiles.push({ type: 'audio', key: res.storageKey });
    });

    it('should validate and save video files', async () => {
      const dummyVideo = Buffer.from('....ftypmp42....dummy mp4 video bytes...').toString('base64');
      const base64Data = `data:video/mp4;base64,${dummyVideo}`;

      const res = await mediaStorageService.uploadBase64Media(
        'video',
        base64Data,
        'promo_video.mp4',
        'http://localhost:5000'
      );

      expect(res).toBeDefined();
      expect(res.url).toContain('/uploads/video/');
      expect(res.fileName).toBe('promo_video.mp4');
      createdFiles.push({ type: 'video', key: res.storageKey });
    });
  });

  describe('Delay Scheduler Service', () => {
    it('should be initialized and active', () => {
      expect(delaySchedulerService).toBeDefined();
    });
  });
});
