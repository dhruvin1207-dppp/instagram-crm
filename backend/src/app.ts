import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';

// Route imports
import authRoutes from './modules/auth/auth.routes.js';
import workspaceRoutes from './modules/workspaces/workspace.routes.js';
import instagramAccountRoutes from './modules/instagram-accounts/instagram-account.routes.js';
import webhookRoutes from './modules/webhooks/webhook.routes.js';
import conversationRoutes from './modules/conversations/conversation.routes.js';
import contactRoutes from './modules/contacts/contact.routes.js';
import engagementRoutes from './modules/engagement/engagement.routes.js';
import automationRoutes from './modules/automation/automation.routes.js';
import basicAutomationRoutes from './modules/automation/basic-automation.routes.js';
import sequenceRoutes from './modules/sequences/sequence.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';
import customFieldRoutes from './modules/custom-fields/custom-field.routes.js';
import adsResponseRoutes from './modules/instagram-ads/ads-response.routes.js';
import botFieldRoutes from './modules/bot-fields/bot-field.routes.js';
import tagRoutes from './modules/contacts/tag.routes.js';
import googleSheetsRoutes from './modules/google-sheets/google-sheets.routes.js';
import externalRoutes from './modules/external/external.routes.js';
import { redisService } from './services/redis.service.js';

export const app = express();

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
  })
);

// CORS configuration
app.use(
  cors({
    origin: [env.FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-workspace-id',
      'x-hub-signature-256',
      'x-api-key',
      'X-Api-Key',
      'X-API-KEY',
    ],
  })
);

// Parse JSON with raw body capture for webhook signature verification
app.use(
  express.json({
    limit: '50mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

// Serve static uploads
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'InstaFlow CRM SaaS API',
  });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'InstaFlow CRM SaaS API',
    redis: redisService.getStatus(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/instagram-accounts', instagramAccountRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/instagram/contacts', contactRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/instagram/tags', tagRoutes);
app.use('/api/engagement', engagementRoutes);
app.use('/api/automations', automationRoutes);
app.use('/api/instagram/automations', automationRoutes);
app.use('/api/basic-automations', basicAutomationRoutes);
app.use('/api/instagram/basic-automations', basicAutomationRoutes);
app.use('/api/sequences', sequenceRoutes);
app.use('/api/instagram/sequences', sequenceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/custom-fields', customFieldRoutes);
app.use('/api/user-fields', customFieldRoutes);
app.use('/api/instagram/user-fields', customFieldRoutes);
app.use('/api/instagram/ads-responses', adsResponseRoutes);
app.use('/api/ads-responses', adsResponseRoutes);
app.use('/api/instagram/bot-fields', botFieldRoutes);
app.use('/api/bot-fields', botFieldRoutes);
app.use('/api/google-sheets', googleSheetsRoutes);
app.use('/api/instagram/google-sheets', googleSheetsRoutes);

// Third-Party External API Access (Secured by 64-hex x-api-key)
app.use('/api/external', externalRoutes);
app.use('/api/v1/customers', externalRoutes);
app.use('/api/v1/contacts', externalRoutes);
app.use('/api/v1', externalRoutes);

// Global Error Handler
app.use(errorHandler);

