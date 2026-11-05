import { z } from 'zod';

export const createInstagramAccountSchema = z.object({
  accountName: z.string().min(2, 'Account name must be at least 2 characters'),
  username: z.string().min(1, 'Instagram username is required').toLowerCase(),
  instagramAccountId: z.string().min(1, 'Instagram Business Account ID is required'),
  accessToken: z.string().min(10, 'Valid Meta access token is required'),
  facebookPageId: z.string().optional(),
  authenticationMethod: z.enum(['manual_token', 'oauth_facebook', 'oauth_instagram', 'custom_app']).default('manual_token'),
  webhookVerifyToken: z.string().optional(),
  metaAppId: z.string().optional(),
  metaAppSecret: z.string().optional(),
  isDefault: z.boolean().optional().default(false),
});

export const updateInstagramAccountSchema = z.object({
  accountName: z.string().min(2).optional(),
  accessToken: z.string().min(10).optional(),
  facebookPageId: z.string().optional(),
  isDefault: z.boolean().optional(),
  webhookVerifyToken: z.string().optional(),
});

