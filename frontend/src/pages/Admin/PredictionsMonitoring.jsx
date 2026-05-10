/**
 * Predictions Monitoring — Unified Slate Dark
 */
import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, Filter, RefreshCw, AlertTriangle, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { getPredictionsSummary, getRiskDistribution } from '../../services/adminApi';
import FancySelect from '../../components/Common/FancySelect';

const C = { blue: '#2CB97D', green: '#1F8F5E', yellow: '#eab308', red: '#ef4444' };
const ChartTooltip = ({ active, payload }) => { if (!active || !payload?.length) return null; return <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl">{payload.map((p, i) => <p key={i} style={{ color: p.payload?.color || C.blue }} className="font-semibold">{p.name}: {p.value}</p>)}</div>; };

/**
 * Map risk level to display badge styling.
 * Handles all risk levels: Low, Moderate, High, Critical
 * Also supports lowercase variants for backward compatibility.
 */
const getRiskBadge = (level) => {
  if (!level) {
    return { cls: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', icon: Info };
  }

  const normalizedLevel = level.toLowerCase();
  const badgeMap = {
    'low': { cls: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', icon: CheckCircle },
    'moderate': { cls: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', icon: AlertTriangle },
    'high': { cls: 'bg-red-500/10 text-red-400 border-red-500/20', icon: AlertCircle },
    'critical': { cls: 'bg-red-700/20 text-red-300 border-red-600/40', icon: AlertTriangle },
  };

  return badgeMap[normalizedLevel] || { cls: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', icon: Info };
};

const formatDate = d => d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A';

const PredictionsMonitoring = () => {
  const [predictions, setPredictions] = useState([]); const [distribution, setDistribution] = useState(null);
  const [loading, setLoading] = useState(true); const [distLoading, setDistLoading] = useState(true);
  const [error, setError] = useState(null); const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [riskFilter, setRiskFilter] = useState('');

  const fetchPredictions = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const params = { page: pagination.page, limit: pagination.limit, ...(riskFilter && { risk_level: riskFilter }) };
      const res = await getPredictionsSummary(params); setPredictions(res.data.predictions || []); setPagination(res.data.pagination || { page: 1, limit: 20, total: 0, pages: 1 });
    } catch (err) { setError(err.response?.data?.error || 'Failed'); } finally { setLoading(false); }
  }, [pagination.page, riskFilter]);

  const fetchDist = async () => { try { setDistLoading(true); const res = await getRiskDistribution(); setDistribution(res.data.distribution); } catch (e) { console.error(e); } finally { setDistLoading(false); } };

  useEffect(() => { fetchPredictions(); }, [fetchPredictions]);
  useEffect(() => { fetchDist(); }, []);

  const overallDist = distribution?.overall ? [
    { name: 'Low', value: distribution.overall.Low || 0, color: C.green },
    { name: 'Moderate', value: distribution.overall.Moderate || 0, color: C.yellow },
    { name: 'High', value: distribution.overall.High || 0, color: C.red },
    { name: 'Critical', value: distribution.overall.Critical || 0, color: '#8b0000' }
  ] : [];
  const totalPredictions = overallDist.reduce((s, d) => s + d.value, 0);

  const diseaseRisks = distribution?.by_disease ? Object.entries(distribution.by_disease).map(([disease, risks]) => ({
    label: disease.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    low: risks.Low || 0,
    moderate: risks.Moderate || 0,
    high: risks.High || 0,
    critical: risks.Critical || 0,
    total: (risks.Low || 0) + (risks.Moderate || 0) + (risks.High || 0) + (risks.Critical || 0)
  })).sort((a, b) => b.total - a.total).slice(0, 5) : [];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-display font-bold text-white">Predictions Monitoring</h1><p className="text-sm text-slate-400 mt-1">Risk levels only — no sensitive data</p></div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        {[
          { l: 'Total', v: totalPredictions, icon: BarChart3, c: '#2CB97D' },
          { l: 'Critical', v: distribution?.overall?.Critical || 0, icon: AlertCircle, c: '#8b0000' },
          { l: 'High Risk', v: distribution?.overall?.High || 0, icon: AlertCircle, c: C.red },
          { l: 'Moderate', v: distribution?.overall?.Moderate || 0, icon: AlertTriangle, c: C.yellow },
          { l: 'Low Risk', v: distribution?.overall?.Low || 0, icon: CheckCircle, c: C.green }
        ].map(s => (
          <div key={s.l} className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-slate-500 font-medium">{s.l}</p><p className="text-2xl font-bold text-white mt-1">{distLoading ? '—' : s.v}</p></div><div className="p-3 rounded-xl" style={{ backgroundColor: `${s.c}15` }}><s.icon className="w-5 h-5" style={{ color: s.c }} /></div></div></div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 flex flex-col items-center">
          <h3 className="text-base font-semibold text-white mb-4 self-start">Overall Risk Distribution</h3>
          {overallDist.length > 0 && totalPredictions > 0 ? <><ResponsiveContainer width="100%" height={200}><PieChart><Pie data={overallDist} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>{overallDist.map((e, i) => <Cell key={i} fill={e.color} stroke="#1e293b" strokeWidth={2} />)}</Pie><Tooltip content={<ChartTooltip />} /></PieChart></ResponsiveContainer><div className="flex gap-4 mt-2">{overallDist.map(r => <span key={r.name} className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color }} />{r.name}</span>)}</div></> : <div className="flex items-center justify-center h-48 text-slate-500">{distLoading ? 'Loading...' : 'No data'}</div>}
        </div>
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4">Risk by Disease</h3>
          {diseaseRisks.length > 0 ? <div className="space-y-4">{diseaseRisks.map((d, i) => (<div key={i}><div className="flex justify-between text-sm mb-1"><span className="text-slate-300">{d.label}</span><span className="text-slate-500">{d.total} predictions</span></div><div className="h-4 bg-slate-900 rounded-full overflow-hidden flex">{d.critical > 0 && <div className="bg-[#8b0000]" style={{ width: `${(d.critical / d.total) * 100}%` }} />}{d.high > 0 && <div className="bg-red-500" style={{ width: `${(d.high / d.total) * 100}%` }} />}{d.moderate > 0 && <div className="bg-yellow-500" style={{ width: `${(d.moderate / d.total) * 100}%` }} />}{d.low > 0 && <div className="bg-emerald-500" style={{ width: `${(d.low / d.total) * 100}%` }} />}</div></div>))}
            <div className="flex justify-center gap-4 mt-4 pt-4 border-t border-slate-700">{[['Critical', '#8b0000'], ['High', C.red], ['Moderate', C.yellow], ['Low', C.green]].map(([l, c]) => <span key={l} className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} />{l}</span>)}</div>
          </div> : <div className="flex items-center justify-center h-48 text-slate-500">{distLoading ? 'Loading...' : 'No data'}</div>}
        </div>
      </div>

      {/* Filter & Table */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 flex gap-3 items-center">
        <Filter className="w-4 h-4 text-slate-500" />
        <FancySelect value={riskFilter} onChange={e => { setRiskFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}>
          <option value="">All Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Moderate">Moderate</option>
          <option value="Low">Low</option>
        </FancySelect>
        <button onClick={() => { fetchPredictions(); fetchDist(); }} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
        {loading ? <div className="flex items-center justify-center py-16"><RefreshCw className="w-8 h-8 text-[#2CB97D] animate-spin" /></div> : predictions.length === 0 ? <div className="text-center py-16"><BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-3" /><p className="text-slate-400">No predictions found</p></div> : (
          <><div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-slate-900/60"><tr><th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase">User</th><th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Disease</th><th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Risk Summary</th><th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Date</th></tr></thead>
            <tbody className="divide-y divide-slate-700/30">{predictions.map((p, i) => (
              <tr key={p.report_id || i} className="hover:bg-slate-800/30 transition-colors">
                <td className="px-6 py-4 text-sm font-medium text-white">{p.user_name || 'N/A'}</td>
                <td className="px-6 py-4"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#DFF7E8] text-[#1F8F5E] border border-[#2CB97D]/25">{p.disease_type?.replace(/_/g, ' ')?.replace(/\b\w/g, l => l.toUpperCase()) || 'General'}</span></td>
                <td className="px-6 py-4"><div className="flex flex-wrap gap-2">{p.risk_summary?.map((r, idx) => { const b = getRiskBadge(r.risk_level); const Icon = b.icon; return (<span key={idx} className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${b.cls}`}><Icon className="w-3 h-3" />{r.disease}: {r.risk_level}</span>); })}{(!p.risk_summary || p.risk_summary.length === 0) && <span className="text-slate-500 text-sm">No predictions</span>}</div></td>
                <td className="px-6 py-4 text-sm text-slate-400">{formatDate(p.created_at)}</td>
              </tr>
            ))}</tbody></table></div>
            {pagination.pages > 1 && <div className="px-4 py-3 flex items-center justify-between border-t border-slate-700"><p className="text-sm text-slate-500">Page {pagination.page} of {pagination.pages}</p><div className="flex gap-2"><button onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))} disabled={pagination.page <= 1} className="px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40">Previous</button><button onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))} disabled={pagination.page >= pagination.pages} className="px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40">Next</button></div></div>}</>
        )}
      </div>
    </div>
  );
};
export default PredictionsMonitoring;
