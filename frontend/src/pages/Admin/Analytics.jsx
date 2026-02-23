/**
 * Advanced Analytics Page
 * =======================
 * Comprehensive analytics dashboard for admin insights.
 * 
 * Features:
 * - User engagement metrics
 * - Disease trend analysis
 * - Geographic distribution
 * - Time-based analytics
 * - Predictive insights
 * - Exportable reports
 */

import React, { useState, useEffect } from 'react';
import {
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  UsersIcon,
  DocumentTextIcon,
  CalendarDaysIcon,
  ArrowPathIcon,
  ArrowDownTrayIcon,
  FunnelIcon,
  GlobeAltIcon
} from '@heroicons/react/24/outline';

import AdminLayout from '../../components/Admin/AdminLayout';
import { DonutChart, BarChart, SimpleLineChart, ProgressRing } from '../../components/Admin/ChartComponents';
import { getAnalytics, exportAnalytics } from '../../services/adminApi';

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');
  const [analyticsData, setAnalyticsData] = useState(null);

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await getAnalytics({ days: parseInt(dateRange) });
      setAnalyticsData(response.data.analytics);
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
      // Set empty data structure when API fails
      setAnalyticsData(null);
    } finally {
      setLoading(false);
    }
  };

  // Empty data structure
  const emptyAnalytics = {
    overview: {
      totalUsers: 0,
      newUsersThisPeriod: 0,
      userGrowthRate: 0,
      totalReports: 0,
      newReportsThisPeriod: 0,
      reportGrowthRate: 0,
      avgSessionDuration: '0m 0s',
      bounceRate: 0,
      activeUsersToday: 0
    },
    userEngagement: {
      dailyActiveUsers: [],
      weeklyActiveUsers: 0,
      monthlyActiveUsers: 0,
      avgReportsPerUser: 0,
      returningUsers: 0
    },
    diseaseAnalytics: [],
    riskDistribution: {
      high: 0,
      medium: 0,
      low: 0
    },
    timeAnalytics: {
      peakHours: [],
      peakDays: [],
      avgResponseTime: '0s'
    },
    userDemographics: {
      ageGroups: [],
      genderDistribution: {
        male: 0,
        female: 0,
        other: 0
      }
    },
    predictionAccuracy: {
      overall: 0,
      byDisease: {
        diabetes: 0,
        heart_disease: 0,
        kidney_disease: 0,
        liver_disease: 0,
        thyroid: 0
      }
    }
  };

  const data = analyticsData || emptyAnalytics;

  // Prepare chart data
  const diseaseChartData = (data.diseaseAnalytics || []).map((item, index) => ({
    label: item.disease,
    value: item.count,
    color: ['#10b981', '#059669', '#047857', '#065f46', '#064e3b'][index % 5]
  }));

  const riskChartData = [
    { label: 'High Risk', value: data.riskDistribution?.high || 0, color: '#ef4444' },
    { label: 'Medium Risk', value: data.riskDistribution?.medium || 0, color: '#f59e0b' },
    { label: 'Low Risk', value: data.riskDistribution?.low || 0, color: '#10b981' }
  ];

  const ageChartData = (data.userDemographics?.ageGroups || []).map((item, index) => ({
    label: item.range,
    value: item.count,
    color: ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'][index % 5]
  }));

  const handleExport = async (format) => {
    try {
      await exportAnalytics({ format, days: parseInt(dateRange) });
      alert(`Analytics exported as ${format.toUpperCase()}`);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Advanced Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">
            Deep insights into platform performance and user behavior
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Date Range Filter */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>

          {/* Export Button */}
          <div className="relative group">
            <button className="inline-flex items-center px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
              <ArrowDownTrayIcon className="w-4 h-4 mr-2" />
              Export
            </button>
            <div className="absolute right-0 mt-2 w-40 bg-white rounded-lg shadow-lg border border-gray-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
              <button onClick={() => handleExport('pdf')} className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-t-lg">
                Export as PDF
              </button>
              <button onClick={() => handleExport('csv')} className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                Export as CSV
              </button>
              <button onClick={() => handleExport('excel')} className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-b-lg">
                Export as Excel
              </button>
            </div>
          </div>

          {/* Refresh */}
          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="p-2 text-gray-500 hover:text-emerald-600 transition-colors"
          >
            <ArrowPathIcon className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-96">
          <ArrowPathIcon className="w-12 h-12 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Total Users</p>
                  <p className="text-2xl font-bold text-gray-900">{data.overview?.totalUsers?.toLocaleString()}</p>
                  <div className="flex items-center mt-1">
                    <ArrowTrendingUpIcon className="w-4 h-4 text-emerald-500 mr-1" />
                    <span className="text-sm text-emerald-600">+{data.overview?.newUsersThisPeriod} new</span>
                  </div>
                </div>
                <div className="p-3 bg-emerald-100 rounded-lg">
                  <UsersIcon className="w-6 h-6 text-emerald-600" />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-500">Growth Rate</span>
                  <span className="font-medium text-emerald-600">+{data.overview?.userGrowthRate}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${Math.min(data.overview?.userGrowthRate || 0, 100)}%` }}></div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Total Reports</p>
                  <p className="text-2xl font-bold text-gray-900">{data.overview?.totalReports?.toLocaleString()}</p>
                  <div className="flex items-center mt-1">
                    <ArrowTrendingUpIcon className="w-4 h-4 text-teal-500 mr-1" />
                    <span className="text-sm text-teal-600">+{data.overview?.newReportsThisPeriod} new</span>
                  </div>
                </div>
                <div className="p-3 bg-teal-100 rounded-lg">
                  <DocumentTextIcon className="w-6 h-6 text-teal-600" />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-500">Growth Rate</span>
                  <span className="font-medium text-teal-600">+{data.overview?.reportGrowthRate}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div className="bg-teal-500 h-1.5 rounded-full" style={{ width: `${Math.min(data.overview?.reportGrowthRate || 0, 100)}%` }}></div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Avg Session Duration</p>
                  <p className="text-2xl font-bold text-gray-900">{data.overview?.avgSessionDuration}</p>
                  <p className="text-sm text-gray-500 mt-1">Per user visit</p>
                </div>
                <div className="p-3 bg-blue-100 rounded-lg">
                  <CalendarDaysIcon className="w-6 h-6 text-blue-600" />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-500">Active Today</span>
                  <span className="font-medium text-blue-600">{data.overview?.activeUsersToday} users</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">ML Accuracy</p>
                  <p className="text-2xl font-bold text-gray-900">{data.predictionAccuracy?.overall}%</p>
                  <p className="text-sm text-emerald-600 mt-1">Prediction accuracy</p>
                </div>
                <ProgressRing
                  percentage={data.predictionAccuracy?.overall || 0}
                  size={60}
                  color="#10b981"
                />
              </div>
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* User Engagement Chart */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">User Engagement Trend</h3>
                <div className="flex items-center text-sm text-gray-500">
                  <span className="w-3 h-3 bg-emerald-500 rounded-full mr-2"></span>
                  Daily Active Users
                </div>
              </div>
              <SimpleLineChart
                data={data.userEngagement?.dailyActiveUsers?.map((value, index) => ({
                  _id: `Day ${index + 1}`,
                  count: value
                })) || []}
                height={200}
                color="#10b981"
                label="Active Users"
              />
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-gray-100">
                <div className="text-center">
                  <p className="text-sm text-gray-500">Weekly</p>
                  <p className="text-lg font-semibold text-gray-900">{data.userEngagement?.weeklyActiveUsers}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-500">Monthly</p>
                  <p className="text-lg font-semibold text-gray-900">{data.userEngagement?.monthlyActiveUsers}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-500">Returning</p>
                  <p className="text-lg font-semibold text-emerald-600">{data.userEngagement?.returningUsers}%</p>
                </div>
              </div>
            </div>

            {/* Disease Analysis */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Disease Analysis</h3>
              <BarChart
                data={diseaseChartData}
                orientation="horizontal"
                height={200}
              />
              <div className="mt-4 pt-4 border-t border-gray-100">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Growth Trends</h4>
                <div className="space-y-2">
                  {(data.diseaseAnalytics || []).slice(0, 3).map((item, index) => (
                    <div key={index} className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">{item.disease}</span>
                      <span className={`flex items-center ${item.change >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {item.change >= 0 ? (
                          <ArrowTrendingUpIcon className="w-4 h-4 mr-1" />
                        ) : (
                          <ArrowTrendingDownIcon className="w-4 h-4 mr-1" />
                        )}
                        {Math.abs(item.change)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Risk Distribution */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Distribution</h3>
              <DonutChart
                data={riskChartData}
                size={180}
                centerValue={riskChartData.reduce((sum, d) => sum + d.value, 0)}
                centerLabel="Total"
              />
            </div>

            {/* Age Demographics */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">User Age Groups</h3>
              <BarChart
                data={ageChartData}
                orientation="vertical"
                height={180}
              />
            </div>

            {/* Gender Distribution */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Gender Distribution</h3>
              <DonutChart
                data={[
                  { label: 'Male', value: data.userDemographics?.genderDistribution?.male || 0, color: '#3b82f6' },
                  { label: 'Female', value: data.userDemographics?.genderDistribution?.female || 0, color: '#ec4899' },
                  { label: 'Other', value: data.userDemographics?.genderDistribution?.other || 0, color: '#8b5cf6' }
                ]}
                size={180}
                centerValue={100}
                centerLabel="%"
              />
            </div>
          </div>

          {/* ML Model Performance */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">ML Model Performance by Disease</h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {Object.entries(data.predictionAccuracy?.byDisease || {}).map(([disease, accuracy]) => (
                <div key={disease} className="text-center p-4 bg-gray-50 rounded-lg">
                  <ProgressRing
                    percentage={accuracy}
                    size={80}
                    color={accuracy >= 90 ? '#10b981' : accuracy >= 85 ? '#f59e0b' : '#ef4444'}
                  />
                  <p className="text-sm font-medium text-gray-700 mt-2 capitalize">
                    {disease.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-gray-500">{accuracy}% accuracy</p>
                </div>
              ))}
            </div>
          </div>

          {/* Peak Usage Times */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Peak Usage Hours</h3>
              <div className="grid grid-cols-12 gap-1">
                {Array.from({ length: 24 }, (_, i) => (
                  <div
                    key={i}
                    className={`h-8 rounded ${
                      data.timeAnalytics?.peakHours?.includes(i)
                        ? 'bg-emerald-500'
                        : 'bg-gray-200'
                    }`}
                    title={`${i}:00 - ${i + 1}:00`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-2">
                <span>12 AM</span>
                <span>6 AM</span>
                <span>12 PM</span>
                <span>6 PM</span>
                <span>11 PM</span>
              </div>
              <div className="mt-4 flex items-center justify-center gap-4 text-sm">
                <span className="flex items-center">
                  <span className="w-3 h-3 bg-emerald-500 rounded mr-2"></span>
                  Peak Hours
                </span>
                <span className="flex items-center">
                  <span className="w-3 h-3 bg-gray-200 rounded mr-2"></span>
                  Normal Hours
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Peak Days</h3>
              <div className="space-y-3">
                {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => (
                  <div key={day} className="flex items-center">
                    <span className="w-24 text-sm text-gray-600">{day}</span>
                    <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          data.timeAnalytics?.peakDays?.includes(day)
                            ? 'bg-emerald-500'
                            : 'bg-gray-300'
                        }`}
                        style={{
                          width: data.timeAnalytics?.peakDays?.includes(day) ? '85%' : '45%'
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
};

export default Analytics;
