const { verifyAccessToken } = require('../utils/jwt.utils');
const User = require('../models/User');
const Message = require('../models/Message');
const Chat = require('../models/Chat');
const { isChatMember, isId } = require('../utils/chatAccess');

// Map userId -> Set of socketIds
const onlineUsers = new Map();

const setupSocket = (io) => {
  // Auth middleware for Socket.IO
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      if (!token) return next(new Error('Authentication required'));

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`🔌 Socket connected: ${userId} (${socket.id})`);

    // Track online users
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    // Mark user as online
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });

    // Join user's personal room
    socket.join(`user:${userId}`);

    // Join all chat rooms
    const userChats = await Chat.find({ 'participants.user': userId }, '_id');
    userChats.forEach(chat => socket.join(`chat:${chat._id}`));

    // Broadcast online status
    socket.broadcast.emit('user:online', { userId, isOnline: true });

    // ── SEND MESSAGE ──────────────────────────────────────────────────
    socket.on('message:send', async (data, callback) => {
      try {
        const { chatId, content, type = 'text', media, replyToId, forwardFrom, mentions } = data;

        // Verify user is in chat
        const chat = await Chat.findOne({
          _id: chatId,
          'participants.user': userId,
          'participants': { $elemMatch: { user: userId, isDeleted: { $ne: true } } }
        });

        if (!chat) {
          return callback?.({ success: false, message: 'Not in this chat.' });
        }

        // Build message
        const messageData = {
          chat: chatId,
          sender: userId,
          type,
          content: content || '',
          status: 'sent',
        };

        if (media) messageData.media = media;
        if (replyToId) messageData.replyTo = replyToId;
        if (forwardFrom) messageData.forwardedFrom = forwardFrom;
        if (mentions?.length) messageData.mentions = mentions;

        const message = await Message.create(messageData);
        await message.populate('sender', 'publicName username avatar profileColor');
        if (replyToId) {
          await message.populate({ path: 'replyTo', populate: { path: 'sender', select: 'publicName username' } });
        }

        // Update chat's last message and activity
        await Chat.findByIdAndUpdate(chatId, {
          lastMessage: message._id,
          lastActivity: new Date(),
        });

        // Broadcast to all users in chat
        io.to(`chat:${chatId}`).emit('message:new', { message });

        // Send unread notification to offline participants
        const chatWithParticipants = await Chat.findById(chatId).populate('participants.user', '_id');
        chatWithParticipants.participants.forEach(p => {
          const pId = p.user._id.toString();
          if (pId !== userId) {
            io.to(`user:${pId}`).emit('chat:unread', { chatId, message });
          }
        });

        callback?.({ success: true, message });
      } catch (error) {
        console.error('message:send error:', error);
        callback?.({ success: false, message: 'Failed to send message.' });
      }
    });

    // A socket is only ever in the rooms of its own chats, see chat:join.
    const inRoom = (chatId) => socket.rooms.has(`chat:${chatId}`);

    // ── TYPING ───────────────────────────────────────────────────────
    socket.on('typing:start', ({ chatId }) => {
      if (!inRoom(chatId)) return;
      socket.to(`chat:${chatId}`).emit('typing:start', {
        chatId,
        userId,
        userName: socket.user.publicName,
      });
    });

    socket.on('typing:stop', ({ chatId }) => {
      if (!inRoom(chatId)) return;
      socket.to(`chat:${chatId}`).emit('typing:stop', { chatId, userId });
    });

    socket.on('recording:start', ({ chatId }) => {
      if (!inRoom(chatId)) return;
      socket.to(`chat:${chatId}`).emit('recording:start', { chatId, userId, userName: socket.user.publicName });
    });

    socket.on('recording:stop', ({ chatId }) => {
      if (!inRoom(chatId)) return;
      socket.to(`chat:${chatId}`).emit('recording:stop', { chatId, userId });
    });

    // ── SEEN/DELIVERED ────────────────────────────────────────────────
    socket.on('messages:seen', async ({ chatId, messageIds }) => {
      try {
        if (!Array.isArray(messageIds) || !messageIds.every(isId)) return;
        if (!(await isChatMember(chatId, userId))) return;

        await Message.updateMany(
          { _id: { $in: messageIds }, chat: chatId, sender: { $ne: userId } },
          { $addToSet: { seenBy: { user: userId, at: new Date() } }, status: 'seen' }
        );

        await Chat.updateOne(
          { _id: chatId, 'participants.user': userId },
          { $set: { 'participants.$.lastRead': new Date() } }
        );

        socket.to(`chat:${chatId}`).emit('messages:seen', { chatId, seenBy: userId, messageIds });
      } catch (error) {
        console.error('messages:seen error:', error);
      }
    });

    // ── EDIT MESSAGE ──────────────────────────────────────────────────
    socket.on('message:edit', async ({ messageId, content }, callback) => {
      try {
        if (!isId(messageId)) return callback?.({ success: false });
        const message = await Message.findOne({ _id: messageId, sender: userId, type: 'text' });
        if (!message) return callback?.({ success: false });

        message.originalContent = message.originalContent || message.content;
        message.content = content;
        message.isEdited = true;
        message.editedAt = new Date();
        await message.save();

        io.to(`chat:${message.chat}`).emit('message:edited', { messageId, content, editedAt: message.editedAt });
        callback?.({ success: true });
      } catch (error) {
        callback?.({ success: false });
      }
    });

    // ── DELETE MESSAGE ────────────────────────────────────────────────
    socket.on('message:delete', async ({ messageId, deleteForEveryone }, callback) => {
      try {
        const message = isId(messageId) ? await Message.findById(messageId) : null;
        if (!message || !(await isChatMember(message.chat, userId))) return callback?.({ success: false });

        if (deleteForEveryone && message.sender.toString() === userId) {
          message.deletedForEveryone = true;
          message.content = '';
          await message.save();
          io.to(`chat:${message.chat}`).emit('message:deleted', { messageId, deleteForEveryone: true });
        } else {
          if (!message.deletedFor.includes(userId)) message.deletedFor.push(userId);
          await message.save();
          socket.emit('message:deleted', { messageId, deleteForEveryone: false });
        }

        callback?.({ success: true });
      } catch (error) {
        callback?.({ success: false });
      }
    });

    // ── REACT TO MESSAGE ──────────────────────────────────────────────
    socket.on('message:react', async ({ messageId, emoji }) => {
      try {
        const message = isId(messageId) ? await Message.findById(messageId) : null;
        if (!message || !(await isChatMember(message.chat, userId))) return;

        const reaction = message.reactions.find(r => r.emoji === emoji);
        if (reaction) {
          const idx = reaction.users.indexOf(userId);
          if (idx > -1) {
            reaction.users.splice(idx, 1);
            if (reaction.users.length === 0) message.reactions = message.reactions.filter(r => r.emoji !== emoji);
          } else {
            reaction.users.push(userId);
          }
        } else {
          message.reactions.push({ emoji, users: [userId] });
        }

        await message.save();
        io.to(`chat:${message.chat}`).emit('message:reacted', { messageId, reactions: message.reactions });
      } catch (error) {
        console.error('message:react error:', error);
      }
    });

    // ── JOIN CHAT ROOM ────────────────────────────────────────────────
    socket.on('chat:join', async ({ chatId }) => {
      try {
        if (await isChatMember(chatId, userId)) socket.join(`chat:${chatId}`);
      } catch (error) {
        console.error('chat:join error:', error);
      }
    });

    // ── DISCONNECT ────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      console.log(`🔌 Socket disconnected: ${userId} (${socket.id})`);
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          // Mark offline
          await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
          socket.broadcast.emit('user:offline', { userId, lastSeen: new Date() });
        }
      }
    });
  });

  return io;
};

module.exports = { setupSocket, onlineUsers };
