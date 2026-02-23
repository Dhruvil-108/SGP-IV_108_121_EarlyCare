/**
 * Reports Monitoring Page
 * =======================
 * Admin page for monitoring uploaded medical reports.
 * 
 * Features:
 * - View report metadata (without sensitive medical data)
 * - Filter by date, user, disease type
 * - Report statistics and charts
 * - Processing status overview
 * 
 * Privacy:
 * - Only displays report metadata
 * - Medical parameters and values are NOT shown
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  DocumentTextIcon,
  FunnelIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  ChartBarIcon
} from '@heroicons/react/24/outline';

// Import admin components and layout
import AdminLayout from '../../components/Admin/AdminLayout';
import StatsCard from '../../components/Admin/StatsCard';
import { BarChart, DonutChart } from '../../components/Admin/ChartComponents';

// Import admin API
import { getReportsSummary, getReportStatistics } from '../../services/adminApi';

/**
 * Format date for display
 */
const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const ReportsMonitoring = () => {
  // State management
  const [reports, setReports] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1
  });

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [diseaseFilter, setDiseaseFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  /**
   * Fetch reports from API
   */
  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...(diseaseFilter && { disease_type: diseaseFilter }),
        ...(dateFrom && { date_from: dateFrom }),
        ...(dateTo && { date_to: dateTo })
      };

      const response = await getReportsSummary(params);
      setReports(response.data.reports);
      setPagination(response.data.pagination);

      console.log('Reports loaded:', response.data.reports.length);
    } catch (err) {
      console.error('Failed to load reports:', err);
      setError(err.response?.data?.error || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, diseaseFilter, dateFrom, dateTo]);

  /**
   * Fetch report statistics
   */
  const fetchStatistics = async () => {
    try {
      setStatsLoading(true);
      const response = await getReportStatistics();
      setStatistics(response.data.statistics);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch data on mount and when filters change
  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchStatistics();
  }, []);

  /**
   * Handle page change
   */
  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  /**
   * Apply filters
   */
  const applyFilters = () => {
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  /**
   * Clear filters
   */
  const clearFilters = () => {
    setDiseaseFilter('');
    setDateFrom('');
    setDateTo('');
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // Prepare chart data
  const diseaseDistribution = statistics?.disease_distribution?.slice(0, 6).map((item, index) => ({
    label: item._id || 'Unknown',
    value: item.count,
    color: ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'][index % 6]
  })) || [];

  const processingData = statistics?.processing_stats ? [
    { label: 'Processed', value: statistics.processing_stats.processed, color: '#10b981' },
    { label: 'Pending', value: statistics.processing_stats.pending, color: '#f59e0b' }
  ] : [];

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Reports Monitoring</h1>
        <p className="text-sm text-gray-500 mt-1">
          Monitor uploaded medical reports (sensitive data is protected)
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatsCard
          title="Total Reports"
          value={statistics?.processing_stats?.total || 0}
          icon={DocumentTextIcon}
          iconColor="bg-blue-500"
          loading={statsLoading}
        />
        <StatsCard
          title="Processed"
          value={statistics?.processing_stats?.processed || 0}
          icon={CheckCircleIcon}
          iconColor="bg-green-500"
          loading={statsLoading}
        />
        <StatsCard
          title="Pending"
          value={statistics?.processing_stats?.pending || 0}
          icon={ClockIcon}
          iconColor="bg-yellow-500"
          loading={statsLoading}
        />
        <StatsCard
          title="Avg. Parameters"
          value={statistics?.average_parameters_per_report || 0}
          icon={ChartBarIcon}
          iconColor="bg-purple-500"
          loading={statsLoading}
          description="Per report"
        />
      </div>

      {/* Statistics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Disease Distribution */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Reports by Disease Type</h3>
          {diseaseDistribution.length > 0 ? (
            <BarChart
              data={diseaseDistribution}
              orientation="horizontal"
              height={200}
            />
          ) : (
            <div className="flex items-center justify-center h-48 text-gray-400">
              {statsLoading ? 'Loading...' : 'No data available'}
            </div>
          )}
        </div>

        {/* Processing Status */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Processing Status</h3>
          {processingData.length > 0 && (processingData[0].value > 0 || processingData[1].value > 0) ? (
            <DonutChart
              data={processingData}
              size={180}
              centerValue={statistics?.processing_stats?.total || 0}
              centerLabel="Total"
            />
          ) : (
            <div className="flex items-center justify-center h-48 text-gray-400">
              {statsLoading ? 'Loading...' : 'No data available'}
            </div>
          )}
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center px-4 py-2 border rounded-md text-sm font-medium ${
              showFilters || diseaseFilter || dateFrom || dateTo
                ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
            }`}
          >
            <FunnelIcon className="h-5 w-5 mr-2" />
            Filters {(diseaseFilter || dateFrom || dateTo) && '(Active)'}
          </button>

          {/* Refresh Button */}
          <button
            onClick={() => {
              fetchReports();
              fetchStatistics();
            }}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-5 w-5 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Disease Type Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Disease Type
              </label>
              <select
                value={diseaseFilter}
                onChange={(e) => setDiseaseFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="">All Types</option>
                <option value="diabetes">Diabetes</option>
                <option value="heart_disease">Heart Disease</option>
                <option value="kidney_disease">Kidney Disease</option>
                <option value="liver_disease">Liver Disease</option>
                <option value="thyroid_disease">Thyroid Disease</option>
              </select>
            </div>

            {/* Date From */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date From
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date To
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Filter Actions */}
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                onClick={clearFilters}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
              >
                Clear
              </button>
              <button
                onClick={applyFilters}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}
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

      {/* Reports Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="animate-pulse">
            <div className="h-12 bg-gray-100" />
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 border-t border-gray-200 flex items-center px-6 space-x-4">
                <div className="w-8 h-8 bg-gray-200 rounded" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12">
            <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">No reports found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Report
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Disease Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Parameters
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Risk Predicted
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Upload Date
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reports.map((report) => (
                    <tr key={report._id} className="hover:bg-gray-50">
                      {/* Report info */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <DocumentTextIcon className="h-8 w-8 text-gray-400" />
                          <div className="ml-3">
                            <p className="text-sm font-medium text-gray-900 truncate max-w-xs">
                              {report.filename || 'Unnamed Report'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {report.test_name || 'General Test'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* User */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-sm text-gray-900">{report.user_name || 'N/A'}</p>
                        <p className="text-xs text-gray-500">{report.user_email || ''}</p>
                      </td>

                      {/* Disease Type */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {report.disease_type || 'General'}
                        </span>
                      </td>

                      {/* Parameters Count */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {report.parameters_count || 0} extracted
                      </td>

                      {/* Has Risk Predictions */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {report.has_risk_predictions ? (
                          <span className="inline-flex items-center text-green-600">
                            <CheckCircleIcon className="h-5 w-5" />
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-gray-400">
                            <ClockIcon className="h-5 w-5" />
                          </span>
                        )}
                      </td>

                      {/* Upload Date */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(report.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page >= pagination.pages}
                    className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-700">
                    Showing{' '}
                    <span className="font-medium">{(pagination.page - 1) * pagination.limit + 1}</span>
                    {' '}to{' '}
                    <span className="font-medium">
                      {Math.min(pagination.page * pagination.limit, pagination.total)}
                    </span>
                    {' '}of{' '}
                    <span className="font-medium">{pagination.total}</span> reports
                  </p>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                    <button
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page >= pagination.pages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </nav>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Privacy Notice */}
      <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
        <p className="text-sm text-yellow-800">
          <strong>Privacy Notice:</strong> This view displays report metadata only. Individual
          medical test values, parameters, and detailed health information are not shown to protect
          patient privacy and comply with data protection regulations.
        </p>
      </div>
    </AdminLayout>
  );
};

export default ReportsMonitoring;
