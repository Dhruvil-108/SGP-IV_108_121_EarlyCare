import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import Logo from '../components/Common/Logo';
import {
  Shield, Upload, Brain, Activity, Lock, Sparkles,
  TrendingUp, ArrowRight, AlertTriangle, Heart,
  ChevronRight, Check, FileText, Zap
} from 'lucide-react';

/* ─────────────── Animated Counter Hook ─────────────── */
function useCountUp(end, duration = 1200, startOnView = true) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-50px' });

  useEffect(() => {
    if (!startOnView || !inView) return;
    let start = 0;
    const step = end / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [end, duration, inView, startOnView]);

  return { count, ref };
}

/* ─────────────── Floating Risk Preview Card ─────────────── */
const FloatingCard = ({ label, value, color, delay, className }) => (
  <motion.div
    initial={{ opacity: 0, y: 20, scale: 0.9 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ delay, duration: 0.6, ease: 'easeOut' }}
    className={`absolute glass-card px-4 py-3 flex items-center gap-3 ${className}`}
  >
    <div className={`w-3 h-3 rounded-full ${color}`} />
    <div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{label}</p>
      <p className="text-sm font-bold text-slate-900 dark:text-white">{value}</p>
    </div>
  </motion.div>
);

/* ─────────────── Health Dashboard Mockup ─────────────── */
const DashboardMockup = () => (
  <div className="relative w-full max-w-md mx-auto">
    {/* Main Card */}
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
      className="glass-card p-6 space-y-5 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium">Overall Health Score</p>
          <p className="text-3xl font-display font-extrabold text-slate-900 dark:text-white">87<span className="text-lg text-blue-500">/100</span></p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/30">
          <Heart className="w-7 h-7 text-white" />
        </div>
      </div>

      {/* Mini Chart Lines */}
      <div className="h-24 flex items-end gap-1.5">
        {[40, 55, 45, 65, 50, 72, 60, 80, 68, 75, 82, 87].map((h, i) => (
          <motion.div
            key={i}
            initial={{ height: 0 }}
            animate={{ height: `${h}%` }}
            transition={{ delay: 0.8 + i * 0.05, duration: 0.5, ease: 'easeOut' }}
            className={`flex-1 rounded-t-md ${i >= 10 ? 'bg-gradient-to-t from-blue-500 to-blue-400' :
              i >= 8 ? 'bg-gradient-to-t from-blue-400 to-blue-300' :
                'bg-blue-200/60 dark:bg-blue-500/20'
              }`}
          />
        ))}
      </div>

      {/* Mini Risk Row */}
      <div className="flex gap-2">
        {[
          { label: 'Diabetes', level: 'Low', color: 'bg-green-500' },
          { label: 'Heart', level: 'Medium', color: 'bg-amber-500' },
          { label: 'BP', level: 'Low', color: 'bg-green-500' },
        ].map((item, i) => (
          <div key={i} className="flex-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3 py-2.5 text-center">
            <p className="text-[10px] text-slate-500 mb-1">{item.label}</p>
            <div className="flex items-center justify-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${item.color}`} />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{item.level}</span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>

    {/* Floating Previews */}
    <FloatingCard
      label="Glucose Level" value="98 mg/dL"
      color="bg-green-500" delay={1.2}
      className="-top-4 -left-8 z-10 shadow-lg"
    />
    <FloatingCard
      label="HbA1c" value="5.4%"
      color="bg-green-500" delay={1.4}
      className="-bottom-2 -right-6 z-10 shadow-lg"
    />
    <FloatingCard
      label="Cholesterol" value="210 mg/dL"
      color="bg-amber-500" delay={1.6}
      className="top-1/3 -right-12 z-10 shadow-lg"
    />
  </div>
);

/* ─────────────── Step Card ─────────────── */
const StepCard = ({ number, icon: Icon, title, description, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-40px' }}
    transition={{ delay, duration: 0.5 }}
    className="relative glass-card-hover p-6 text-center group"
  >
    <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/40 transition-shadow">
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div className="absolute -top-3 -left-3 w-8 h-8 rounded-full bg-white dark:bg-slate-800 border-2 border-blue-500 flex items-center justify-center text-xs font-bold text-blue-600 shadow-md">
      {number}
    </div>
    <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2">{title}</h3>
    <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
  </motion.div>
);

/* ─────────────── Bento Benefit Card ─────────────── */
const BentoCard = ({ icon: Icon, title, description, className, children, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-40px' }}
    transition={{ delay, duration: 0.5 }}
    className={`glass-card-hover p-6 overflow-hidden relative group ${className}`}
  >
    <div className="relative z-10">
      <div className="w-11 h-11 rounded-xl bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center mb-4">
        <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
      </div>
      <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
    </div>
    {children}
  </motion.div>
);

/* ─────────────── Stat Counter ─────────────── */
const StatCounter = ({ label, end, suffix, decimal }) => {
  const { count, ref } = useCountUp(end, 1500);
  return (
    <div ref={ref} className="text-center">
      <p className="text-3xl sm:text-4xl font-display font-extrabold text-slate-900 dark:text-white">
        {decimal ? count.toFixed(1) : count.toLocaleString()}{suffix}
      </p>
      <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">{label}</p>
    </div>
  );
};

/* ═════════════════════════════════════
   MAIN LANDING PAGE COMPONENT
   ═════════════════════════════════════ */
function Home() {
  const navigate = useNavigate();
  const isAuthenticated = !!localStorage.getItem('authToken');

  const stats = [
    { label: 'Reports Analyzed', end: 12400, suffix: '+' },
    { label: 'AI Accuracy', end: 95.3, suffix: '%', decimal: true },
    { label: 'Users Protected', end: 6800, suffix: '+' },
  ];

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark overflow-hidden">
      {/* ═══════ NAVBAR ═══════ */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50">
        <div className="section-container flex justify-between items-center h-16">
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate('/')}>
            <Logo />
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <button onClick={() => navigate('/dashboard')} className="btn-primary text-sm">
                Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button onClick={() => navigate('/login')} className="btn-ghost text-sm hidden sm:inline-flex">
                  Sign In
                </button>
                <button onClick={() => navigate('/signup')} className="btn-primary text-sm">
                  Get Started <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ═══════ HERO SECTION ═══════ */}
      <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-28 grain-overlay">
        {/* Background Effects */}
        <div className="bg-blob w-[500px] h-[500px] bg-blue-500/20 -top-32 -right-32" />
        <div className="bg-blob w-[400px] h-[400px] bg-indigo-500/15 bottom-0 -left-24" />
        <div className="bg-blob w-[300px] h-[300px] bg-sky-400/10 top-1/3 left-1/3" />

        <div className="section-container relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left — Copy */}
            <div className="max-w-xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/20 text-blue-700 dark:text-blue-400 text-sm font-medium mb-6">
                  <Zap className="w-4 h-4" />
                  AI-Powered Health Intelligence
                </div>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.6 }}
                className="text-4xl sm:text-5xl lg:text-[3.5rem] font-display font-extrabold leading-[1.1] mb-6"
              >
                Detect Risk.{' '}
                <span className="gradient-text">Before It Becomes Reality.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.6 }}
                className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed mb-8 text-balance"
              >
                Upload your medical reports. Our AI reads between the lines — predicting
                diabetes, heart disease, and hypertension risk before symptoms appear.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="flex flex-wrap gap-4"
              >
                {!isAuthenticated && (
                  <>
                    <button onClick={() => navigate('/signup')} className="btn-primary text-base px-8 py-4">
                      Get Started Free
                      <ArrowRight className="w-5 h-5" />
                    </button>
                    <button onClick={() => {
                      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                    }} className="btn-ghost text-base px-8 py-4">
                      See How It Works
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
                {isAuthenticated && (
                  <button onClick={() => navigate('/dashboard')} className="btn-primary text-base px-8 py-4">
                    Go to Dashboard
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
              </motion.div>
            </div>

            {/* Right — Dashboard Mockup */}
            <div className="hidden lg:block">
              <DashboardMockup />
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ STATS BAR ═══════ */}
      <section className="py-12 border-y border-slate-200/60 dark:border-slate-700/30 bg-white/50 dark:bg-slate-900/30 backdrop-blur-sm">
        <div className="section-container">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {stats.map((stat, i) => (
              <StatCounter key={i} {...stat} />
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ HOW IT WORKS ═══════ */}
      <section id="how-it-works" className="py-24 relative">
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-3 tracking-wide uppercase">How It Works</p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold mb-4">Three Simple Steps</h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              From report upload to actionable insights in under a minute
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            {/* Connector Lines */}
            <div className="hidden md:block absolute top-1/2 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-300/40 to-transparent -translate-y-1/2 z-0" />

            <StepCard
              number={1} icon={Upload}
              title="Upload Report"
              description="Simply upload your medical lab reports in PDF format. We support all standard blood tests."
              delay={0.1}
            />
            <StepCard
              number={2} icon={Brain}
              title="AI Analysis"
              description="Our NLP engine extracts parameters and ML models predict risks for 4 major diseases."
              delay={0.2}
            />
            <StepCard
              number={3} icon={Shield}
              title="Get Insights"
              description="Receive risk scores, preventive suggestions, and track your health trends over time."
              delay={0.3}
            />
          </div>
        </div>
      </section>

      {/* ═══════ BENEFITS BENTO GRID ═══════ */}
      <section className="py-24 relative">
        <div className="bg-blob w-[400px] h-[400px] bg-indigo-400/10 -top-20 right-0" />
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-3 tracking-wide uppercase">
              Why EarlyCare
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold mb-4">
              Built for Confidence
            </h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Every feature designed to give you clarity and control over your health
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-5">
            <BentoCard
              icon={Activity} title="Early Detection"
              description="Identify health risks before they become serious conditions. Our AI catches patterns that routine checkups often miss."
              className="md:row-span-1" delay={0.1}
            >
              {/* EKG Mini Animation */}
              <div className="mt-4 h-12 flex items-center gap-0.5 opacity-30">
                {[...Array(30)].map((_, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-blue-500 rounded-full transition-all"
                    style={{ height: `${Math.abs(Math.sin(i * 0.8)) * 100}%`, minHeight: '2px' }}
                  />
                ))}
              </div>
            </BentoCard>

            <BentoCard
              icon={Lock} title="Privacy First"
              description="Your medical data is encrypted end-to-end. Administrators can never access raw health data — only anonymized statistics."
              delay={0.2}
            />

            <BentoCard
              icon={Sparkles} title="Actionable Insights"
              description="Don't just see numbers — get personalized, disease-specific preventive recommendations you can act on today."
              delay={0.3}
            />

            <BentoCard
              icon={TrendingUp} title="Track Progress"
              description="Compare reports over time, visualize trends, and see exactly how your lifestyle changes are impacting your health markers."
              delay={0.4}
            >
              {/* Mini Chart */}
              <div className="mt-4 flex items-end gap-1 h-10 opacity-30">
                {[30, 45, 38, 55, 42, 60, 52, 70, 65, 80].map((h, i) => (
                  <div key={i} className="flex-1 bg-green-500 rounded-t" style={{ height: `${h}%` }} />
                ))}
              </div>
            </BentoCard>
          </div>
        </div>
      </section>

      {/* ═══════ DISEASES WE PREDICT ═══════ */}
      <section className="py-24 bg-white/50 dark:bg-slate-900/30 border-y border-slate-200/60 dark:border-slate-700/30">
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-3 tracking-wide uppercase">
              Disease Prediction
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold mb-4">
              Powered by Precision AI
            </h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Trained on thousands of clinical records with 95%+ accuracy
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: '🩺', name: 'Diabetes', accuracy: '99.5%', color: 'from-sky-500 to-cyan-500' },
              { icon: '❤️', name: 'Heart Disease', accuracy: '99.8%', color: 'from-red-500 to-rose-500' },
              { icon: '🩸', name: 'Hypertension', accuracy: '99.8%', color: 'from-violet-500 to-purple-500' },
              { icon: '⚗️', name: 'Cholesterol', accuracy: '98.2%', color: 'from-amber-500 to-orange-500' },
            ].map((disease, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="glass-card-hover p-6 text-center"
              >
                <div className="text-4xl mb-4">{disease.icon}</div>
                <h3 className="font-display font-bold text-slate-900 dark:text-white mb-2">{disease.name}</h3>
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r ${disease.color} text-white text-xs font-semibold`}>
                  <Check className="w-3 h-3" />
                  {disease.accuracy} accuracy
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ MEDICAL DISCLAIMER ═══════ */}
      <section className="py-6">
        <div className="section-container">
          <div className="bg-amber-50/80 dark:bg-amber-500/5 backdrop-blur-sm border border-amber-200/60 dark:border-amber-500/20 rounded-2xl px-6 py-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h4 className="font-display font-bold text-slate-900 dark:text-white text-sm mb-1">Medical Disclaimer</h4>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                EarlyCare is a preventive monitoring tool, not a diagnostic service. All analysis is for informational purposes only.
                Always consult a qualified physician for medical decisions and diagnosis.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ CTA ═══════ */}
      {!isAuthenticated && (
        <section className="py-24 relative overflow-hidden grain-overlay">
          <div className="absolute inset-0 bg-brand-gradient opacity-[0.06]" />
          <div className="bg-blob w-[500px] h-[500px] bg-blue-500/20 -bottom-32 left-1/4" />

          <div className="section-container relative z-10 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl sm:text-4xl font-display font-extrabold mb-4">
                Start Protecting Your Health Today
              </h2>
              <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-8">
                Join thousands of users who are taking proactive control of their health with AI.
              </p>
              <button onClick={() => navigate('/signup')} className="btn-primary text-base px-10 py-4">
                Create Free Account
                <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          </div>
        </section>
      )}

      {/* ═══════ FOOTER ═══════ */}
      <footer className="py-10 border-t border-slate-200/60 dark:border-slate-700/30">
        <div className="section-container">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Logo className="w-8 h-8" textClassName="text-base text-slate-900 dark:text-white" />
            </div>
            <p className="text-sm text-slate-400">
              © 2026 EarlyCare. All rights reserved. Made with ♥ for better health.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
