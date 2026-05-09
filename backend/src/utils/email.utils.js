const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'Messenger <noreply@messenger.app>',
      to,
      subject,
      html,
      text,
    });
    console.log(`📧 Email sent: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email error:', error.message);
    // Don't throw - just log the error
    return { success: false, error: error.message };
  }
};

const sendPasswordResetEmail = async (user, resetToken) => {
  const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
  return sendEmail({
    to: user.email,
    subject: 'Reset Your Password - Messenger',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; background: #0f0f23; color: #fff;">
        <div style="text-align: center; margin-bottom: 40px;">
          <h1 style="color: #3B82F6; font-size: 28px; margin: 0;">Messenger</h1>
        </div>
        <div style="background: #1a1a2e; border-radius: 16px; padding: 40px;">
          <h2 style="color: #fff; margin-top: 0;">Reset Your Password</h2>
          <p style="color: #94a3b8; line-height: 1.6;">Hi ${user.publicName},</p>
          <p style="color: #94a3b8; line-height: 1.6;">We received a request to reset your password. Click the button below to create a new password. This link expires in 1 hour.</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetUrl}" style="background: #3B82F6; color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">Reset Password</a>
          </div>
          <p style="color: #64748b; font-size: 14px;">If you didn't request this, please ignore this email. Your password will remain unchanged.</p>
          <p style="color: #64748b; font-size: 12px; margin-top: 24px; word-break: break-all;">Or copy this link: ${resetUrl}</p>
        </div>
      </div>
    `,
  });
};

const sendOTPEmail = async (user, otp) => {
  return sendEmail({
    to: user.email,
    subject: 'Your OTP Code - Messenger',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; background: #0f0f23; color: #fff;">
        <div style="text-align: center; margin-bottom: 40px;">
          <h1 style="color: #3B82F6; font-size: 28px; margin: 0;">Messenger</h1>
        </div>
        <div style="background: #1a1a2e; border-radius: 16px; padding: 40px;">
          <h2 style="color: #fff; margin-top: 0;">Your OTP Code</h2>
          <p style="color: #94a3b8;">Hi ${user.publicName}, here's your verification code:</p>
          <div style="text-align: center; margin: 32px 0;">
            <span style="background: #3B82F6; color: #fff; padding: 16px 32px; border-radius: 12px; font-size: 32px; font-weight: 700; letter-spacing: 8px;">${otp}</span>
          </div>
          <p style="color: #64748b; font-size: 14px;">This code expires in 10 minutes. Do not share it with anyone.</p>
        </div>
      </div>
    `,
  });
};

module.exports = { sendEmail, sendPasswordResetEmail, sendOTPEmail };
