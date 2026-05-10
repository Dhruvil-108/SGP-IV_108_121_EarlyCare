import React, { useEffect, useMemo, useState, memo } from 'react';
import { motion } from 'framer-motion';
import { reportAPI } from '../../services/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceDot } from 'recharts';
import { ChevronDown, ChevronUp, Minus, TrendingUp, Activity, HeartPulse, Droplets, FlaskConical } from 'lucide-react';

const DISEASE_CONFIG = {
  diabetes: {
    label: 'Diabetes',
    icon: Activity,
    accent: 'from-sky-500 to-cyan-500',
    stroke: '#3b82f6',
  },
  heart_disease: {
    label: 'Heart Disease',
    icon: HeartPulse,
    accent: 'from-rose-500 to-red-500',
    stroke: '#ef4444',
  },
  hypertension: {
    label: 'Hypertension',
    icon: Droplets,
    accent: 'from-violet-500 to-purple-500',
    stroke: '#8b5cf6',
  },
  cholesterol: {
    label: 'Cholesterol',
    icon: FlaskConical,
    accent: 'from-amber-500 to-orange-500',
    stroke: '#f59e0b',
  },
};

const DISEASE_ORDER = ['diabetes', 'heart_disease', 'hypertension', 'cholesterol'];

const DISEASE_KEY_MATCHERS = {
  diabetes: ['diabetes'],
  heart_disease: ['heartdisease', 'heart'],
  hypertension: ['hypertension', 'bloodpressure', 'bp'],
  cholesterol: ['cholesterol', 'lipid'],
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const normalizeToken = (value) => String(value || '').toLowerCase().replace(/[^a-z]/g, '');

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatDateLabel = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatReportLabel = (index) => `Report ${index + 1}`;

const toRiskPercent = (prediction) => {
  if (!prediction || typeof prediction !== 'object') return null;
  const rawScore = prediction.risk_score ?? prediction.score ?? prediction.score_percent;
  const numeric = toNumber(rawScore);
  if (numeric == null) return null;
  const value = numeric <= 1 ? numeric * 100 : numeric;
  return clamp(Math.round(value), 0, 100);
};

const reportBelongsToDisease = (report, disease) => {
  const diseaseType = normalizeToken(report?.disease_type);
  if (!diseaseType) return false;
  return DISEASE_KEY_MATCHERS[disease].some((matcher) => diseaseType.includes(matcher));
};

const extractDiseasePrediction = (report, disease) => {
  const predictions = report?.risk_predictions;
  if (!predictions || typeof predictions !== 'object') return null;

  const matcherSet = DISEASE_KEY_MATCHERS[disease];
  const entries = Object.entries(predictions);
  for (const [key, prediction] of entries) {
    const normalizedKey = normalizeToken(key);
    if (matcherSet.some((matcher) => normalizedKey === matcher || normalizedKey.includes(matcher))) {
      return prediction;
    }
  }
  return null;
};

const getRiskLevel = (score) => {
  const value = Number(score);
  if (!Number.isFinite(value)) return 'Unknown Risk';
  if (value >= 0 && value < 30) return 'Low Risk';
  if (value >= 30 && value < 50) return 'Mild Risk';
  if (value >= 50 && value < 70) return 'Moderate Risk';
  if (value >= 70 && value < 85) return 'High Risk';
  if (value >= 85 && value <= 100) return 'Critical Risk';
  return 'Unknown Risk';
};

const getRiskTone = (level) => {
  if (level === 'Critical') return 'red';
  if (level === 'High') return 'orange';
  if (level === 'Moderate') return 'yellow';
  return 'green';
};

const getTrendMeta = (latest, previous) => {
  if (latest == null) {
    return { label: 'No trend', direction: 'stable', icon: Minus, detail: 'Upload reports to start tracking trends.' };
  }

  if (previous == null) {
    return { label: 'New', direction: 'stable', icon: Minus, detail: 'Need one more report to compare.' };
  }

  if (latest > previous) {
    return {
      label: 'Increasing',
      direction: 'increasing',
      icon: ChevronUp,
      detail: `${Math.abs(latest - previous).toFixed(0)} pts higher than the previous report`,
    };
  }

  if (latest < previous) {
    return {
      label: 'Decreasing',
      direction: 'decreasing',
      icon: ChevronDown,
      detail: `${Math.abs(latest - previous).toFixed(0)} pts lower than the previous report`,
    };
  }

  return { label: 'Stable', direction: 'stable', icon: Minus, detail: 'No change from the previous report.' };
};

const getTrendBadgeClass = (direction) => {
  if (direction === 'increasing') return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/15';
  if (direction === 'decreasing') return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/15';
  return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/15';
};

const getRiskBadgeClass = (tone) => {
  if (tone === 'red') return 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/15';
  if (tone === 'orange') return 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/15';
  if (tone === 'yellow') return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/15';
  return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/15';
};

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;

  return (
    <div className="glass-card p-3 shadow-xl !border-slate-200/50 dark:!border-slate-700/50 text-xs">
      <p className="font-semibold text-slate-900 dark:text-white mb-1">{label}</p>
      {point?.uploadLabel && <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">Uploaded {point.uploadLabel}</p>}
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <div className="w-2 h-2 rounded-full" style={{ background: entry.color }} />
          <span className="font-medium">Risk score:</span>
          <span className="font-bold">{entry.value}%</span>
        </div>
      ))}
    </div>
  );
};

