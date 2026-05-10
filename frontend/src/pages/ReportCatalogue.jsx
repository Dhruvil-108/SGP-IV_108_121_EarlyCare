import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, AlertTriangle, Eye, Trash2, FileText, Plus } from 'lucide-react';
import { reportAPI } from '../services/api';
import { showToast } from '../utils/toast';

function ReportCatalogue() {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(true);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await reportAPI.getReports();
      console.log('Fetched reports:', response.data);
      setReports(response.data?.reports || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
      const errorMsg = err.response?.data?.error || 'Failed to fetch reports';
      setError(errorMsg);
      showToast.error('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteReport = async (reportId) => {
    if (!window.confirm('Are you sure you want to delete this report?')) return;
    try {
      await reportAPI.deleteReport(reportId);
      setReports(reports.filter(r => r._id !== reportId));
      showToast.success('Success', 'Report deleted successfully');
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Failed to delete report';
      showToast.error('Error', errorMsg);
    }
  };

  const handleViewReport = (report) => {
    const backendBaseUrl = 'http://localhost:5000';
    const fileName = report?.file_name || report?.filename || '';
    const fileUrl = fileName
      ? `${backendBaseUrl}/uploads/${fileName}`
      : (report?.file_url || '');

    setSelectedReport({
      ...report,
      file_url: fileUrl,
    });
    setPdfLoading(true);
    setIsModalOpen(true);
    console.log('PDF URL:', fileUrl);
  };

  const formatName = (name) => {
    if (!name) return 'Unknown';
    return name.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  const getRiskLevelColor = (level) => {
    if (!level) return 'bg-gray-100 text-gray-700';
    const normalized = String(level).toLowerCase();
    if (normalized.includes('critical')) return 'bg-red-100 text-red-700';
    if (normalized.includes('high')) return 'bg-orange-100 text-orange-700';
    if (normalized.includes('moderate') || normalized.includes('medium')) return 'bg-yellow-100 text-yellow-700';
    if (normalized.includes('low')) return 'bg-green-100 text-green-700';
    return 'bg-blue-100 text-blue-700';
  };

  const groupReportsByDisease = (reportsList) => {
    const grouped = {
      diabetes: [],
      heart_disease: [],
      hypertension: [],
      cholesterol: []
    };

    reportsList.forEach(report => {
      const disease = report.disease_type || report.selected_disease || 'diabetes';
      const normalizedDisease = String(disease).toLowerCase().replace('-', '_');
      if (normalizedDisease in grouped) {
        grouped[normalizedDisease].push(report);
      }
    });

    return grouped;
  };

  const ReportTable = ({ disease, title, reports: diseaseReports }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden"
    >
      <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 border-b border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">
          {title}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {diseaseReports.length} report{diseaseReports.length !== 1 ? 's' : ''}
        </p>
      </div>

      {diseaseReports.length === 0 ? (
        <div className="p-6 text-center text-slate-500 dark:text-slate-400">
          No {title.toLowerCase()} reports yet
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">Report Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">Date</th>
                <th className="px-6 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">Risk Score</th>
                <th className="px-6 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">Risk Level</th>
                <th className="px-6 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {diseaseReports.map((report) => {
                const predictions = report.risk_predictions || {};
                const diseaseData = predictions[disease] || {};
                const rawScore = Number(diseaseData.score ?? diseaseData.risk_score ?? 0);
                const riskScore = Number.isFinite(rawScore)
                  ? Math.round(rawScore <= 1 ? rawScore * 100 : rawScore)
                  : 0;
                const riskLevel = diseaseData.level || diseaseData.risk_level || 'Unknown';

                return (
                  <tr
                    key={report._id}
                    className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-white">
                      {report.test_name || 'Medical Report'}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                      {formatDate(report.created_at)}
                    </td>
                    <td className="px-6 py-4 text-center text-sm font-semibold text-slate-900 dark:text-white">
                      {riskScore}%
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getRiskLevelColor(riskLevel)}`}>
                        {riskLevel}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleViewReport(report)}
                          className="p-2 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-blue-600 transition"
                          title="View report"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteReport(report._id)}
                          className="p-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 transition"
                          title="Delete report"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-light dark:bg-surface-dark flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-500 font-medium">Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-surface-light dark:bg-surface-dark flex items-center justify-center p-6">
        <div className="glass-card p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
          <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-2">Error</h3>
          <p className="text-slate-500 mb-6">{error}</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn-primary"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="min-h-screen bg-surface-light dark:bg-surface-dark flex items-center justify-center p-6">
        <div className="glass-card p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-blue-500" />
          </div>
          <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-2">No Reports</h3>
          <p className="text-slate-500 mb-6">Start by uploading a medical report to see it here.</p>
          <button
            onClick={() => navigate('/risk-assessment')}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" /> Upload Report
          </button>
        </div>
      </div>
    );
  }

  const groupedReports = groupReportsByDisease(reports);
  const diseaseLabels = {
    diabetes: 'Diabetes Reports',
    heart_disease: 'Heart Disease Reports',
    hypertension: 'Hypertension Reports',
    cholesterol: 'Cholesterol Reports'
  };

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-slate-900 dark:text-white">Report Catalogue</h1>
                <p className="text-slate-500 text-sm">View and manage all your medical reports</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/risk-assessment')}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" /> New Report
            </button>
          </div>
        </motion.div>

        {/* Disease Report Tables */}
        <div className="space-y-8">
          {Object.entries(groupedReports).map(([disease, diseaseReports]) => (
            <ReportTable
              key={disease}
              disease={disease}
              title={diseaseLabels[disease]}
              reports={diseaseReports}
            />
          ))}
        </div>

        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white w-full max-w-6xl h-[80vh] rounded-xl relative overflow-hidden">
              <button
                className="absolute top-2 right-3 z-10 text-slate-700 hover:text-slate-900"
                onClick={() => {
                  setIsModalOpen(false);
                  setSelectedReport(null);
                  setPdfLoading(true);
                }}
              >
                ✖
              </button>

              {pdfLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/90 z-[1]">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                </div>
              )}

              {selectedReport?.file_url ? (
                <iframe
                  src={selectedReport?.file_url}
                  className="w-full h-full"
                  title="PDF Viewer"
                  onLoad={() => setPdfLoading(false)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  PDF URL not available for this report.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportCatalogue;
