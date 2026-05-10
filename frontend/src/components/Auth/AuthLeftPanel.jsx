import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Shield, Bell, Activity, Lock, Sparkles } from 'lucide-react';

/* ─── Mini sparkline SVG ─── */
const Sparkline = ({ color = '#22c55e' }) => (
  <svg viewBox="0 0 80 24" className="w-full h-6 mt-2">
    <defs>
      <linearGradient id={`spark-${color}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.3" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </linearGradient>
    </defs>
    <path
      d="M0 18 L10 14 L20 16 L30 10 L40 12 L50 6 L60 8 L70 4 L80 6"
      fill="none"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M0 18 L10 14 L20 16 L30 10 L40 12 L50 6 L60 8 L70 4 L80 6 L80 24 L0 24 Z"
      fill={`url(#spark-${color})`}
    />
  </svg>
);

/* ─── Floating Card component ─── */
const FloatingCard = ({ children, className = '', delay = 0, duration = 4 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: 0.6 + delay, duration: 0.6 }}
    className={`absolute ${className}`}
  >
    <motion.div
      animate={{ y: [0, -12, 0] }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      className="bg-white/[0.05] border border-white/[0.1] backdrop-blur-xl rounded-2xl p-4 shadow-[0_8px_32px_rgba(14,165,233,0.08)]"
    >
      {children}
    </motion.div>
  </motion.div>
);

/* ─── Dot grid pattern rendered via CSS ─── */
const DotGrid = () => (
  <div
    className="absolute inset-0 opacity-[0.04]"
    style={{
      backgroundImage:
        'radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
    }}
  />
);

export default function AuthLeftPanel() {
  return (
    <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center"
      style={{ background: '#060912' }}
    >
      {/* Layer 1 — Radial gradient base */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, #0f1a35 0%, #060912 70%)',
        }}
      />

      {/* Layer 2 — Sky orb top-left */}
      <div
        className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full"
        style={{
          background: 'rgba(14, 165, 233, 0.12)',
          filter: 'blur(400px)',
        }}
      />

      {/* Layer 3 — Indigo orb bottom-right */}
      <div
        className="absolute -bottom-40 -right-40 w-[450px] h-[450px] rounded-full"
        style={{
          background: 'rgba(79, 70, 229, 0.10)',
          filter: 'blur(350px)',
        }}
      />

      {/* Layer 4 — Dot grid */}
      <DotGrid />

      {/* ─── Content ─── */}
      <div className="relative z-10 w-full max-w-lg px-16 py-16 flex flex-col justify-center h-full">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-3 mb-14"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Activity className="w-5 h-5 text-white" strokeWidth={2.5} />
          </div>
          <div>
            <span className="font-display font-bold text-xl text-white tracking-tight">
              EarlyCare
            </span>
            <p className="text-slate-400 text-[11px] leading-none mt-0.5">
              AI-Powered Preventive Healthcare
            </p>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.6 }}
          className="mb-6"
        >
          <h1 className="font-display font-extrabold text-[42px] leading-[1.1] tracking-tight">
            <span className="text-white">Know Your Risk.</span>
            <br />
            <span className="bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
              Before It Knows You.
            </span>
          </h1>
        </motion.div>

        {/* Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-slate-400 text-base leading-relaxed max-w-sm mb-16"
        >
          Upload a lab report. Our AI predicts diabetes, heart disease, and
          hypertension risk — before symptoms appear.
        </motion.p>

        {/* ─── Floating Cards ─── */}

        {/* Card 1 — Diabetes Risk (top-right corner) */}
        <FloatingCard
          className="top-[8%] right-[2%] w-52 opacity-75 xl:opacity-100 scale-90 xl:scale-100 transition-all duration-300"
          delay={0}
          duration={4}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-red-400/20 to-pink-500/20 flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 text-red-400" />
            </div>
            <span className="text-white/70 text-xs font-medium">
              Diabetes Risk
            </span>
          </div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/15 text-green-400 border border-green-500/20">
              Low Risk
            </span>
            <span className="text-white font-display font-bold text-lg">12%</span>
          </div>
          <Sparkline color="#22c55e" />
        </FloatingCard>

        {/* Card 2 — Heart Health (bottom-left corner) */}
        <FloatingCard
          className="bottom-[12%] left-[1%] w-[220px] opacity-75 xl:opacity-100 scale-90 xl:scale-100 transition-all duration-300"
          delay={0.2}
          duration={5}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-400/20 to-blue-500/20 flex items-center justify-center">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <span className="text-white/70 text-xs font-medium">
              Heart Health Score
            </span>
          </div>
          <p className="text-white font-display font-bold text-2xl mb-0.5">
            84 <span className="text-sm font-normal text-white/40">/ 100</span>
          </p>
          <p className="text-green-400 text-xs font-medium flex items-center gap-1">
            <span>↑</span> 6 points since last report
          </p>
        </FloatingCard>

        {/* Card 3 — Report Ready (bottom-right corner) */}
        <FloatingCard
          className="bottom-[18%] right-[2%] w-56 opacity-75 xl:opacity-100 scale-90 xl:scale-100 transition-all duration-300"
          delay={0.35}
          duration={4.5}
        >
          <div className="relative">
            {/* Unread dot */}
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-sky-500 shadow-lg shadow-sky-500/40" />
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400/20 to-orange-500/20 flex items-center justify-center">
                <Bell className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <span className="text-white/80 text-xs font-semibold">
                Report Ready
              </span>
            </div>
            <p className="text-white/60 text-[11px] leading-snug">
              Your AI analysis is complete
            </p>
            <p className="text-slate-500 text-[10px] mt-1">2 mins ago</p>
          </div>
        </FloatingCard>

        {/* Trust Indicators */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.6 }}
          className="absolute bottom-10 left-16 right-16"
        >
          <div className="flex items-center justify-center gap-3 text-slate-500 text-[13px]">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3 h-3" /> 256-bit encrypted
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" /> 95% AI accuracy
            </span>
            <span className="text-slate-600">•</span>
            <span>★ 12,400+ reports analyzed</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
