/**
 * System Monitoring Page
 * ======================
 * Admin page for monitoring system health and ML model status.
 * 
 * Features:
 * - ML model version and training date
 * - NLP extraction success/failure rates
 * - Prediction error logs
 * - System health indicators
 */

import React, { useState, useEffect } from 'react';
import {
  CpuChipIcon,
  DocumentMagnifyingGlassIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ClockIcon
} from '@heroicons/react/24/outline';

// Import admin components and layout
import AdminLayout from '../../components/Admin/AdminLayout';
import StatsCard from '../../components/Admin/StatsCard';
import { ProgressRing, SimpleLineChart } from '../../components/Admin/ChartComponents';

// Import admin API
import { getModelInfo, getExtractionStats, getPredictionErrors } from '../../services/adminApi';

/**
 * Format timestamp for display
 */
const formatTimestamp = (timestamp) => {
  if (!timestamp) return 'N/A';
  return new Date(timestamp).toLocaleString();
};

const SystemMonitoring = () => {
  // State management
  const [modelInfo, setModelInfo] = useState(null);
  const [extractionStats, setExtractionStats] = useState(null);
  const [predictionErrors, setPredictionErrors] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Days filter for stats
  const [statsDays, setStatsDays] = useState(7);

  /**
   * Fetch all system data
   */
  const fetchSystemData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [modelRes, extractionRes, errorsRes] = await Promise.all([
        getModelInfo(),
        getExtractionStats(statsDays),
        getPredictionErrors({ days: statsDays, limit: 20 })
      ]);

      setModelInfo(modelRes.data.model);
      setExtractionStats(extractionRes.data.statistics);
      setPredictionErrors(errorsRes.data.errors);

      console.log('System data loaded');
    } catch (err) {
      console.error('Failed to load system data:', err);
      setError(err.response?.data?.error || 'Failed to load system data');
    } finally {
      setLoading(false);
    }
  };

  // Fetch data on mount and when days filter changes
  useEffect(() => {
    fetchSystemData();
  }, [statsDays]);

  // Extract stats
  const successRate = extractionStats?.success_rate?.success_rate || 0;
  const totalExtractions = extractionStats?.success_rate?.total || 0;
  const failedExtractions = extractionStats?.success_rate?.failed || 0;
  const recentFailures = extractionStats?.recent_failures || [];
  const errorSummary = predictionErrors?.summary || [];
  const recentErrors = predictionErrors?.recent || [];

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Monitoring</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor ML model status and system health
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Days filter */}
          <select
            value={statsDays}
            onChange={(e) => setStatsDays(parseInt(e.target.value))}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>

          {/* Refresh */}
          <button
            onClick={fetchSystemData}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-5 w-5 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
            <p className="ml-3 text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="flex items-center justify-center min-h-96">
          <div className="text-center">
            <ArrowPathIcon className="w-12 h-12 mx-auto text-indigo-500 animate-spin" />
            <p className="mt-4 text-gray-600">Loading system data...</p>
          </div>
        </div>
      ) : (
        <>
          {/* ML Model Info Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">ML Model Information</h2>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Model Version */}
                <div className="flex items-start">
                  <div className="flex-shrink-0 p-3 rounded-lg bg-indigo-100">
                    <CpuChipIcon className="h-6 w-6 text-indigo-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Model Version</p>
                    <p className="text-lg font-semibold text-gray-900">
                      {modelInfo?.version || 'N/A'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {modelInfo?.model_type || 'Risk Prediction Model'}
                    </p>
                  </div>
                </div>

                {/* Last Training Date */}
                <div className="flex items-start">
                  <div className="flex-shrink-0 p-3 rounded-lg bg-green-100">
                    <ClockIcon className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Last Training</p>
                    <p className="text-lg font-semibold text-gray-900">
                      {modelInfo?.last_training_date
                        ? new Date(modelInfo.last_training_date).toLocaleDateString()
                        : 'N/A'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Status: <span className="text-green-600">{modelInfo?.status || 'Active'}</span>
                    </p>
                  </div>
                </div>

                {/* Supported Diseases */}
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-2">Supported Diseases</p>
                  <div className="flex flex-wrap gap-2">
                    {(modelInfo?.supported_diseases || []).map((disease, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {disease.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </span>
                    ))}
                    {(!modelInfo?.supported_diseases || modelInfo.supported_diseases.length === 0) && (
                      <span className="text-gray-400 text-sm">No diseases configured</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Extraction Stats Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">NLP Extraction Statistics</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Success Rate Ring */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 flex flex-col items-center">
                <h3 className="text-sm font-medium text-gray-500 mb-4">Success Rate</h3>
                <ProgressRing
                  percentage={successRate}
                  size={140}
                  color={successRate >= 80 ? '#10b981' : successRate >= 60 ? '#f59e0b' : '#ef4444'}
                />
                <p className="mt-4 text-sm text-gray-500">
                  {totalExtractions} total extractions
                </p>
              </div>

              {/* Stats Cards */}
              <div className="space-y-4">
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <CheckCircleIcon className="h-8 w-8 text-green-500" />
                      <div className="ml-3">
                        <p className="text-sm font-medium text-gray-500">Successful</p>
                        <p className="text-xl font-semibold text-gray-900">
                          {extractionStats?.success_rate?.success || 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <XCircleIcon className="h-8 w-8 text-red-500" />
                      <div className="ml-3">
                        <p className="text-sm font-medium text-gray-500">Failed</p>
                        <p className="text-xl font-semibold text-gray-900">{failedExtractions}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Failures */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <h3 className="text-sm font-medium text-gray-500 mb-3">Recent Failures</h3>
                {recentFailures.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {recentFailures.slice(0, 5).map((failure, index) => (
                      <div
                        key={index}
                        className="text-xs p-2 bg-red-50 rounded border border-red-100"
                      >
                        <p className="text-red-700 truncate">{failure.error_message || 'Unknown error'}</p>
                        <p className="text-red-500 mt-1">
                          {formatTimestamp(failure.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 text-gray-400">
                    <CheckCircleIcon className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">No recent failures</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Prediction Errors Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Prediction Errors</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Error Summary */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h3 className="text-sm font-medium text-gray-500 mb-4">Error Summary (Top Issues)</h3>
                {errorSummary.length > 0 ? (
                  <div className="space-y-3">
                    {errorSummary.slice(0, 5).map((item, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <p className="text-sm text-gray-700 truncate flex-1">
                          {item._id || 'Unknown error'}
                        </p>
                        <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          {item.count} occurrences
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-400">
                    <CheckCircleIcon className="h-10 w-10 mx-auto mb-2 text-green-500" />
                    <p>No prediction errors in the last {statsDays} days!</p>
                  </div>
                )}
              </div>

              {/* Recent Errors Log */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h3 className="text-sm font-medium text-gray-500 mb-4">Recent Error Logs</h3>
                {recentErrors.length > 0 ? (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {recentErrors.slice(0, 10).map((error, index) => (
                      <div
                        key={index}
                        className="text-xs p-3 bg-gray-50 rounded border border-gray-200"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-gray-700">
                            Report: {error.report_id?.slice(-8) || 'N/A'}
                          </span>
                          <span className="text-gray-400">
                            {formatTimestamp(error.timestamp)}
                          </span>
                        </div>
                        <p className="text-red-600 truncate">
                          {error.error_message || 'Unknown error'}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-400">
                    <CheckCircleIcon className="h-10 w-10 mx-auto mb-2 text-green-500" />
                    <p>No recent prediction errors!</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* System Health Summary */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">System Health Summary</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Model Status */}
              <div className="flex items-center p-4 bg-green-50 rounded-lg">
                <CheckCircleIcon className="h-10 w-10 text-green-500" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-900">ML Model</p>
                  <p className="text-sm text-green-600">Operational</p>
                </div>
              </div>

              {/* NLP Status */}
              <div className={`flex items-center p-4 rounded-lg ${
                successRate >= 80 ? 'bg-green-50' : successRate >= 60 ? 'bg-yellow-50' : 'bg-red-50'
              }`}>
                {successRate >= 80 ? (
                  <CheckCircleIcon className="h-10 w-10 text-green-500" />
                ) : successRate >= 60 ? (
                  <ExclamationTriangleIcon className="h-10 w-10 text-yellow-500" />
                ) : (
                  <XCircleIcon className="h-10 w-10 text-red-500" />
                )}
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-900">NLP Extraction</p>
                  <p className={`text-sm ${
                    successRate >= 80 ? 'text-green-600' : successRate >= 60 ? 'text-yellow-600' : 'text-red-600'
                  }`}>
                    {successRate >= 80 ? 'Healthy' : successRate >= 60 ? 'Degraded' : 'Critical'}
                  </p>
                </div>
              </div>

              {/* Error Rate */}
              <div className={`flex items-center p-4 rounded-lg ${
                recentErrors.length === 0 ? 'bg-green-50' : recentErrors.length < 5 ? 'bg-yellow-50' : 'bg-red-50'
              }`}>
                {recentErrors.length === 0 ? (
                  <CheckCircleIcon className="h-10 w-10 text-green-500" />
                ) : recentErrors.length < 5 ? (
                  <ExclamationTriangleIcon className="h-10 w-10 text-yellow-500" />
                ) : (
                  <XCircleIcon className="h-10 w-10 text-red-500" />
                )}
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-900">Prediction Errors</p>
                  <p className={`text-sm ${
                    recentErrors.length === 0 ? 'text-green-600' : recentErrors.length < 5 ? 'text-yellow-600' : 'text-red-600'
                  }`}>
                    {recentErrors.length === 0 ? 'No errors' : `${recentErrors.length} errors`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
};

export default SystemMonitoring;
