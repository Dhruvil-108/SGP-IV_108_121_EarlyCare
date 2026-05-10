import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Check,
  X,
  AlertCircle,
  User,
  Calendar,
  Activity,
} from 'lucide-react';
import { authAPI } from '../../services/api';
import { showToast } from '../../utils/toast';
import AuthLeftPanel from './AuthLeftPanel';

/* ═══════════════════════════════════════════
   VALIDATION SCHEMAS (per step)
   ═══════════════════════════════════════════ */

const step1Schema = z
  .object({
    name: z.string().min(1, 'Full name is required').min(2, 'Name is too short'),
    email: z.string().min(1, 'Email is required').email('Enter a valid email'),
    password: z
      .string()
      .min(1, 'Password is required')
      .min(8, 'At least 8 characters')
      .regex(/[A-Z]/, 'Needs an uppercase letter')
      .regex(/[0-9]/, 'Needs a number')
      .regex(/[^A-Za-z0-9]/, 'Needs a special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const step2Schema = z.object({
  age: z
    .string()
    .min(1, 'Age is required')
    .refine((v) => Number(v) >= 1 && Number(v) <= 120, 'Enter a valid age'),
  gender: z.string().min(1, 'Please select a gender'),
  bloodType: z.string().optional(),
});

/* ═══════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════ */

const GENDERS = ['Male', 'Female', 'Other'];
const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/* ─── Password strength meter ─── */
const PasswordStrengthMeter = ({ password }) => {
  const rules = useMemo(
    () => [
      { label: '8+ characters', test: password.length >= 8 },
      { label: 'Uppercase', test: /[A-Z]/.test(password) },
      { label: 'Number', test: /[0-9]/.test(password) },
      { label: 'Special character', test: /[^A-Za-z0-9]/.test(password) },
    ],
    [password]
  );

  const strength = rules.filter((r) => r.test).length;
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500'];
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  const textColors = [
    'text-red-500',
    'text-orange-500',
    'text-yellow-500',
    'text-green-500',
  ];

  if (!password) return null;

  return (
    <div className="mt-3 space-y-2.5">
      {/* Bar */}
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              i < strength
                ? colors[strength - 1]
                : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>
      <p
        className={`text-xs font-semibold ${
          strength > 0 ? textColors[strength - 1] : 'text-slate-400'
        }`}
      >
        {strength > 0 ? labels[strength - 1] : ''}
      </p>

      {/* Checklist */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        {rules.map((rule) => (
          <span
            key={rule.label}
            className={`flex items-center gap-1.5 text-xs transition-colors duration-200 ${
              rule.test
                ? 'text-green-500'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {rule.test ? (
              <Check className="w-3 h-3" strokeWidth={3} />
            ) : (
              <div className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-600" />
            )}
            {rule.label}
          </span>
        ))}
      </div>
    </div>
  );
};

/* ─── Step Indicator ─── */
const StepIndicator = ({ currentStep }) => {
  const steps = ['Account', 'Personal', 'Done'];
  return (
    <div className="flex items-center justify-center gap-1 mb-8">
      {steps.map((label, i) => {
        const stepNum = i + 1;
        const isCompleted = stepNum < currentStep;
        const isActive = stepNum === currentStep;
        return (
          <React.Fragment key={label}>
            <div className="flex items-center gap-1.5">
              <div
                className={`
                  w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                  transition-all duration-300
                  ${
                    isCompleted
                      ? 'bg-green-500 text-white shadow-md shadow-green-500/30'
                      : isActive
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/30'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                  }
                `}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                ) : (
                  stepNum
                )}
              </div>
              <span
                className={`text-xs font-medium hidden sm:inline ${
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : isCompleted
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`w-8 h-0.5 rounded-full mx-1 transition-all duration-500 ${
                  isCompleted
                    ? 'bg-green-500'
                    : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/* ─── Slide variants ─── */
const slideVariants = {
  enter: (direction) => ({ x: direction > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction) => ({ x: direction > 0 ? -60 : 60, opacity: 0 }),
};

/* ═══════════════════════════════════════════
   SIGNUP COMPONENT
   ═══════════════════════════════════════════ */

function Signup({ setIsAuthenticated }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [success, setSuccess] = useState(false);
  const [siteSettings, setSiteSettings] = useState({ maintenanceMode: false, allowRegistrations: true });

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
          setSiteSettings({ maintenanceMode: false, allowRegistrations: true });
        }
      }
    };

    loadSiteSettings();

    return () => {
      active = false;
    };
  }, []);

  const isRegistrationBlocked = siteSettings.maintenanceMode === true || siteSettings.allowRegistrations === false;

  /* ─── Step 1 form ─── */
  const step1Form = useForm({
    resolver: zodResolver(step1Schema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  /* ─── Step 2 form ─── */
  const step2Form = useForm({
    resolver: zodResolver(step2Schema),
    mode: 'onTouched',
    defaultValues: { age: '', gender: '', bloodType: '' },
  });

  const passwordValue = step1Form.watch('password') || '';
  const confirmPwValue = step1Form.watch('confirmPassword') || '';

  /* ─── Fire confetti ─── */
  const fireConfetti = useCallback(() => {
    const end = Date.now() + 2000;
    const colors = ['#0ea5e9', '#2563eb', '#4f46e5', '#22c55e', '#f59e0b'];
    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  /* ─── Step 1 → 2 ─── */
  const handleStep1 = step1Form.handleSubmit(() => {
    if (isRegistrationBlocked) {
      setServerError(siteSettings.maintenanceMode ? 'Maintenance Break' : 'New registrations are currently disabled');
      return;
    }
    setDirection(1);
    setStep(2);
    setServerError('');
  });

  /* ─── Step 2 → Submit ─── */
  const handleStep2 = step2Form.handleSubmit(async (data) => {
    if (isRegistrationBlocked) {
      setServerError(siteSettings.maintenanceMode ? 'Maintenance Break' : 'New registrations are currently disabled');
      return;
    }

    setLoading(true);
    setServerError('');

    const step1 = step1Form.getValues();
    const payload = {
      name: step1.name,
      email: step1.email,
      password: step1.password,
      age: data.age,
      gender: data.gender.toLowerCase(),
      bloodType: data.bloodType || undefined,
    };

    try {
      const response = await authAPI.signup(payload);
      const { token, user } = response.data;

      localStorage.setItem('authToken', token);
      localStorage.setItem('userRole', 'user');
      localStorage.setItem('userName', user?.name || step1.name);
      localStorage.setItem('userEmail', user?.email || step1.email);

      showToast.success('Account created!', 'Welcome to EarlyCare 🎉');
      setSuccess(true);
      setDirection(1);
      setStep(3);
      fireConfetti();
      setIsAuthenticated(true);

      setTimeout(() => navigate('/dashboard'), 300);
    } catch (err) {
      const msg = err.response?.data?.error || 'Signup failed. Please try again.';
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('exist')) {
        showToast.error('Email already registered', 'An account with this email already exists.');
      } else {
        showToast.error('Sign up failed', msg);
      }
      setServerError(msg);
    } finally {
      setLoading(false);
    }
  });

  /* ─── Input builder ─── */
  const inputBase = (form, fieldName) => {
    const hasError = form.formState.errors[fieldName];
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

  /* ─── Field error helper ─── */
  const FieldError = ({ form, name }) => {
    const err = form.formState.errors[name];
    return (
      <AnimatePresence>
        {err && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-1.5 text-xs text-red-500 flex items-center gap-1"
          >
            <AlertCircle className="w-3 h-3" />
            {err.message}
          </motion.p>
        )}
      </AnimatePresence>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#060912]">
      {/* ─── Left Panel ─── */}
      <AuthLeftPanel />

      {/* ─── Right Panel ─── */}
      <div className="flex-1 flex items-center justify-center relative bg-white dark:bg-[#0d1117] overflow-hidden">
        {/* Mobile gradient orbs */}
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
          {/* ─── Mobile Logo ─── */}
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

          {/* ─── Header ─── */}
          <h1 className="font-display font-bold text-[28px] text-[#0f172a] dark:text-white tracking-tight mb-1">
            Join EarlyCare
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
            Start monitoring your health with AI
          </p>

          {isRegistrationBlocked && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
              <p className="text-amber-700 dark:text-amber-300 text-sm font-medium">
                {siteSettings.maintenanceMode
                  ? 'Maintenance Break: sign-up is temporarily disabled.'
                  : 'New registrations are currently disabled.'}
              </p>
            </div>
          )}

          {/* Step indicator */}
          <StepIndicator currentStep={step} />

          {/* ─── Server Error ─── */}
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

          {/* ─── Step Content (animated) ─── */}
          <div className="relative overflow-hidden">
            <AnimatePresence mode="wait" custom={direction}>
              {/* ═══ STEP 1: Account Details ═══ */}
              {step === 1 && (
                <motion.form
                  key="step1"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  onSubmit={handleStep1}
                  className="space-y-4"
                >
                  <fieldset disabled={isRegistrationBlocked} className="space-y-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400" />
                      <input
                        type="text"
                        placeholder="John Doe"
                        autoComplete="name"
                        {...step1Form.register('name')}
                        className={inputBase(step1Form, 'name')}
                      />
                      {/* Green check when valid & touched */}
                      {step1Form.formState.touchedFields.name &&
                        !step1Form.formState.errors.name &&
                        step1Form.getValues('name') && (
                          <Check className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-green-500" strokeWidth={3} />
                        )}
                    </div>
                    <FieldError form={step1Form} name="name" />
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400" />
                      <input
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        {...step1Form.register('email')}
                        className={inputBase(step1Form, 'email')}
                      />
                    </div>
                    <FieldError form={step1Form} name="email" />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Create a strong password"
                        autoComplete="new-password"
                        {...step1Form.register('password')}
                        className={`${inputBase(step1Form, 'password')} !pr-11`}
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
                    <FieldError form={step1Form} name="password" />
                    <PasswordStrengthMeter password={passwordValue} />
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400" />
                      <input
                        type={showConfirmPw ? 'text' : 'password'}
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        {...step1Form.register('confirmPassword')}
                        className={`${inputBase(step1Form, 'confirmPassword')} !pr-11`}
                      />
                      {/* Match indicator */}
                      {confirmPwValue && (
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                          {passwordValue === confirmPwValue ? (
                            <Check className="w-4 h-4 text-green-500" strokeWidth={3} />
                          ) : (
                            <X className="w-4 h-4 text-red-400" strokeWidth={3} />
                          )}
                        </div>
                      )}
                    </div>
                    <FieldError form={step1Form} name="confirmPassword" />
                  </div>

                  {/* Continue */}
                  <motion.button
                    type="submit"
                    disabled={isRegistrationBlocked}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full h-[52px] rounded-xl font-semibold text-base text-white bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 shadow-lg shadow-sky-500/25 hover:shadow-xl hover:shadow-sky-500/30 hover:brightness-110 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Continue →
                  </motion.button>
                  </fieldset>
                </motion.form>
              )}

              {/* ═══ STEP 2: Personal Info ═══ */}
              {step === 2 && (
                <motion.form
                  key="step2"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  onSubmit={handleStep2}
                  className="space-y-5"
                >
                  <fieldset disabled={isRegistrationBlocked} className="space-y-5">
                  {/* Age + Gender row */}
                  <div className="flex gap-4">
                    {/* Age */}
                    <div className="w-[35%]">
                      <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                        Age
                      </label>
                      <div className="relative">
                        <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400" />
                        <input
                          type="number"
                          min="1"
                          max="120"
                          placeholder="25"
                          {...step2Form.register('age')}
                          className={inputBase(step2Form, 'age')}
                        />
                      </div>
                      <FieldError form={step2Form} name="age" />
                    </div>

                    {/* Gender */}
                    <div className="flex-1">
                      <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                        Gender
                      </label>
                      <div className="flex gap-2">
                        {GENDERS.map((g) => {
                          const selected =
                            step2Form.watch('gender') === g.toLowerCase();
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                step2Form.setValue('gender', g.toLowerCase(), {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                })
                              }
                              className={`
                                flex-1 h-12 rounded-xl text-sm font-medium
                                transition-all duration-200 border
                                ${
                                  selected
                                    ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-400 shadow-sm'
                                    : 'bg-white dark:bg-[#161b22] border-slate-200 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-500'
                                }
                              `}
                            >
                              <span className="flex items-center justify-center gap-1.5">
                                {selected && (
                                  <div className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                )}
                                {g}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <FieldError form={step2Form} name="gender" />
                    </div>
                  </div>

                  {/* Blood Type */}
                  <div>
                    <label className="block text-slate-700 dark:text-[#8b949e] text-sm font-medium mb-1.5">
                      Blood Type{' '}
                      <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {BLOOD_TYPES.map((bt) => {
                        const selected = step2Form.watch('bloodType') === bt;
                        return (
                          <button
                            key={bt}
                            type="button"
                            onClick={() =>
                              step2Form.setValue(
                                'bloodType',
                                selected ? '' : bt,
                                { shouldValidate: true }
                              )
                            }
                            className={`
                              px-4 h-11 rounded-xl text-sm font-medium
                              transition-all duration-200 border
                              ${
                                selected
                                  ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-400 shadow-sm'
                                  : 'bg-white dark:bg-[#161b22] border-slate-200 dark:border-[#30363d] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-500'
                              }
                            `}
                          >
                            {bt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Back / Submit row */}
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDirection(-1);
                        setStep(1);
                      }}
                      className="h-[52px] px-5 rounded-xl border border-slate-200 dark:border-[#30363d] text-slate-600 dark:text-slate-300 font-medium text-sm hover:bg-slate-50 dark:hover:bg-[#161b22] transition-all duration-200"
                    >
                      ← Back
                    </button>
                    <motion.button
                      type="submit"
                      disabled={loading || success}
                      whileHover={!loading ? { scale: 1.01 } : {}}
                      whileTap={!loading ? { scale: 0.98 } : {}}
                      className={`
                        flex-1 h-[52px] rounded-xl font-semibold text-base text-white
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
                        {loading ? (
                          <motion.span
                            key="loading"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center justify-center gap-2"
                          >
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Creating your account...
                          </motion.span>
                        ) : (
                          <motion.span
                            key="idle"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          >
                            Complete Sign Up
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </div>
                      disabled={isRegistrationBlocked || loading || success}
                  </fieldset>
                </motion.form>
              )}

              {/* ═══ STEP 3: Success ═══ */}
              {step === 3 && (
                <motion.div
                  key="step3"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="text-center py-10"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 200,
                      damping: 15,
                      delay: 0.1,
                    }}
                    className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-green-500/30"
                  >
                    <Check className="w-8 h-8 text-white" strokeWidth={3} />
                  </motion.div>
                  <motion.h2
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="font-display font-bold text-2xl text-slate-900 dark:text-white mb-2"
                  >
                    Welcome to EarlyCare! 🎉
                  </motion.h2>
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-slate-500 dark:text-slate-400 text-sm"
                  >
                    Redirecting you to your dashboard...
                  </motion.p>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.7 }}
                    className="mt-4"
                  >
                    <Loader2 className="w-5 h-5 animate-spin text-sky-500 mx-auto" />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ─── Bottom links ─── */}
          {step < 3 && (
            <div className="mt-6 space-y-3">
              <p className="text-center text-sm text-slate-500 dark:text-[#8b949e]">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="text-sky-600 dark:text-[#58a6ff] font-semibold hover:underline"
                >
                  Sign in →
                </Link>
              </p>
              <p className="text-center text-[12px] text-slate-400 dark:text-slate-500 leading-relaxed">
                By signing up, you agree to our{' '}
                <span className="underline cursor-pointer">Terms of Service</span>{' '}
                and{' '}
                <span className="underline cursor-pointer">Privacy Policy</span>.
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

export default Signup;
