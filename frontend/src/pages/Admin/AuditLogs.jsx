/**
 * Audit Logs — Unified Slate Dark
 */
import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Filter, Search, Eye, X, RefreshCw, ChevronLeft, ChevronRight, Shield, Clock } from 'lucide-react';
import { getAuditLogs } from '../../services/adminApi';
import FancySelect from '../../components/Common/FancySelect';

const formatDate = d => d ? new Date(d).toLocaleString() : 'N/A';
const actionColors = { login: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', logout: 'bg-slate-500/10 text-slate-400 border-slate-500/20', create: 'bg-[#DFF7E8] text-[#2CB97D] border-[#2CB97D]/25', read: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', update: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', delete: 'bg-red-500/10 text-red-400 border-red-500/20', upload: 'bg-[#DFF7E8] text-[#7AA98A] border-[#DFF7E8]', predict: 'bg-[#DFF7E8] text-[#7AA98A] border-[#DFF7E8]', view: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', user: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', system: 'bg-slate-500/10 text-slate-400 border-slate-500/20', send: 'bg-[#DFF7E8] text-[#2CB97D] border-[#2CB97D]/25', bulk: 'bg-amber-500/10 text-amber-400 border-amber-500/20', };

const AuditLogs = () => {
  const [logs, setLogs] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(null);
  const [page, setPage] = useState(1); const [totalPages, setTotalPages] = useState(1); const [total, setTotal] = useState(0);
  const [search, setSearch] = useState(''); const [actionFilter, setActionFilter] = useState('');
  const [selected, setSelected] = useState(null); const [showModal, setShowModal] = useState(false);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const params = { page, limit: 25, ...(actionFilter && { action: actionFilter }) };
      const res = await getAuditLogs(params);
      const data = res.data;
      setLogs(data.logs || []);
      setTotalPages(data.pagination?.pages || data.pages || 1);
      setTotal(data.pagination?.total || data.total || 0);
    } catch (err) { setError(err.response?.data?.error || 'Failed to load audit logs'); }
    finally { setLoading(false); }
  }, [page, search, actionFilter]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">Audit Logs</h1><p className="text-sm text-slate-400 mt-1">Track all system events and user actions</p></div>
        <button onClick={fetchLogs} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>

      {/* Search & Filters */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center">
        <FancySelect value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }}>
          <option value="">All Actions</option>
          <option value="login">Login</option>
          <option value="logout">Logout</option>
          <option value="view_users">View Users</option>
          <option value="view_reports">View Reports</option>
          <option value="view_predictions">View Predictions</option>
          <option value="user_activate">Activate User</option>
          <option value="user_deactivate">Deactivate User</option>
          <option value="user_suspend">Suspend User</option>
          <option value="update_settings">Update Settings</option>
          <option value="create_admin">Create Admin</option>
          <option value="view_prediction_errors">View Errors</option>
        </FancySelect>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}
      <p className="text-sm text-slate-500">{total} log entries</p>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-slate-900/60"><tr>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Action</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Details</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">IP Address</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Time</th>
              <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase">View</th>
            </tr></thead>
              <tbody className="divide-y divide-slate-700/30">
                {logs.map((log, i) => (
                  <tr key={log._id || i} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-3"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${actionColors[log.action?.split('_')[0]?.toLowerCase()] || actionColors.read}`}>{log.action || '—'}</span></td>
                    <td className="px-6 py-3"><p className="text-sm text-white">{log.admin_name || log.user_name || 'System'}</p><p className="text-xs text-slate-500">{log.target_type || ''}</p></td>
                    <td className="px-6 py-3 text-sm text-slate-300 max-w-[200px] truncate">{typeof log.details === 'object' ? (log.details?.reason || log.details?.description || JSON.stringify(log.details)) : (log.details || log.description || '—')}</td>
                    <td className="px-6 py-3 text-sm text-slate-400 font-mono">{log.ip_address || '—'}</td>
                    <td className="px-6 py-3 text-sm text-slate-400 flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{formatDate(log.timestamp || log.created_at)}</td>
                    <td className="px-6 py-3 text-right"><button onClick={() => { setSelected(log); setShowModal(true); }} className="p-1.5 text-slate-500 hover:text-[#1F8F5E] hover:bg-[#DFF7E8] rounded-lg transition-colors"><Eye className="w-4 h-4" /></button></td>
                  </tr>
                ))}
                {logs.length === 0 && <tr><td colSpan="6" className="px-6 py-12 text-center"><Shield className="w-12 h-12 text-slate-600 mx-auto mb-3" /><p className="text-slate-400">No audit logs found</p></td></tr>}
              </tbody></table></div>
          </div>

          {totalPages > 1 && <div className="flex items-center justify-between"><p className="text-sm text-slate-500">Page {page} of {totalPages}</p><div className="flex gap-2"><button onClick={() => setPage(page - 1)} disabled={page <= 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40"><ChevronLeft className="w-4 h-4" />Prev</button><button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40">Next<ChevronRight className="w-4 h-4" /></button></div></div>}
        </>
      )}

      {/* Detail Modal */}
      <AnimatePresence>{showModal && selected && (
        <div className="fixed inset-0 z-50 overflow-y-auto"><div className="flex items-center justify-center min-h-screen px-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70" onClick={() => setShowModal(false)} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-800 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-white">Log Details</h3><button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button></div>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-slate-500 text-xs">Action</p><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border mt-1 ${actionColors[selected.action?.split('_')[0]?.toLowerCase()] || actionColors.read}`}>{selected.action}</span></div>
                <div><p className="text-slate-500 text-xs">Time</p><p className="text-slate-300 mt-1">{formatDate(selected.timestamp || selected.created_at)}</p></div>
              </div>
              <div><p className="text-slate-500 text-xs">Admin</p><p className="text-white">{selected.admin_name || selected.user_name || 'System'}</p>{selected.target_type && <p className="text-slate-400 text-xs">Target: {selected.target_type}{selected.target_id ? ` (${selected.target_id})` : ''}</p>}</div>
              <div><p className="text-slate-500 text-xs">Details</p><p className="text-slate-300">{typeof selected.details === 'object' ? (selected.details?.reason || selected.details?.description || JSON.stringify(selected.details, null, 2)) : (selected.details || selected.description || 'No details')}</p></div>
              {selected.ip_address && <div><p className="text-slate-500 text-xs">IP Address</p><p className="text-slate-300 font-mono">{selected.ip_address}</p></div>}
              {selected.user_agent && <div><p className="text-slate-500 text-xs">User Agent</p><p className="text-slate-400 text-xs break-all">{selected.user_agent}</p></div>}
            </div>
            <div className="mt-6 flex justify-end"><button onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all">Close</button></div>
          </motion.div>
        </div></div>
      )}</AnimatePresence>
    </div>
  );
};
export default AuditLogs;
