import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || '';

let socket = null;

export const initSocket = (token) => {
  if (socket?.connected) socket.disconnect();

  socket = io(SOCKET_URL, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.on('connect', () => console.log('🔌 Socket connected:', socket.id));
  socket.on('disconnect', (reason) => console.log('🔌 Socket disconnected:', reason));
  socket.on('connect_error', (err) => console.error('Socket error:', err.message));

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const joinChat = (chatId) => socket?.emit('chat:join', { chatId });

export const sendMessage = (data, callback) => {
  return new Promise((resolve, reject) => {
    socket?.emit('message:send', data, (response) => {
      if (response?.success) resolve(response);
      else reject(new Error(response?.message || 'Failed to send'));
    });
    callback && socket?.emit('message:send', data, callback);
  });
};

export const startTyping = (chatId) => socket?.emit('typing:start', { chatId });
export const stopTyping = (chatId) => socket?.emit('typing:stop', { chatId });
export const startRecording = (chatId) => socket?.emit('recording:start', { chatId });
export const stopRecording = (chatId) => socket?.emit('recording:stop', { chatId });
export const markSeen = (chatId, messageIds) => socket?.emit('messages:seen', { chatId, messageIds });
export const editMessage = (messageId, content) => socket?.emit('message:edit', { messageId, content });
export const deleteMessage = (messageId, deleteForEveryone) => socket?.emit('message:delete', { messageId, deleteForEveryone });
export const reactToMessage = (messageId, emoji) => socket?.emit('message:react', { messageId, emoji });
