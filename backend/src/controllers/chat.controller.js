const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const { isChatMember } = require('../utils/chatAccess');

// @GET /api/chats - Get all chats for current user
exports.getChats = async (req, res) => {
  try {
    const chats = await Chat.find({
      'participants.user': req.user._id,
      'participants': {
        $elemMatch: {
          user: req.user._id,
          isDeleted: { $ne: true },
        }
      }
    })
    .populate('participants.user', 'publicName username avatar profileColor isOnline lastSeen emojiStatus')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'publicName username' }
    })
    .sort({ lastActivity: -1 })
    .lean();

    // Add unread count for each chat
    const chatsWithUnread = await Promise.all(chats.map(async (chat) => {
      const participant = chat.participants.find(p => p.user._id.toString() === req.user._id.toString());
      const lastRead = participant?.lastRead || new Date(0);

      const unreadCount = await Message.countDocuments({
        chat: chat._id,
        createdAt: { $gt: lastRead },
        sender: { $ne: req.user._id },
        deletedForEveryone: false,
        deletedFor: { $ne: req.user._id },
      });

      return { ...chat, unreadCount };
    }));

    res.json({ success: true, data: { chats: chatsWithUnread } });
  } catch (error) {
    console.error('Get chats error:', error);
    res.status(500).json({ success: false, message: 'Failed to get chats.' });
  }
};

// @POST /api/chats/private - Create or get private chat
exports.createPrivateChat = async (req, res) => {
  try {
    const { userId } = req.body;

    if (userId === req.user._id.toString()) {
      // Saved messages
      let savedChat = await Chat.findOne({ type: 'saved', 'participants.user': req.user._id });
      if (!savedChat) {
        savedChat = await Chat.create({
          type: 'saved',
          participants: [{ user: req.user._id, isAdmin: true }],
        });
      }
      await savedChat.populate('participants.user', 'publicName username avatar profileColor isOnline lastSeen');
      return res.json({ success: true, data: { chat: savedChat } });
    }

    const otherUser = await User.findById(userId);
    if (!otherUser) return res.status(404).json({ success: false, message: 'User not found.' });

    // Check if chat already exists
    let chat = await Chat.findOne({
      type: 'private',
      'participants.user': { $all: [req.user._id, userId] },
    }).populate('participants.user', 'publicName username avatar profileColor isOnline lastSeen emojiStatus');

    if (!chat) {
      chat = await Chat.create({
        type: 'private',
        participants: [
          { user: req.user._id },
          { user: userId },
        ],
      });
      await chat.populate('participants.user', 'publicName username avatar profileColor isOnline lastSeen emojiStatus');
    }

    res.json({ success: true, data: { chat } });
  } catch (error) {
    console.error('Create chat error:', error);
    res.status(500).json({ success: false, message: 'Failed to create chat.' });
  }
};

// @POST /api/chats/group - Create group chat
exports.createGroupChat = async (req, res) => {
  try {
    const { name, description, memberIds } = req.body;

    if (!name) return res.status(400).json({ success: false, message: 'Group name is required.' });

    const uniqueIds = [...new Set([req.user._id.toString(), ...(memberIds || [])])];
    const participants = uniqueIds.map(id => ({
      user: id,
      isAdmin: id === req.user._id.toString(),
    }));

    const chat = await Chat.create({
      type: 'group',
      name,
      description: description || '',
      participants,
    });

    await chat.populate('participants.user', 'publicName username avatar profileColor isOnline lastSeen');

    res.status(201).json({ success: true, data: { chat } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create group.' });
  }
};

// @GET /api/chats/:chatId/messages
exports.getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50, before } = req.query;

    // Verify user is in chat
    const chat = await Chat.findOne({
      _id: chatId,
      'participants.user': req.user._id,
    });
    if (!chat) return res.status(403).json({ success: false, message: 'Not in this chat.' });

    const query = {
      chat: chatId,
      deletedForEveryone: false,
      deletedFor: { $ne: req.user._id },
    };

    if (before) query.createdAt = { $lt: new Date(before) };

    const messages = await Message.find(query)
      .populate('sender', 'publicName username avatar profileColor')
      .populate('replyTo', 'content sender type media')
      .populate({ path: 'replyTo', populate: { path: 'sender', select: 'publicName username' } })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    // Mark as read
    await Chat.updateOne(
      { _id: chatId, 'participants.user': req.user._id },
      { $set: { 'participants.$.lastRead': new Date() } }
    );

    res.json({
      success: true,
      data: {
        messages: messages.reverse(),
        hasMore: messages.length === parseInt(limit),
      }
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ success: false, message: 'Failed to get messages.' });
  }
};

