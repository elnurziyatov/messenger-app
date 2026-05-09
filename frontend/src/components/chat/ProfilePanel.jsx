import React, { useState } from 'react';
import {
  X, Phone, Video, Bell, BellOff, Archive, Trash2, Ban,
  Image, FileText, Link2, ChevronRight, UserCheck, Copy
} from 'lucide-react';
import { motion } from 'framer-motion';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import Avatar from '../ui/Avatar';
import { getChatDisplayInfo, formatLastSeen, formatChatTime } from '../../utils/helpers';
import { chatsAPI } from '../../services/api';
import toast from 'react-hot-toast';

const ProfilePanel = ({ onClose }) => {
  const { activeChat, messages, setRightPanel } = useChatStore();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('media');

  if (!activeChat) return null;

  const info = getChatDisplayInfo(activeChat, user._id);
  const chatMessages = messages[activeChat._id] || [];

  const mediaMessages = chatMessages.filter(m => m.type === 'image' && !m.deletedForEveryone);
  const fileMessages = chatMessages.filter(m => m.type === 'file' && !m.deletedForEveryone);

  const handleMute = async () => {
    try {
      const p = activeChat.participants?.find(p => (p.user?._id || p.user) === user._id);
      await chatsAPI.muteChat(activeChat._id, !p?.isMuted);
      toast.success(p?.isMuted ? 'Chat unmuted' : 'Chat muted');
    } catch { toast.error('Failed'); }
  };

  const handleArchive = async () => {
    try {
      await chatsAPI.archiveChat(activeChat._id, true);
      toast.success('Chat archived');
    } catch { toast.error('Failed'); }
  };

  const copyUsername = () => {
    navigator.clipboard.writeText(`@${info.username || info.name}`);
    toast.success('Username copied!');
  };

  return (
    <motion.div
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col h-full bg-[#16161f] border-l border-white/5 overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 flex-shrink-0">
        <h3 className="font-semibold text-white">
          {info.isGroup ? 'Group Info' : 'Profile'}
        </h3>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/8 transition-all">
          <X size={18} />
        </button>
      </div>

      {/* Avatar & Name */}
      <div className="flex flex-col items-center py-8 px-4 text-center">
        <Avatar
          src={info.avatar}
          name={info.name}
          color={info.color}
          size="2xl"
          isOnline={info.isOnline}
          isSaved={info.isSaved}
        />
        <h2 className="text-xl font-bold text-white mt-4 mb-1">{info.name}</h2>
        {info.username && (
          <button onClick={copyUsername} className="flex items-center gap-1.5 text-blue-400 text-sm hover:text-blue-300 transition-colors">
            @{info.username}
            <Copy size={13} />
          </button>
        )}
        {!info.isGroup && (
          <p className="text-sm text-gray-500 mt-1">
            {formatLastSeen(info.lastSeen, info.isOnline)}
          </p>
        )}
        {info.isGroup && (
          <p className="text-sm text-gray-500 mt-1">{info.memberCount} members</p>
        )}
      </div>

      {/* Quick actions */}
      <div className="flex justify-center gap-8 px-4 pb-6 border-b border-white/5">
        {[
          { icon: Phone, label: 'Call', action: () => toast('Coming soon') },
          { icon: Video, label: 'Video', action: () => toast('Coming soon') },
          { icon: Bell, label: 'Mute', action: handleMute },
          { icon: Archive, label: 'Archive', action: handleArchive },
        ].map(({ icon: Icon, label, action }) => (
          <button key={label} onClick={action} className="flex flex-col items-center gap-1.5 group">
            <div className="w-11 h-11 rounded-2xl bg-white/6 border border-white/8 flex items-center justify-center group-hover:bg-blue-600/20 group-hover:border-blue-500/30 transition-all">
              <Icon size={18} className="text-gray-400 group-hover:text-blue-400 transition-colors" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-gray-300 transition-colors">{label}</span>
          </button>
        ))}
      </div>

      {/* Bio */}
      {activeChat.type !== 'saved' && (
        <div className="px-4 py-4 border-b border-white/5">
          {activeChat.type === 'private' ? (
            <>
              <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">About</p>
              <p className="text-sm text-gray-300">
                {info.bio || <span className="italic text-gray-600">No bio set</span>}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">Description</p>
              <p className="text-sm text-gray-300">
                {activeChat.description || <span className="italic text-gray-600">No description</span>}
              </p>
            </>
          )}
        </div>
      )}

      {/* Media tabs */}
      <div className="flex-1">
        <div className="flex border-b border-white/5">
          {['media', 'files'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'text-blue-400 border-b-2 border-blue-500'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab === 'media' ? `📷 Media (${mediaMessages.length})` : `📎 Files (${fileMessages.length})`}
            </button>
          ))}
        </div>

        {activeTab === 'media' && (
          <div className="grid grid-cols-3 gap-0.5 p-1">
            {mediaMessages.length === 0 ? (
              <div className="col-span-3 py-12 text-center">
                <Image size={32} className="mx-auto text-gray-700 mb-2" />
                <p className="text-gray-600 text-sm">No media yet</p>
              </div>
            ) : mediaMessages.map(msg => (
              <div key={msg._id} className="aspect-square overflow-hidden rounded-lg cursor-pointer hover:opacity-90 transition-opacity" onClick={() => window.open(msg.media?.url, '_blank')}>
                <img src={msg.media?.url} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {activeTab === 'files' && (
          <div className="space-y-1 p-2">
            {fileMessages.length === 0 ? (
              <div className="py-12 text-center">
                <FileText size={32} className="mx-auto text-gray-700 mb-2" />
                <p className="text-gray-600 text-sm">No files yet</p>
              </div>
            ) : fileMessages.map(msg => (
              <a key={msg._id} href={msg.media?.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors">
                <div className="w-9 h-9 rounded-xl bg-blue-600/20 flex items-center justify-center flex-shrink-0">
                  <FileText size={16} className="text-blue-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white truncate">{msg.media?.fileName}</p>
                  <p className="text-xs text-gray-500">{formatChatTime(msg.createdAt)}</p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Danger zone */}
      <div className="border-t border-white/5 p-3 space-y-1">
        {activeChat.type === 'private' && (
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors text-sm">
            <Ban size={16} />
            Block User
          </button>
        )}
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors text-sm">
          <Trash2 size={16} />
          {activeChat.type === 'group' ? 'Leave Group' : 'Delete Chat'}
        </button>
      </div>
    </motion.div>
  );
};

export default ProfilePanel;
