import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, User, Bell, Lock, Palette, Info, LogOut, ChevronRight,
  Sun, Moon, Monitor, Check, Upload, Loader2
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import { usersAPI, uploadAPI } from '../../services/api';
import Avatar from '../ui/Avatar';
import toast from 'react-hot-toast';

const PROFILE_COLORS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#14b8a6', '#f97316', '#06b6d4',
  '#6366f1', '#84cc16', '#ef4444', '#a855f7',
];

const SettingsModal = ({ onClose }) => {
  const { user, updateUser, logout } = useAuthStore();
  const [section, setSection] = useState('main');
  const [saving, setSaving] = useState(false);
  const [editData, setEditData] = useState({
    publicName: user?.publicName || '',
    username: user?.username || '',
    bio: user?.bio || '',
    emojiStatus: user?.emojiStatus || '',
    profileColor: user?.profileColor || '#3b82f6',
    phone: user?.phone || '',
  });

  const saveProfile = async () => {
    setSaving(true);
    try {
      const { data } = await usersAPI.updateProfile(editData);
      updateUser(data.data.user);
      toast.success('Profile updated!');
      setSection('main');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile.');
    }
    setSaving(false);
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const { data } = await usersAPI.updateAvatar(formData);
      updateUser(data.data.user);
      toast.success('Avatar updated!');
    } catch { toast.error('Failed to update avatar.'); }
    setSaving(false);
  };

  const handleLogout = async () => {
    await logout();
    onClose();
  };

  const SECTIONS = [
    { id: 'profile', icon: User, label: 'Edit Profile', color: 'text-blue-400', bg: 'bg-blue-500/20' },
    { id: 'notifications', icon: Bell, label: 'Notifications', color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
    { id: 'privacy', icon: Lock, label: 'Privacy & Security', color: 'text-green-400', bg: 'bg-green-500/20' },
    { id: 'appearance', icon: Palette, label: 'Appearance', color: 'text-purple-400', bg: 'bg-purple-500/20' },
    { id: 'about', icon: Info, label: 'About', color: 'text-gray-400', bg: 'bg-gray-500/20' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="relative bg-[#16161f] border border-white/10 rounded-2xl shadow-glass w-full max-w-md overflow-hidden"
        style={{ maxHeight: '90vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            {section !== 'main' && (
              <button onClick={() => setSection('main')} className="text-gray-400 hover:text-white p-1 -ml-1">
                <ChevronRight size={18} className="rotate-180" />
              </button>
            )}
            <h2 className="text-lg font-bold text-white">
              {section === 'main' ? 'Settings' :
               section === 'profile' ? 'Edit Profile' :
               section === 'notifications' ? 'Notifications' :
               section === 'privacy' ? 'Privacy' :
               section === 'appearance' ? 'Appearance' : 'About'}
            </h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/8 transition-all">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto" style={{ maxHeight: 'calc(90vh - 80px)' }}>
          {/* Main menu */}
          {section === 'main' && (
            <div className="p-4">
              {/* Profile card */}
              <div className="flex items-center gap-4 p-4 bg-white/4 border border-white/8 rounded-2xl mb-4">
                <div className="relative">
                  <Avatar src={user?.avatar?.url} name={user?.publicName} color={user?.profileColor} size="lg" />
                  <label className="absolute inset-0 rounded-full cursor-pointer flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity">
                    <Upload size={16} className="text-white" />
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  </label>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-white">{user?.publicName}</p>
                  <p className="text-sm text-gray-500">@{user?.username}</p>
                  {user?.bio && <p className="text-sm text-gray-400 truncate mt-0.5">{user.bio}</p>}
                </div>
              </div>

              {/* Menu items */}
              <div className="space-y-1">
                {SECTIONS.map(({ id, icon: Icon, label, color, bg }) => (
                  <button
                    key={id}
                    onClick={() => setSection(id)}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors group"
                  >
                    <div className={`w-9 h-9 ${bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                      <Icon size={18} className={color} />
                    </div>
                    <span className="flex-1 text-sm font-medium text-gray-300 text-left">{label}</span>
                    <ChevronRight size={16} className="text-gray-600 group-hover:text-gray-400 transition-colors" />
                  </button>
                ))}
              </div>

              {/* Logout */}
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-red-500/10 transition-colors mt-4 text-red-400"
              >
                <div className="w-9 h-9 bg-red-500/20 rounded-xl flex items-center justify-center">
                  <LogOut size={18} className="text-red-400" />
                </div>
                <span className="text-sm font-medium">Log Out</span>
              </button>
            </div>
          )}

          {/* Edit Profile */}
          {section === 'profile' && (
            <div className="p-4 space-y-4">
              <div>
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wide block mb-2">Display Name</label>
                <input
                  value={editData.publicName}
                  onChange={e => setEditData(d => ({ ...d, publicName: e.target.value }))}
                  className="input-field"
                  maxLength={50}
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wide block mb-2">Username</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">@</span>
                  <input
                    value={editData.username}
                    onChange={e => setEditData(d => ({ ...d, username: e.target.value }))}
                    className="input-field pl-8"
                    maxLength={30}
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wide block mb-2">Bio</label>
                <textarea
                  value={editData.bio}
                  onChange={e => setEditData(d => ({ ...d, bio: e.target.value }))}
                  className="input-field resize-none"
                  rows={3}
                  maxLength={200}
                  placeholder="Tell people about yourself..."
                />
                <p className="text-xs text-gray-600 text-right mt-1">{editData.bio.length}/200</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wide block mb-2">Emoji Status</label>
                <input
                  value={editData.emojiStatus}
                  onChange={e => setEditData(d => ({ ...d, emojiStatus: e.target.value }))}
                  className="input-field text-xl"
                  maxLength={2}
                  placeholder="😊"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wide block mb-3">Profile Color</label>
                <div className="grid grid-cols-6 gap-2">
                  {PROFILE_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => setEditData(d => ({ ...d, profileColor: color }))}
                      className="w-9 h-9 rounded-xl flex items-center justify-center border-2 transition-all"
                      style={{
                        backgroundColor: color,
                        borderColor: editData.profileColor === color ? '#fff' : 'transparent',
                      }}
                    >
                      {editData.profileColor === color && <Check size={14} className="text-white" />}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={saveProfile} disabled={saving} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
                {saving && <Loader2 size={16} className="animate-spin" />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}

          {/* Notifications */}
          {section === 'notifications' && (
            <div className="p-4 space-y-3">
              {[
                { label: 'Message Notifications', desc: 'Get notified for new messages', key: 'sound' },
                { label: 'Sound', desc: 'Play sound for notifications', key: 'sound' },
                { label: 'Desktop Notifications', desc: 'Show desktop notifications', key: 'desktop' },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between p-4 bg-white/4 rounded-xl border border-white/8">
                  <div>
                    <p className="text-sm font-medium text-white">{item.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{item.desc}</p>
                  </div>
                  <button className="w-12 h-6 rounded-full bg-blue-600 relative transition-colors">
                    <span className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full transition-all" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Privacy */}
          {section === 'privacy' && (
            <div className="p-4 space-y-3">
              {[
                { label: 'Who can message me', options: ['everyone', 'contacts', 'nobody'], key: 'whoCanMessage' },
                { label: 'Last seen visibility', options: ['everyone', 'contacts', 'nobody'], key: 'whoCanSeeLastSeen' },
                { label: 'Phone visibility', options: ['everyone', 'contacts', 'nobody'], key: 'whoCanSeePhone' },
              ].map(item => (
                <div key={item.key} className="p-4 bg-white/4 rounded-xl border border-white/8">
                  <p className="text-sm font-medium text-white mb-2">{item.label}</p>
                  <div className="flex gap-2">
                    {item.options.map(opt => (
                      <button key={opt} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        (user?.privacy?.[item.key] || 'everyone') === opt
                          ? 'bg-blue-600 text-white'
                          : 'bg-white/8 text-gray-400 hover:bg-white/12'
                      }`}>
                        {opt.charAt(0).toUpperCase() + opt.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Appearance */}
          {section === 'appearance' && (
            <div className="p-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-3">Theme</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'dark', icon: Moon, label: 'Dark' },
                    { id: 'light', icon: Sun, label: 'Light' },
                    { id: 'system', icon: Monitor, label: 'System' },
                  ].map(({ id, icon: Icon, label }) => (
                    <button key={id} className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                      (user?.theme || 'dark') === id
                        ? 'border-blue-500 bg-blue-500/20'
                        : 'border-white/10 bg-white/4 hover:bg-white/8'
                    }`}>
                      <Icon size={20} className={(user?.theme || 'dark') === id ? 'text-blue-400' : 'text-gray-400'} />
                      <span className="text-xs font-medium text-gray-300">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* About */}
          {section === 'about' && (
            <div className="p-4 text-center">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">💬</span>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Messenger</h3>
              <p className="text-gray-500 text-sm mb-1">Version 1.0.0</p>
              <p className="text-gray-600 text-xs">A modern, real-time messaging app</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default SettingsModal;
