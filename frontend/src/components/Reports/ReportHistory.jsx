import React, { useState, useEffect } from 'react';
import { reportAPI } from '../../services/api';
import { showToast } from '../../utils/toast';

function ReportHistory() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const getErrorMessage = (err) => {
    return (
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      err?.message ||
      'Failed to fetch reports'
    );
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const token = localStorage.getItem('authToken');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        setLoading(false);
        return;
      }
      const response = await reportAPI.getReports();
      const reports = Array.isArray(response.data?.reports) ? response.data.reports : [];
      setReports(reports);
      if (reports.length === 0) {
        showToast.info('No reports yet', 'Upload your first report!');
      }
    } catch (err) {
      if (err.code === 'ERR_NETWORK') {
        setError('Network Error: Cannot connect to the server. Please ensure the backend is running.');
      } else if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (reportId) => {
    if (window.confirm('Are you sure you want to delete this report?')) {
      try {
        await reportAPI.deleteReport(reportId);
        setReports(reports.filter(r => (r._id || r.id) !== reportId));
        showToast.success('Report deleted', 'The report has been removed.');
      } catch (err) {
        showToast.error('Delete failed', 'Could not delete report. Try again.');
        setError(getErrorMessage(err));
      }
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-6"></div>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-100 rounded-xl"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
      <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
        <svg className="w-6 h-6 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Report History
      </h2>

      {error && (
        <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 flex items-center gap-3">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </div>
      )}

      {reports.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-sky-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <p className="text-gray-500">No reports uploaded yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <div key={report._id || report.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-lg hover:border-sky-200 transition-all bg-gray-50/50">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-gray-900">{report.test_name}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Uploaded: {report.upload_date ? new Date(report.upload_date).toLocaleDateString() : 'N/A'}
                  </p>
                  <p className="text-sm text-gray-500">
                    Test Date: {report.test_date ? new Date(report.test_date).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a
                    href={`/reports/${report._id || report.id}`}
                    className="px-4 py-2 bg-gradient-to-r from-sky-600 to-blue-600 text-white rounded-lg text-sm font-semibold hover:from-sky-700 hover:to-blue-600 transition-all shadow-md"
                  >
                    View
                  </a>
                  <button
                    onClick={() => handleDelete(report._id || report.id)}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 transition-all shadow-md"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ReportHistory;


