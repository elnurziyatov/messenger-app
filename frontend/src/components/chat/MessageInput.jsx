import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Smile, Paperclip, Mic, Send, X, Play, Pause, Trash2,
  Image, Video, FileText, Music, StopCircle
} from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import { uploadAPI } from '../../services/api';
import { formatDuration, formatFileSize } from '../../utils/helpers';
import toast from 'react-hot-toast';

const MessageInput = ({ onSend, onTyping, onStopTyping, onRecording, onStopRecording, replyTo, onClearReply, disabled }) => {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [voiceBlob, setVoiceBlob] = useState(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [pendingMedia, setPendingMedia] = useState(null); // { url, type, file, ... }

  const inputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const voicePreviewRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      clearTimeout(typingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  const handleTextChange = (e) => {
    setText(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 150) + 'px';
    // Typing indicator
    if (!isTypingRef.current) { isTypingRef.current = true; onTyping?.(); }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => { isTypingRef.current = false; onStopTyping?.(); }, 1500);
  };

  const handleSend = async () => {
    // Send voice note
    if (voiceBlob) {
      await sendVoice();
      return;
    }

    // Send pending media
    if (pendingMedia) {
      await sendMedia();
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;

    onStopTyping?.();
    isTypingRef.current = false;
    setText('');
    if (inputRef.current) { inputRef.current.style.height = 'auto'; }
    onSend({ type: 'text', content: trimmed });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Voice Recording ──────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setVoiceBlob(blob);
        setVoiceDuration(recordingTime);
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorderRef.current.start(100);
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
      onRecording?.();
    } catch (error) {
      toast.error('Microphone access denied.');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    clearInterval(timerRef.current);
    setIsRecording(false);
    onStopRecording?.();
  };

  const cancelVoice = () => {
    setVoiceBlob(null);
    setVoiceDuration(0);
    setIsPlayingVoice(false);
  };

  const sendVoice = async () => {
    try {
      setUploadProgress(0);
      const file = new File([voiceBlob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
      const { data } = await uploadAPI.uploadAudio(file, (p) => setUploadProgress(p));
      onSend({ type: 'voice', media: { url: data.data.url, duration: voiceDuration } });
      setVoiceBlob(null);
      setVoiceDuration(0);
      setUploadProgress(null);
    } catch (error) {
      toast.error('Failed to send voice note.');
      setUploadProgress(null);
    }
  };

  // ── File / Media ──────────────────────────────────────────────────
  const handleFileSelect = async (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttach(false);

    const preview = type === 'image' || type === 'video'
      ? URL.createObjectURL(file)
      : null;

    setPendingMedia({ file, type, preview, name: file.name, size: file.size });
  };

  const sendMedia = async () => {
    if (!pendingMedia) return;
    const { file, type } = pendingMedia;
    try {
      setUploadProgress(0);
      let res;
      if (type === 'image') res = await uploadAPI.uploadImage(file, (p) => setUploadProgress(p));
      else if (type === 'video') res = await uploadAPI.uploadVideo(file, (p) => setUploadProgress(p));
      else res = await uploadAPI.uploadFile(file, (p) => setUploadProgress(p));

      const mediaData = {
        url: res.data.data.url,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      };

      onSend({ type, content: text.trim() || undefined, media: mediaData });
      setPendingMedia(null);
      setText('');
      setUploadProgress(null);
    } catch (error) {
      toast.error(`Failed to upload ${type}.`);
      setUploadProgress(null);
    }
  };

  const onEmojiClick = (emojiData) => {
    setText(prev => prev + emojiData.emoji);
    inputRef.current?.focus();
  };

  const canSend = text.trim() || voiceBlob || pendingMedia;

  return (
    <div className="relative">
      {/* Emoji Picker */}
      {showEmoji && (
        <div className="absolute bottom-full left-0 mb-2 z-50" onClick={e => e.stopPropagation()}>
          <EmojiPicker
            onEmojiClick={onEmojiClick}
            theme="dark"
            width={320}
            height={400}
            searchDisabled={false}
            skinTonesDisabled
            previewConfig={{ showPreview: false }}
          />
        </div>
      )}

      {/* Attach menu */}
      {showAttach && (
        <div className="absolute bottom-full left-0 mb-2 z-40 context-menu">
          <div className="bg-[#1e1e2e] border border-white/10 rounded-2xl shadow-glass p-2 flex gap-2">
            {[
              { icon: Image, label: 'Image', color: 'text-green-400', ref: imageInputRef, accept: 'image/*', type: 'image' },
              { icon: Video, label: 'Video', color: 'text-blue-400', ref: videoInputRef, accept: 'video/*', type: 'video' },
              { icon: FileText, label: 'File', color: 'text-orange-400', ref: fileInputRef, accept: '*', type: 'file' },
            ].map(({ icon: Icon, label, color, ref, accept, type }) => (
              <button
                key={type}
                onClick={() => ref.current?.click()}
                className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl hover:bg-white/8 transition-colors"
              >
                <div className={`w-10 h-10 rounded-full bg-white/8 flex items-center justify-center ${color}`}>
                  <Icon size={20} />
                </div>
                <span className="text-xs text-gray-400">{label}</span>
                <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => handleFileSelect(e, type)} />
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className="bg-[#16161f] border-t border-white/5"
        onClick={() => { setShowEmoji(false); setShowAttach(false); }}
      >
        {/* Reply preview */}
        {replyTo && (
          <div className="flex items-center gap-3 px-4 py-2 border-b border-white/5">
            <div className="w-1 h-8 bg-blue-500 rounded-full flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-blue-400">{replyTo.sender?.publicName || 'Unknown'}</p>
              <p className="text-xs text-gray-500 truncate">
                {replyTo.type === 'image' ? '📷 Photo' : replyTo.content?.slice(0, 80) || 'Message'}
              </p>
            </div>
            <button onClick={onClearReply} className="text-gray-500 hover:text-gray-300 p-1">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Pending media preview */}
        {pendingMedia && (
          <div className="flex items-center gap-3 px-4 py-2 border-b border-white/5">
            {pendingMedia.preview && (
              <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                {pendingMedia.type === 'image'
                  ? <img src={pendingMedia.preview} className="w-full h-full object-cover" alt="" />
                  : <video src={pendingMedia.preview} className="w-full h-full object-cover" />
                }
              </div>
            )}
            {!pendingMedia.preview && (
              <div className="w-10 h-10 rounded-lg bg-blue-600/20 flex items-center justify-center">
                <FileText size={18} className="text-blue-400" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate">{pendingMedia.name}</p>
              <p className="text-xs text-gray-500">{formatFileSize(pendingMedia.size)}</p>
            </div>
            <button onClick={() => setPendingMedia(null)} className="text-gray-500 hover:text-red-400 p-1">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Upload progress */}
        {uploadProgress !== null && (
          <div className="px-4 py-2 border-b border-white/5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-400">Uploading...</span>
              <span className="text-xs text-blue-400">{uploadProgress}%</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        {/* Voice recording UI */}
        {(isRecording || voiceBlob) && (
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
            {isRecording ? (
              <>
                <div className="flex items-center gap-2 flex-1">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse-dot" />
                  <span className="text-sm text-red-400 font-mono">{formatDuration(recordingTime)}</span>
                  <div className="flex-1 flex items-center gap-0.5 h-6">
                    {Array.from({ length: 30 }).map((_, i) => (
                      <div key={i} className="flex-1 bg-blue-500/60 rounded-full waveform-bar" style={{ height: `${Math.random() * 80 + 20}%` }} />
                    ))}
                  </div>
                </div>
                <button onClick={() => { stopRecording(); setIsRecording(false); }} className="text-red-400 hover:text-red-300 p-2">
                  <StopCircle size={22} />
                </button>
              </>
            ) : voiceBlob ? (
              <>
                <button onClick={() => {
                  if (voicePreviewRef.current) {
                    if (isPlayingVoice) voicePreviewRef.current.pause();
                    else voicePreviewRef.current.play();
                    setIsPlayingVoice(!isPlayingVoice);
                  }
                }} className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center">
                  {isPlayingVoice ? <Pause size={16} className="text-white" /> : <Play size={16} className="text-white ml-0.5" />}
                </button>
                <audio ref={voicePreviewRef} src={URL.createObjectURL(voiceBlob)} onEnded={() => setIsPlayingVoice(false)} />
                <span className="text-sm text-gray-400 font-mono">{formatDuration(voiceDuration)}</span>
                <div className="flex-1 h-1 bg-white/10 rounded-full">
                  <div className="h-full bg-blue-500 w-2/5 rounded-full" />
                </div>
                <button onClick={cancelVoice} className="text-gray-500 hover:text-red-400 p-1">
                  <Trash2 size={16} />
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Main input row */}
        {!isRecording && (
          <div className="flex items-end gap-2 px-3 py-3 safe-bottom">
            <button
              onClick={(e) => { e.stopPropagation(); setShowEmoji(!showEmoji); setShowAttach(false); }}
              className={`w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-xl transition-all ${showEmoji ? 'text-blue-400 bg-blue-500/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/8'}`}
            >
              <Smile size={20} />
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); setShowAttach(!showAttach); setShowEmoji(false); }}
              className={`w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-xl transition-all ${showAttach ? 'text-blue-400 bg-blue-500/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/8'}`}
            >
              <Paperclip size={20} />
            </button>

            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={text}
                onChange={handleTextChange}
                onKeyDown={handleKeyDown}
                placeholder={disabled ? 'Select a chat...' : 'Message...'}
                disabled={disabled}
                rows={1}
                className="w-full bg-white/6 border border-white/10 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/40 focus:bg-white/8 transition-all resize-none leading-5 disabled:opacity-40"
                style={{ maxHeight: 150, minHeight: 40 }}
              />
            </div>

            {canSend ? (
              <button
                onClick={handleSend}
                disabled={uploadProgress !== null}
                className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-all active:scale-95 disabled:opacity-50 shadow-lg shadow-blue-600/30"
              >
                <Send size={18} className="ml-0.5" />
              </button>
            ) : (
              <button
                onClick={startRecording}
                className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl text-gray-400 hover:text-white hover:bg-white/8 transition-all"
              >
                <Mic size={20} />
              </button>
            )}
          </div>
        )}

        {/* Recording: show send/cancel */}
        {isRecording && (
          <div className="flex items-center justify-between px-4 py-3">
            <button onClick={() => { stopRecording(); cancelVoice(); }} className="btn-ghost text-sm text-red-400">
              Cancel
            </button>
            <button onClick={stopRecording} className="btn-primary px-6 py-2 text-sm flex items-center gap-2">
              <StopCircle size={16} />
              Stop & Preview
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageInput;
