/**
 * Admin Dashboard — Unified Slate Dark
 * =====================================
 * Main dashboard overview: stats cards, charts (Recharts), activity feed.
 *
 * API contract (Flask backend):
 *   GET  /api/admin/dashboard         → { data: { metrics, risk_distribution, user_growth, upload_trend, disease_frequency, recent_activities, last_updated } }
 *   POST /api/admin/dashboard/refresh → refreshes cached metrics, then we re-fetch GET
 *
 * Every chart guards against empty / zero data so the UI never crashes.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  FileBarChart,
  AlertTriangle,
  BrainCircuit,
  RefreshCw,
  TrendingUp,
  Activity,
  Clock,
  CheckCircle,
  XCircle,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Area,
  AreaChart,
} from 'recharts';
import { getDashboard, refreshDashboard } from '../../services/adminApi';
import { showToast } from '../../utils/toast';

/* ═══════════════════════════════════════════════════════════════════════════
   UTILITIES
   ═══════════════════════════════════════════════════════════════════════════ */

/** Format a number with commas (1234 → "1,234"). Null / undefined → "—". */
const fmt = (n) => {
  if (n == null || n === '' || (typeof n === 'number' && isNaN(n))) return '—';
  return Number(n).toLocaleString('en-US');
};

/** Clamp percentage 0-100. */
const pct = (v) => Math.min(100, Math.max(0, Number(v) || 0));

/** Format a date string to "Jan 15, 2026, 3:45 PM". Returns "—" on bad input. */
const fmtDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
};

