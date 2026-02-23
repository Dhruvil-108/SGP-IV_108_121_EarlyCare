/**
 * Predictions Monitoring Page
 * ===========================
 * Admin page for monitoring risk predictions.
 * 
 * Features:
 * - View prediction summaries (risk levels only)
 * - Risk distribution charts
 * - Filter by risk level
 * - Disease-specific risk analysis
 * 
 * Privacy:
 * - Only shows risk levels, not specific values
 * - Recommendations are not displayed
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  ChartBarIcon,
  FunnelIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline';

// Import admin components and layout
import AdminLayout from '../../components/Admin/AdminLayout';
import StatsCard from '../../components/Admin/StatsCard';
import { DonutChart, BarChart } from '../../components/Admin/ChartComponents';

// Import admin API
import { getPredictionsSummary, getRiskDistribution } from '../../services/adminApi';

/**
 * Get risk level badge styling
 */
const getRiskBadge = (level) => {
  const badges = {
    high: { bg: 'bg-red-100', text: 'text-red-800', icon: ExclamationCircleIcon },
    medium: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: ExclamationTriangleIcon },
    low: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircleIcon }
  };
  return badges[level?.toLowerCase()] || { bg: 'bg-gray-100', text: 'text-gray-800', icon: InformationCircleIcon };
};

/**
 * Format date for display
 */
