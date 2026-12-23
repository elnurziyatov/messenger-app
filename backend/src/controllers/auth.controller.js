const crypto = require('crypto');
const User = require('../models/User');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt.utils');
const { sendOTPEmail } = require('../utils/email.utils');
const { getRedis } = require('../config/redis');

const REFRESH_TOKEN_EXPIRE = 7 * 24 * 60 * 60; // 7 days in seconds
const RESET_CODE_TTL_MS = 10 * 60 * 1000; // the email promises 10 minutes
const RESET_REPLY = 'If an account exists, a reset code has been sent.';

// Helper to set refresh token cookie
const setRefreshCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: REFRESH_TOKEN_EXPIRE * 1000,
  });
};

// @POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { publicName, username, email, password, phone } = req.body;

    // Check existing
    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) return res.status(409).json({ success: false, message: 'Email already registered.' });

    const existingUsername = await User.findOne({ username: username.toLowerCase() });
    if (existingUsername) return res.status(409).json({ success: false, message: 'Username already taken.' });

    const user = await User.create({
      publicName,
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      phone: phone || undefined,
      isVerified: true, // Simplified - skip email verification for now
    });

    const { accessToken, refreshToken } = generateTokens(user._id);

    // Store refresh token in Redis
    const redis = getRedis();
    if (redis) {
      await redis.setex(`refresh:${user._id}`, REFRESH_TOKEN_EXPIRE, refreshToken);
    }

    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      data: {
        user: user.toPublicJSON(),
        accessToken,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(409).json({ success: false, message: `${field} already exists.` });
    }
    res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
  }
};

// @POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { identifier, password, rememberMe } = req.body;

    // Find by email or username
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() },
      ],
    }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const { accessToken, refreshToken } = generateTokens(user._id);

    // Store refresh token
    const redis = getRedis();
    const ttl = rememberMe ? REFRESH_TOKEN_EXPIRE : 24 * 60 * 60; // 7d or 1d
    if (redis) {
      await redis.setex(`refresh:${user._id}`, ttl, refreshToken);
    }

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      message: 'Logged in successfully!',
      data: {
        user: user.toPublicJSON(),
        accessToken,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
  }
};

// @POST /api/auth/logout
exports.logout = async (req, res) => {
  try {
    const redis = getRedis();
    if (redis && req.user) {
      await redis.del(`refresh:${req.user._id}`);
    }

    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Logout failed.' });
  }
};

// @POST /api/auth/refresh
exports.refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) return res.status(401).json({ success: false, message: 'No refresh token.' });

    const decoded = verifyRefreshToken(token);

    // Verify against Redis
    const redis = getRedis();
    if (redis) {
      const storedToken = await redis.get(`refresh:${decoded.id}`);
      // Logout and password reset delete the stored token, so a missing one is refused too.
      if (storedToken !== token) {
        return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
      }
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ success: false, message: 'User not found.' });

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id);

    if (redis) {
      await redis.setex(`refresh:${user._id}`, REFRESH_TOKEN_EXPIRE, newRefreshToken);
    }

    setRefreshCookie(res, newRefreshToken);

    res.json({
      success: true,
      data: { accessToken, user: user.toPublicJSON() },
    });
  } catch (error) {
    res.clearCookie('refreshToken');
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
};

// @POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: RESET_REPLY });
    }

    // Generate OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const token = crypto.createHash('sha256').update(otp).digest('hex');

    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + RESET_CODE_TTL_MS;
    await user.save({ validateBeforeSave: false });

    await sendOTPEmail(user, otp);

    res.json({ success: true, message: RESET_REPLY });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Failed to send reset email.' });
  }
};

// @POST /api/auth/reset-password
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, password } = req.body;
    if (![email, otp, password].every((value) => typeof value === 'string' && value)) {
      return res.status(400).json({ success: false, message: 'Email, code and new password are required.' });
    }

    // The code is only valid for the account it was sent to. Without the email, a guess
    // would be tried against every account with an open reset.
    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordToken: crypto.createHash('sha256').update(otp).digest('hex'),
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Invalidate all sessions
    const redis = getRedis();
    if (redis) await redis.del(`refresh:${user._id}`);

    res.json({ success: true, message: 'Password reset successfully. Please log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
};

// @GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
};
