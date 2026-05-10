import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Upload, Activity, ArrowRight, ArrowUpRight, ArrowDownRight, Minus, Heart, Stethoscope, Droplets, FlaskConical } from 'lucide-react';
import HealthSummary from '../components/Dashboard/HealthSummary';
import HealthTrends from '../components/Dashboard/HealthTrends';
import { analyticsAPI, reportAPI } from '../services/api';

const DISEASE_META = [
  { key: 'diabetes', name: 'Diabetes', icon: Stethoscope, color: 'from-sky-500 to-cyan-500' },
  { key: 'heart_disease', name: 'Heart Disease', icon: Heart, color: 'from-red-500 to-rose-500' },
  { key: 'hypertension', name: 'Hypertension', icon: Droplets, color: 'from-violet-500 to-purple-500' },
  { key: 'cholesterol', name: 'Cholesterol', icon: FlaskConical, color: 'from-amber-500 to-orange-500' },
];

const toPercent = (raw) => {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n <= 1 ? n * 100 : n));
};

const toComparableScore = (prediction) => {
  if (!prediction || typeof prediction !== 'object') return null;
  const raw = prediction.risk_score ?? prediction.score ?? prediction.score_percent;
  const percent = toPercent(raw);
  return Number.isFinite(percent) ? percent : null;
};

const normalizeDiseaseKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[_\s-]/g, '')
  .replace(/[^a-z]/g, '');

const getRiskLevelFromScore = (score) => {
  const value = Number(score);
  if (!Number.isFinite(value)) return 'Unknown Risk';
  const normalized = value <= 1 ? value * 100 : value;
  if (normalized >= 0 && normalized < 30) return 'Low Risk';
  if (normalized >= 30 && normalized < 50) return 'Mild Risk';
  if (normalized >= 50 && normalized < 70) return 'Moderate Risk';
  if (normalized >= 70 && normalized < 85) return 'High Risk';
  if (normalized >= 85 && normalized <= 100) return 'Critical Risk';
  return 'Unknown Risk';
};

const getTrendMeta = (currentScore, previousScore) => {
  if (!Number.isFinite(currentScore)) {
    return {
      label: 'No trend',
      detail: 'Upload reports to compare progress',
      tone: 'neutral',
      icon: Minus,
    };
  }

  if (!Number.isFinite(previousScore)) {
    return {
      label: 'New',
      detail: 'Need one more report to compare',
      tone: 'neutral',
      icon: Minus,
    };
  }

  const delta = currentScore - previousScore;
  const absDelta = Math.abs(delta);

  if (absDelta < 2) {
    return {
      label: 'Stable',
      detail: 'Risk is holding steady',
      tone: 'neutral',
      icon: Minus,
    };
  }

  if (delta < 0) {
    return {
      label: 'Improving',
      detail: `${absDelta.toFixed(0)} pts lower than last report`,
      tone: 'positive',
      icon: ArrowDownRight,
    };
  }

  return {
    label: 'Worsening',
    detail: `${absDelta.toFixed(0)} pts higher than last report`,
    tone: 'negative',
    icon: ArrowUpRight,
  };
};

