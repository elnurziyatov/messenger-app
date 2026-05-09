import { create } from 'zustand';
import { chatsAPI } from '../services/api';

const useChatStore = create((set, get) => ({
  chats: [],
  activeChat: null,
  messages: {}, // { chatId: [messages] }
  loadingChats: false,
  loadingMessages: false,
  typingUsers: {}, // { chatId: [userId, ...] }
  recordingUsers: {}, // { chatId: [userId] }
  onlineUsers: new Set(),
  searchQuery: '',
  activeFolder: 'all', // all, personal, groups, archived
  rightPanel: null, // null | 'profile' | 'media'

  // ── Chats ─────────────────────────────────────────────────────────
  fetchChats: async () => {
    set({ loadingChats: true });
    try {
      const { data } = await chatsAPI.getChats();
      set({ chats: data.data.chats, loadingChats: false });
    } catch (error) {
      console.error('Fetch chats error:', error);
      set({ loadingChats: false });
    }
  },

  setActiveChat: (chat) => {
    set({ activeChat: chat, rightPanel: null });
  },

  updateChatLastMessage: (chatId, message) => {
    set(state => ({
      chats: state.chats.map(c =>
        c._id === chatId
          ? { ...c, lastMessage: message, lastActivity: new Date() }
          : c
      ).sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity)),
    }));
  },

  addChat: (chat) => {
    set(state => {
      const exists = state.chats.find(c => c._id === chat._id);
      if (exists) return state;
      return { chats: [chat, ...state.chats] };
    });
  },

  updateChatUnread: (chatId, increment = true) => {
    set(state => ({
      chats: state.chats.map(c =>
        c._id === chatId
          ? { ...c, unreadCount: increment ? (c.unreadCount || 0) + 1 : 0 }
          : c
      ),
    }));
  },

  // ── Messages ──────────────────────────────────────────────────────
  fetchMessages: async (chatId, before = null) => {
    set({ loadingMessages: true });
    try {
      const { data } = await chatsAPI.getMessages(chatId, { limit: 50, before });
      set(state => ({
        messages: {
          ...state.messages,
          [chatId]: before
            ? [...(data.data.messages || []), ...(state.messages[chatId] || [])]
            : data.data.messages || [],
        },
        loadingMessages: false,
      }));
      return data.data;
    } catch (error) {
      console.error('Fetch messages error:', error);
      set({ loadingMessages: false });
      return { messages: [], hasMore: false };
    }
  },

  addMessage: (message) => {
    const chatId = message.chat?._id || message.chat;
    set(state => ({
      messages: {
        ...state.messages,
        [chatId]: [...(state.messages[chatId] || []), message],
      },
    }));
    get().updateChatLastMessage(chatId, message);
  },

  updateMessage: (chatId, messageId, updates) => {
    set(state => ({
      messages: {
        ...state.messages,
        [chatId]: (state.messages[chatId] || []).map(m =>
          m._id === messageId ? { ...m, ...updates } : m
        ),
      },
    }));
  },

  removeMessage: (chatId, messageId) => {
    set(state => ({
      messages: {
        ...state.messages,
        [chatId]: (state.messages[chatId] || []).map(m =>
          m._id === messageId ? { ...m, deletedForEveryone: true, content: '' } : m
        ),
      },
    }));
  },

  // ── Typing ────────────────────────────────────────────────────────
  setTyping: (chatId, userId, isTyping) => {
    set(state => {
      const users = new Set(state.typingUsers[chatId] || []);
      isTyping ? users.add(userId) : users.delete(userId);
      return { typingUsers: { ...state.typingUsers, [chatId]: [...users] } };
    });
  },

  setRecording: (chatId, userId, isRecording) => {
    set(state => {
      const users = new Set(state.recordingUsers[chatId] || []);
      isRecording ? users.add(userId) : users.delete(userId);
      return { recordingUsers: { ...state.recordingUsers, [chatId]: [...users] } };
    });
  },

  // ── Online Users ──────────────────────────────────────────────────
  setUserOnline: (userId) => {
    set(state => {
      const onlineUsers = new Set(state.onlineUsers);
      onlineUsers.add(userId);
      return { onlineUsers };
    });
  },

  setUserOffline: (userId, lastSeen) => {
    set(state => {
      const onlineUsers = new Set(state.onlineUsers);
      onlineUsers.delete(userId);
      return { onlineUsers };
    });
  },

  // ── UI ─────────────────────────────────────────────────────────────
  setSearchQuery: (query) => set({ searchQuery: query }),
  setActiveFolder: (folder) => set({ activeFolder: folder }),
  setRightPanel: (panel) => set({ rightPanel: panel }),
}));

export default useChatStore;
