import React, { useState, useCallback, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Check,
  AlertCircle,
  Activity,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { authAPI } from '../../services/api';
import { showToast } from '../../utils/toast';
import AuthLeftPanel from './AuthLeftPanel';

/* ─── Validation schema ─── */
const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(6, 'Password must be at least 6 characters'),
});

/* ═══════════════════════════════════════════════════════════════
   ALPHANUMERIC CAPTCHA COMPONENT
   ═══════════════════════════════════════════════════════════════ */

function generateAlphanumerics() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

const CaptchaImage = ({ code }) => {
  const chars = code.split('');
  return (
    <svg width="200" height="60" className="h-full w-full select-none pointer-events-none" viewBox="0 0 200 60">
      <defs>
        <filter id="distort">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" />
        </filter>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(14,165,233,0.05)" />
          <stop offset="100%" stopColor="rgba(79,70,229,0.05)" />
        </linearGradient>
      </defs>

      <rect width="200" height="60" fill="url(#bgGrad)" />

      {[...Array(8)].map((_, i) => (
        <line
          key={`line-${i}`}
          x1={Math.random() * 200}
          y1={Math.random() * 60}
          x2={Math.random() * 200}
          y2={Math.random() * 60}
          stroke={`rgba(${Math.random() * 100 + 100},${Math.random() * 100 + 100},${Math.random() * 100 + 100},0.1)`}
          strokeWidth="0.5"
        />
      ))}

      {chars.map((char, idx) => (
        <text
          key={`char-${idx}`}
          x={(idx + 0.5) * (200 / 6)}
          y="40"
          fontSize="32"
          fontWeight="bold"
          fontFamily="monospace"
          fill="#0f172a"
          textAnchor="middle"
          filter="url(#distort)"
          opacity="0.9"
          transform={`rotate(${Math.random() * 20 - 10} ${(idx + 0.5) * (200 / 6)} 30)`}
        >
          {char}
        </text>
      ))}
    </svg>
  );
};

const AlphanumericCaptcha = forwardRef(({ onVerified, hasError }, ref) => {
  const [code, setCode] = useState(generateAlphanumerics);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('idle');

  const validateCaptcha = useCallback(() => {
    const normalized = input.toUpperCase();
    if (normalized === code) {
      setStatus('verified');
      onVerified(true);
      return true;
    } else {
      setStatus('wrong');
      onVerified(false);
      return false;
    }
  }, [input, code, onVerified]);

  useImperativeHandle(ref, () => ({
    validate: validateCaptcha,
  }), [validateCaptcha]);

  const refresh = useCallback(() => {
    setCode(generateAlphanumerics());
    setInput('');
    setStatus('idle');
    onVerified(false);
  }, [onVerified]);

  const handleInputChange = (value) => {
    setInput(value.toUpperCase());
    // Clear status when user changes input after verification
    if (status === 'wrong') {
      setStatus('idle');
    }
  };

  const borderColor =
    status === 'verified'
      ? 'border-green-500 ring-2 ring-green-500/20'
      : status === 'wrong' || hasError
      ? 'border-red-400 ring-2 ring-red-400/20 animate-shake'
      : 'border-slate-200 dark:border-[#30363d] focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20';

  return (
    <div className="space-y-1.5">
      <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium">
        Security check
      </label>

      <div
        className={`flex items-stretch gap-3 h-14 rounded-xl border bg-white dark:bg-[#161b22] px-3 transition-all duration-200 ${borderColor}`}
      >
        <ShieldCheck
          className={`w-5 h-5 flex-shrink-0 my-auto transition-colors ${
            status === 'verified' ? 'text-green-500' : 'text-slate-400'
          }`}
        />

        <div className="flex-grow h-full rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
          <CaptchaImage code={code} />
        </div>

        <div className="flex items-center gap-1">
          <input
            type="text"
            inputMode="text"
            maxLength="6"
            value={input}
            onChange={(e) => handleInputChange(e.target.value.replace(/[^A-Z0-9]/g, ''))}
            disabled={status === 'verified'}
            placeholder="Type here"
            className="w-24 bg-transparent text-center font-semibold text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400 disabled:opacity-70 tracking-widest"
          />
        </div>

        <div className="flex items-center gap-1">
          {status === 'verified' && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0"
            >
              <Check className="w-3 h-3 text-white" strokeWidth={3} />
            </motion.div>
          )}
          <button
            type="button"
            onClick={refresh}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors flex-shrink-0"
            title="New challenge"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {(status === 'wrong' || hasError) && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-xs text-red-500 flex items-center gap-1"
          >
            <AlertCircle className="w-3 h-3" />
            {status === 'wrong' ? 'Incorrect — try again' : 'Please complete the captcha'}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
});

AlphanumericCaptcha.displayName = 'AlphanumericCaptcha';

/* ─── Google icon SVG ─── */
const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

/* ─── Apple icon SVG ─── */
const AppleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
  </svg>
);

