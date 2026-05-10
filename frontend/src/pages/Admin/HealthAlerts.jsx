/**
 * Health Alerts — Admin Dashboard for High-Risk Patient Monitoring
 */
import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle, Clock, User, Heart, ChevronRight, RefreshCw, Loader } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const HealthAlerts = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('active');
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState(null);

  const token = localStorage.getItem('authToken');

  const getRiskColor = (score) => {
    if (score >= 80) return 'bg-red-500/10 text-red-400 border-red-500/20';
    if (score >= 70) return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
  };

  const getRiskBadgeColor = (score) => {
    if (score >= 80) return 'bg-red-600';
    if (score >= 70) return 'bg-orange-600';
    return 'bg-yellow-600';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'acknowledged': return <Clock className="w-5 h-5 text-yellow-600" />;
      case 'resolved': return <CheckCircle className="w-5 h-5 text-green-600" />;
      default: return <AlertCircle className="w-5 h-5" />;
    }
  };

  const fetchAlerts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: '20',
        ...(statusFilter && { status: statusFilter })
      });

      const response = await fetch(
        `${API_BASE}/admin/alerts/health-alerts?${params}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) throw new Error('Failed to fetch alerts');
      
      const data = await response.json();
      setAlerts(data.alerts || []);
      setTotalPages(data.pages || 1);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching alerts:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, token]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/alerts/health-alerts/dashboard/stats`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, [token]);

  const handleAcknowledge = async (alertId) => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/alerts/health-alerts/${alertId}/acknowledge`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        fetchAlerts();
        setSelected(null);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResolve = async (alertId) => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/alerts/health-alerts/${alertId}/resolve`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ notes: 'Resolved by admin' })
        }
      );

      if (response.ok) {
        fetchAlerts();
        setSelected(null);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    fetchAlerts();
    fetchStats();
  }, [page, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Health Alerts</h1>
          <p className="text-sm text-slate-400 mt-1">Monitor and manage high-risk patient alerts</p>
        </div>
        <button
          onClick={() => {
            setPage(1);
            fetchAlerts();
            fetchStats();
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Active Alerts</p>
            <p className="text-3xl font-bold text-red-400 mt-2">{stats.active_alerts}</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Moderate High (70-80%)</p>
            <p className="text-3xl font-bold text-orange-400 mt-2">{stats.moderate_high}</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Critical (80%+)</p>
            <p className="text-3xl font-bold text-red-500 mt-2">{stats.critical}</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Resolved</p>
            <p className="text-3xl font-bold text-green-400 mt-2">{stats.status_breakdown?.resolved || 0}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4 flex flex-wrap gap-3 items-center">
        <div className="flex gap-2">
          {['active', 'acknowledged', 'resolved'].map((status) => (
            <button
              key={status}
              onClick={() => {
                setStatusFilter(statusFilter === status ? null : status);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                statusFilter === status
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Alerts List */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <Loader className="w-10 h-10 text-purple-500 animate-spin" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-16">
          <AlertCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No health alerts found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <motion.div
              key={alert._id}
              whileHover={{ scale: 1.01 }}
              onClick={() => setSelected(alert)}
              className={`bg-slate-800/50 border rounded-lg p-5 cursor-pointer hover:border-slate-600 transition ${getRiskColor(alert.risk_score)}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  {getStatusIcon(alert.status)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="text-sm font-semibold text-white">
                        {alert.disease.replace(/_/g, ' ').toUpperCase()}
                      </h4>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold text-white ${getRiskBadgeColor(alert.risk_score)}`}>
                        {alert.risk_score.toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">User: {alert.user_id}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      <Clock className="w-3 h-3 inline mr-1" />
                      {new Date(alert.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-500" />
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 disabled:opacity-50 transition"
          >
            Previous
          </button>
          <span className="text-slate-400">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 disabled:opacity-50 transition"
          >
            Next
          </button>
        </div>
      )}

      {/* Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 overflow-y-auto"
            onClick={() => setSelected(null)}
          >
            <div className="flex items-center justify-center min-h-screen px-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/70"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative bg-slate-800 border border-slate-700 rounded-lg max-w-md w-full p-6"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-semibold text-white mb-4">Alert Details</h3>
                <div className="space-y-3 text-sm mb-6">
                  <div>
                    <p className="text-slate-400 text-xs">Disease</p>
                    <p className="text-white font-semibold">{selected.disease.replace(/_/g, ' ').toUpperCase()}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs">Risk Score</p>
                    <p className={`font-bold text-lg ${getRiskBadgeColor(selected.risk_score) === 'bg-red-600' ? 'text-red-400' : getRiskBadgeColor(selected.risk_score) === 'bg-orange-600' ? 'text-orange-400' : 'text-yellow-400'}`}>
                      {selected.risk_score.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs">Status</p>
                    <p className="text-white capitalize">{selected.status}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs">Created</p>
                    <p className="text-white">{new Date(selected.created_at).toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {selected.status === 'active' && (
                    <>
                      <button
                        onClick={() => handleAcknowledge(selected._id)}
                        className="flex-1 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg font-medium transition"
                      >
                        Acknowledge
                      </button>
                      <button
                        onClick={() => handleResolve(selected._id)}
                        className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition"
                      >
                        Resolve
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setSelected(null)}
                    className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HealthAlerts;