const TrendCard = memo(function TrendCard({ disease, data }) {
  const config = DISEASE_CONFIG[disease];
  const latest = data?.length ? data[data.length - 1] : null;
  const previous = data?.length > 1 ? data[data.length - 2] : null;
  const trend = getTrendMeta(latest?.score, previous?.score);
  const riskLevel = getRiskLevel(latest?.score);
  const riskTone = getRiskTone(riskLevel);
  const Icon = config.icon;
  const displayData = data?.slice(-10) || [];
  const reportCountLabel = `${displayData.length} report${displayData.length === 1 ? '' : 's'}`;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-700/60 bg-white/90 dark:bg-slate-900/80 shadow-[0_14px_40px_rgba(15,23,42,0.08)] hover:shadow-[0_18px_55px_rgba(15,23,42,0.14)] transition-all duration-300"
    >
      <div className={`h-1 bg-gradient-to-r ${config.accent}`} />
      <div className="p-5 sm:p-6 h-full flex flex-col">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${config.accent} flex items-center justify-center shadow-md shadow-slate-900/10 flex-shrink-0`}>
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h4 className="font-display font-bold text-slate-900 dark:text-white truncate">{config.label}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">Last {reportCountLabel}</p>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${getRiskBadgeClass(riskTone)}`}>
            {riskLevel}
          </span>
        </div>

        {displayData.length ? (
          <>
            <div className="h-40 sm:h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={displayData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`line-${disease}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={config.stroke} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={config.stroke} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                  <XAxis dataKey="reportLabel" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} minTickGap={18} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} domain={[0, 100]} width={30} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke={config.stroke}
                    strokeWidth={3}
                    dot={{ r: 3.5, fill: config.stroke, strokeWidth: 0 }}
                    activeDot={{ r: 6, stroke: config.stroke, strokeWidth: 2, fill: '#fff' }}
                    fill={`url(#line-${disease})`}
                  />
                  {latest?.score != null && <ReferenceDot x={latest.reportLabel} y={latest.score} r={3} fill={config.stroke} stroke="none" />}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Latest risk score</p>
                <p className="text-2xl font-display font-extrabold text-slate-900 dark:text-white">
                  {latest?.score != null ? `${latest.score}%` : 'N/A'}
                </p>
              </div>

              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${getTrendBadgeClass(trend.direction)}`}>
                <trend.icon className="w-3.5 h-3.5" />
                {trend.label}
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-5">
              {trend.detail}
            </p>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No trend data available</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">No data yet. Upload a report for this disease to see trend.</p>
          </div>
        )}
      </div>
    </motion.div>
  );
});

function HealthTrends() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const fetchReports = async (withLoader = false) => {
      if (withLoader) setLoading(true);
      try {
        const res = await reportAPI.getReports();
        if (!mounted) return;
        setReports(Array.isArray(res.data?.reports) ? res.data.reports : []);
      } catch (err) { /* silent */ }
      finally {
        if (mounted && withLoader) setLoading(false);
      }
    };

    fetchReports(true);

    const intervalId = setInterval(() => fetchReports(false), 15000);
    const onFocus = () => fetchReports(false);
    window.addEventListener('focus', onFocus);

    return () => {
      mounted = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const diseaseSeries = useMemo(() => {
    const sortedReports = [...reports]
      .filter((report) => report && report.upload_date)
      .sort((a, b) => new Date(a.upload_date) - new Date(b.upload_date));

    const buildSeries = (disease) => {
      const diseaseReports = [];

      sortedReports.forEach((report) => {
        if (!reportBelongsToDisease(report, disease)) return;

        const prediction = extractDiseasePrediction(report, disease);
        const score = toRiskPercent(prediction);
        if (score == null) return;

        diseaseReports.push({
          date: report.upload_date,
          uploadLabel: formatDateLabel(report.upload_date),
          score,
        });
      });

      return diseaseReports.map((point, index) => ({
        ...point,
        reportLabel: formatReportLabel(index),
      }));
    };

    return {
      diabetes: buildSeries('diabetes'),
      heart_disease: buildSeries('heart_disease'),
      hypertension: buildSeries('hypertension'),
      cholesterol: buildSeries('cholesterol'),
    };
  }, [reports]);

  const cards = useMemo(() => DISEASE_ORDER.map((disease) => ({
    disease,
    data: diseaseSeries[disease] || [],
  })), [diseaseSeries]);

  if (loading) {
    return (
      <div className="glass-card p-6">
        <div className="skeleton h-6 w-44 mb-4" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(4)].map((_, index) => (
            <div key={index} className="rounded-2xl border border-slate-200/70 dark:border-slate-700/60 bg-white/80 dark:bg-slate-900/70 p-5">
              <div className="skeleton h-5 w-32 mb-4" />
              <div className="skeleton h-44 w-full rounded-xl" />
              <div className="skeleton h-4 w-24 mt-4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const hasAnyData = cards.some((card) => card.data.length > 0);

  if (!hasAnyData) {
    return (
      <div className="glass-card p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center">
            <TrendingUp className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400" />
          </div>
          <h3 className="font-display font-bold text-slate-900 dark:text-white">Health Trends</h3>
        </div>
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center bg-slate-50/70 dark:bg-slate-800/40">
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">No trend data available</p>
          <p className="text-xs text-slate-500 mt-1">Upload medical reports to see disease-specific health windows here.</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="glass-card p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center">
            <TrendingUp className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="font-display font-bold text-slate-900 dark:text-white">Health Trends</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Disease trend windows from your latest reports</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:gap-5">
        {cards.map((card) => (
          <TrendCard key={card.disease} disease={card.disease} data={card.data} />
        ))}
      </div>
    </motion.div>
  );
}

export default HealthTrends;
