/**
 * Analytics — Unified Slate Dark
 */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, Users, FileText, Clock, Download, RefreshCw, TrendingUp, Calendar, X } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import FancySelect from '../../components/Common/FancySelect';
import { getAnalytics, exportAnalytics } from '../../services/adminApi';

const C = { card: '#ffffff', border: '#DFF7E8', muted: '#7AA98A', dim: '#7AA98A', blue: '#2CB97D', cyan: '#9BE7B1', green: '#2CB97D', yellow: '#F5A623', red: '#E05C5C', violet: '#1F8F5E' };

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (<div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl"><p className="text-slate-300 font-medium mb-1">{label}</p>{payload.map((p, i) => <p key={i} style={{ color: p.color }} className="font-semibold">{p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</p>)}</div>);
};

const Analytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [days, setDays] = useState(30);
  const [exporting, setExporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true); setError(null);
      const res = await getAnalytics({ days });
      const a = res.data?.analytics || res.data || {};
      const overview = a.overview || {};
      const engagement = a.userEngagement || {};
      const diseaseData = a.diseaseAnalytics || [];
      const accuracy = a.predictionAccuracy || {};

      setData({
        totalUsers: overview.totalUsers ?? 0,
        totalReports: overview.totalReports ?? 0,
        userGrowth: overview.userGrowthRate != null ? `${overview.userGrowthRate > 0 ? '+' : ''}${overview.userGrowthRate}%` : null,
        reportGrowth: overview.reportGrowthRate != null ? `${overview.reportGrowthRate > 0 ? '+' : ''}${overview.reportGrowthRate}%` : null,
        avgSessionTime: overview.avgSessionDuration ?? '—',
        activeToday: overview.activeUsersToday ?? 0,
        mlAccuracy: accuracy.overall ?? null,
        predictionModel: 'EarlyCare ML',
        engagementTrend: (engagement.dailyActiveUsers || []).map((v, i) => ({ name: `Day ${i + 1}`, users: v })),
        diseaseAnalysis: diseaseData.map(d => ({
          name: (d.disease || d._id || 'General').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          count: d.count || 0
        })),
        engagementStats: {
          weekly: engagement.weeklyActiveUsers ?? '—',
          monthly: engagement.monthlyActiveUsers ?? '—',
          returningRate: engagement.returningUsers != null ? `${engagement.returningUsers}%` : '—',
        }
      });
    } catch (err) { setError(err.response?.data?.error || 'Failed to load'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [days]);

  const handleExport = async (format) => {
    try {
      setExporting(true); await exportAnalytics({ format, days }); setShowExportModal(false);
    } catch (err) { console.error('Export failed:', err); }
    finally { setExporting(false); }
  };

  const kpis = [
    { label: 'Total Users', value: data?.totalUsers ?? 0, change: data?.userGrowth ?? '—', icon: Users, accent: C.blue },
    { label: 'Total Reports', value: data?.totalReports ?? 0, change: data?.reportGrowth ?? '—', icon: FileText, accent: C.cyan },
    { label: 'Avg Session', value: data?.avgSessionTime ?? '—', sub: data?.activeToday ? `${data.activeToday} active today` : '', icon: Clock, accent: C.yellow },
    { label: 'ML Accuracy', value: data?.mlAccuracy ? `${data.mlAccuracy}%` : '—', sub: data?.predictionModel ?? '', icon: BarChart3, accent: C.green },
  ];

  const engagementTrend = data?.engagementTrend || [];
  const diseaseAnalysis = data?.diseaseAnalysis || [];
  const engagementStats = data?.engagementStats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">Advanced Analytics</h1><p className="text-sm text-slate-400 mt-1">Deep insights into platform performance</p></div>
        <div className="flex items-center gap-3">
          <FancySelect value={days} onChange={e => setDays(parseInt(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </FancySelect>
          <button onClick={() => setShowExportModal(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[#2CB97D] text-white hover:bg-[#1F8F5E] transition-all shadow-md shadow-[#2CB97D]/20">
            <Download className="w-4 h-4" /> Export
          </button>
          <button onClick={fetchData} disabled={loading} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl border border-slate-700 transition-colors">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      {loading ? (
        <div className="flex items-center justify-center min-h-[50vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {kpis.map(k => (
              <div key={k.label} className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5">
                <div className="flex items-start justify-between">
                  <div><p className="text-xs uppercase tracking-wider text-slate-500 font-medium">{k.label}</p><p className="text-2xl font-bold text-white mt-1">{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</p>
                    {k.change && k.change !== '—' && <p className="text-xs text-emerald-400 mt-0.5 flex items-center gap-1"><TrendingUp className="w-3 h-3" />{k.change}</p>}
                    {k.sub && <p className="text-xs text-slate-500 mt-0.5">{k.sub}</p>}
                  </div>
                  <div className="p-3 rounded-xl" style={{ backgroundColor: `${k.accent}15` }}><k.icon className="w-5 h-5" style={{ color: k.accent }} /></div>
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
              <h3 className="text-base font-semibold text-white mb-4">User Engagement Trend</h3>
              {engagementTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={engagementTrend}>
                    <defs><linearGradient id="engGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.blue} stopOpacity={0.3} /><stop offset="100%" stopColor={C.blue} stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" tick={{ fill: C.dim, fontSize: 12 }} axisLine={{ stroke: '#334155' }} />
                    <YAxis tick={{ fill: C.dim, fontSize: 12 }} axisLine={{ stroke: '#334155' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" dataKey="users" stroke={C.blue} fill="url(#engGrad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (<div className="flex items-center justify-center h-[280px] text-slate-500 text-sm">No engagement data</div>)}
              {Object.keys(engagementStats).length > 0 && (
                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-700">
                  {[['Weekly', engagementStats.weekly], ['Monthly', engagementStats.monthly], ['Returning', engagementStats.returningRate]].map(([l, v]) => (
                    <div key={l} className="text-center"><p className="text-xs text-slate-500">{l}</p><p className="text-lg font-bold text-white">{v ?? '—'}</p></div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
              <h3 className="text-base font-semibold text-white mb-4">Disease Analysis</h3>
              {diseaseAnalysis.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={diseaseAnalysis} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                      <XAxis type="number" tick={{ fill: C.dim, fontSize: 12 }} axisLine={{ stroke: '#334155' }} />
                      <YAxis type="category" dataKey="name" tick={{ fill: C.muted, fontSize: 12 }} axisLine={false} width={90} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Reports" fill={C.blue} radius={[0, 4, 4, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </>
              ) : (<div className="flex items-center justify-center h-[280px] text-slate-500 text-sm">No disease data</div>)}
            </div>
          </div>
        </>
      )}

      {/* Export Modal */}
      <AnimatePresence>{showExportModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto"><div className="flex items-center justify-center min-h-screen px-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70" onClick={() => setShowExportModal(false)} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-800 border border-slate-700 rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-white">Export Analytics</h3><button onClick={() => setShowExportModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button></div>
            <p className="text-sm text-slate-400 mb-4">Choose format to export</p>
            <div className="grid grid-cols-2 gap-3">
              {['csv', 'json', 'pdf', 'xlsx'].map(f => (
                <button key={f} onClick={() => handleExport(f)} disabled={exporting}
                  className="px-4 py-3 rounded-xl text-sm font-medium bg-slate-900 border border-slate-700 text-slate-300 hover:bg-[#DFF7E8] hover:border-[#2CB97D]/30 hover:text-[#1F8F5E] transition-all uppercase">
                  {exporting ? '...' : f}
                </button>
              ))}
            </div>
          </motion.div>
        </div></div>
      )}</AnimatePresence>
    </div>
  );
};

export default Analytics;