function Login({ setIsAuthenticated, setIsAdmin }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [siteSettings, setSiteSettings] = useState({ maintenanceMode: false });
  const captchaRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) return;

    const role = localStorage.getItem('userRole') || 'user';
    setIsAuthenticated(true);
    setIsAdmin(role === 'admin');
    navigate(role === 'admin' ? '/admin' : '/dashboard', { replace: true });
  }, [navigate, setIsAdmin, setIsAuthenticated]);

  useEffect(() => {
    let active = true;

    const loadSiteSettings = async () => {
      try {
        const response = await authAPI.getSiteSettings();
        if (active) {
          setSiteSettings(response.data?.settings || {});
        }
      } catch {
        if (active) {
          setSiteSettings({ maintenanceMode: false });
        }
      }
    };

    loadSiteSettings();

    return () => {
      active = false;
    };
  }, []);

  const isMaintenanceMode = siteSettings.maintenanceMode === true;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
  });

  const onSubmit = async (data) => {
    if (isMaintenanceMode) {
      const message = 'The system is currently under maintenance. Please try again later.';
      showToast.error('Maintenance Break', message);
      setServerError('Maintenance Break');
      return;
    }

    // Validate CAPTCHA when sign-in button is clicked
    const isCaptchaValid = captchaRef.current?.validate();
    
    if (!isCaptchaValid) {
      return;
    }

    setLoading(true);
    setServerError('');

    try {
      const response = await authAPI.login({
        email: data.email,
        password: data.password,
      });
      const { token, user } = response.data;

      localStorage.setItem('authToken', token);
      localStorage.setItem('userRole', user.role || 'user');
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userEmail', user.email);
      localStorage.setItem('userId', user.id);

      showToast.success('Welcome back!', 'Redirecting to your dashboard...');
      setSuccess(true);
      setIsAuthenticated(true);

      setTimeout(() => {
        if (user.role === 'admin') {
          setIsAdmin(true);
          navigate('/admin');
        } else {
          navigate('/dashboard');
        }
      }, 300);
    } catch (err) {
      const msg = err.code === 'ERR_NETWORK'
        ? 'Connection failed. Check your internet.'
        : err.response?.data?.error || 'Login failed. Please try again.';
      if (msg === 'Maintenance Break') {
        showToast.error('Maintenance Break', 'The system is currently under maintenance. Please try again later.');
      } else {
        showToast.error('Login failed', msg);
      }
      setServerError(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputBase = (fieldName) => {
    const hasError = errors[fieldName];
    return [
      'w-full h-12 pl-11 pr-4 rounded-xl text-sm font-medium',
      'transition-all duration-200 outline-none border',
      'placeholder:text-slate-400 dark:placeholder:text-slate-500',
      'text-slate-900 dark:text-white',
      hasError
        ? 'border-red-400 ring-2 ring-red-400/20 bg-red-50/50 dark:bg-red-500/5 dark:border-red-500 animate-shake'
        : 'border-slate-200 dark:border-[#30363d] bg-white dark:bg-[#161b22] focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20',
    ].join(' ');
  };

  return (
    <div className="min-h-screen flex bg-[#060912]">
      <AuthLeftPanel />

      <div className="flex-1 flex items-center justify-center relative bg-white dark:bg-[#0d1117] overflow-hidden">
        <div
          className="lg:hidden absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full opacity-[0.08] pointer-events-none"
          style={{ background: '#0ea5e9', filter: 'blur(200px)' }}
        />
        <div
          className="lg:hidden absolute bottom-0 right-0 w-[350px] h-[350px] rounded-full opacity-[0.06] pointer-events-none"
          style={{ background: '#4f46e5', filter: 'blur(180px)' }}
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-[440px] mx-auto px-6 py-8 lg:px-0 relative z-10"
        >
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Activity className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
            <div>
              <span className="font-display font-bold text-lg text-slate-900 dark:text-white">
                EarlyCare
              </span>
              <p className="text-slate-400 text-[10px] leading-none">
                AI-Powered Preventive Healthcare
              </p>
            </div>
          </div>

          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1.5">
            Welcome back
          </p>
          <h1 className="font-display font-bold text-[28px] text-[#0f172a] dark:text-white tracking-tight mb-8">
            Lets get a Quick CheckUp
          </h1>

          {isMaintenanceMode && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
              <p className="text-amber-700 dark:text-amber-300 text-sm font-medium">
                Maintenance Break: sign-in is temporarily disabled.
              </p>
            </div>
          )}

          {/* <div className="flex gap-3 mb-6">
            <button
              type="button"
              className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-[#30363d] bg-white dark:bg-[#161b22] flex items-center justify-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-[#1c2333] transition-all duration-200"
            >
              <GoogleIcon />
              Google
            </button>
            <button
              type="button"
              className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-[#30363d] bg-white dark:bg-[#161b22] flex items-center justify-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-[#1c2333] transition-all duration-200"
            >
              <AppleIcon />
              Apple
            </button>
          </div> */}

          <div className="relative flex items-center mb-6">
            <div className="flex-1 h-px bg-slate-200 dark:bg-[#21262d]" />
            <span className="px-3 text-xs text-slate-400 dark:text-slate-500 font-medium">
              or continue with
            </span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-[#21262d]" />
          </div>

          <AnimatePresence>
            {serverError && (
              <motion.div
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                <p className="text-red-700 dark:text-red-400 text-sm">{serverError}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] transition-colors ${
                    errors.email ? 'text-red-400' : 'text-slate-400'
                  }`}
                />
                <input
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  {...register('email')}
                  className={inputBase('email')}
                />
              </div>
              <AnimatePresence>
                {errors.email && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="mt-1.5 text-xs text-red-500 flex items-center gap-1"
                  >
                    <AlertCircle className="w-3 h-3" />
                    {errors.email.message}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-slate-700 dark:text-[#8b949e] text-sm font-medium">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-sky-600 dark:text-[#58a6ff] text-sm font-medium hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] transition-colors ${
                    errors.password ? 'text-red-400' : 'text-slate-400'
                  }`}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  {...register('password')}
                  className={`${inputBase('password')} !pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" />
                  )}
                </button>
              </div>
              <AnimatePresence>
                {errors.password && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="mt-1.5 text-xs text-red-500 flex items-center gap-1"
                  >
                    <AlertCircle className="w-3 h-3" />
                    {errors.password.message}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <div className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-[18px] h-[18px] rounded-md border-2 border-slate-300 dark:border-slate-600 peer-checked:border-sky-500 peer-checked:bg-sky-500 transition-all duration-200 flex items-center justify-center">
                  <Check
                    className={`w-3 h-3 text-white transition-opacity duration-150 ${
                      rememberMe ? 'opacity-100' : 'opacity-0'
                    }`}
                    strokeWidth={3}
                  />
                </div>
              </div>
              <span className="text-slate-600 dark:text-slate-400 text-sm">
                Remember me for 30 days
              </span>
            </label>

            <AlphanumericCaptcha ref={captchaRef} hasError={false} onVerified={() => {}} />

            <motion.button
              type="submit"
              disabled={loading || success}
              whileHover={!loading && !success ? { scale: 1.01 } : {}}
              whileTap={!loading && !success ? { scale: 0.98 } : {}}
              className={`
                w-full h-[52px] rounded-xl font-semibold text-base text-white
                transition-all duration-200 relative overflow-hidden
                disabled:cursor-not-allowed
                ${
                  success
                    ? 'bg-green-500 shadow-lg shadow-green-500/30'
                    : 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 shadow-lg shadow-sky-500/25 hover:shadow-xl hover:shadow-sky-500/30 hover:brightness-110'
                }
              `}
            >
              <AnimatePresence mode="wait">
                {success ? (
                  <motion.span
                    key="success"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center justify-center gap-2"
                  >
                    <Check className="w-5 h-5" strokeWidth={3} />
                    Signed in!
                  </motion.span>
                ) : loading ? (
                  <motion.span
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Signing in...
                  </motion.span>
                ) : (
                  <motion.span
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center"
                  >
                    Sign In
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </form>

          <p className="text-center mt-6 text-sm text-slate-500 dark:text-[#8b949e]">
            Don't have an account?{' '}
            <Link
              to="/signup"
              className="text-sky-600 dark:text-[#58a6ff] font-semibold hover:underline"
            >
              Create one free →
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

export default Login;
