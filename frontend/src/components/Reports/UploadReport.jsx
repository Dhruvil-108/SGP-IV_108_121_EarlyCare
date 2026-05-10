import React, { useState, useRef, useEffect } from 'react';
import { reportAPI } from '../../services/api';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, CloudUpload, FileText, Check, X, Loader2, AlertCircle, Database, ScanLine, Brain, Shield } from 'lucide-react';
import { showToast } from '../../utils/toast';

function UploadReport({ selectedDisease }) {
  const location = useLocation();
  const navigate = useNavigate();
  const preselected = selectedDisease || location.state?.selectedDisease || null;

  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState('');
  const [uploadStep, setUploadStep] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const steps = [
    { icon: Upload, label: 'Uploading file...' },
    { icon: ScanLine, label: 'Extracting text...' },
    { icon: Brain, label: 'Predicting risk...' },
    { icon: Shield, label: 'Analyzing insights...' },
  ];

  const formatSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const handleFileSelect = (e) => {
    const selected = e.target.files?.[0];
    if (selected) validateAndSetFile(selected);
  };

  const validateAndSetFile = (selected) => {
    if (selected.type !== 'application/pdf') {
      showToast.error('Invalid file type', 'Only PDF files are accepted.');
      setError('Only PDF files are accepted');
      return;
    }
    if (selected.size > 50 * 1024 * 1024) {
      showToast.error('File too large', 'Maximum size is 50MB.');
      setError('File size must be under 50MB');
      return;
    }
    setFile(selected);
    setFileName(selected.name);
    setFileSize(formatSize(selected.size));
    setError('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) validateAndSetFile(dropped);
  };

  const handleUpload = async () => {
    if (!file) { setError('Please select a file'); return; }
    setUploading(true); setError(''); setUploadStep(0);

    const toastId = showToast.loading('Uploading report...', 'Predicting your risk from report values.');

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (preselected) formData.append('disease_type', preselected);

      // Simulate step progression
      const stepInterval = setInterval(() => {
        setUploadStep(prev => prev < 3 ? prev + 1 : prev);
      }, 2000);

      const response = await reportAPI.uploadReport(formData);
      clearInterval(stepInterval);
      setUploadStep(3);

      showToast.update(toastId, 'Risk prediction complete!', 'success', 'Your results are ready.');

      // Warn if extraction was partial
      const params = response.data?.extracted_data?.parameters;
      if (!params || Object.keys(params).length === 0) {
        showToast.warning('Partial extraction', 'Some parameters could not be extracted.');
      }

      setTimeout(() => {
        setUploadSuccess(true);
        setFile(null); setFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';

        setTimeout(() => {
          navigate('/results', {
            state: response.data,
          });
        }, 1500);
      }, 800);
    } catch (err) {
      let msg = 'Upload failed. Please try again.';
      const errorCode = err.response?.data?.error;

      if (errorCode === 'INVALID_NAME') {
        msg = 'Invalid name in report';
      } else if (errorCode === 'ANONYMOUS_REPORT') {
        msg = 'Anonymous Report';
      }

      if (err.code === 'ERR_NETWORK') msg = 'Cannot connect to server. Is the backend running?';
      else if (err.response?.status === 401) msg = 'Session expired. Please login again.';
      else if (err.response?.data?.error && !['INVALID_NAME', 'ANONYMOUS_REPORT'].includes(errorCode)) msg = err.response.data.error;
      showToast.update(toastId, 'Upload failed', 'error', msg);
      setError(msg);
      setUploadStep(0);
    } finally {
      setUploading(false);
    }
  };

  const clearFile = () => {
    setFile(null); setFileName(''); setFileSize('');
    setError(''); setUploadStep(0); setUploadSuccess(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="glass-card p-8 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20">
          <Upload className="w-6 h-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-display font-extrabold text-slate-900 dark:text-white">Upload Medical Report</h2>
          {preselected && (
            <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
              Disease: {preselected.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </p>
          )}
        </div>
      </div>

      {/* Upload Zone */}
      {!uploading && !uploadSuccess && (
        <div
          className={`relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 ${isDragging
              ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-500/5 scale-[1.01]'
              : fileName
                ? 'border-green-400 bg-green-50/30 dark:bg-green-500/5'
                : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-500/5'
            }`}
          onClick={() => !fileName && fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input ref={fileInputRef} type="file" accept=".pdf" onChange={handleFileSelect} className="hidden" />

          {!fileName ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
                <CloudUpload className="w-8 h-8 text-blue-500 animate-float" />
              </div>
              <p className="text-slate-700 dark:text-slate-300 font-display font-semibold text-lg mb-1">
                Drag & drop your PDF here
              </p>
              <p className="text-sm text-slate-400">or click to browse • PDF files up to 50MB</p>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center justify-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-green-50 dark:bg-green-500/10 flex items-center justify-center">
                <FileText className="w-7 h-7 text-green-600 dark:text-green-400" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-slate-900 dark:text-white text-sm truncate max-w-[200px]">{fileName}</p>
                <p className="text-xs text-slate-500">{fileSize}</p>
              </div>
              <button onClick={(e) => { e.stopPropagation(); clearFile(); }}
                className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-500/10 flex items-center justify-center hover:bg-red-100 transition">
                <X className="w-4 h-4 text-red-500" />
              </button>
            </motion.div>
          )}
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 space-y-4">
          {steps.map((step, i) => (
            <div key={i} className={`flex items-center gap-3 transition-all duration-500 ${i <= uploadStep ? 'opacity-100' : 'opacity-30'
              }`}>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${i < uploadStep ? 'bg-green-100 dark:bg-green-500/10' :
                  i === uploadStep ? 'bg-blue-100 dark:bg-blue-500/10' :
                    'bg-slate-200 dark:bg-slate-700'
                }`}>
                {i < uploadStep ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : i === uploadStep ? (
                  <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                ) : (
                  <step.icon className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <span className={`text-sm font-medium ${i < uploadStep ? 'text-green-700 dark:text-green-400' :
                  i === uploadStep ? 'text-blue-700 dark:text-blue-400' :
                    'text-slate-400'
                }`}>{step.label}</span>
            </div>
          ))}
        </motion.div>
      )}

      {/* Success */}
      {uploadSuccess && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className="bg-green-50 dark:bg-green-500/5 border border-green-200 dark:border-green-500/20 rounded-2xl p-6 text-center">
          <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-500/10 flex items-center justify-center mx-auto mb-3">
            <Check className="w-7 h-7 text-green-600" />
          </div>
          <p className="font-display font-bold text-green-800 dark:text-green-400">Report uploaded successfully!</p>
          <p className="text-sm text-green-600/70 mt-1">Redirecting to results...</p>
        </motion.div>
      )}

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="mt-5 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      {!uploading && !uploadSuccess && (
        <div className="mt-6 flex gap-3">
          <button onClick={handleUpload} disabled={!file}
            className="btn-primary flex-1 py-4 text-base disabled:opacity-40">
            <Upload className="w-5 h-5" /> Predict Risk
          </button>
          {fileName && (
            <button onClick={clearFile} className="btn-ghost px-5">Clear</button>
          )}
        </div>
      )}
    </div>
  );
}

export default UploadReport;
