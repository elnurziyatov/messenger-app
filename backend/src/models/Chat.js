const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['private', 'group', 'channel', 'saved'],
    required: true,
    default: 'private',
  },
  // For private chats
  participants: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    joinedAt: { type: Date, default: Date.now },
    lastRead: { type: Date, default: Date.now },
    isAdmin: { type: Boolean, default: false },
    isMuted: { type: Boolean, default: false },
    mutedUntil: Date,
    isPinned: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
  }],
  // For groups/channels
  name: { type: String, trim: true },
  description: { type: String, trim: true },
  avatar: {
    url: String,
    publicId: String,
  },
  // Last message info for chat list
  lastMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
  },
  lastActivity: {
    type: Date,
    default: Date.now,
  },
  // Group settings
  groupSettings: {
    whoCanSendMessages: {
      type: String,
      enum: ['everyone', 'admins'],
      default: 'everyone',
    },
    whoCanAddMembers: {
      type: String,
      enum: ['everyone', 'admins'],
      default: 'admins',
    },
    whoCanEditInfo: {
      type: String,
      enum: ['everyone', 'admins'],
      default: 'admins',
    },
  },
  pinnedMessages: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
  }],
  inviteLink: String,
  isPublic: { type: Boolean, default: false },
  memberCount: { type: Number, default: 0 },
}, {
  timestamps: true,
});

// Index for quick lookup
chatSchema.index({ 'participants.user': 1 });
chatSchema.index({ lastActivity: -1 });

// Pre-save to update member count
chatSchema.pre('save', function (next) {
  if (this.participants) {
    this.memberCount = this.participants.filter(p => !p.isDeleted).length;
  }
  next();
});

module.exports = mongoose.model('Chat', chatSchema);
