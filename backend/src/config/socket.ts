import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let io: Server | null = null;

function toPlainObject(data: any): any {
  if (!data) return data;
  if (typeof data.toObject === 'function') {
    return data.toObject();
  }
  if (typeof data.toJSON === 'function') {
    return data.toJSON();
  }
  if (Array.isArray(data)) {
    return data.map(toPlainObject);
  }
  if (typeof data === 'object') {
    const res: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      res[k] = toPlainObject(v);
    }
    return res;
  }
  return data;
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: {
      origin: [env.FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket: Socket) => {
    logger.debug(`Socket client connected: ${socket.id}`);

    // Join workspace room for multi-tenant isolation
    socket.on('join:workspace', (workspaceId: string) => {
      if (workspaceId) {
        socket.join(`workspace:${workspaceId}`);
        logger.debug(`Socket ${socket.id} joined workspace:${workspaceId}`);
      }
    });

    // Leave workspace room
    socket.on('leave:workspace', (workspaceId: string) => {
      if (workspaceId) {
        socket.leave(`workspace:${workspaceId}`);
      }
    });

    // Join conversation room for active live chat view
    socket.on('join:conversation', (conversationId: string) => {
      if (conversationId) {
        socket.join(`conversation:${conversationId}`);
        logger.debug(`Socket ${socket.id} joined conversation:${conversationId}`);
      }
    });

    socket.on('leave:conversation', (conversationId: string) => {
      if (conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.IO is not initialized yet');
  }
  return io;
}

export const socketService = {
  emitToWorkspace: (workspaceId: string, event: string, payload: any) => {
    if (!io) return;
    const plain = toPlainObject(payload);
    io.to(`workspace:${workspaceId}`).emit(event, plain);
    // Broadcast fallback for seamless reconnection
    io.emit(event, { ...plain, workspaceId });
  },

  emitToConversation: (conversationId: string, event: string, payload: any) => {
    if (!io) return;
    const plain = toPlainObject(payload);
    io.to(`conversation:${conversationId}`).emit(event, plain);
    // Broadcast fallback so active client gets it immediately even if room join was delayed
    io.emit(event, { ...plain, conversationId });
  },

  emitToUser: (userId: string, event: string, payload: any) => {
    if (!io) return;
    const plain = toPlainObject(payload);
    io.to(`user:${userId}`).emit(event, plain);
  },
};