/** Relative-time string: "just now", "5 minutes ago", "2 hours ago", "yesterday", etc. */
const timeAgo = (ts) => {
  if (!ts) return '—';
  try {
    const now = Date.now();
    const then = new Date(ts).getTime();
    if (isNaN(then)) return '—';
    const diffSec = Math.max(0, Math.floor((now - then) / 1000));
    if (diffSec < 30) return 'just now';
    if (diffSec < 60) return `${diffSec} seconds ago`;
    const mins = Math.floor(diffSec / 60);
    if (mins === 1) return '1 minute ago';
    if (mins < 60) return `${mins} minutes ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs === 1) return '1 hour ago';
    if (hrs < 24) return `${hrs} hours ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days} days ago`;
    return fmtDate(ts);
  } catch {
    return '—';
  }
};

/** Short date label for chart axes (e.g. "1/15" from "2026-01-15"). */
const shortDate = (v) => {
  try {
    const d = new Date(v);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  } catch {
    return v;
  }
};

/* ═══════════════════════════════════════════════════════════════════════════
   PALETTE
   ═══════════════════════════════════════════════════════════════════════════ */

const C = {
  blue: '#2cb97d',
  cyan: '#1f8f5e',
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
  violet: '#7aa98a',
  dim: '#64748b',
  muted: '#94a3b8',
  grid: '#334155',
  bg: '#1e293b',
};

const RISK_COLORS = { high: C.red, medium: C.amber, low: C.green };

/* ═══════════════════════════════════════════════════════════════════════════
   SHARED MICRO-COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Recharts tooltip wrapper. */
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-slate-300 font-medium mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || p.stroke || C.blue }} className="font-semibold">
          {p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
        </p>
      ))}
    </div>
  );
};



/** Loading skeleton block. */
const Skeleton = ({ className = '' }) => (
  <div className={`bg-slate-800 rounded-lg animate-pulse ${className}`} />
);

/* ═══════════════════════════════════════════════════════════════════════════
   STAT CARD
   ═══════════════════════════════════════════════════════════════════════════ */

const StatCard = ({ label, value, sub, icon: Icon, accent, trend }) => (
  <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 hover:border-slate-600 transition-colors group">
    <div className="flex items-start justify-between">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-slate-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-white mt-1 tabular-nums">{value}</p>
        {sub && (
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            {trend === 'up' && <ArrowUpRight className="w-3 h-3 text-emerald-400" />}
            {trend === 'down' && <ArrowDownRight className="w-3 h-3 text-red-400" />}
            {sub}
          </p>
        )}
      </div>
      <div className="p-3 rounded-xl shrink-0" style={{ backgroundColor: `${accent}15` }}>
        <Icon className="w-5 h-5" style={{ color: accent }} />
      </div>
    </div>
  </div>
);

/* ═══════════════════════════════════════════════════════════════════════════
   ACTIVITY FEED ITEM
   ═══════════════════════════════════════════════════════════════════════════ */

const activityMeta = (type) => {
  const t = (type || '').toLowerCase();
  if (t.includes('login')) return { color: 'text-[#1f8f5e]', bg: 'bg-[#dff7e8]' };
  if (t.includes('upload') || t.includes('report'))
    return { color: 'text-[#2cb97d]', bg: 'bg-[#dff7e8]' };
  if (t.includes('predict') || t.includes('risk'))
    return { color: 'text-[#7aa98a]', bg: 'bg-[#dff7e8]' };
  if (t.includes('register') || t.includes('signup') || t.includes('create'))
    return { color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
  if (t.includes('delete') || t.includes('deactivat'))
    return { color: 'text-red-400', bg: 'bg-red-500/10' };
  if (t.includes('update') || t.includes('edit') || t.includes('status'))
    return { color: 'text-amber-400', bg: 'bg-amber-500/10' };
  return { color: 'text-slate-400', bg: 'bg-slate-500/10' };
};

const ActivityItem = ({ act }) => {
  const meta = activityMeta(act.action || act.type);
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800/50 transition-colors">
      <div className={`p-2 rounded-lg ${meta.bg} shrink-0`}>
        <Activity className={`w-4 h-4 ${meta.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white truncate">{act.description || act.action || '—'}</p>
        <p className="text-xs text-slate-500 truncate">
          {act.user_name || act.admin_name || act.user || 'System'}
          {act.target_type ? ` · ${act.target_type}` : ''}
        </p>
      </div>
      <span className="text-xs text-slate-500 shrink-0 whitespace-nowrap flex items-center gap-1">
        <Clock className="w-3 h-3" />
        {timeAgo(act.timestamp || act.created_at)}
      </span>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */

const AdminDashboard = () => {
  /* ── State ── */
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  /* ── Fetch dashboard (GET) ── */
  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getDashboard();
      // Backend returns { message, data: { metrics, … } }
      setData(res.data?.data || res.data || {});
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to load dashboard';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  /* ── Refresh dashboard (POST then re-fetch GET) ── */
  const handleRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      await refreshDashboard(); // POST — force metric cache update
      const res = await getDashboard(); // GET  — read fresh data
      setData(res.data?.data || res.data || {});
      showToast.success('Metrics refreshed', 'Dashboard data is up to date.');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Refresh failed';
      setError(msg);
      showToast.error('Refresh failed', msg);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  /* ── Derived (memoised) ── */
  const metrics = useMemo(() => data?.metrics || {}, [data]);

  const riskDist = useMemo(() => data?.risk_distribution || {}, [data]);
  const riskChartData = useMemo(
    () => [
      { name: 'Critical', value: riskDist.Critical || 0, color: RISK_COLORS.high },
      { name: 'High', value: riskDist.High || 0, color: RISK_COLORS.high },
      { name: 'Moderate', value: riskDist.Moderate || 0, color: RISK_COLORS.medium },
      { name: 'Mild', value: riskDist.Mild || 0, color: RISK_COLORS.medium },
      { name: 'Low', value: riskDist.Low || 0, color: RISK_COLORS.low },
    ],
    [riskDist],
  );
  const totalRisk = useMemo(
    () => riskChartData.reduce((s, d) => s + d.value, 0),
    [riskChartData],
  );

  const userGrowth = useMemo(
    () =>
      (data?.user_growth || []).map((d) => ({
        date: d._id || d.date || '',
        count: d.count ?? 0,
      })),
    [data],
  );

  const uploadTrend = useMemo(
    () =>
      (data?.upload_trend || []).map((d) => ({
        date: d._id || d.date || '',
        count: d.count ?? 0,
      })),
    [data],
  );

  const diseaseFreq = useMemo(
    () =>
      (data?.disease_frequency || []).map((d) => ({
        name: (d._id || d.disease || d.name || 'Unknown')
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (l) => l.toUpperCase()),
        count: d.count ?? 0,
      })),
    [data],
  );

  const recentActivities = useMemo(() => data?.recent_activities || [], [data]);

  /* ── Stat cards config ── */
  const statCards = useMemo(
    () => [
      {
        label: 'Total Users',
        value: fmt(metrics.total_users),
        sub: metrics.active_users != null ? `${fmt(metrics.active_users)} active` : null,
        icon: Users,
        accent: C.blue,
        trend: 'up',
      },
      {
        label: 'Reports Uploaded',
        value: fmt(metrics.total_reports),
        sub:
          metrics.recent_uploads != null
            ? `${fmt(metrics.recent_uploads)} this month`
            : null,
        icon: FileBarChart,
        accent: C.cyan,
        trend: 'up',
      },
      {
        label: 'High Risk Alerts',
        value: fmt(riskDist.high ?? 0),
        sub:
          totalRisk > 0
            ? `${pct(((riskDist.high || 0) / totalRisk) * 100).toFixed(1)}% of predictions`
            : null,
        icon: AlertTriangle,
        accent: C.red,
        trend: riskDist.high > 0 ? 'up' : undefined,
      },
      {
        label: 'Total Predictions',
        value: fmt(metrics.total_predictions),
        sub:
          metrics.extraction_success_rate != null
            ? `${pct(metrics.extraction_success_rate)}% extraction success`
            : null,
        icon: BrainCircuit,
        accent: C.violet,
      },
    ],
    [metrics, riskDist, totalRisk],
  );

  /* ══════════════════════════════════════════════════════════════
     LOADING SKELETON
     ══════════════════════════════════════════════════════════════ */
  if (loading && !data) {
    return (
      <div className="space-y-6">
        {/* Header skeleton */}
        <div className="flex items-center justify-between">
          <div>
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64 mt-2" />
          </div>
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>

        {/* Stat cards skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 space-y-3"
            >
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>

        {/* Chart skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════
     RENDER
     ══════════════════════════════════════════════════════════════ */
  return (
    <div className="space-y-6">


      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1">
            Overview of platform activity and health metrics
            {data?.last_updated && (
              <span className="ml-2 text-slate-500">
                · Updated {timeAgo(data.last_updated)}
              </span>
            )}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium
                     text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white
                     transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <XCircle className="w-5 h-5 text-red-400 shrink-0" />
            <p className="text-sm text-red-400">{error}</p>
          </div>
          <button
            onClick={fetchDashboard}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-500/10 text-red-400
                       border border-red-500/20 hover:bg-red-500/20 transition-colors shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
         STAT CARDS
         ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════
         ROW 1 — User Activity Trend + Risk Distribution
         ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── User Activity Trend (AreaChart) ── */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#1f8f5e]" />
            User Activity Trend
          </h3>
          {userGrowth.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={userGrowth}>
                <defs>
                  <linearGradient id="ugGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={C.blue} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={C.blue} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: C.dim, fontSize: 11 }}
                  axisLine={{ stroke: C.grid }}
                  tickFormatter={shortDate}
                />
                <YAxis
                  tick={{ fill: C.dim, fontSize: 11 }}
                  axisLine={{ stroke: C.grid }}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="New Users"
                  stroke={C.blue}
                  fill="url(#ugGrad)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: C.blue, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: C.blue }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-slate-500 text-sm">
              No user activity data available
            </div>
          )}
        </div>

        {/* ── Risk Distribution (PieChart) ── */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            Risk Distribution
          </h3>
          {totalRisk > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={riskChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="value"
                    paddingAngle={3}
                  >
                    {riskChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="#1e293b" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Legend */}
              <div className="flex justify-center gap-5 mt-3">
                {riskChartData.map((r) => (
                  <div key={r.name} className="flex items-center gap-2 text-xs text-slate-400">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: r.color }}
                    />
                    <span>{r.name}</span>
                    <span className="text-slate-500 font-bold tabular-nums">{fmt(r.value)}</span>
                  </div>
                ))}
              </div>

              {/* Proportional bar */}
              <div className="mt-4 h-3 bg-slate-900 rounded-full overflow-hidden flex">
                {riskChartData.map(
                  (r) =>
                    r.value > 0 && (
                      <div
                        key={r.name}
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${(r.value / totalRisk) * 100}%`,
                          backgroundColor: r.color,
                        }}
                      />
                    ),
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-slate-500 text-sm">
              No risk data available
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
         ROW 2 — Report Upload Trend + Predictions by Disease
         ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Upload Trend (BarChart) ── */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <FileBarChart className="w-5 h-5 text-[#2cb97d]" />
            Report Upload Trend
          </h3>
          {uploadTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={uploadTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: C.dim, fontSize: 11 }}
                  axisLine={{ stroke: C.grid }}
                  tickFormatter={shortDate}
                />
                <YAxis
                  tick={{ fill: C.dim, fontSize: 11 }}
                  axisLine={{ stroke: C.grid }}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="count"
                  name="Uploads"
                  fill={C.cyan}
                  radius={[6, 6, 0, 0]}
                  barSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[260px] text-slate-500 text-sm">
              No upload data available
            </div>
          )}
        </div>

        {/* ── Predictions by Disease (Horizontal BarChart) ── */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-[#7aa98a]" />
            Predictions by Disease
          </h3>
          {diseaseFreq.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={diseaseFreq} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: C.dim, fontSize: 11 }}
                  axisLine={{ stroke: C.grid }}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: C.muted, fontSize: 12 }}
                  axisLine={false}
                  width={105}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="count"
                  name="Predictions"
                  fill={C.violet}
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[260px] text-slate-500 text-sm">
              No disease prediction data available
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
         ROW 3 — Quick Stats + Recent Activity Feed
         ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Quick Stats ── */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4">Quick Stats</h3>
          <div className="space-y-4">
            {[
              {
                label: 'Recent Registrations',
                value: fmt(metrics.recent_registrations),
                accent: C.green,
              },
              {
                label: 'Recent Uploads',
                value: fmt(metrics.recent_uploads),
                accent: C.cyan,
              },
              {
                label: 'Active Users',
                value: fmt(metrics.active_users),
                accent: C.blue,
              },
              {
                label: 'Extraction Success',
                value:
                  metrics.extraction_success_rate != null
                    ? `${pct(metrics.extraction_success_rate)}%`
                    : '—',
                accent: C.amber,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-2 border-b border-slate-700/50 last:border-0"
              >
                <span className="text-sm text-slate-400">{row.label}</span>
                <span className="text-sm font-bold text-white tabular-nums">{row.value}</span>
              </div>
            ))}
          </div>

          {/* Extraction success progress bar */}
          {metrics.extraction_success_rate != null && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-slate-500 mb-1">
                <span>Extraction Rate</span>
                <span>{pct(metrics.extraction_success_rate)}%</span>
              </div>
              <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${pct(metrics.extraction_success_rate)}%`,
                    backgroundColor:
                      pct(metrics.extraction_success_rate) >= 80
                        ? C.green
                        : pct(metrics.extraction_success_rate) >= 50
                        ? C.amber
                        : C.red,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* ── Recent Activity Feed ── */}
        <div className="lg:col-span-2 bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            Recent Activity
          </h3>
          {recentActivities.length > 0 ? (
            <div className="space-y-1 max-h-[340px] overflow-y-auto scrollbar-thin">
              {recentActivities.map((act, i) => (
                <ActivityItem key={act._id || i} act={act} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 text-sm gap-2">
              <Activity className="w-8 h-8 opacity-40" />
              <span>No recent activity</span>
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
         ROW 4 — Risk Level Summary Cards
         ═══════════════════════════════════════════════════════════ */}
      {totalRisk > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {riskChartData.map((r) => {
            const percentage = totalRisk > 0 ? pct((r.value / totalRisk) * 100) : 0;
            return (
              <div
                key={r.name}
                className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-400">{r.name} Risk</span>
                  <span
                    className="text-xs font-bold px-2.5 py-0.5 rounded-full border"
                    style={{
                      color: r.color,
                      backgroundColor: `${r.color}15`,
                      borderColor: `${r.color}30`,
                    }}
                  >
                    {fmt(r.value)}
                  </span>
                </div>
                <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: r.color,
                    }}
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                  {percentage.toFixed(1)}% of total predictions
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
