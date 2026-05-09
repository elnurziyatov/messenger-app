import React, { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Sidebar from '../components/chat/Sidebar';
import ChatArea from '../components/chat/ChatArea';
import ProfilePanel from '../components/chat/ProfilePanel';
import SettingsModal from '../components/modals/SettingsModal';
import useChatStore from '../store/chatStore';
import useAuthStore from '../store/authStore';
import { getSocket } from '../services/socket';

const MainLayout = () => {
  const { user } = useAuthStore();
  const {
    activeChat, setActiveChat, addMessage, updateMessage, removeMessage,
    setTyping, setRecording, setUserOnline, setUserOffline, rightPanel, setRightPanel,
    updateChatUnread, fetchChats
  } = useChatStore();

  const [showSettings, setShowSettings] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const isMobile = window.innerWidth < 1024;

  // On mobile, hide sidebar when chat is selected
  useEffect(() => {
    if (isMobile && activeChat) setShowSidebar(false);
  }, [activeChat]);

  // Socket event listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMessage = (data) => {
      const { message } = data;
      const chatId = message.chat?._id || message.chat;
      addMessage(message);

      // Increment unread if not in this chat
      if (activeChat?._id !== chatId) {
        updateChatUnread(chatId, true);
        // Browser notification
        if (Notification.permission === 'granted') {
          new Notification(message.sender?.publicName || 'New Message', {
            body: message.content || '📎 Media',
            icon: message.sender?.avatar?.url || '/favicon.ico',
          });
        }
      }
    };

    const onMessageEdited = ({ messageId, content, editedAt }) => {
      if (activeChat) updateMessage(activeChat._id, messageId, { content, isEdited: true, editedAt });
    };

    const onMessageDeleted = ({ messageId, deleteForEveryone }) => {
      if (activeChat) {
        if (deleteForEveryone) removeMessage(activeChat._id, messageId);
        else updateMessage(activeChat._id, messageId, { deletedFor: [user?._id] });
      }
    };

    const onMessageReacted = ({ messageId, reactions }) => {
      if (activeChat) updateMessage(activeChat._id, messageId, { reactions });
    };

    const onTypingStart = ({ chatId, userId }) => setTyping(chatId, userId, true);
    const onTypingStop = ({ chatId, userId }) => setTyping(chatId, userId, false);
    const onRecordingStart = ({ chatId, userId }) => setRecording(chatId, userId, true);
    const onRecordingStop = ({ chatId, userId }) => setRecording(chatId, userId, false);
    const onUserOnline = ({ userId }) => setUserOnline(userId);
    const onUserOffline = ({ userId, lastSeen }) => setUserOffline(userId, lastSeen);
    const onChatUnread = ({ chatId }) => { if (chatId !== activeChat?._id) updateChatUnread(chatId, true); };

    socket.on('message:new', onMessage);
    socket.on('message:edited', onMessageEdited);
    socket.on('message:deleted', onMessageDeleted);
    socket.on('message:reacted', onMessageReacted);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);
    socket.on('recording:start', onRecordingStart);
    socket.on('recording:stop', onRecordingStop);
    socket.on('user:online', onUserOnline);
    socket.on('user:offline', onUserOffline);
    socket.on('chat:unread', onChatUnread);

    return () => {
      socket.off('message:new', onMessage);
      socket.off('message:edited', onMessageEdited);
      socket.off('message:deleted', onMessageDeleted);
      socket.off('message:reacted', onMessageReacted);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
      socket.off('recording:start', onRecordingStart);
      socket.off('recording:stop', onRecordingStop);
      socket.off('user:online', onUserOnline);
      socket.off('user:offline', onUserOffline);
      socket.off('chat:unread', onChatUnread);
    };
  }, [activeChat?._id, user?._id]);

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const handleBack = () => {
    setActiveChat(null);
    setShowSidebar(true);
  };

  return (
    <div className="flex h-full bg-[#0e0e17] overflow-hidden">
      {/* Sidebar */}
      <div className={`
        flex-shrink-0 h-full
        ${showSidebar ? 'flex' : 'hidden'}
        lg:flex
        w-full lg:w-80 xl:w-96
        relative
      `}>
        <div className="w-full">
          <Sidebar
            onOpenSettings={() => setShowSettings(true)}
            onOpenProfile={() => setRightPanel('profile')}
          />
        </div>
      </div>

      {/* Main chat area */}
      <div className={`
        flex-1 flex flex-col h-full min-w-0
        ${!showSidebar || !isMobile ? 'flex' : 'hidden lg:flex'}
        relative
      `}>
        <ChatArea
          onBack={handleBack}
          onOpenProfile={() => setRightPanel(rightPanel === 'profile' ? null : 'profile')}
        />
      </div>

      {/* Right panel */}
      <AnimatePresence>
        {rightPanel && activeChat && (
          <div className="hidden lg:block flex-shrink-0 w-72 xl:w-80 h-full">
            <ProfilePanel onClose={() => setRightPanel(null)} />
          </div>
        )}
      </AnimatePresence>

      {/* Settings modal */}
      <AnimatePresence>
        {showSettings && (
          <SettingsModal onClose={() => setShowSettings(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default MainLayout;
