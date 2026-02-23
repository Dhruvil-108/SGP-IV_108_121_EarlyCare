import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../../services/api';

function HealthSummary() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const response = await analyticsAPI.getDashboardSummary();
      setSummary(response.data.summary);
    } catch (err) {
      if (err.code === 'ERR_NETWORK') {
        setError('Network Error: Cannot connect to the server.');
      } else if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        setError(err.response?.data?.error || 'Failed to fetch summary');
      }
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (risk) => {
    const level = risk?.toLowerCase();
    if (level === 'high') return { bg: 'from-red-500 to-red-600', text: 'text-red-600', badge: 'bg-red-100 text-red-700' };
    if (level === 'medium') return { bg: 'from-amber-500 to-orange-500', text: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' };
    return { bg: 'from-sky-500 to-blue-600', text: 'text-sky-600', badge: 'bg-sky-100 text-sky-700' };
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-2xl shadow-lg p-6 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-2/3"></div>
          </div>
        ))}
      </div>
    );
  }

  const riskColors = getRiskColor(summary?.overall_risk_level);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {/* Total Reports Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all">
        <div className="flex items-center justify-between mb-4">
          <div className="w-14 h-14 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <span className="bg-sky-100 text-sky-700 text-xs font-semibold px-3 py-1 rounded-full">
            Reports
          </span>
        </div>
        <div>
          <p className="text-gray-500 text-sm font-medium mb-1">Total Reports</p>
          <p className="text-4xl font-bold text-gray-900">
            {summary?.total_reports || 0}
          </p>
          <p className="text-sm text-gray-400 mt-2">Medical reports uploaded</p>
        </div>
      </div>

      {/* Risk Status Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all">
        <div className="flex items-center justify-between mb-4">
          <div className={`w-14 h-14 bg-gradient-to-br ${riskColors.bg} rounded-xl flex items-center justify-center shadow-lg`}>
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <span className={`${riskColors.badge} text-xs font-semibold px-3 py-1 rounded-full`}>
            Risk Level
          </span>
        </div>
        <div>
          <p className="text-gray-500 text-sm font-medium mb-1">Overall Risk Status</p>
          <p className={`text-4xl font-bold capitalize ${riskColors.text}`}>
            {summary?.overall_risk_level || 'N/A'}
          </p>
          <p className="text-sm text-gray-400 mt-2">Based on analysis</p>
        </div>
      </div>

      {/* Last Checkup Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all">
        <div className="flex items-center justify-between mb-4">
          <div className="w-14 h-14 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <span className="bg-cyan-100 text-cyan-700 text-xs font-semibold px-3 py-1 rounded-full">
            Last Update
          </span>
        </div>
        <div>
          <p className="text-gray-500 text-sm font-medium mb-1">Last Checkup</p>
          <p className="text-2xl font-bold text-gray-900">
            {summary?.last_report_date 
              ? new Date(summary.last_report_date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })
              : 'No reports yet'
            }
          </p>
          <p className="text-sm text-gray-400 mt-2">
            {summary?.last_report_date ? 'Most recent report' : 'Upload your first report'}
          </p>
        </div>
      </div>
    </div>
  );
}

export default HealthSummary;