const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const PredictionsMonitoring = () => {
  // State management
  const [predictions, setPredictions] = useState([]);
  const [distribution, setDistribution] = useState(null);
  const [loading, setLoading] = useState(true);
  const [distributionLoading, setDistributionLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1
  });

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [riskLevelFilter, setRiskLevelFilter] = useState('');

  /**
   * Fetch predictions from API
   */
  const fetchPredictions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...(riskLevelFilter && { risk_level: riskLevelFilter })
      };

      const response = await getPredictionsSummary(params);
      setPredictions(response.data.predictions);
      setPagination(response.data.pagination);

      console.log('Predictions loaded:', response.data.predictions.length);
    } catch (err) {
      console.error('Failed to load predictions:', err);
      setError(err.response?.data?.error || 'Failed to load predictions');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, riskLevelFilter]);

  /**
   * Fetch risk distribution
   */
  const fetchDistribution = async () => {
    try {
      setDistributionLoading(true);
      const response = await getRiskDistribution();
      setDistribution(response.data.distribution);
    } catch (err) {
      console.error('Failed to load distribution:', err);
    } finally {
      setDistributionLoading(false);
    }
  };

  // Fetch data on mount and when filters change
  useEffect(() => {
    fetchPredictions();
  }, [fetchPredictions]);

  useEffect(() => {
    fetchDistribution();
  }, []);

  /**
   * Handle page change
   */
  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  /**
   * Handle filter change
   */
  const handleFilterChange = (value) => {
    setRiskLevelFilter(value);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // Prepare chart data
  const overallDistribution = distribution?.overall
    ? [
        { label: 'High Risk', value: distribution.overall.high || 0, color: '#ef4444' },
        { label: 'Medium Risk', value: distribution.overall.medium || 0, color: '#f59e0b' },
        { label: 'Low Risk', value: distribution.overall.low || 0, color: '#10b981' }
      ]
    : [];

  const totalPredictions = overallDistribution.reduce((sum, d) => sum + d.value, 0);

  // Prepare disease-specific chart
  const diseaseRisks = distribution?.by_disease
    ? Object.entries(distribution.by_disease).map(([disease, risks]) => ({
        label: disease.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        high: risks.high || 0,
        medium: risks.medium || 0,
        low: risks.low || 0,
        total: (risks.high || 0) + (risks.medium || 0) + (risks.low || 0)
      })).sort((a, b) => b.total - a.total).slice(0, 5)
    : [];

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Predictions Monitoring</h1>
        <p className="text-sm text-gray-500 mt-1">
          Monitor risk prediction outcomes (risk levels only, no sensitive data)
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatsCard
          title="Total Predictions"
          value={totalPredictions}
          icon={ChartBarIcon}
          iconColor="bg-indigo-500"
          loading={distributionLoading}
        />
        <StatsCard
          title="High Risk"
          value={distribution?.overall?.high || 0}
          icon={ExclamationCircleIcon}
          iconColor="bg-red-500"
          loading={distributionLoading}
          description={totalPredictions > 0 ? `${Math.round((distribution?.overall?.high || 0) / totalPredictions * 100)}% of total` : ''}
        />
        <StatsCard
          title="Medium Risk"
          value={distribution?.overall?.medium || 0}
          icon={ExclamationTriangleIcon}
          iconColor="bg-yellow-500"
          loading={distributionLoading}
          description={totalPredictions > 0 ? `${Math.round((distribution?.overall?.medium || 0) / totalPredictions * 100)}% of total` : ''}
        />
        <StatsCard
          title="Low Risk"
          value={distribution?.overall?.low || 0}
          icon={CheckCircleIcon}
          iconColor="bg-green-500"
          loading={distributionLoading}
          description={totalPredictions > 0 ? `${Math.round((distribution?.overall?.low || 0) / totalPredictions * 100)}% of total` : ''}
        />
      </div>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Overall Distribution */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Overall Risk Distribution</h3>
          {overallDistribution.length > 0 && totalPredictions > 0 ? (
            <DonutChart
              data={overallDistribution}
              size={200}
              centerValue={totalPredictions}
              centerLabel="Total"
            />
          ) : (
            <div className="flex items-center justify-center h-48 text-gray-400">
              {distributionLoading ? 'Loading...' : 'No prediction data available'}
            </div>
          )}
        </div>

        {/* By Disease */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk by Disease Type</h3>
          {diseaseRisks.length > 0 ? (
            <div className="space-y-4">
              {diseaseRisks.map((disease, index) => (
                <div key={index}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700">{disease.label}</span>
                    <span className="text-gray-500">{disease.total} predictions</span>
                  </div>
                  <div className="h-4 bg-gray-100 rounded-full overflow-hidden flex">
                    {disease.high > 0 && (
                      <div
                        className="bg-red-500"
                        style={{ width: `${(disease.high / disease.total) * 100}%` }}
                        title={`High: ${disease.high}`}
                      />
                    )}
                    {disease.medium > 0 && (
                      <div
                        className="bg-yellow-500"
                        style={{ width: `${(disease.medium / disease.total) * 100}%` }}
                        title={`Medium: ${disease.medium}`}
                      />
                    )}
                    {disease.low > 0 && (
                      <div
                        className="bg-green-500"
                        style={{ width: `${(disease.low / disease.total) * 100}%` }}
                        title={`Low: ${disease.low}`}
                      />
                    )}
                  </div>
                </div>
              ))}
              {/* Legend */}
              <div className="flex justify-center gap-4 mt-4 pt-4 border-t border-gray-200">
                <span className="flex items-center text-xs">
                  <span className="w-3 h-3 rounded-full bg-red-500 mr-1" /> High
                </span>
                <span className="flex items-center text-xs">
                  <span className="w-3 h-3 rounded-full bg-yellow-500 mr-1" /> Medium
                </span>
                <span className="flex items-center text-xs">
                  <span className="w-3 h-3 rounded-full bg-green-500 mr-1" /> Low
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-48 text-gray-400">
              {distributionLoading ? 'Loading...' : 'No data available'}
            </div>
          )}
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Risk Level Filter */}
          <div className="flex items-center gap-2">
            <FunnelIcon className="h-5 w-5 text-gray-400" />
            <select
              value={riskLevelFilter}
              onChange={(e) => handleFilterChange(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">All Risk Levels</option>
              <option value="high">High Risk</option>
              <option value="medium">Medium Risk</option>
              <option value="low">Low Risk</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => {
              fetchPredictions();
              fetchDistribution();
            }}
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

      {/* Predictions List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="animate-pulse">
            <div className="h-12 bg-gray-100" />
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 border-t border-gray-200 px-6 py-4">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : predictions.length === 0 ? (
          <div className="text-center py-12">
            <ChartBarIcon className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">No predictions found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Disease Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Risk Summary
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {predictions.map((prediction, index) => (
                    <tr key={prediction.report_id || index} className="hover:bg-gray-50">
                      {/* User */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-sm font-medium text-gray-900">
                          {prediction.user_name || 'N/A'}
                        </p>
                      </td>

                      {/* Disease Type */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {prediction.disease_type?.replace(/_/g, ' ')?.replace(/\b\w/g, l => l.toUpperCase()) || 'General'}
                        </span>
                      </td>

                      {/* Risk Summary */}
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-2">
                          {prediction.risk_summary?.map((risk, idx) => {
                            const badge = getRiskBadge(risk.risk_level);
                            const Icon = badge.icon;
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${badge.bg} ${badge.text}`}
                              >
                                <Icon className="h-3 w-3 mr-1" />
                                {risk.disease}: {risk.risk_level}
                              </span>
                            );
                          })}
                          {(!prediction.risk_summary || prediction.risk_summary.length === 0) && (
                            <span className="text-gray-400 text-sm">No predictions</span>
                          )}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(prediction.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
                <p className="text-sm text-gray-700">
                  Page <span className="font-medium">{pagination.page}</span> of{' '}
                  <span className="font-medium">{pagination.pages}</span>
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page >= pagination.pages}
                    className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Privacy Notice */}
      <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
        <p className="text-sm text-yellow-800">
          <strong>Privacy Notice:</strong> This view displays risk levels only. Specific test
          values, parameters, and detailed recommendations are not shown to protect patient
          privacy.
        </p>
      </div>
    </AdminLayout>
  );
};

export default PredictionsMonitoring;
