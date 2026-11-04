import { createServer } from 'http';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './config/socket.js';
import { logger } from './utils/logger.js';

const httpServer = createServer(app);

// Initialize Socket.IO
initSocket(httpServer);

async function startServer() {
  try {
    // Connect to MongoDB Atlas / local instance
    await connectDB();

    httpServer.listen(env.PORT, '0.0.0.0', () => {
      logger.info(`🚀 InstaFlow CRM Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
      logger.info(`📡 Backend URL: ${env.BACKEND_URL}`);
      logger.info(`🌐 Frontend URL: ${env.FRONTEND_URL}`);
      logger.info(`🔗 Webhook Callback URL: ${env.BACKEND_URL}/api/webhooks/instagram`);
    });
  } catch (error: any) {
    logger.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

// Graceful shutdown handling
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  httpServer.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Rejection at:', reason?.stack || reason);
});

startServer();

