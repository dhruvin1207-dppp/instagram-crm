import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
let currentWorkspaceId: string | null = null;
let currentConversationId: string | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io('/', {
      path: '/socket.io',
      withCredentials: true,
      autoConnect: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      if (currentWorkspaceId) {
        socket?.emit('join:workspace', currentWorkspaceId);
      }
      if (currentConversationId) {
        socket?.emit('join:conversation', currentConversationId);
      }
    });
  }
  return socket;
}

export function joinWorkspaceRoom(workspaceId: string) {
  currentWorkspaceId = workspaceId;
  const s = getSocket();
  if (workspaceId) {
    s.emit('join:workspace', workspaceId);
  }
}

export function leaveWorkspaceRoom(workspaceId: string) {
  if (currentWorkspaceId === workspaceId) {
    currentWorkspaceId = null;
  }
  const s = getSocket();
  if (workspaceId) {
    s.emit('leave:workspace', workspaceId);
  }
}

export function joinConversationRoom(conversationId: string) {
  currentConversationId = conversationId;
  const s = getSocket();
  if (conversationId) {
    s.emit('join:conversation', conversationId);
  }
}

export function leaveConversationRoom(conversationId: string) {
  if (currentConversationId === conversationId) {
    currentConversationId = null;
  }
  const s = getSocket();
  if (conversationId) {
    s.emit('leave:conversation', conversationId);
  }
}

