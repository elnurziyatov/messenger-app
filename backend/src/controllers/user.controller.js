const User = require('../models/User');
const Chat = require('../models/Chat');

// @GET /api/users/search?q=query
exports.searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json({ success: true, data: { users: [] } });

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [
        { username: { $regex: q, $options: 'i' } },
        { publicName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ],
    }).select('publicName username avatar profileColor bio isOnline lastSeen').limit(20);

    res.json({ success: true, data: { users } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Search failed.' });
  }
};

// @GET /api/users/:id
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('publicName username avatar profileColor bio isOnline lastSeen createdAt emojiStatus privacy');

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    // Apply privacy settings
    const profile = user.toObject();
    if (user.privacy.whoCanSeeLastSeen === 'nobody' ||
       (user.privacy.whoCanSeeLastSeen === 'contacts' /* TODO: check contacts */)) {
      profile.lastSeen = null;
      profile.isOnline = false;
    }

    res.json({ success: true, data: { user: profile } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get profile.' });
  }
};

// @PUT /api/users/profile
exports.updateProfile = async (req, res) => {
  try {
    const { publicName, username, bio, emojiStatus, profileColor, phone } = req.body;
    const updates = {};

    if (publicName) updates.publicName = publicName;
    if (bio !== undefined) updates.bio = bio;
    if (emojiStatus !== undefined) updates.emojiStatus = emojiStatus;
    if (profileColor) updates.profileColor = profileColor;
    if (phone !== undefined) updates.phone = phone;

    if (username && username !== req.user.username) {
      const exists = await User.findOne({ username: username.toLowerCase(), _id: { $ne: req.user._id } });
      if (exists) return res.status(409).json({ success: false, message: 'Username already taken.' });
      updates.username = username.toLowerCase();
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, message: 'Profile updated.', data: { user: user.toPublicJSON() } });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

// @PUT /api/users/avatar
exports.updateAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: { url: req.file.path, publicId: req.file.filename } },
      { new: true }
    );

    res.json({ success: true, message: 'Avatar updated.', data: { user: user.toPublicJSON() } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update avatar.' });
  }
};

// @PUT /api/users/privacy
exports.updatePrivacy = async (req, res) => {
  try {
    const { privacy, notifications } = req.body;
    const updates = {};
    if (privacy) updates.privacy = { ...req.user.privacy, ...privacy };
    if (notifications) updates.notifications = { ...req.user.notifications, ...notifications };

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    res.json({ success: true, data: { user: user.toPublicJSON() } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update privacy settings.' });
  }
};

// @POST /api/users/block/:userId
exports.blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(req.user._id);

    const isBlocked = user.blockedUsers.includes(userId);
    if (isBlocked) {
      user.blockedUsers = user.blockedUsers.filter(id => id.toString() !== userId);
    } else {
      user.blockedUsers.push(userId);
    }
    await user.save();

    res.json({
      success: true,
      message: isBlocked ? 'User unblocked.' : 'User blocked.',
      data: { isBlocked: !isBlocked },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to block/unblock user.' });
  }
};

// @PUT /api/users/theme
exports.updateTheme = async (req, res) => {
  try {
    const { theme } = req.body;
    await User.findByIdAndUpdate(req.user._id, { theme });
    res.json({ success: true, message: 'Theme updated.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update theme.' });
  }
};
