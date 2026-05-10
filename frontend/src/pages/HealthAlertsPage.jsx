import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  User,
  Heart,
  MessageSquare,
  ChevronRight,
  Filter,
  RefreshCw,
  Loader
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const HealthAlertsPage = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('active');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [stats, setStats] = useState(null);

  const token = localStorage.getItem('token');

  const getRiskColor = (score) => {
    if (score >= 80) return 'bg-red-100 text-red-900 border-red-300';
    if (score >= 70) return 'bg-orange-100 text-orange-900 border-orange-300';
    return 'bg-yellow-100 text-yellow-900 border-yellow-300';
  };

  const getRiskBadgeColor = (score) => {
    if (score >= 80) return 'bg-red-600';
    if (score >= 70) return 'bg-orange-600';
    return 'bg-yellow-600';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'acknowledged':
        return <Clock className="w-5 h-5 text-yellow-600" />;
      case 'resolved':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      default:
        return <AlertCircle className="w-5 h-5" />;
    }
  };

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      setError('');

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

      if (!response.ok) {
        throw new Error(`Failed to fetch alerts: ${response.status}`);
      }

      const data = await response.json();
      setAlerts(data.alerts || []);
      setTotalPages(data.pages || 1);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching alerts:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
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
  };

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
        setSelectedAlert(null);
      } else {
        setError('Failed to acknowledge alert');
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
          body: JSON.stringify({
            notes: 'Resolved by admin'
          })
        }
      );

      if (response.ok) {
        fetchAlerts();
        setSelectedAlert(null);
      } else {
        setError('Failed to resolve alert');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMessageUser = (userId) => {
    navigate(`/admin/messages/${userId}`);
  };

  useEffect(() => {
    fetchAlerts();
    fetchStats();
  }, [page, statusFilter]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">Health Alerts</h1>
              <p className="text-gray-400">Monitor high-risk patients and take action</p>
            </div>
            <button
              onClick={() => {
                setPage(1);
                fetchAlerts();
                fetchStats();
              }}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>

          {/* Stats Cards */}
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="bg-gradient-to-br from-red-900 to-red-800 p-4 rounded-lg border border-red-700"
              >
                <p className="text-gray-300 text-sm">Active Alerts</p>
                <p className="text-4xl font-bold text-red-300 mt-2">
                  {stats.active_alerts}
                </p>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05 }}
                className="bg-gradient-to-br from-orange-900 to-orange-800 p-4 rounded-lg border border-orange-700"
              >
                <p className="text-gray-300 text-sm">Moderate High (70-80%)</p>
                <p className="text-4xl font-bold text-orange-300 mt-2">
                  {stats.moderate_high}
                </p>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05 }}
                className="bg-gradient-to-br from-rose-900 to-rose-800 p-4 rounded-lg border border-rose-700"
              >
                <p className="text-gray-300 text-sm">Critical (80%+)</p>
                <p className="text-4xl font-bold text-rose-300 mt-2">
                  {stats.critical}
                </p>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05 }}
                className="bg-gradient-to-br from-green-900 to-green-800 p-4 rounded-lg border border-green-700"
              >
                <p className="text-gray-300 text-sm">Resolved</p>
                <p className="text-4xl font-bold text-green-300 mt-2">
                  {stats.status_breakdown?.resolved || 0}
                </p>
              </motion.div>
            </div>
          )}
        </motion.div>

        {/* Filter */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mb-6 flex gap-2 flex-wrap"
        >
          <div className="flex gap-2">
            {['active', 'acknowledged', 'resolved'].map((status) => (
              <button
                key={status}
                onClick={() => {
                  setStatusFilter(statusFilter === status ? null : status);
                  setPage(1);
                }}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  statusFilter === status
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-red-900 border border-red-700 text-red-200 p-4 rounded-lg mb-6"
          >
            {error}
          </motion.div>
        )}

        {/* Alerts List */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-4"
        >
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
          ) : alerts.length === 0 ? (
            <div className="bg-gray-800 rounded-lg p-8 text-center border border-gray-700">
              <AlertCircle className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">No alerts found</p>
            </div>
          ) : (
            alerts.map((alert) => (
              <motion.div
                key={alert._id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ scale: 1.02 }}
                onClick={() => setSelectedAlert(alert)}
                className={`cursor-pointer p-4 rounded-lg border transition ${getRiskColor(alert.risk_score)} bg-opacity-20`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    {getStatusIcon(alert.status)}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold">
                          {alert.disease.replace(/_/g, ' ').toUpperCase()}
                        </h3>
                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${getRiskBadgeColor(alert.risk_score)}`}>
                          {alert.risk_score.toFixed(1)}%
                        </span>
                        <span className="text-xs bg-gray-700 px-2 py-1 rounded">
                          {alert.status}
                        </span>
                      </div>
                      <div className="text-sm opacity-75 mb-2">
                        <p>User ID: {alert.user_id}</p>
                        <p>Created: {new Date(alert.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-50" />
                </div>
              </motion.div>
            ))
          )}
        </motion.div>

        {/* Pagination */}
        {totalPages > 1 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 flex items-center justify-center gap-4"
          >
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-gray-400">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 disabled:opacity-50"
            >
              Next
            </button>
          </motion.div>
        )}
      </div>

      {/* Alert Detail Modal */}
      <AnimatePresence>
        {selectedAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
            onClick={() => setSelectedAlert(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-gray-800 rounded-lg p-6 max-w-md w-full border border-gray-700"
            >
              <h2 className="text-2xl font-bold text-white mb-4">Alert Details</h2>

              <div className="space-y-4 mb-6">
                <div>
                  <p className="text-gray-400 text-sm">Disease</p>
                  <p className="text-white font-semibold text-lg">
                    {selectedAlert.disease.replace(/_/g, ' ').toUpperCase()}
                  </p>
                </div>

                <div>
                  <p className="text-gray-400 text-sm">Risk Score</p>
                  <p className={`text-3xl font-bold ${getRiskBadgeColor(selectedAlert.risk_score)}`}>
                    {selectedAlert.risk_score.toFixed(1)}%
                  </p>
                </div>

                <div>
                  <p className="text-gray-400 text-sm">User ID</p>
                  <p className="text-white font-mono">{selectedAlert.user_id}</p>
                </div>

                <div>
                  <p className="text-gray-400 text-sm">Status</p>
                  <p className="text-white capitalize">{selectedAlert.status}</p>
                </div>

                <div>
                  <p className="text-gray-400 text-sm">Created</p>
                  <p className="text-white">
                    {new Date(selectedAlert.created_at).toLocaleString()}
                  </p>
                </div>

                {selectedAlert.parameters && Object.keys(selectedAlert.parameters).length > 0 && (
                  <div>
                    <p className="text-gray-400 text-sm mb-2">Medical Parameters</p>
                    <div className="bg-gray-700 p-2 rounded text-sm text-gray-300 max-h-32 overflow-y-auto">
                      <pre>{JSON.stringify(selectedAlert.parameters, null, 2)}</pre>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                {selectedAlert.status === 'active' && (
                  <>
                    <button
                      onClick={() => handleAcknowledge(selectedAlert._id)}
                      className="flex-1 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg font-medium transition"
                    >
                      Acknowledge
                    </button>
                    <button
                      onClick={() => handleResolve(selectedAlert._id)}
                      className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition"
                    >
                      Resolve
                    </button>
                  </>
                )}

                <button
                  onClick={() => handleMessageUser(selectedAlert.user_id)}
                  className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  Message
                </button>

                <button
                  onClick={() => setSelectedAlert(null)}
                  className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HealthAlertsPage;
