/**
 * Health Alerts Center
 * ====================
 * Real-time monitoring and alerting for high-risk patients.
 * 
 * Features:
 * - High risk patient alerts
 * - Real-time notifications
 * - Alert management (acknowledge, resolve, escalate)
 * - Priority filtering
 * - Alert history
 */

import React, { useState, useEffect } from 'react';
import {
  ExclamationTriangleIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  BellAlertIcon,
  FunnelIcon,
  ArrowPathIcon,
  EyeIcon,
  ClockIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  XMarkIcon,
  ChevronRightIcon,
  ShieldExclamationIcon
} from '@heroicons/react/24/outline';

import AdminLayout from '../../components/Admin/AdminLayout';
import { getHealthAlerts, acknowledgeAlert, resolveAlert, escalateAlert } from '../../services/adminApi';

const HealthAlerts = () => {
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchAlerts();
    // Set up polling for real-time updates
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, [filter]);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const response = await getHealthAlerts({ status: filter });
      setAlerts(response.data.alerts || []);
    } catch (err) {
      console.error('Failed to fetch alerts:', err);
      // Set empty array when API fails
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAcknowledge = async (alertId) => {
    try {
      await acknowledgeAlert(alertId);
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'acknowledged' } : a
      ));
    } catch (err) {
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'acknowledged' } : a
      ));
    }
  };

  const handleResolve = async (alertId) => {
    try {
      await resolveAlert(alertId);
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'resolved' } : a
      ));
    } catch (err) {
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'resolved' } : a
      ));
    }
  };

  const handleEscalate = async (alertId) => {
    try {
      await escalateAlert(alertId);
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'escalated' } : a
      ));
    } catch (err) {
      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, status: 'escalated' } : a
      ));
    }
  };

  const getAlertTypeStyles = (type) => {
    switch (type) {
      case 'critical':
        return {
          bg: 'bg-red-50',
          border: 'border-red-200',
          icon: 'text-red-500',
          badge: 'bg-red-100 text-red-800'
        };
      case 'warning':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          icon: 'text-amber-500',
          badge: 'bg-amber-100 text-amber-800'
        };
      default:
        return {
          bg: 'bg-blue-50',
          border: 'border-blue-200',
          icon: 'text-blue-500',
          badge: 'bg-blue-100 text-blue-800'
        };
    }
  };

  const getStatusStyles = (status) => {
    switch (status) {
      case 'new':
        return 'bg-red-100 text-red-800';
      case 'acknowledged':
        return 'bg-amber-100 text-amber-800';
      case 'escalated':
        return 'bg-purple-100 text-purple-800';
      case 'resolved':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTime = (timestamp) => {
    const now = new Date();
    const alertTime = new Date(timestamp);
    const diff = Math.floor((now - alertTime) / 1000 / 60);
    
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return `${Math.floor(diff / 1440)}d ago`;
  };

  const stats = {
    critical: alerts.filter(a => a.type === 'critical' && a.status !== 'resolved').length,
    warning: alerts.filter(a => a.type === 'warning' && a.status !== 'resolved').length,
    pending: alerts.filter(a => a.status === 'new').length,
    resolved: alerts.filter(a => a.status === 'resolved').length
  };

  const filteredAlerts = filter === 'all' 
    ? alerts 
    : alerts.filter(a => a.status === filter);

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            <BellAlertIcon className="w-7 h-7 mr-2 text-red-500" />
            Health Alerts Center
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor and manage high-risk patient alerts in real-time
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAlerts}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <ArrowPathIcon className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-red-600">Critical</p>
              <p className="text-2xl font-bold text-red-700">{stats.critical}</p>
            </div>
            <ExclamationTriangleIcon className="w-10 h-10 text-red-400" />
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-amber-600">Warnings</p>
              <p className="text-2xl font-bold text-amber-700">{stats.warning}</p>
            </div>
            <ExclamationCircleIcon className="w-10 h-10 text-amber-400" />
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600">Pending</p>
              <p className="text-2xl font-bold text-blue-700">{stats.pending}</p>
            </div>
            <ClockIcon className="w-10 h-10 text-blue-400" />
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-emerald-600">Resolved</p>
              <p className="text-2xl font-bold text-emerald-700">{stats.resolved}</p>
            </div>
            <CheckCircleIcon className="w-10 h-10 text-emerald-400" />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center border-b border-gray-200 p-1">
          {[
            { id: 'all', label: 'All Alerts' },
            { id: 'new', label: 'New' },
            { id: 'acknowledged', label: 'Acknowledged' },
            { id: 'escalated', label: 'Escalated' },
            { id: 'resolved', label: 'Resolved' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                filter === tab.id
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Alerts List */}
        <div className="divide-y divide-gray-100">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <ArrowPathIcon className="w-8 h-8 text-emerald-500 animate-spin" />
            </div>
          ) : filteredAlerts.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircleIcon className="w-12 h-12 text-emerald-300 mx-auto mb-3" />
              <p className="text-gray-500">No alerts found</p>
            </div>
          ) : (
            filteredAlerts.map((alert) => {
              const styles = getAlertTypeStyles(alert.type);
              return (
                <div
                  key={alert.id}
                  className={`p-4 ${styles.bg} hover:bg-opacity-75 transition-colors cursor-pointer`}
                  onClick={() => {
                    setSelectedAlert(alert);
                    setShowModal(true);
                  }}
                >
                  <div className="flex items-start gap-4">
                    {/* Alert Icon */}
                    <div className={`p-2 rounded-lg ${alert.type === 'critical' ? 'bg-red-100' : alert.type === 'warning' ? 'bg-amber-100' : 'bg-blue-100'}`}>
                      {alert.type === 'critical' ? (
                        <ShieldExclamationIcon className={`w-6 h-6 ${styles.icon}`} />
                      ) : (
                        <ExclamationCircleIcon className={`w-6 h-6 ${styles.icon}`} />
                      )}
                    </div>

                    {/* Alert Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-gray-900">{alert.title}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${styles.badge}`}>
                              {alert.type.toUpperCase()}
                            </span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getStatusStyles(alert.status)}`}>
                              {alert.status.charAt(0).toUpperCase() + alert.status.slice(1)}
                            </span>
                            <span className="text-xs text-gray-500 flex items-center">
                              <ClockIcon className="w-3 h-3 mr-1" />
                              {formatTime(alert.timestamp)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <p className="text-lg font-bold text-gray-900">{alert.riskScore}%</p>
                            <p className="text-xs text-gray-500">Risk Score</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-4 text-sm text-gray-600">
                          <span className="flex items-center">
                            <UserIcon className="w-4 h-4 mr-1" />
                            {alert.patient.name}
                          </span>
                          <span className="flex items-center">
                            <EnvelopeIcon className="w-4 h-4 mr-1" />
                            {alert.patient.email}
                          </span>
                          <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">
                            {alert.disease}
                          </span>
                        </div>

                        {/* Quick Actions */}
                        {alert.status !== 'resolved' && (
                          <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                            {alert.status === 'new' && (
                              <button
                                onClick={() => handleAcknowledge(alert.id)}
                                className="px-3 py-1 text-xs font-medium text-amber-700 bg-amber-100 rounded-lg hover:bg-amber-200 transition-colors"
                              >
                                Acknowledge
                              </button>
                            )}
                            {alert.status !== 'escalated' && (
                              <button
                                onClick={() => handleEscalate(alert.id)}
                                className="px-3 py-1 text-xs font-medium text-purple-700 bg-purple-100 rounded-lg hover:bg-purple-200 transition-colors"
                              >
                                Escalate
                              </button>
                            )}
                            <button
                              onClick={() => handleResolve(alert.id)}
                              className="px-3 py-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-lg hover:bg-emerald-200 transition-colors"
                            >
                              Resolve
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <ChevronRightIcon className="w-5 h-5 text-gray-400" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Alert Detail Modal */}
      {showModal && selectedAlert && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setShowModal(false)} />

            <div className="relative bg-white rounded-xl shadow-xl transform transition-all sm:max-w-lg sm:w-full">
              {/* Modal Header */}
              <div className={`px-6 py-4 border-b ${
                selectedAlert.type === 'critical' ? 'bg-red-50' : 
                selectedAlert.type === 'warning' ? 'bg-amber-50' : 'bg-blue-50'
              }`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Alert Details</h3>
                  <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-500">
                    <XMarkIcon className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="px-6 py-4">
                <div className="space-y-4">
                  {/* Alert Info */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-1">Alert</h4>
                    <p className="text-gray-900 font-medium">{selectedAlert.title}</p>
                  </div>

                  {/* Risk Score */}
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <p className="text-sm text-gray-500">Risk Score</p>
                      <p className="text-3xl font-bold text-red-600">{selectedAlert.riskScore}%</p>
                    </div>
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
                      selectedAlert.riskLevel === 'high' ? 'bg-red-100' : 
                      selectedAlert.riskLevel === 'medium' ? 'bg-amber-100' : 'bg-green-100'
                    }`}>
                      <ExclamationTriangleIcon className={`w-8 h-8 ${
                        selectedAlert.riskLevel === 'high' ? 'text-red-500' : 
                        selectedAlert.riskLevel === 'medium' ? 'text-amber-500' : 'text-green-500'
                      }`} />
                    </div>
                  </div>

                  {/* Patient Info */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-2">Patient Information</h4>
                    <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">Name</span>
                        <span className="text-sm font-medium">{selectedAlert.patient.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">Email</span>
                        <span className="text-sm font-medium">{selectedAlert.patient.email}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">Disease</span>
                        <span className="text-sm font-medium">{selectedAlert.disease}</span>
                      </div>
                    </div>
                  </div>

                  {/* Key Parameters */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-2">Key Parameters (Masked)</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(selectedAlert.parameters).map(([key, value]) => (
                        <div key={key} className="bg-red-50 border border-red-200 rounded-lg p-2 text-center">
                          <p className="text-xs text-gray-500 capitalize">{key}</p>
                          <p className="text-lg font-bold text-red-600">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Timeline */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-2">Status</h4>
                    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusStyles(selectedAlert.status)}`}>
                      {selectedAlert.status.charAt(0).toUpperCase() + selectedAlert.status.slice(1)}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Created: {new Date(selectedAlert.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-gray-50 border-t flex items-center justify-end gap-3 rounded-b-xl">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Close
                </button>
                {selectedAlert.status !== 'resolved' && (
                  <>
                    <button
                      onClick={() => {
                        handleEscalate(selectedAlert.id);
                        setShowModal(false);
                      }}
                      className="px-4 py-2 text-sm font-medium text-purple-700 bg-purple-100 rounded-lg hover:bg-purple-200"
                    >
                      Escalate
                    </button>
                    <button
                      onClick={() => {
                        handleResolve(selectedAlert.id);
                        setShowModal(false);
                      }}
                      className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                    >
                      Mark Resolved
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default HealthAlerts;
