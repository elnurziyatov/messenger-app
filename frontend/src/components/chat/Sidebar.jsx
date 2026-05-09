import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Settings, Edit, MessageSquare, Archive,
  Users, Bell, BellOff, BookmarkIcon, ChevronDown,
  Plus, Filter, Moon
} from 'lucide-react';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import Avatar from '../ui/Avatar';
import {
  getChatDisplayInfo, formatChatTime, getMessagePreview,
  getInitials, getAvatarColor, debounce
} from '../../utils/helpers';
import { usersAPI, chatsAPI } from '../../services/api';
import toast from 'react-hot-toast';

const FOLDERS = [
  { id: 'all', label: 'All', icon: '💬' },
  { id: 'personal', label: 'Personal', icon: '👤' },
  { id: 'groups', label: 'Groups', icon: '👥' },
  { id: 'archived', label: 'Archived', icon: '📦' },
];

const Sidebar = ({ onOpenSettings, onOpenProfile }) => {
  const { user } = useAuthStore();
  const {
    chats, activeChat, fetchChats, setActiveChat, addChat,
    searchQuery, setSearchQuery, activeFolder, setActiveFolder, loadingChats,
  } = useChatStore();

  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [newChatResults, setNewChatResults] = useState([]);

  useEffect(() => { fetchChats(); }, []);

  // Debounced search
  const doSearch = useCallback(debounce(async (q) => {
    if (!q.trim()) { setSearchResults([]); setIsSearching(false); return; }
    try {
      const { data } = await usersAPI.search(q);
      setSearchResults(data.data.users || []);
    } catch {}
    setIsSearching(false);
  }, 400), []);

  useEffect(() => {
    if (searchQuery) { setIsSearching(true); doSearch(searchQuery); }
    else { setSearchResults([]); setIsSearching(false); }
  }, [searchQuery]);

  // New chat search
  const doNewChatSearch = useCallback(debounce(async (q) => {
    if (!q.trim()) { setNewChatResults([]); return; }
    try {
      const { data } = await usersAPI.search(q);
      setNewChatResults(data.data.users || []);
    } catch {}
  }, 300), []);

  useEffect(() => { doNewChatSearch(newChatSearch); }, [newChatSearch]);

  const openChat = async (userId) => {
    try {
      const { data } = await chatsAPI.createPrivateChat(userId);
      addChat(data.data.chat);
      setActiveChat(data.data.chat);
      setShowNewChat(false);
      setSearchQuery('');
    } catch (error) {
      toast.error('Failed to open chat.');
    }
  };

  // Filter chats by folder
  const filteredChats = chats.filter(chat => {
    if (activeFolder === 'archived') {
      const p = chat.participants?.find(p => p.user?._id === user?._id || p.user === user?._id);
      return p?.isArchived;
    }
    const p = chat.participants?.find(p => p.user?._id === user?._id || p.user === user?._id);
    if (p?.isArchived) return false;

    if (activeFolder === 'personal') return chat.type === 'private' || chat.type === 'saved';
    if (activeFolder === 'groups') return chat.type === 'group' || chat.type === 'channel';
    return true;
  });

  const displayChats = searchQuery ? [] : filteredChats;

  return (
    <div className="flex flex-col h-full bg-[#16161f] border-r border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <button onClick={onOpenProfile} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Avatar
            src={user?.avatar?.url}
            name={user?.publicName}
            color={user?.profileColor}
            size="sm"
          />
          <div className="hidden lg:block text-left">
            <p className="text-sm font-semibold text-white leading-tight">{user?.publicName}</p>
            <p className="text-xs text-gray-500">@{user?.username}</p>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowNewChat(true)}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-white hover:bg-white/8 transition-all"
            title="New message"
          >
            <Edit size={18} />
          </button>
          <button
            onClick={onOpenSettings}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-white hover:bg-white/8 transition-all"
            title="Settings"
          >
            <Settings size={18} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="w-full bg-white/6 border border-transparent rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:bg-white/8 focus:border-blue-500/30 transition-all"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
              ×
            </button>
          )}
        </div>
      </div>

      {/* Folder tabs */}
      <div className="flex gap-1 px-3 pb-2 overflow-x-auto scrollbar-none">
        {FOLDERS.map(folder => (
          <button
            key={folder.id}
            onClick={() => setActiveFolder(folder.id)}
            className={`flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg transition-all ${
              activeFolder === folder.id
                ? 'bg-blue-600/25 text-blue-400 border border-blue-600/30'
                : 'text-gray-500 hover:text-gray-300 hover:bg-white/6'
            }`}
          >
            {folder.icon} {folder.label}
          </button>
        ))}
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto">
        {/* Search results */}
        {searchQuery && (
          <div>
            <p className="text-xs text-gray-500 px-4 py-2 font-medium">Users</p>
            {isSearching ? (
              <div className="px-4 py-3 text-sm text-gray-500 animate-pulse">Searching...</div>
            ) : searchResults.length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-500">No users found</div>
            ) : searchResults.map(u => (
              <UserSearchItem key={u._id} user={u} onStart={() => openChat(u._id)} />
            ))}
          </div>
        )}

        {/* Chat list */}
        {!searchQuery && (
          <>
            {loadingChats ? (
              <ChatSkeletons />
            ) : displayChats.length === 0 ? (
              <EmptyChatList folder={activeFolder} onNewChat={() => setShowNewChat(true)} />
            ) : (
              displayChats.map(chat => (
                <ChatListItem
                  key={chat._id}
                  chat={chat}
                  currentUserId={user?._id}
                  isActive={activeChat?._id === chat._id}
                  onClick={() => setActiveChat(chat)}
                />
              ))
            )}
          </>
        )}
      </div>

      {/* New chat modal */}
      <AnimatePresence>
        {showNewChat && (
          <NewChatModal
            search={newChatSearch}
            onSearchChange={setNewChatSearch}
            results={newChatResults}
            onSelect={openChat}
            onClose={() => { setShowNewChat(false); setNewChatSearch(''); setNewChatResults([]); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const ChatListItem = ({ chat, currentUserId, isActive, onClick }) => {
  const info = getChatDisplayInfo(chat, currentUserId);
  const participant = chat.participants?.find(p => {
    const pId = p.user?._id || p.user;
    return pId === currentUserId || pId?.toString() === currentUserId?.toString();
  });
  const isPinned = participant?.isPinned;
  const isMuted = participant?.isMuted;
  const unread = chat.unreadCount || 0;

  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-3 mx-1 rounded-xl cursor-pointer transition-all duration-150 select-none group ${
        isActive ? 'bg-blue-600/20 border border-blue-600/20' : 'hover:bg-white/5'
      }`}
    >
      <div className="relative flex-shrink-0">
        <Avatar
          src={info.avatar}
          name={info.name}
          color={info.color}
          size="md"
          isOnline={info.isOnline}
          isSaved={info.isSaved}
        />
        {isPinned && (
          <span className="absolute -top-1 -right-1 text-[10px]">📌</span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-sm text-white truncate">{info.name}</span>
            {info.emojiStatus && <span className="text-sm flex-shrink-0">{info.emojiStatus}</span>}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
            {isMuted && <BellOff size={12} className="text-gray-600" />}
            <span className="text-xs text-gray-500">
              {formatChatTime(chat.lastActivity || chat.updatedAt)}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500 truncate flex-1">
            {getMessagePreview(chat.lastMessage, currentUserId) || (
              <span className="italic">No messages yet</span>
            )}
          </p>
          {unread > 0 && !isMuted && (
            <span className="ml-2 flex-shrink-0 min-w-[20px] h-5 bg-blue-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
          {unread > 0 && isMuted && (
            <span className="ml-2 flex-shrink-0 w-2 h-2 bg-gray-600 rounded-full" />
          )}
        </div>
      </div>
    </div>
  );
};

const UserSearchItem = ({ user, onStart }) => (
  <div
    onClick={onStart}
    className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-white/5 transition-colors"
  >
    <Avatar src={user.avatar?.url} name={user.publicName} color={user.profileColor} size="sm" isOnline={user.isOnline} />
    <div>
      <p className="text-sm font-medium text-white">{user.publicName}</p>
      <p className="text-xs text-gray-500">@{user.username}</p>
    </div>
  </div>
);

const NewChatModal = ({ search, onSearchChange, results, onSelect, onClose }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="absolute inset-0 bg-[#0e0e17]/95 backdrop-blur-sm z-50 flex flex-col"
  >
    <div className="flex items-center gap-3 p-4 border-b border-white/8">
      <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
        <ChevronDown size={20} />
      </button>
      <div className="relative flex-1">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          autoFocus
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search users..."
          className="w-full bg-white/8 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/50"
        />
      </div>
    </div>
    <div className="flex-1 overflow-y-auto py-2">
      {results.length === 0 && search && (
        <p className="text-center text-gray-500 text-sm mt-8">No users found</p>
      )}
      {results.length === 0 && !search && (
        <div className="text-center mt-12">
          <Users size={40} className="mx-auto text-gray-700 mb-3" />
          <p className="text-gray-500 text-sm">Search for someone to chat with</p>
        </div>
      )}
      {results.map(u => (
        <UserSearchItem key={u._id} user={u} onStart={() => onSelect(u._id)} />
      ))}
    </div>
  </motion.div>
);

const ChatSkeletons = () => (
  <div className="space-y-1 px-2 pt-2">
    {[...Array(8)].map((_, i) => (
      <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
        <div className="w-11 h-11 rounded-full skeleton flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 skeleton rounded w-3/5" />
          <div className="h-3 skeleton rounded w-4/5" />
        </div>
      </div>
    ))}
  </div>
);

const EmptyChatList = ({ folder, onNewChat }) => (
  <div className="text-center mt-16 px-6">
    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
      <MessageSquare size={28} className="text-gray-600" />
    </div>
    <p className="text-gray-400 font-medium mb-1">
      {folder === 'archived' ? 'No archived chats' : 'No chats yet'}
    </p>
    <p className="text-gray-600 text-sm mb-6">
      {folder === 'archived' ? 'Archived chats will appear here' : 'Start a new conversation!'}
    </p>
    {folder !== 'archived' && (
      <button onClick={onNewChat} className="btn-primary px-6 py-2.5 text-sm">
        <Plus size={16} className="inline mr-1" /> New Message
      </button>
    )}
  </div>
);

export default Sidebar;
