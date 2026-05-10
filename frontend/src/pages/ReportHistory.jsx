import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { reportAPI } from '../services/api';

const ReportHistory = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedReport, setExpandedReport] = useState(null);

  const toPercent = (raw) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(100, value <= 1 ? value * 100 : value));
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Check token before making request
      const token = localStorage.getItem('authToken');
      console.log('Token in localStorage:', token ? 'Present (length: ' + token.length + ')' : 'NOT FOUND');
      
      if (!token) {
        setError('Authentication token not found. Please login again.');
        setLoading(false);
        return;
      }
      
      console.log('Fetching reports with token...');
      const response = await reportAPI.getReports();
      
      console.log('Response status:', response.status);
      console.log('Response data:', response.data);

      if (response.status === 200) {
        // API returns { reports: [...], message, count }
        const reportsData = response.data.reports || [];
        console.log('Extracted reports data:', reportsData);
        setReports(reportsData);
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
      console.error('Error response:', err.response);
      
      // Handle different types of errors
      let errorMessage;
      if (err.code === 'ERR_NETWORK') {
        errorMessage = 'Network Error: Cannot connect to the server. Please ensure the backend is running on http://localhost:5000';
      } else if (err.response?.status === 401) {
        errorMessage = 'Session expired. Please login again.';
        // Clear invalid token
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
      } else if (err.response?.status === 500) {
        errorMessage = 'Server error. Please try again later.';
      } else {
        errorMessage = err.response?.data?.error || 
                      err.message || 
                      'Failed to load reports. Please try again.';
      }
      
      console.error('Detailed error:', errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const deleteReport = async (reportId) => {
    try {
      await reportAPI.deleteReport(reportId);
      setReports(reports.filter((r) => r._id !== reportId));
    } catch (err) {
      console.error('Error deleting report:', err);
      alert('Failed to delete report');
    }
  };

  const getRiskLevelColor = (level) => {
    switch (level) {
      case 'Low':
        return 'text-sky-700 bg-sky-100';
      case 'Medium':
        return 'text-amber-700 bg-amber-100';
      case 'High':
        return 'text-red-700 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Report History</h1>
              <p className="text-gray-500">All your uploaded medical reports and analysis results</p>
            </div>
          </div>
        </div>

        {loading && (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500"></div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-8 flex items-center gap-3">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}

        {!loading && reports.length === 0 && (
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-12 text-center">
            <div className="w-20 h-20 bg-sky-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Reports Yet</h3>
            <p className="text-gray-500 mb-6">
              Upload your first medical report to get started with AI-powered health analysis
            </p>
            <a href="/upload-report" className="inline-flex items-center gap-2 bg-gradient-to-r from-sky-600 to-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-sky-700 hover:to-blue-600 transition-all shadow-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Upload Report
            </a>
          </div>
        )}

        {!loading && reports.length > 0 && (
          <div className="space-y-4">
            {reports.map((report) => {
              const riskPredictions = report.report_data?.risk_predictions || 
                                       report.extracted_data?.risk_predictions || 
                                       report.risk_predictions || {};
              const parameters = report.parameters || 
                                 report.report_data?.parameters || 
                                 report.extracted_data?.parameters || {};
              
              return (
              <div key={report._id} className="bg-white rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all">
                <div
                  className="p-6 cursor-pointer"
                  onClick={() =>
                    setExpandedReport(
                      expandedReport === report._id ? null : report._id
                    )
                  }
                >
                  <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-center">
                    <div>
                      <h3 className="font-bold text-gray-900">{report.test_name || 'Medical Report'}</h3>
                      <p className="text-sm text-gray-500">
                        {new Date(report.upload_date || report.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-gray-500">Disease Type</p>
                      <span className="inline-block px-3 py-1 bg-sky-100 text-sky-700 rounded-lg text-sm font-semibold">
                        {report.disease_type || 'General'}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm text-gray-500">Test Date</p>
                      <p className="font-semibold text-gray-900">
                        {report.test_date || 'N/A'}
                      </p>
                    </div>
                    {riskPredictions && (
                      <>
                        <div>
                          <p className="text-sm text-gray-500">Diabetes Risk</p>
                          <div className={`inline-block px-3 py-1 rounded-lg text-sm font-semibold ${getRiskLevelColor(riskPredictions.diabetes?.level)}`}>
                            {riskPredictions.diabetes?.level || 'N/A'}
                          </div>
                        </div>

                        <div>
                          <p className="text-sm text-gray-500">Heart Disease Risk</p>
                          <div className={`inline-block px-3 py-1 rounded-lg text-sm font-semibold ${getRiskLevelColor(riskPredictions.heart_disease?.level)}`}>
                            {riskPredictions.heart_disease?.level || 'N/A'}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="flex gap-3">
                      {/* View Results Button */}
                      <Link
                        to={`/results/${report._id}`}
                        className="w-10 h-10 rounded-xl bg-green-50 text-green-600 hover:bg-green-100 transition-colors flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                        title="View Results"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                      </Link>
                      {/* Expand Button */}
                      <button
                        className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-100 transition-colors flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedReport(
                            expandedReport === report._id ? null : report._id
                          );
                        }}
                      >
                        <svg className={`w-5 h-5 transform transition-transform ${expandedReport === report._id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      {/* Delete Button */}
                      <button
                        className="w-10 h-10 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm('Are you sure you want to delete this report?')) {
                            deleteReport(report._id);
                          }
                        }}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {expandedReport === report._id && (
                    <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Extracted Parameters */}
                      {Object.keys(parameters).length > 0 && (
                        <div className="bg-gray-50 rounded-xl p-6">
                          <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                            Extracted Parameters
                          </h4>
                          <div className="space-y-3">
                            {Object.entries(parameters).map(([param, value]) => (
                              <div key={param} className="flex justify-between text-sm bg-white p-3 rounded-lg">
                                <span className="text-gray-600 capitalize">
                                  {param.replace('_', ' ')}
                                </span>
                                <span className="font-semibold text-gray-900">
                                  {typeof value === 'object' ? value.value || JSON.stringify(value) : value}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Risk Predictions */}
                      {Object.keys(riskPredictions).length > 0 && (
                        <div className="bg-gray-50 rounded-xl p-6">
                          <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            Risk Predictions
                          </h4>
                          <div className="space-y-4">
                            {Object.entries(riskPredictions).map(
                              ([disease, data]) => (
                                <div key={disease} className="bg-white p-4 rounded-lg">
                                  <p className="text-sm font-semibold text-gray-900 capitalize mb-2">
                                    {disease.replace('_', ' ')}
                                  </p>
                                  <div className="flex items-center gap-3">
                                    <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                                      <div
                                        className={`h-2.5 rounded-full ${
                                          data?.level === 'Low'
                                            ? 'bg-sky-500'
                                            : data?.level === 'Medium'
                                            ? 'bg-amber-500'
                                            : 'bg-red-500'
                                        }`}
                                        style={{
                                          width: `${toPercent(data?.score || data?.risk_score || data?.score_percent || 0)}%`,
                                        }}
                                      ></div>
                                    </div>
                                    <span className={`text-sm font-bold px-2 py-1 rounded-lg ${getRiskLevelColor(data?.level)}`}>
                                      {toPercent(data?.score || data?.risk_score || data?.score_percent || 0).toFixed(2)}%
                                    </span>
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportHistory;


