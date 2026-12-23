import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { MessageCircle, ArrowLeft, Loader2, Mail, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

const emailSchema = z.object({ email: z.string().email('Enter a valid email') });
const resetSchema = z.object({
  otp: z.string().length(6, 'Enter the 6-digit code'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: "Passwords don't match", path: ['confirmPassword'] });

const ForgotPasswordPage = () => {
  const [step, setStep] = useState('email'); // email | otp | done
  const [email, setEmail] = useState('');
  const navigate = useNavigate();

  const emailForm = useForm({ resolver: zodResolver(emailSchema) });
  const resetForm = useForm({ resolver: zodResolver(resetSchema) });

  const onSendEmail = async (data) => {
    try {
      await authAPI.forgotPassword(data.email);
      setEmail(data.email);
      setStep('otp');
      toast.success('Reset code sent to your email!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send reset code.');
    }
  };

  const onResetPassword = async (data) => {
    try {
      await authAPI.resetPassword({ email, otp: data.otp, password: data.password });
      setStep('done');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to reset password.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0e0e17] flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-4 shadow-lg shadow-blue-600/30">
            <MessageCircle size={32} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">
            {step === 'done' ? 'Password Reset!' : 'Forgot Password'}
          </h1>
          <p className="text-gray-400 mt-1">
            {step === 'email' && 'Enter your email to receive a reset code'}
            {step === 'otp' && `We sent a 6-digit code to ${email}`}
            {step === 'done' && 'Your password has been reset successfully'}
          </p>
        </div>

        <div className="bg-[#16161f] border border-white/8 rounded-2xl p-8 shadow-glass">
          {step === 'email' && (
            <form onSubmit={emailForm.handleSubmit(onSendEmail)} className="space-y-5">
              <div>
                <label className="text-sm font-medium text-gray-300 block mb-2">Email Address</label>
                <div className="relative">
                  <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    {...emailForm.register('email')}
                    type="email"
                    placeholder="you@example.com"
                    className="input-field pl-11"
                  />
                </div>
                {emailForm.formState.errors.email && (
                  <p className="text-red-400 text-xs mt-1">{emailForm.formState.errors.email.message}</p>
                )}
              </div>
              <button type="submit" disabled={emailForm.formState.isSubmitting} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {emailForm.formState.isSubmitting && <Loader2 size={18} className="animate-spin" />}
                Send Reset Code
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={resetForm.handleSubmit(onResetPassword)} className="space-y-5">
              <div>
                <label className="text-sm font-medium text-gray-300 block mb-2">6-Digit Code</label>
                <input
                  {...resetForm.register('otp')}
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  className="input-field text-center text-2xl tracking-widest font-mono"
                />
                {resetForm.formState.errors.otp && (
                  <p className="text-red-400 text-xs mt-1">{resetForm.formState.errors.otp.message}</p>
                )}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 block mb-2">New Password</label>
                <input {...resetForm.register('password')} type="password" placeholder="Min. 8 characters" className="input-field" />
                {resetForm.formState.errors.password && <p className="text-red-400 text-xs mt-1">{resetForm.formState.errors.password.message}</p>}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 block mb-2">Confirm Password</label>
                <input {...resetForm.register('confirmPassword')} type="password" placeholder="Repeat password" className="input-field" />
                {resetForm.formState.errors.confirmPassword && <p className="text-red-400 text-xs mt-1">{resetForm.formState.errors.confirmPassword.message}</p>}
              </div>
              <button type="submit" disabled={resetForm.formState.isSubmitting} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {resetForm.formState.isSubmitting && <Loader2 size={18} className="animate-spin" />}
                Reset Password
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={32} className="text-green-400" />
              </div>
              <p className="text-gray-400 mb-6">You can now sign in with your new password.</p>
              <button onClick={() => navigate('/login')} className="btn-primary w-full py-3">
                Sign In
              </button>
            </div>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="text-gray-500 hover:text-gray-300 text-sm flex items-center justify-center gap-1 transition-colors">
              <ArrowLeft size={16} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
