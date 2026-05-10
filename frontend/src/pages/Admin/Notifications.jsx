/**
 * Notifications — Unified Slate Dark
 */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, BellOff, CheckCircle, AlertTriangle, Info, AlertCircle, Filter, RefreshCw, X, Trash2, Check } from 'lucide-react';
import { getNotifications, markNotificationRead, markAllRead, deleteNotification } from '../../services/adminApi';
import { showToast } from '../../utils/toast';
import FancySelect from '../../components/Common/FancySelect';

const typeIcons = { info: Info, warning: AlertTriangle, error: AlertCircle, success: CheckCircle };
const typeColors = { info: 'text-[#1F8F5E]', warning: 'text-yellow-400', error: 'text-red-400', success: 'text-emerald-400' };
const formatDate = d => d ? new Date(d).toLocaleString() : 'N/A';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');

  const fetchNotifications = async () => {
    try {
      setLoading(true); setError(null);
      const params = {};
      if (typeFilter) params.category = typeFilter;
      if (readFilter === 'true') params.status = 'read';
      else if (readFilter === 'false') params.status = 'unread';
      const res = await getNotifications(params);
      setNotifications(res.data.notifications || []);
    } catch (err) { setError(err.response?.data?.error || 'Failed to load notifications'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotifications(); }, [typeFilter, readFilter]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      showToast.success('Marked as read', 'Notification marked as read.');
    } catch (err) { showToast.error('Action failed', 'Could not mark notification as read.'); }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead(); setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      showToast.success('All marked read', 'All notifications marked as read.');
    } catch (err) { showToast.error('Action failed', 'Could not mark notifications as read.'); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      showToast.success('Notification deleted', 'It has been removed.');
    } catch (err) { showToast.error('Action failed', 'Could not delete notification.'); }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Notifications</h1>
          <p className="text-sm text-slate-400 mt-1">{unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && <button onClick={handleMarkAllRead} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-[#1F8F5E] border border-[#2CB97D]/25 bg-[#DFF7E8] hover:bg-[#DFF7E8] transition-all"><Check className="w-4 h-4" />Mark all read</button>}
          <button onClick={fetchNotifications} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <Filter className="w-4 h-4 text-slate-500" />
        <FancySelect value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="error">Error</option>
          <option value="success">Success</option>
        </FancySelect>
        <FancySelect value={readFilter} onChange={e => setReadFilter(e.target.value)}>
          <option value="">All</option>
          <option value="false">Unread</option>
          <option value="true">Read</option>
        </FancySelect>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-16"><BellOff className="w-12 h-12 text-slate-600 mx-auto mb-3" /><p className="text-slate-400">No notifications</p></div>
      ) : (
        <AnimatePresence>
          <div className="space-y-3">
            {notifications.map(n => {
              const Icon = typeIcons[n.type] || Info;
              const color = typeColors[n.type] || 'text-[#1F8F5E]';
              const created = n.timestamp || n.created_at || n.createdAt || null;
              return (
                <motion.div key={n.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -100 }}
                  className={`bg-slate-800/50 border rounded-2xl p-5 transition-colors ${n.read ? 'border-slate-700/30' : 'border-[#2CB97D]/25 bg-[#DFF7E8]'}`}>
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg bg-slate-900 ${color}`}><Icon className="w-5 h-5" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`text-sm font-medium ${n.read ? 'text-slate-300' : 'text-white'}`}>{n.title || n.message || 'Notification'}</p>
                          {n.message && n.title && <p className="text-xs text-slate-400 mt-1">{n.message}</p>}
                        </div>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-[#2CB97D] shrink-0 mt-1.5" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-2">{formatDate(created)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!n.read && <button onClick={() => handleMarkRead(n.id)} className="p-1.5 text-slate-500 hover:text-[#1F8F5E] hover:bg-[#DFF7E8] rounded-lg transition-colors" title="Mark as read"><Check className="w-4 h-4" /></button>}
                      <button onClick={() => handleDelete(n.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
};
export default Notifications;
