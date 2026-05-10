/**
 * System Monitoring — Unified Slate Dark
 */
import React, { useState, useEffect } from 'react';
import { Cpu, AlertTriangle, CheckCircle, XCircle, RefreshCw, Clock, HardDrive, Wifi, Database } from 'lucide-react';
import { getModelInfo, getExtractionStats, getPredictionStats } from '../../services/adminApi';

const normalizeModelInfo = (payload) => {
  if (!payload) return null;
  return payload.model || payload;
};

const normalizeExtractionStats = (payload) => {
  if (!payload) return null;
  if (payload.extraction_stats) return payload.extraction_stats;

  const legacy = payload.statistics || payload;
  const sr = legacy.success_rate || {};
  return {
    total_extracted: sr.total ?? legacy.total_extracted ?? 0,
    successful: sr.success ?? legacy.successful ?? 0,
    failed: sr.failed ?? legacy.failed ?? 0,
    success_rate: sr.success_rate ?? legacy.success_rate ?? null,
  };
};

const normalizePredictionStats = (payload) => {
  if (!payload) return null;
  if (payload.prediction_stats) return payload.prediction_stats;

  // Support payloads that return an `errors` object (prediction error logs)
  if (payload.errors) {
    const summary = payload.errors.summary || {};
    const recent = Array.isArray(payload.errors.recent) ? payload.errors.recent : [];
    const failed = summary.failed ?? (recent.length || 0);
    const total = summary.total_predictions ?? summary.total ?? null;

    return {
      total_predictions: total,
      successful: total != null ? Math.max(total - failed, 0) : null,
      failed,
      avg_prediction_time: summary.avg_prediction_time ?? null,
    };
  }

  const recent = Array.isArray(payload.recent) ? payload.recent : [];
  const failed = payload.failed ?? recent.length;
  const total = payload.total_predictions ?? payload.total ?? null;

  return {
    total_predictions: total,
    successful: total != null ? Math.max(total - failed, 0) : null,
    failed,
    avg_prediction_time: payload.avg_prediction_time ?? null,
  };
};

const SystemMonitoring = () => {
  const [modelInfo, setModelInfo] = useState(null);
  const [extractionStats, setExtractionStats] = useState(null);
  const [predictionStats, setPredictionStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAll = async () => {
    try {
      setLoading(true); setError(null);
      const [m, e, p] = await Promise.allSettled([getModelInfo(), getExtractionStats(), getPredictionStats()]);
      const modelOk = m.status === 'fulfilled';
      const extractionOk = e.status === 'fulfilled';
      const predictionOk = p.status === 'fulfilled';

      if (modelOk) setModelInfo(normalizeModelInfo(m.value.data));
      if (extractionOk) setExtractionStats(normalizeExtractionStats(e.value.data));
      if (predictionOk) setPredictionStats(normalizePredictionStats(p.value.data));

      if (!modelOk && !extractionOk && !predictionOk) {
        setError('Failed to load system data');
      }
    } catch (err) { setError('Failed to load system data'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const services = [
    { name: 'API Server', status: 'running', icon: Wifi, uptime: '99.9%' },
    { name: 'ML Engine', status: modelInfo?.model_loaded ? 'running' : (modelInfo?.status === 'active' ? 'running' : 'unknown'), icon: Cpu, uptime: modelInfo?.model_loaded ? 'Active' : (modelInfo?.status === 'active' ? 'Active' : 'N/A') },
    { name: 'Database', status: 'running', icon: Database, uptime: '99.5%' },
    { name: 'Storage', status: 'running', icon: HardDrive, uptime: '99.8%' },
  ];

  const statusIcon = (s) => { if (s === 'running') return <CheckCircle className="w-4 h-4 text-emerald-400" />; if (s === 'error') return <XCircle className="w-4 h-4 text-red-400" />; return <AlertTriangle className="w-4 h-4 text-yellow-400" />; };
  const statusColor = (s) => s === 'running' ? 'text-emerald-400' : s === 'error' ? 'text-red-400' : 'text-yellow-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">System Monitoring</h1><p className="text-sm text-slate-400 mt-1">Infrastructure health and ML pipeline status</p></div>
        <button onClick={fetchAll} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      {loading ? (
        <div className="flex items-center justify-center min-h-[50vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <>
          {/* Services Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {services.map(s => (
              <div key={s.name} className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-slate-900"><s.icon className="w-5 h-5 text-[#1F8F5E]" /></div>
                  {statusIcon(s.status)}
                </div>
                <p className="text-sm font-semibold text-white">{s.name}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className={`text-xs font-medium capitalize ${statusColor(s.status)}`}>{s.status}</span>
                  <span className="text-xs text-slate-500">{s.uptime}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* ML Model Info */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
              <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2"><Cpu className="w-5 h-5 text-[#1F8F5E]" /> ML Model Status</h3>
              {modelInfo ? (
                <div className="space-y-3">
                  {[['Model Loaded', modelInfo.model_loaded ? 'Yes' : 'No', modelInfo.model_loaded ? 'text-emerald-400' : 'text-red-400'],
                  ['Scaler Loaded', modelInfo.scaler_loaded ? 'Yes' : 'No', modelInfo.scaler_loaded ? 'text-emerald-400' : 'text-red-400'],
                  ['Features', modelInfo.feature_count || 'N/A', 'text-slate-300'],
                  ['Diseases Predicted', Array.isArray(modelInfo.diseases_predicted) ? modelInfo.diseases_predicted.join(', ') : modelInfo.diseases_predicted || 'N/A', 'text-slate-300']
                  ].map(([label, val, color]) => (
                    <div key={label} className="flex items-center justify-between py-2 border-b border-slate-700/50 last:border-0">
                      <span className="text-sm text-slate-400">{label}</span>
                      <span className={`text-sm font-medium ${color}`}>{val}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-slate-500 text-sm">Model info unavailable</p>}
            </div>

            {/* Extraction Stats */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
              <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2"><Database className="w-5 h-5 text-[#2CB97D]" /> Data Extraction Stats</h3>
              {extractionStats ? (
                <div className="space-y-3">
                  {[['Total Extracted', extractionStats.total_extracted || 0],
                  ['Success', extractionStats.successful || 0],
                  ['Failed', extractionStats.failed || 0],
                  ['Success Rate', extractionStats.success_rate != null ? `${extractionStats.success_rate}%` : 'N/A']
                  ].map(([label, val]) => (
                    <div key={label} className="flex items-center justify-between py-2 border-b border-slate-700/50 last:border-0">
                      <span className="text-sm text-slate-400">{label}</span>
                      <span className="text-sm font-medium text-slate-300">{val}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-slate-500 text-sm">Extraction data unavailable</p>}
            </div>

            {/* Prediction Stats */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 lg:col-span-2">
              <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-[#7AA98A]" /> Prediction Pipeline Stats</h3>
              {predictionStats ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[['Total Predictions', predictionStats.total_predictions ?? 'N/A'],
                  ['Successful', predictionStats.successful ?? 'N/A'],
                  ['Failed', predictionStats.failed ?? 0],
                  ['Avg Time', predictionStats.avg_prediction_time ? `${predictionStats.avg_prediction_time}ms` : 'N/A']
                  ].map(([label, val]) => (
                    <div key={label} className="bg-slate-900 rounded-xl p-4 text-center">
                      <p className="text-xs text-slate-500 mb-1">{label}</p>
                      <p className="text-xl font-bold text-white">{val}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="text-slate-500 text-sm">Prediction data unavailable</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
export default SystemMonitoring;
