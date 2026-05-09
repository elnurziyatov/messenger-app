import React, { useState, useRef } from 'react';
import {
  Check, CheckCheck, Clock, MoreVertical, Reply, Forward,
  Pencil, Trash2, Pin, Smile, Copy, Download, Play, Pause,
  FileText, Volume2
} from 'lucide-react';
import { formatMessageTime, formatFileSize, formatDuration } from '../../utils/helpers';
import Avatar from '../ui/Avatar';

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '😡'];

const MessageBubble = ({
  message,
  isMine,
  showAvatar,
  isGrouped,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onForward,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef(null);
  const menuRef = useRef(null);

  if (message.deletedForEveryone) {
    return (
      <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-1 px-4`}>
        <div className="flex items-center gap-1.5 text-gray-600 text-sm italic px-4 py-2">
          <Trash2 size={14} />
          <span>Message was deleted</span>
        </div>
      </div>
    );
  }

  const renderStatus = () => {
    if (!isMine) return null;
    const iconClass = 'text-blue-400';
    switch (message.status) {
      case 'sending': return <Clock size={13} className="text-gray-500 flex-shrink-0" />;
      case 'sent': return <Check size={13} className="text-gray-500 flex-shrink-0" />;
      case 'delivered': return <CheckCheck size={13} className="text-gray-500 flex-shrink-0" />;
      case 'seen': return <CheckCheck size={13} className={`${iconClass} flex-shrink-0`} />;
      default: return <CheckCheck size={13} className="text-gray-500 flex-shrink-0" />;
    }
  };

  const renderContent = () => {
    const { type, content, media } = message;

    switch (type) {
      case 'image':
        return (
          <div className="overflow-hidden rounded-xl max-w-[280px]">
            <img
              src={media?.url}
              alt="Image"
              className="w-full object-cover cursor-pointer hover:opacity-95 transition-opacity"
              style={{ maxHeight: 320 }}
              onClick={() => window.open(media?.url, '_blank')}
            />
            {content && <p className="px-3 py-2 text-sm text-white">{content}</p>}
          </div>
        );

      case 'video':
        return (
          <div className="overflow-hidden rounded-xl max-w-[280px] relative">
            <video
              src={media?.url}
              controls
              className="w-full"
              style={{ maxHeight: 240 }}
            />
            {content && <p className="px-3 py-2 text-sm text-white">{content}</p>}
          </div>
        );

      case 'voice':
      case 'audio':
        return (
          <VoiceMessage
            message={message}
            isMine={isMine}
            isPlaying={isPlayingAudio}
            audioRef={audioRef}
            onToggle={() => {
              if (audioRef.current) {
                if (isPlayingAudio) { audioRef.current.pause(); setIsPlayingAudio(false); }
                else { audioRef.current.play(); setIsPlayingAudio(true); }
              }
            }}
          />
        );

      case 'file':
        return (
          <FileMessage message={message} isMine={isMine} />
        );

      case 'sticker':
        return <img src={media?.url} alt="Sticker" className="w-32 h-32 object-contain" />;

      default:
        return (
          <p className="text-sm text-white leading-relaxed whitespace-pre-wrap break-words">
            {content}
          </p>
        );
    }
  };

  const isMediaOnly = ['image', 'video', 'sticker'].includes(message.type) && !message.content;
  const bubbleClass = isMine
    ? 'bg-blue-700 text-white rounded-2xl rounded-br-sm'
    : 'bg-[#1e1e2e] text-white rounded-2xl rounded-bl-sm border border-white/5';

  return (
    <div className={`flex items-end gap-2 mb-1 px-3 group ${isMine ? 'flex-row-reverse' : 'flex-row'} message-enter`}>
      {/* Avatar (other users only) */}
      {!isMine && (
        <div className={`flex-shrink-0 ${isGrouped || !showAvatar ? 'opacity-0' : ''}`} style={{ width: 32 }}>
          {showAvatar && (
            <Avatar
              src={message.sender?.avatar?.url}
              name={message.sender?.publicName}
              color={message.sender?.profileColor}
              size="xs"
            />
          )}
        </div>
      )}

      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-[75%]`}>
        {/* Sender name for groups */}
        {!isMine && showAvatar && message.sender?.publicName && (
          <span className="text-xs text-blue-400 font-medium mb-1 px-1">
            {message.sender.publicName}
          </span>
        )}

        {/* Reply preview */}
        {message.replyTo && (
          <div className={`mb-1 max-w-full ${isMine ? 'self-end' : 'self-start'}`}>
            <ReplyPreview reply={message.replyTo} isMine={isMine} />
          </div>
        )}

        {/* Bubble */}
        <div className="relative group/bubble">
          <div
            className={`${isMediaOnly ? 'rounded-2xl overflow-hidden' : `${bubbleClass} px-4 py-2.5`} relative`}
            onDoubleClick={() => onReact?.(message._id, '❤️')}
          >
            {!isMediaOnly && renderContent()}
            {isMediaOnly && renderContent()}

            {/* Time + status */}
            {!isMediaOnly && (
              <div className={`flex items-center gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                {message.isEdited && (
                  <span className="text-[10px] text-white/40">edited</span>
                )}
                <span className="text-[10px] text-white/40">
                  {formatMessageTime(message.createdAt)}
                </span>
                {renderStatus()}
              </div>
            )}

            {isMediaOnly && (
              <div className={`absolute bottom-2 right-2 flex items-center gap-1 bg-black/50 rounded-full px-1.5 py-0.5`}>
                <span className="text-[10px] text-white/80">{formatMessageTime(message.createdAt)}</span>
                {renderStatus()}
              </div>
            )}
          </div>

          {/* Hover action buttons */}
          <div className={`absolute top-1/2 -translate-y-1/2 opacity-0 group-hover/bubble:opacity-100 transition-opacity flex items-center gap-1 ${
            isMine ? '-left-20' : '-right-20'
          }`}>
            <button
              onClick={() => setShowReactions(!showReactions)}
              className="w-7 h-7 rounded-full bg-[#252535] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2e2e42] transition-all"
            >
              <Smile size={14} />
            </button>
            <button
              onClick={() => onReply?.(message)}
              className="w-7 h-7 rounded-full bg-[#252535] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2e2e42] transition-all"
            >
              <Reply size={14} />
            </button>
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="w-7 h-7 rounded-full bg-[#252535] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2e2e42] transition-all"
            >
              <MoreVertical size={14} />
            </button>
          </div>

          {/* Reaction picker */}
          {showReactions && (
            <div className={`absolute z-50 reaction-picker ${isMine ? 'right-0' : 'left-0'} -top-12`}>
              <div className="flex items-center gap-1 bg-[#1e1e2e] border border-white/10 rounded-2xl px-3 py-2 shadow-glass">
                {REACTIONS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => { onReact?.(message._id, emoji); setShowReactions(false); }}
                    className="text-xl hover:scale-125 transition-transform leading-none"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Context menu */}
          {showMenu && (
            <MessageContextMenu
              isMine={isMine}
              message={message}
              onClose={() => setShowMenu(false)}
              onReply={() => { onReply?.(message); setShowMenu(false); }}
              onEdit={() => { onEdit?.(message); setShowMenu(false); }}
              onDelete={(forAll) => { onDelete?.(message._id, forAll); setShowMenu(false); }}
              onForward={() => { onForward?.(message); setShowMenu(false); }}
              onCopy={() => { navigator.clipboard.writeText(message.content || ''); setShowMenu(false); }}
            />
          )}
        </div>

        {/* Reactions */}
        {message.reactions?.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
            {message.reactions.map(r => (
              <button
                key={r.emoji}
                onClick={() => onReact?.(message._id, r.emoji)}
                className="flex items-center gap-1 bg-white/8 hover:bg-white/12 border border-white/10 rounded-full px-2 py-0.5 text-xs transition-all"
              >
                <span>{r.emoji}</span>
                <span className="text-gray-400">{r.users?.length}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const ReplyPreview = ({ reply, isMine }) => (
  <div className={`flex items-stretch gap-2 max-w-xs rounded-xl overflow-hidden border border-white/10 ${
    isMine ? 'bg-blue-800/50' : 'bg-white/5'
  }`}>
    <div className={`w-1 flex-shrink-0 ${isMine ? 'bg-blue-400' : 'bg-blue-500'}`} />
    <div className="py-1.5 pr-2 min-w-0">
      <p className="text-xs font-medium text-blue-400 truncate">{reply.sender?.publicName || 'Unknown'}</p>
      <p className="text-xs text-gray-400 truncate">
        {reply.type === 'image' ? '📷 Photo' :
         reply.type === 'voice' ? '🎤 Voice' :
         reply.content?.slice(0, 60) || 'Message'}
      </p>
    </div>
    {reply.type === 'image' && reply.media?.url && (
      <img src={reply.media.url} alt="" className="w-10 h-10 object-cover flex-shrink-0 self-stretch" />
    )}
  </div>
);

const VoiceMessage = ({ message, isMine, isPlaying, audioRef, onToggle }) => {
  const [progress, setProgress] = useState(0);
  const bars = message.media?.waveform || Array.from({ length: 30 }, () => Math.random() * 0.8 + 0.2);

  return (
    <div className={`flex items-center gap-3 px-3 py-2.5 min-w-[200px] ${isMine ? 'bg-blue-700 rounded-2xl rounded-br-sm' : 'bg-[#1e1e2e] rounded-2xl rounded-bl-sm border border-white/5'}`}>
      <audio
        ref={audioRef}
        src={message.media?.url}
        onTimeUpdate={(e) => {
          const t = e.target;
          setProgress(t.duration ? (t.currentTime / t.duration) * 100 : 0);
        }}
        onEnded={() => setProgress(0)}
      />
      <button
        onClick={onToggle}
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
          isMine ? 'bg-blue-500 hover:bg-blue-400' : 'bg-blue-600 hover:bg-blue-500'
        }`}
      >
        {isPlaying ? <Pause size={16} className="text-white" /> : <Play size={16} className="text-white ml-0.5" />}
      </button>

      {/* Waveform */}
      <div className="flex-1 flex items-center gap-px h-8">
        {bars.map((h, i) => (
          <div
            key={i}
            className={`flex-1 rounded-full transition-colors ${
              (i / bars.length) * 100 <= progress
                ? (isMine ? 'bg-white' : 'bg-blue-400')
                : (isMine ? 'bg-white/30' : 'bg-white/20')
            }`}
            style={{ height: `${h * 100}%` }}
          />
        ))}
      </div>

      <span className="text-xs text-white/60 flex-shrink-0">
        {formatDuration(message.media?.duration || 0)}
      </span>
    </div>
  );
};

const FileMessage = ({ message, isMine }) => {
  const { media } = message;
  return (
    <a
      href={media?.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center gap-3 px-4 py-3 rounded-2xl min-w-[200px] max-w-[280px] transition-opacity hover:opacity-90 ${
        isMine ? 'bg-blue-700 rounded-br-sm' : 'bg-[#1e1e2e] rounded-bl-sm border border-white/5'
      }`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isMine ? 'bg-blue-600' : 'bg-blue-600/30'}`}>
        <FileText size={20} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">{media?.fileName || 'File'}</p>
        <p className="text-xs text-white/50">{formatFileSize(media?.fileSize)}</p>
      </div>
      <Download size={16} className="text-white/50 flex-shrink-0" />
    </a>
  );
};

const MessageContextMenu = ({ isMine, message, onClose, onReply, onEdit, onDelete, onForward, onCopy }) => {
  React.useEffect(() => {
    const handler = (e) => { if (!e.target.closest('.context-menu-container')) onClose(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className={`context-menu context-menu-container absolute z-50 ${isMine ? 'right-0' : 'left-0'} top-full mt-1`}>
      <div className="bg-[#1e1e2e] border border-white/10 rounded-2xl shadow-glass overflow-hidden py-1 min-w-[160px]">
        {[
          { icon: Reply, label: 'Reply', action: onReply },
          { icon: Copy, label: 'Copy', action: onCopy, show: message.type === 'text' },
          { icon: Forward, label: 'Forward', action: onForward },
          { icon: Pencil, label: 'Edit', action: onEdit, show: isMine && message.type === 'text' },
          { icon: Trash2, label: 'Delete for me', action: () => onDelete(false), danger: true },
          { icon: Trash2, label: 'Delete for all', action: () => onDelete(true), show: isMine, danger: true },
        ].filter(item => item.show !== false).map(({ icon: Icon, label, action, danger }) => (
          <button
            key={label}
            onClick={action}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-white/5 ${danger ? 'text-red-400' : 'text-gray-300'}`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MessageBubble;
