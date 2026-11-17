import axios from 'axios';
import { env } from '../config/env.js';
import { logger } from './logger.js';

let cachedNgrokUrl: string | null = null;
let lastNgrokCheck = 0;

/**
 * Discovers any active ngrok public HTTPS tunnel on localhost:4040.
 * Caches for 30 seconds to avoid repetitive HTTP calls.
 */
export async function getNgrokTunnelUrl(): Promise<string | null> {
  const now = Date.now();
  if (cachedNgrokUrl && now - lastNgrokCheck < 30000) {
    return cachedNgrokUrl;
  }
  try {
    const res = await axios.get('http://127.0.0.1:4040/api/tunnels', { timeout: 1500 });
    const tunnels = res.data?.tunnels || [];
    const httpsTunnel = tunnels.find((t: any) => t.proto === 'https' && t.public_url) || tunnels[0];
    if (httpsTunnel?.public_url) {
      cachedNgrokUrl = httpsTunnel.public_url.replace(/\/+$/, '');
      lastNgrokCheck = now;
      logger.debug(`[PublicUrl] Detected active ngrok tunnel: ${cachedNgrokUrl}`);
      return cachedNgrokUrl;
    }
  } catch {
    // ngrok not running on 4040, ignore
  }
  return null;
}

// Proactively check for ngrok tunnel on module load
getNgrokTunnelUrl().catch(() => {});

/**
 * Returns the best public base URL (e.g. https://...ngrok-free.dev or production domain).
 * Never returns localhost / 127.0.0.1 if a public URL is available.
 */
export function getPublicBaseUrl(preferCachedNgrok = true): string {
  // If env.BACKEND_URL is set and is a public URL (starts with https:// or is not localhost/127.0.0.1)
  if (env.BACKEND_URL && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(env.BACKEND_URL.trim())) {
    return env.BACKEND_URL.trim().replace(/\/+$/, '');
  }

  // If we have a cached ngrok URL
  if (preferCachedNgrok && cachedNgrokUrl) {
    return cachedNgrokUrl;
  }

  // Fallback to env.BACKEND_URL or default
  return (env.BACKEND_URL || 'http://localhost:5000').trim().replace(/\/+$/, '');
}

/**
 * Takes any media URL (relative, localhost:5000, 127.0.0.1:5000, or public)
 * and normalizes it to a publicly accessible HTTPS URL suitable for Meta Graph API.
 */
export function resolvePublicMediaUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  const publicBase = getPublicBaseUrl();

  // Case 1: Relative path starting with /uploads/
  if (trimmed.startsWith('/uploads/')) {
    return `${publicBase}${trimmed}`;
  }

  // Case 2: Localhost or 127.0.0.1 with /uploads/
  // Matches e.g. http://127.0.0.1:5000/uploads/images/abc.jpg or http://localhost:5000/uploads/...
  const localMatch = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/[^\s]+)$/i);
  if (localMatch) {
    const uploadPath = localMatch[1];
    return `${publicBase}${uploadPath}`;
  }

  // Case 3: Already an HTTPS URL
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Case 4: An HTTP URL that matches localhost but with /uploads/
  if (/^http:\/\//i.test(trimmed)) {
    const uploadIndex = trimmed.indexOf('/uploads/');
    if (uploadIndex !== -1 && /^http:\/\/(?:localhost|127\.0\.0\.1)/i.test(trimmed)) {
      return `${publicBase}${trimmed.substring(uploadIndex)}`;
    }
  }

  return trimmed;
}