// @DELETE /api/chats/:chatId/messages/:messageId
exports.deleteMessage = async (req, res) => {
  try {
    const { chatId, messageId } = req.params;
    const { deleteForEveryone } = req.body;

    if (!(await isChatMember(chatId, req.user._id))) {
      return res.status(403).json({ success: false, message: 'Not in this chat.' });
    }

    const message = await Message.findOne({ _id: messageId, chat: chatId });
    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    if (deleteForEveryone && message.sender.toString() === req.user._id.toString()) {
      message.deletedForEveryone = true;
      message.content = '';
      message.media = undefined;
    } else {
      if (!message.deletedFor.includes(req.user._id)) {
        message.deletedFor.push(req.user._id);
      }
    }

    await message.save();
    res.json({ success: true, data: { message, deleteForEveryone } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete message.' });
  }
};

// @PUT /api/chats/:chatId/messages/:messageId
exports.editMessage = async (req, res) => {
  try {
    const { chatId, messageId } = req.params;
    const { content } = req.body;

    const message = await Message.findOne({
      _id: messageId,
      chat: chatId,
      sender: req.user._id,
      type: 'text',
    });

    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    message.originalContent = message.originalContent || message.content;
    message.content = content;
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    res.json({ success: true, data: { message } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to edit message.' });
  }
};

// @POST /api/chats/:chatId/messages/:messageId/react
exports.reactToMessage = async (req, res) => {
  try {
    const { chatId, messageId } = req.params;
    const { emoji } = req.body;

    if (!(await isChatMember(chatId, req.user._id))) {
      return res.status(403).json({ success: false, message: 'Not in this chat.' });
    }

    const message = await Message.findOne({ _id: messageId, chat: chatId });
    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    const reaction = message.reactions.find(r => r.emoji === emoji);
    if (reaction) {
      const userIdx = reaction.users.indexOf(req.user._id);
      if (userIdx > -1) {
        reaction.users.splice(userIdx, 1);
        if (reaction.users.length === 0) {
          message.reactions = message.reactions.filter(r => r.emoji !== emoji);
        }
      } else {
        reaction.users.push(req.user._id);
      }
    } else {
      message.reactions.push({ emoji, users: [req.user._id] });
    }

    await message.save();
    res.json({ success: true, data: { reactions: message.reactions } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to react to message.' });
  }
};

// @PUT /api/chats/:chatId/mute
exports.muteChat = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { muted, mutedUntil } = req.body;

    await Chat.updateOne(
      { _id: chatId, 'participants.user': req.user._id },
      { $set: { 'participants.$.isMuted': muted, 'participants.$.mutedUntil': mutedUntil } }
    );

    res.json({ success: true, message: muted ? 'Chat muted.' : 'Chat unmuted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to mute/unmute chat.' });
  }
};

// @PUT /api/chats/:chatId/archive
exports.archiveChat = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { archived } = req.body;

    await Chat.updateOne(
      { _id: chatId, 'participants.user': req.user._id },
      { $set: { 'participants.$.isArchived': archived } }
    );

    res.json({ success: true, message: archived ? 'Chat archived.' : 'Chat unarchived.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to archive/unarchive chat.' });
  }
};

// @PUT /api/chats/:chatId/pin
exports.pinChat = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { pinned } = req.body;

    await Chat.updateOne(
      { _id: chatId, 'participants.user': req.user._id },
      { $set: { 'participants.$.isPinned': pinned } }
    );

    res.json({ success: true, message: pinned ? 'Chat pinned.' : 'Chat unpinned.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to pin/unpin chat.' });
  }
};
