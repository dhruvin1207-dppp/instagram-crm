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
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';
import customFieldRoutes from './modules/custom-fields/custom-field.routes.js';
import adsResponseRoutes from './modules/instagram-ads/ads-response.routes.js';
import botFieldRoutes from './modules/bot-fields/bot-field.routes.js';
import tagRoutes from './modules/contacts/tag.routes.js';
import googleSheetsRoutes from './modules/google-sheets/google-sheets.routes.js';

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
    allowedHeaders: ['Content-Type', 'Authorization', 'x-workspace-id', 'x-hub-signature-256'],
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

// Global Error Handler
app.use(errorHandler);