function Dashboard() {
  const userName = localStorage.getItem('userName') || 'User';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const [summary, setSummary] = useState(null);
  const [risks, setRisks] = useState({});
  const [reports, setReports] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingTrends, setLoadingTrends] = useState(true);

  useEffect(() => {
    const fetchOverview = async (withLoader = false) => {
      if (withLoader) setLoadingOverview(true);
      try {
        const res = await analyticsAPI.getDashboardSummary();
        if (!mounted) return;
        setSummary(res.data?.summary || null);
        setRisks(res.data?.risks || {});
      } catch {
        if (!mounted) return;
        setSummary(null);
        setRisks({});
      } finally {
        if (mounted && withLoader) setLoadingOverview(false);
      }
    };

    const fetchTrendHistory = async (withLoader = false) => {
      if (withLoader) setLoadingTrends(true);
      try {
        const res = await reportAPI.getReports();
        if (!mounted) return;
        setReports(res.data?.reports || []);
      } catch {
        if (!mounted) return;
        setReports([]);
      } finally {
        if (mounted && withLoader) setLoadingTrends(false);
      }
    };

    let mounted = true;
    fetchOverview(true);
    fetchTrendHistory(true);

    const intervalId = setInterval(() => {
      fetchOverview(false);
      fetchTrendHistory(false);
    }, 15000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchOverview(false);
        fetchTrendHistory(false);
      }
    };
    const onFocus = () => {
      fetchOverview(false);
      fetchTrendHistory(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      mounted = false;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const totalReports = summary?.total_reports || 0;
  const hasReports = totalReports > 0;

  const getRiskRecord = (key) => {
    const target = normalizeDiseaseKey(key);
    const directMatch = Object.entries(risks || {}).find(([riskKey]) => normalizeDiseaseKey(riskKey) === target);
    return directMatch ? directMatch[1] : null;
  };

  const diseaseCards = DISEASE_META.map((d) => {
    const record = getRiskRecord(d.key);
    const scorePercent = toPercent(record?.score ?? record?.risk_score ?? record?.score_percent ?? 0);
    const reportHistory = Array.isArray(reports)
      ? [...reports].sort((a, b) => new Date(b?.upload_date || 0) - new Date(a?.upload_date || 0))
      : [];
    const diseaseScoreHistory = reportHistory
      .map((report) => toComparableScore(report?.risk_predictions?.[d.key]))
      .filter((score) => Number.isFinite(score));
    const currentScore = diseaseScoreHistory[0];
    const previousScore = diseaseScoreHistory[1];
    const displayScorePercent = record
      ? scorePercent
      : (Number.isFinite(currentScore) ? currentScore : 0);
    const trend = loadingTrends
      ? {
          label: 'Loading',
          detail: 'Fetching recent report history',
          tone: 'neutral',
          icon: Minus,
        }
      : getTrendMeta(currentScore, previousScore);
    const derivedRisk = hasReports
      ? getRiskLevelFromScore(displayScorePercent || currentScore || record?.score || record?.risk_score || record?.score_percent)
      : 'No Data';

    return {
      ...d,
      risk: derivedRisk,
      scorePercent: hasReports ? displayScorePercent : 0,
      hasData: hasReports && (record || Number.isFinite(currentScore) || displayScorePercent > 0),
      trend,
    };
  });

  const validScores = diseaseCards.filter((d) => d.hasData).map((d) => d.scorePercent);
  const healthScore = validScores.length
    ? Math.max(0, Math.min(100, Math.round(100 - (validScores.reduce((a, b) => a + b, 0) / validScores.length))))
    : null;

  const getRiskStyle = (risk) => {
    if (risk === 'No Data') return { badge: 'bg-slate-200/70 text-slate-600 border border-slate-300/70 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600/70', bar: 'bg-slate-400', glow: '' };
    if (risk === 'Critical Risk') return { badge: 'bg-red-700/20 text-red-600 dark:text-red-300 border border-red-600/50 dark:border-red-500/40', bar: 'bg-red-700', glow: 'shadow-glow-red' };
    if (risk === 'High Risk') return { badge: 'risk-badge-high', bar: 'bg-orange-500', glow: 'shadow-glow-red' };
    if (risk === 'Moderate Risk') return { badge: 'risk-badge-medium', bar: 'bg-amber-500', glow: 'shadow-glow-amber' };
    if (risk === 'Mild Risk') return { badge: 'bg-lime-500/10 text-lime-700 dark:text-lime-300 border border-lime-500/15', bar: 'bg-lime-500', glow: 'shadow-glow-green' };
    if (risk === 'Low Risk') return { badge: 'risk-badge-low', bar: 'bg-green-500', glow: 'shadow-glow-green' };
    return { badge: 'risk-badge-low', bar: 'bg-green-500', glow: 'shadow-glow-green' };
  };

  const getTrendStyle = (tone) => {
    if (tone === 'positive') {
      return { wrapper: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/15', icon: 'text-emerald-500' };
    }
    if (tone === 'negative') {
      return { wrapper: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/15', icon: 'text-rose-500' };
    }
    return { wrapper: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/15', icon: 'text-slate-500' };
  };

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="glass-card p-6 bg-brand-gradient text-white relative overflow-hidden">
            <div className="bg-blob w-[300px] h-[300px] bg-white/10 -top-16 -right-16" />
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold !text-white mb-1">
                  {greeting}, {userName} 👋
                </h1>
                <p className="text-blue-100/80 text-sm">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <div className="text-right">
                  <p className="text-blue-200/70 text-xs">Health Score</p>
                  <p className="text-3xl font-display font-extrabold !text-white">{healthScore != null ? healthScore : '--'}</p>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Activity className="w-8 h-8 text-white" />
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Health Summary Cards */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <HealthSummary />
        </motion.div>

        {/* Health Trends Chart */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="mb-8">
          <HealthTrends />
        </motion.div>

        {/* Risk Overview Cards */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="mb-8">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center">
              <Activity className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">Risk Overview</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {diseaseCards.map((d, i) => {
              const style = getRiskStyle(d.risk);
              return (
                <div key={i} className={`glass-card-hover p-5 ${style.glow}`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${d.color} flex items-center justify-center shadow-md`}>
                      <d.icon className="w-5 h-5 text-white" />
                    </div>
                    <span className={style.badge}>
                      <span className={`w-1.5 h-1.5 rounded-full ${style.bar}`} />
                      {d.risk}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-slate-900 dark:text-white mb-3">{d.name}</h3>
                  <div className="mb-2">
                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                      <span>Risk Score</span>
                      <span className="font-semibold">{hasReports ? `${d.scorePercent.toFixed(0)}%` : 'N/A'}</span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${style.bar} transition-all duration-1000`}
                        style={{ width: `${d.scorePercent}%` }} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Health trend</span>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTrendStyle(d.trend.tone).wrapper}`}>
                      <d.trend.icon className={`w-3.5 h-3.5 ${getTrendStyle(d.trend.tone).icon}`} />
                      {d.trend.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-4">
                    {d.trend.detail}
                  </p>
                  <Link to={hasReports ? '/results' : '/upload-report'}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 mt-3 group">
                    {hasReports ? 'View Details' : 'Upload Report'} <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              );
            })}
          </div>
          {!loadingOverview && !hasReports && (
            <p className="text-sm text-slate-500 mt-4">No reports uploaded yet. Upload your first report to generate personalized risk scores.</p>
          )}
        </motion.div>

        {/* Upload CTA */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <div className="glass-card p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-500/5 dark:to-indigo-500/5 border-blue-200/50 dark:border-blue-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-md shadow-blue-500/20 flex-shrink-0">
                <Upload className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-display font-bold text-slate-900 dark:text-white">Upload your latest report</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Get updated insights with your most recent medical data</p>
              </div>
            </div>
            <Link to="/upload-report" className="btn-primary whitespace-nowrap">
              Upload Now <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default Dashboard;
