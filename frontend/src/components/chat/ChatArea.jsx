import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Phone, Video, Search, MoreVertical, ArrowDown, Info,
  ChevronLeft, Users, BellOff, Trash2, Archive, Pin
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import Avatar from '../ui/Avatar';
import {
  getChatDisplayInfo, formatLastSeen, getMessagePreview
} from '../../utils/helpers';
import {
  getSocket, startTyping, stopTyping, startRecording,
  stopRecording, markSeen, reactToMessage, deleteMessage as socketDelete
} from '../../services/socket';
import { chatsAPI } from '../../services/api';
import toast from 'react-hot-toast';

const DateDivider = ({ date }) => {
  const d = new Date(date);
  const label = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'MMMM d, yyyy');
  return (
    <div className="flex items-center gap-3 my-4 px-4">
      <div className="flex-1 h-px bg-white/8" />
      <span className="text-xs text-gray-500 bg-[#0e0e17] px-3 py-1 rounded-full border border-white/8">{label}</span>
      <div className="flex-1 h-px bg-white/8" />
    </div>
  );
};

const TypingIndicator = ({ names }) => (
  <div className="flex items-end gap-2 px-4 pb-2 animate-fade-in">
    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
      <span className="text-xs">💬</span>
    </div>
    <div className="bg-[#1e1e2e] border border-white/5 rounded-2xl rounded-bl-sm px-4 py-3">
      <div className="flex items-center gap-1.5">
        {[0, 1, 2].map(i => (
          <div key={i} className={`w-1.5 h-1.5 bg-gray-400 rounded-full typing-dot`} style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
    <span className="text-xs text-gray-600 mb-2">{names.join(', ')} {names.length === 1 ? 'is' : 'are'} typing...</span>
  </div>
);

const ChatArea = ({ onBack, onOpenProfile }) => {
  const { user } = useAuthStore();
  const {
    activeChat, messages, fetchMessages, addMessage, updateMessage, removeMessage,
    typingUsers, recordingUsers, setRightPanel, rightPanel, updateChatUnread
  } = useChatStore();

  const [replyTo, setReplyTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const lastScrollHeight = useRef(0);

  const chatId = activeChat?._id;
  const chatMessages = messages[chatId] || [];
  const info = getChatDisplayInfo(activeChat, user?._id);
  const typingUsersList = typingUsers[chatId] || [];
  const recordingUsersList = recordingUsers[chatId] || [];
  const isTyping = typingUsersList.length > 0;
  const isRecording = recordingUsersList.length > 0;

  // Initial load
  useEffect(() => {
    if (!chatId) return;
    setReplyTo(null);
    setEditingMessage(null);
    setHasMore(true);

    const load = async () => {
      const result = await fetchMessages(chatId);
      setHasMore(result?.hasMore || false);
      setTimeout(() => scrollToBottom(), 100);
    };
    load();
  }, [chatId]);

  // Mark as seen when chat opens
  useEffect(() => {
    if (!chatId || !chatMessages.length) return;
    const unreadIds = chatMessages
      .filter(m => m.sender?._id !== user?._id && m.sender !== user?._id && m.status !== 'seen')
      .map(m => m._id);
    if (unreadIds.length) {
      markSeen(chatId, unreadIds);
      updateChatUnread(chatId, false);
    }
  }, [chatId, chatMessages.length]);

  // Scroll to bottom on new messages
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 200;
    if (isNearBottom) scrollToBottom();
  }, [chatMessages.length]);

  // Scroll handler
  const onScroll = useCallback(async (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
    setShowScrollBtn(!isNearBottom);

    // Load more messages when near top
    if (scrollTop < 100 && hasMore && !loadingMore) {
      setLoadingMore(true);
      lastScrollHeight.current = scrollHeight;
      const oldest = chatMessages[0];
      if (oldest) {
        const result = await fetchMessages(chatId, oldest.createdAt);
        setHasMore(result?.hasMore || false);
        // Restore scroll position
        setTimeout(() => {
          const container = messagesContainerRef.current;
          if (container) container.scrollTop = container.scrollHeight - lastScrollHeight.current;
        }, 50);
      }
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, chatMessages, chatId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Send message handler
  const handleSend = async (msgData) => {
    if (!chatId) return;
    const socket = getSocket();

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      chat: chatId,
      sender: { _id: user._id, publicName: user.publicName, avatar: user.avatar, profileColor: user.profileColor },
      status: 'sending',
      createdAt: new Date().toISOString(),
      replyTo: replyTo || undefined,
      ...msgData,
    };

    addMessage(optimistic);
    setReplyTo(null);
    scrollToBottom();

    try {
      if (!socket?.connected) {
        // REST fallback
        const { data } = await chatsAPI.sendMessage?.(chatId, msgData) || {};
        if (data?.data?.message) updateMessage(chatId, tempId, { ...data.data.message, _id: tempId });
        return;
      }

      socket.emit('message:send', {
        chatId,
        replyToId: replyTo?._id,
        ...msgData,
      }, (response) => {
        if (response?.success) {
          updateMessage(chatId, tempId, { ...response.message, _id: tempId, status: 'sent' });
        } else {
          updateMessage(chatId, tempId, { status: 'failed' });
          toast.error('Failed to send message.');
        }
      });
    } catch (error) {
      updateMessage(chatId, tempId, { status: 'failed' });
      toast.error('Failed to send message.');
    }
  };

  const handleDelete = (messageId, forEveryone) => {
    socketDelete(messageId, forEveryone);
    if (forEveryone) removeMessage(chatId, messageId);
    else updateMessage(chatId, messageId, { deletedFor: [user._id] });
  };

  const handleReact = (messageId, emoji) => {
    reactToMessage(messageId, emoji);
  };

  // Group consecutive messages from same sender
  const groupedMessages = chatMessages.reduce((groups, msg, i) => {
    const prev = chatMessages[i - 1];
    const prevDate = prev ? new Date(prev.createdAt) : null;
    const curDate = new Date(msg.createdAt);
    const showDateDivider = !prevDate ||
      prevDate.toDateString() !== curDate.toDateString();
    const sameSender = prev && (prev.sender?._id || prev.sender) === (msg.sender?._id || msg.sender);
    const timeDiff = prev ? (curDate - new Date(prev.createdAt)) < 5 * 60 * 1000 : false;
    const isGrouped = sameSender && timeDiff && !showDateDivider;

    groups.push({ msg, showDateDivider, isGrouped, showAvatar: !isGrouped });
    return groups;
  }, []);

  if (!activeChat) {
    return <EmptyState />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-[#16161f] flex-shrink-0">
        {/* Back button (mobile) */}
        <button
          onClick={onBack}
          className="lg:hidden text-gray-400 hover:text-white p-1 -ml-1"
        >
          <ChevronLeft size={24} />
        </button>

        {/* Chat info */}
        <div
          className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => onOpenProfile?.() || setRightPanel(rightPanel === 'profile' ? null : 'profile')}
        >
          <Avatar
            src={info.avatar}
            name={info.name}
            color={info.color}
            size="sm"
            isOnline={info.isOnline}
            isSaved={info.isSaved}
          />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-white truncate leading-tight">
              {info.name}
              {info.emojiStatus && <span className="ml-1.5">{info.emojiStatus}</span>}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {isRecording ? '🎤 recording...' :
               isTyping ? '✍️ typing...' :
               info.isGroup ? `${info.memberCount || activeChat.memberCount || 0} members` :
               formatLastSeen(info.lastSeen, info.isOnline)}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-white hover:bg-white/8 transition-all">
            <Phone size={18} />
          </button>
          <button className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-white hover:bg-white/8 transition-all">
            <Video size={18} />
          </button>
          <button
            onClick={() => setRightPanel(rightPanel === 'profile' ? null : 'profile')}
            className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all ${
              rightPanel === 'profile' ? 'text-blue-400 bg-blue-500/20' : 'text-gray-400 hover:text-white hover:bg-white/8'
            }`}
          >
            <Info size={18} />
          </button>
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={messagesContainerRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto py-2"
        style={{ background: 'linear-gradient(180deg, #0e0e17 0%, #0e0e17 100%)' }}
      >
        {/* Load more spinner */}
        {loadingMore && (
          <div className="flex justify-center py-4">
            <div className="w-5 h-5 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          </div>
        )}

        {/* Messages */}
        {groupedMessages.map(({ msg, showDateDivider, isGrouped, showAvatar }) => (
          <React.Fragment key={msg._id}>
            {showDateDivider && <DateDivider date={msg.createdAt} />}
            <MessageBubble
              message={msg}
              isMine={(msg.sender?._id || msg.sender) === user?._id}
              showAvatar={showAvatar}
              isGrouped={isGrouped}
              onReply={setReplyTo}
              onEdit={setEditingMessage}
              onDelete={handleDelete}
              onReact={handleReact}
              onForward={() => toast('Forward coming soon')}
            />
          </React.Fragment>
        ))}

        {/* Typing indicator */}
        {isTyping && <TypingIndicator names={typingUsersList.map(id => id)} />}

        <div ref={messagesEndRef} />
      </div>

      {/* Scroll to bottom */}
      <AnimatePresence>
        {showScrollBtn && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={scrollToBottom}
            className="absolute right-6 bottom-24 w-10 h-10 bg-[#1e1e2e] border border-white/10 rounded-full flex items-center justify-center text-gray-300 shadow-glass hover:bg-[#252535] transition-colors z-20"
          >
            <ArrowDown size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Input */}
      <div className="flex-shrink-0">
        <MessageInput
          onSend={handleSend}
          onTyping={() => startTyping(chatId)}
          onStopTyping={() => stopTyping(chatId)}
          onRecording={() => startRecording(chatId)}
          onStopRecording={() => stopRecording(chatId)}
          replyTo={replyTo}
          onClearReply={() => setReplyTo(null)}
        />
      </div>
    </div>
  );
};

const EmptyState = () => (
  <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
    <div className="relative w-24 h-24 mb-6">
      <div className="absolute inset-0 bg-blue-600/20 rounded-full animate-pulse" />
      <div className="relative w-full h-full bg-blue-600/10 rounded-full flex items-center justify-center">
        <span className="text-4xl">💬</span>
      </div>
    </div>
    <h3 className="text-xl font-semibold text-white mb-2">Select a chat</h3>
    <p className="text-gray-500 text-sm max-w-xs">
      Choose a conversation from the sidebar or start a new one
    </p>
  </div>
);

export default ChatArea;
