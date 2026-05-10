import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Mail, Lock, ArrowRight, ArrowLeft, Loader2, Check, KeyRound } from 'lucide-react';
import { authAPI } from '../../services/api';
import { showToast } from '../../utils/toast';

const StepIndicator = ({ currentStep }) => (
  <div className="flex items-center justify-center gap-2 mb-10">
    {[1, 2, 3].map((step, i) => (
      <React.Fragment key={step}>
        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 ${step < currentStep ? 'bg-green-500 text-white shadow-md shadow-green-500/30' :
            step === currentStep ? 'bg-brand-gradient text-white shadow-md shadow-blue-500/30 scale-110' :
              'bg-slate-200 dark:bg-slate-700 text-slate-500'
          }`}>
          {step < currentStep ? <Check className="w-4 h-4" /> : step}
        </div>
        {i < 2 && (
          <div className={`w-12 h-1 rounded-full transition-all duration-500 ${step < currentStep ? 'bg-green-500' : 'bg-slate-200 dark:bg-slate-700'
            }`} />
        )}
      </React.Fragment>
    ))}
  </div>
);

const OTPInput = ({ value, onChange, error }) => {
  const refs = useRef([]);
  const otp = value.padEnd(6, ' ').split('');

  const handleInput = (index, val) => {
    if (!/^\d?$/.test(val)) return;
    const newOtp = [...otp];
    newOtp[index] = val;
    onChange(newOtp.join('').trim());
    if (val && index < 5) refs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index].trim() && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const data = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(data);
    if (data.length === 6) refs.current[5]?.focus();
  };

  return (
    <div className="flex justify-center gap-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <input
          key={i}
          ref={el => refs.current[i] = el}
          type="text" inputMode="numeric" maxLength={1}
          value={otp[i]?.trim() || ''}
          onChange={(e) => handleInput(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          className={`w-12 h-14 text-center text-xl font-bold rounded-xl border-2 transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500
            ${error ? 'border-red-400 animate-[shake_0.3s_ease-in-out] bg-red-50 dark:bg-red-500/5' :
              'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-900 dark:text-white'}`}
        />
      ))}
    </div>
  );
};

function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpError, setOtpError] = useState(false);

  const handleSendOTP = async (e) => {
    e.preventDefault();
    if (!email) { setError('Please enter your email'); return; }
    setLoading(true); setError('');
    try {
      await authAPI.forgotPassword({ email });
      showToast.info('OTP sent', 'Check your email inbox.');
      setStep(2);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to send OTP';
      showToast.error('Request failed', msg);
      setError(msg);
    } finally { setLoading(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) { setError('Enter the 6-digit code'); setOtpError(true); return; }
    setLoading(true); setError(''); setOtpError(false);
    try {
      await authAPI.verifyResetOTP({ email, otp });
      setStep(3);
    } catch (err) {
      const msg = err.response?.data?.error || 'Invalid OTP';
      if (msg.toLowerCase().includes('expir')) {
        showToast.warning('OTP expired', 'Request a new code to continue.');
      } else {
        showToast.error('Wrong OTP', 'The code you entered is incorrect.');
      }
      setError(msg);
      setOtpError(true);
    } finally { setLoading(false); }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true); setError('');
    try {
      await authAPI.resetPassword({ email, otp, new_password: newPassword });
      showToast.success('Password reset!', 'You can now sign in with your new password.');
      setStep(4);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      const msg = err.response?.data?.error || 'Reset failed';
      showToast.error('Reset failed', msg);
      setError(msg);
    } finally { setLoading(false); }
  };

  const pageVariants = {
    enter: { opacity: 0, x: 40 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -40 },
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-surface-light dark:bg-surface-dark relative">
      <div className="bg-blob w-[400px] h-[400px] bg-blue-500/10 -top-20 right-0" />
      <div className="bg-blob w-[300px] h-[300px] bg-indigo-500/10 bottom-10 left-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-xl bg-brand-gradient flex items-center justify-center">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <span className="font-display font-bold text-xl text-slate-900 dark:text-white">EarlyCare</span>
        </div>

        {step < 4 && <StepIndicator currentStep={step} />}

        <div className="glass-card p-8">
          {error && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400 text-sm">
              {error}
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.form key="step1" variants={pageVariants} initial="enter" animate="center" exit="exit"
                transition={{ duration: 0.3 }} onSubmit={handleSendOTP}>
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mb-5">
                  <Mail className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">Reset Password</h2>
                <p className="text-slate-500 text-sm mb-6">Enter your email and we'll send you a verification code.</p>
                <div className="mb-6">
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com" className="input-field pl-11" />
                  </div>
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-4">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Send Code <ArrowRight className="w-5 h-5" /></>}
                </button>
              </motion.form>
            )}

            {step === 2 && (
              <motion.form key="step2" variants={pageVariants} initial="enter" animate="center" exit="exit"
                transition={{ duration: 0.3 }} onSubmit={handleVerifyOTP}>
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mb-5">
                  <KeyRound className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">Verify Code</h2>
                <p className="text-slate-500 text-sm mb-6">Enter the 6-digit code sent to <strong className="text-slate-700 dark:text-slate-300">{email}</strong></p>
                <div className="mb-6">
                  <OTPInput value={otp} onChange={setOtp} error={otpError} />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-4">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Verify <ArrowRight className="w-5 h-5" /></>}
                </button>
                <button type="button" onClick={() => { setStep(1); setError(''); }}
                  className="w-full mt-3 py-3 text-sm text-slate-500 hover:text-slate-700 transition flex items-center justify-center gap-1">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
              </motion.form>
            )}

            {step === 3 && (
              <motion.form key="step3" variants={pageVariants} initial="enter" animate="center" exit="exit"
                transition={{ duration: 0.3 }} onSubmit={handleReset}>
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mb-5">
                  <Lock className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">New Password</h2>
                <p className="text-slate-500 text-sm mb-6">Create a strong new password for your account.</p>
                <div className="mb-6 relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)" className="input-field pl-11" />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-4">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Reset Password <ArrowRight className="w-5 h-5" /></>}
                </button>
              </motion.form>
            )}

            {step === 4 && (
              <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }} className="text-center py-6">
                <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-500/10 flex items-center justify-center mx-auto mb-6">
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}>
                    <Check className="w-10 h-10 text-green-600 dark:text-green-400" />
                  </motion.div>
                </div>
                <h2 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">Password Reset!</h2>
                <p className="text-slate-500 text-sm">Redirecting you to the login page...</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="text-center mt-6 text-sm text-slate-500">
          Remember your password? <Link to="/login" className="text-blue-600 font-semibold hover:underline">Sign in</Link>
        </p>
      </motion.div>
    </div>
  );
}

export default ForgotPassword;
