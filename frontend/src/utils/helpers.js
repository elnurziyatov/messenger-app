import { formatDistanceToNow, format, isToday, isYesterday, isThisWeek } from 'date-fns';

// Format message timestamp
export const formatMessageTime = (date) => {
  if (!date) return '';
  return format(new Date(date), 'HH:mm');
};

// Format chat list timestamp
export const formatChatTime = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (isToday(d)) return format(d, 'HH:mm');
  if (isYesterday(d)) return 'Yesterday';
  if (isThisWeek(d)) return format(d, 'EEE');
  return format(d, 'dd/MM/yy');
};

// Format last seen
export const formatLastSeen = (date, isOnline) => {
  if (isOnline) return 'online';
  if (!date) return 'last seen recently';
  const d = new Date(date);
  if (isToday(d)) return `last seen today at ${format(d, 'HH:mm')}`;
  if (isYesterday(d)) return `last seen yesterday at ${format(d, 'HH:mm')}`;
  return `last seen ${format(d, 'MMM d')} at ${format(d, 'HH:mm')}`;
};

// Get initials from name
export const getInitials = (name) => {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

// Generate color from string
export const getAvatarColor = (str) => {
  if (!str) return '#3b82f6';
  const colors = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b',
    '#10b981', '#14b8a6', '#f97316', '#06b6d4',
    '#6366f1', '#84cc16', '#ef4444', '#a855f7',
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};

// Get chat display name & avatar
export const getChatDisplayInfo = (chat, currentUserId) => {
  if (!chat) return { name: '', avatar: null, color: '#3b82f6' };

  if (chat.type === 'private') {
    const other = chat.participants?.find(p => p.user?._id !== currentUserId)?.user;
    return {
      name: other?.publicName || 'Unknown',
      avatar: other?.avatar?.url,
      color: other?.profileColor || getAvatarColor(other?.publicName),
      username: other?.username,
      isOnline: other?.isOnline,
      lastSeen: other?.lastSeen,
      userId: other?._id,
      emojiStatus: other?.emojiStatus,
    };
  }

  if (chat.type === 'saved') {
    return { name: 'Saved Messages', avatar: null, color: '#3b82f6', isSaved: true };
  }

  return {
    name: chat.name || 'Group',
    avatar: chat.avatar?.url,
    color: getAvatarColor(chat.name),
    isGroup: true,
    memberCount: chat.memberCount,
  };
};

// Format file size
export const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
};

// Format duration (seconds)
export const formatDuration = (seconds) => {
  if (!seconds) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// Get message preview text
export const getMessagePreview = (message, currentUserId) => {
  if (!message) return '';
  if (message.deletedForEveryone) return '🗑 Message deleted';
  
  const isMe = message.sender?._id === currentUserId || message.sender === currentUserId;
  const prefix = isMe ? 'You: ' : '';

  switch (message.type) {
    case 'text': return prefix + (message.content || '');
    case 'image': return prefix + '📷 Photo';
    case 'video': return prefix + '🎥 Video';
    case 'audio': return prefix + '🎵 Audio';
    case 'voice': return prefix + '🎤 Voice message';
    case 'file': return prefix + `📎 ${message.media?.fileName || 'File'}`;
    case 'sticker': return prefix + '😊 Sticker';
    case 'gif': return prefix + 'GIF';
    default: return prefix + (message.content || '');
  }
};

// Debounce
export const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

// Clamp text
export const clamp = (text, maxLen) => {
  if (!text || text.length <= maxLen) return text;
  return text.slice(0, maxLen) + '…';
};

// Check if message is image-only
export const isImageMessage = (msg) => msg?.type === 'image' && !msg?.content;

// Get file icon
export const getFileIcon = (mimeType) => {
  if (!mimeType) return '📎';
  if (mimeType.startsWith('image/')) return '🖼';
  if (mimeType.startsWith('video/')) return '🎥';
  if (mimeType.startsWith('audio/')) return '🎵';
  if (mimeType.includes('pdf')) return '📄';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
  if (mimeType.includes('zip') || mimeType.includes('archive')) return '🗜';
  return '📎';
};
