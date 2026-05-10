/**
 * Reports Monitoring — Unified Slate Dark
 */
import React, { useState, useEffect, useCallback } from 'react';
import { FileBarChart, Filter, RefreshCw, Eye, Calendar, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { getReportsSummary, getReportStatistics } from '../../services/adminApi';
import FancySelect from '../../components/Common/FancySelect';

const C = { dim: '#64748b', muted: '#94a3b8', blue: '#2CB97D', cyan: '#1F8F5E', green: '#2CB97D', yellow: '#eab308', red: '#ef4444' };
const ChartTooltip = ({ active, payload, label }) => { if (!active || !payload?.length) return null; return (<div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl"><p className="text-slate-300 font-medium mb-1">{label}</p>{payload.map((p, i) => <p key={i} style={{ color: p.color }} className="font-semibold">{p.name}: {p.value}</p>)}</div>); };
const formatDate = d => d ? new Date(d).toLocaleDateString() : 'N/A';

const ReportsMonitoring = () => {
  const [reports, setReports] = useState([]); const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(null);
  const [page, setPage] = useState(1); const [totalPages, setTotalPages] = useState(1); const [total, setTotal] = useState(0);
  const [diseaseFilter, setDiseaseFilter] = useState('');

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const params = { page, limit: 20, ...(diseaseFilter && { disease_type: diseaseFilter }) };
      const res = await getReportsSummary(params); setReports(res.data.reports || []); setTotalPages(res.data.pagination?.pages || res.data.pages || 1); setTotal(res.data.pagination?.total || res.data.total || 0);
    } catch (err) { setError(err.response?.data?.error || 'Failed to load'); } finally { setLoading(false); }
  }, [page, diseaseFilter]);

  const fetchStats = async () => {
    try {
      const res = await getReportStatistics();
      const s = res.data?.statistics || res.data || {};
      setStats({
        totalReports: s.processing_stats?.total || 0,
        thisMonth: (s.reports_over_time || []).reduce((sum, d) => sum + (d.count || 0), 0),
        diseaseTypes: (s.disease_distribution || []).length,
        byDisease: (s.disease_distribution || []).map(d => ({
          name: (d._id || 'General').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          count: d.count || 0
        }))
      });
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchReports(); }, [fetchReports]);
  useEffect(() => { fetchStats(); }, []);

  const chartData = stats?.byDisease || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">Reports Monitoring</h1><p className="text-sm text-slate-400 mt-1">Track uploaded health reports</p></div>
        <button onClick={() => { fetchReports(); fetchStats(); }} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[{ l: 'Total Reports', v: stats.totalReports ?? 0, accent: C.blue }, { l: 'This Month', v: stats.thisMonth ?? 0, accent: C.cyan }, { l: 'Disease Types', v: stats.diseaseTypes ?? 0, accent: C.green }].map(s => (
            <div key={s.l} className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-slate-500 font-medium">{s.l}</p>
              <p className="text-2xl font-bold text-white mt-1">{s.v}</p>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-white mb-4">Reports by Disease Type</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="#334155" /><XAxis dataKey="name" tick={{ fill: C.dim, fontSize: 12 }} axisLine={{ stroke: '#334155' }} /><YAxis tick={{ fill: C.dim, fontSize: 12 }} axisLine={{ stroke: '#334155' }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="count" fill={C.blue} radius={[6, 6, 0, 0]} barSize={32} /></BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Filter */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 flex gap-3 items-center">
        <Filter className="w-4 h-4 text-slate-500" />
        <FancySelect value={diseaseFilter} onChange={e => { setDiseaseFilter(e.target.value); setPage(1); }}>
          <option value="">All Diseases</option>
          <option value="diabetes">Diabetes</option>
          <option value="heart_disease">Heart Disease</option>
          <option value="kidney_disease">Kidney Disease</option>
          <option value="liver_disease">Liver Disease</option>
        </FancySelect>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      <p className="text-sm text-slate-500">{total} reports total</p>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
            <table className="min-w-full"><thead className="bg-slate-900/60"><tr>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Disease Type</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
            </tr></thead>
              <tbody className="divide-y divide-slate-700/30">
                {reports.map((r, i) => (
                  <tr key={r._id || i} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm text-white font-medium">{r.user_name || 'N/A'}</td>
                    <td className="px-6 py-4"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#DFF7E8] text-[#1F8F5E] border border-[#2CB97D]/25">{r.disease_type?.replace(/_/g, ' ')?.replace(/\b\w/g, l => l.toUpperCase()) || 'General'}</span></td>
                    <td className="px-6 py-4 text-sm text-slate-300 capitalize">{r.status || 'processed'}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">{formatDate(r.created_at)}</td>
                  </tr>
                ))}
                {reports.length === 0 && <tr><td colSpan="4" className="px-6 py-12 text-center text-slate-400"><FileBarChart className="w-12 h-12 text-slate-600 mx-auto mb-3" />No reports found</td></tr>}
              </tbody></table>
            </div>
          </div>
          {totalPages > 1 && <div className="flex items-center justify-between"><p className="text-sm text-slate-500">Page {page} of {totalPages}</p><div className="flex gap-2"><button onClick={() => setPage(page - 1)} disabled={page <= 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40"><ChevronLeft className="w-4 h-4" />Prev</button><button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40">Next<ChevronRight className="w-4 h-4" /></button></div></div>}
        </>
      )}
    </div>
  );
};
export default ReportsMonitoring;
