import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Shield,
  AlertTriangle,
  ArrowRight,
  Plus,
  Loader2,
  Heart,
  Stethoscope,
  Droplets,
  FlaskConical,
  ClipboardList,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { RadialBarChart, RadialBar, ResponsiveContainer, PolarAngleAxis } from 'recharts';

const toPercentScore = (rawScore) => {
  const n = Number(rawScore);
  if (!Number.isFinite(n)) return 0;
  const percent = n > 1 ? n : n * 100;
  return Math.max(0, Math.min(100, percent));
};

const getRiskLevel = (percent) => {
  const score = Number(percent) || 0;
  if (score < 30) return 'Low';
  if (score < 50) return 'Medium';
  if (score < 70) return 'Moderate';
  if (score < 85) return 'High';
  return 'Critical';
};

const normalizeRiskLevel = (rawLevel) => {
  const key = String(rawLevel || '').trim().toLowerCase();
  if (key === 'medium') return 'Moderate';
  if (key === 'moderate') return 'Moderate';
  if (key === 'high') return 'High';
  if (key === 'critical') return 'Critical';
  if (key === 'low') return 'Low';
  return null;
};

const formatName = (name) =>
  name?.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Unknown';

const normalizePredictions = (predictions) => {
  if (!predictions || typeof predictions !== 'object') return {};

  return Object.entries(predictions).reduce((acc, [disease, data]) => {
    const row = data && typeof data === 'object' ? data : {};
    const scoreRaw = Number(row.score ?? row.risk_score ?? 0);
    if (!Number.isFinite(scoreRaw)) scoreRaw = 0;
    const score = scoreRaw > 1 ? scoreRaw / 100 : scoreRaw;
    const normalizedScore = Math.max(0, Math.min(1, score));
    const percent = Math.round(normalizedScore * 100);
    const mappedLevel = normalizeRiskLevel(row.level ?? row.risk_level);
    const level = mappedLevel || getRiskLevel(percent);

    acc[disease] = {
      score: normalizedScore,
      level: level,
      factors: row.factors && typeof row.factors === 'object' ? row.factors : {},
      risk_factors: Array.isArray(row.risk_factors) ? row.risk_factors : [],
    };

    return acc;
  }, {});
};

const RiskGauge = ({ score, level, large = false }) => {
  const percent = Math.round((Number(score) || 0) * 100);
  const color =
    level === 'High' || level === 'Critical'
      ? '#ef4444'
      : level === 'Moderate'
        ? '#f59e0b'
        : '#22c55e';
  const data = [{ value: percent, fill: color }];

  return (
    <div className={`relative ${large ? 'w-40 h-40' : 'w-32 h-32'}`}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          cx="50%"
          cy="50%"
          innerRadius="75%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
          data={data}
          barSize={large ? 12 : 10}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar
            background={{ fill: 'rgba(148,163,184,0.1)' }}
            clockWise
            dataKey="value"
            cornerRadius={10}
            animationDuration={1200}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`${large ? 'text-3xl' : 'text-2xl'} font-display font-extrabold`} style={{ color }}>
          {percent}%
        </span>
        <span className={`${large ? 'text-xs' : 'text-[10px]'} text-slate-500 font-medium`}>Risk Score</span>
      </div>
    </div>
  );
};

const RiskBadge = ({ level }) => {
  const cls =
    level === 'High' || level === 'Critical'
      ? 'risk-badge-high'
      : level === 'Moderate'
        ? 'risk-badge-medium'
        : 'risk-badge-low';

  return (
    <span className={cls}>
      <span
        className={`w-2 h-2 rounded-full ${
          level === 'High' || level === 'Critical'
            ? 'bg-red-500'
            : level === 'Moderate'
              ? 'bg-amber-500'
              : 'bg-green-500'
        }`}
      />
      {level} Risk
    </span>
  );
};

const SuggestionAccordion = ({ disease, suggestions }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="glass-card overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 hover:bg-slate-50/50 dark:hover:bg-white/5 transition"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-left">
            <p className="font-display font-bold text-sm text-slate-900 dark:text-white">{formatName(disease)}</p>
            <p className="text-xs text-slate-500">{suggestions.length} recommendations</p>
          </div>
        </div>
        {open ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          className="px-5 pb-5 space-y-2.5 border-t border-slate-200/50 dark:border-slate-700/50 pt-4"
        >
          {suggestions.map((s, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span className="text-sm text-blue-600 font-semibold">{i + 1}.</span>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{s}</p>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
};

const fallbackSuggestions = {
  diabetes: {
    Low: ['Maintain balanced diet', 'Exercise 30 min daily', 'Monitor blood sugar quarterly'],
    Moderate: ['Reduce sugar intake', 'Increase activity to 45 min daily', 'Monitor monthly', 'Consult endocrinologist'],
    High: ['Seek immediate medical consultation', 'Follow strict management plan', 'Monitor daily'],
    Critical: ['Seek emergency medical care', 'Strict glucose monitoring', 'Close specialist supervision'],
  },
  heart_disease: {
    Low: ['Heart-healthy diet', 'Regular exercise', 'Manage stress'],
    Moderate: ['Reduce sodium', 'Cardiovascular exercises', 'Quit smoking'],
    High: ['Immediate cardiac consultation', 'Medication review', 'Cardiac rehabilitation'],
    Critical: ['Urgent cardiology evaluation', 'Immediate monitoring', 'Emergency response plan'],
  },
  hypertension: {
    Low: ['Maintain healthy lifestyle', 'Limit sodium', 'Exercise daily'],
    Moderate: ['DASH diet', 'Monitor BP weekly', 'Reduce sodium further'],
    High: ['Immediate consultation', 'Medication adherence', 'Monitor BP daily'],
    Critical: ['Urgent blood pressure management', 'Immediate medical care', 'Daily physician follow-up'],
  },
  cholesterol: {
    Low: ['Maintain current lifestyle', 'Annual screening'],
    Moderate: ['Increase fiber', 'Reduce saturated fat', 'Checkup every 6 months'],
    High: ['Consult cardiologist', 'Discuss statin therapy', 'Monthly monitoring'],
    Critical: ['Urgent lipid management', 'Immediate specialist consultation', 'Close monitoring plan'],
  },
};

function Results() {
  const location = useLocation();
  const navigate = useNavigate();
  const payload = location.state;

  console.log('Prediction Data:', payload);

  const riskPredictions = useMemo(() => normalizePredictions(payload?.risk_predictions), [payload?.risk_predictions]);
  const extractedData = payload?.extracted_data || {};
  const preventiveSuggestions = payload?.preventive_suggestions || {};
  const selectedDisease = payload?.selected_disease || payload?.selectedDisease || null;

  const diseaseIcons = {
    diabetes: Stethoscope,
    heart_disease: Heart,
    hypertension: Droplets,
    cholesterol: FlaskConical,
  };

  const diseaseColors = {
    diabetes: 'from-sky-500 to-cyan-500',
    heart_disease: 'from-red-500 to-rose-500',
    hypertension: 'from-violet-500 to-purple-500',
    cholesterol: 'from-amber-500 to-orange-500',
  };

  const predictionEntries = Object.entries(riskPredictions || {});
  const isSinglePrediction = predictionEntries.length === 1;

  const getSuggestions = (disease, level) => {
    const key = String(disease || '').toLowerCase().replace(/[\s-]+/g, '_');
    const mappedLevel = normalizeRiskLevel(level);
    if (preventiveSuggestions && preventiveSuggestions[key]) return preventiveSuggestions[key];
    return fallbackSuggestions[key]?.[mappedLevel] || ['Consult healthcare professional'];
  };

  const buildLabValuesPayload = (factors) => {
    if (!factors || typeof factors !== 'object') return {};
    return Object.entries(factors).reduce((acc, [testName, rawValue]) => {
      if (rawValue && typeof rawValue === 'object' && 'value' in rawValue) {
        acc[testName] = `${rawValue.value}${rawValue.unit ? ` ${rawValue.unit}` : ''}`.trim();
      } else {
        acc[testName] = String(rawValue);
      }
      return acc;
    }, {});
  };

  const getGlow = (level) => {
    if (level === 'High' || level === 'Critical') return 'shadow-glow-red';
    if (level === 'Moderate') return 'shadow-glow-amber';
    return 'shadow-glow-green';
  };

  if (!predictionEntries.length) {
    return (
      <div className="min-h-screen bg-surface-light dark:bg-surface-dark flex items-center justify-center p-6">
        <div className="glass-card p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
            <Loader2 className="w-8 h-8 text-blue-500" />
          </div>
          <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-2">No Results</h3>
          <p className="text-slate-500 mb-6">Upload a medical report to see your risk assessment.</p>
          <Link to="/risk-assessment" className="btn-primary">
            Start Assessment <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">Health Risk Results</h1>
              <p className="text-slate-500 text-sm">
                {selectedDisease ? `Assessment for ${formatName(selectedDisease)}` : 'Your personalized health analysis'}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={`grid grid-cols-1 ${isSinglePrediction ? '' : 'xl:grid-cols-2'} gap-6 mb-8`}
        >
          {predictionEntries.map(([disease, data], i) => {
            const key = disease.toLowerCase().replace(/[\s-]+/g, '_');
            const Icon = diseaseIcons[key] || Shield;
            const color = diseaseColors[key] || 'from-blue-500 to-indigo-500';

            return (
              <motion.div
                key={disease}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                className={`glass-card-hover ${isSinglePrediction ? 'p-8 md:p-10' : 'p-6'} ${getGlow(data.level)}`}
              >
                <div className="flex items-start justify-between">
                  <div className={`flex items-center ${isSinglePrediction ? 'gap-4 mb-5' : 'gap-3 mb-4'}`}>
                    <div
                      className={`${
                        isSinglePrediction ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl'
                      } bg-gradient-to-br ${color} flex items-center justify-center shadow-md`}
                    >
                      <Icon className={`${isSinglePrediction ? 'w-7 h-7' : 'w-5 h-5'} text-white`} />
                    </div>
                    <div>
                      <h3 className={`${isSinglePrediction ? 'text-2xl' : 'text-base'} font-display font-bold text-slate-900 dark:text-white`}>
                        {formatName(disease)}
                      </h3>
                      <RiskBadge level={data.level} />
                    </div>
                  </div>
                  <RiskGauge score={data.score} level={data.level} large={isSinglePrediction} />
                </div>

                {data.factors && Object.keys(data.factors).length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-700/30">
                    <p className="text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">Contributing Factors</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(data.factors).map(([f, v]) => (
                        <div key={f} className="bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-1.5 text-xs">
                          <span className="text-slate-500 capitalize">{f.replace(/_/g, ' ')}: </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {typeof v === 'object' ? `${v.value || ''} ${v.unit || ''}`.trim() : String(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-700/30">
                  <button
                    onClick={() =>
                      navigate('/precaution-advisor', {
                        state: {
                          disease: formatName(disease),
                          risk_percentage: Math.round((Number(data.score) || 0) * 100),
                          lab_values: buildLabValuesPayload(data.factors || {}),
                          from: 'results_page',
                        },
                      })
                    }
                    className="btn-primary w-full sm:w-auto"
                  >
                    Get Precautions for {formatName(disease)} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        {predictionEntries.some(([, d]) => d.level === 'High' || d.level === 'Critical') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mb-8 p-5 rounded-2xl bg-red-50 dark:bg-red-500/5 border border-red-200 dark:border-red-500/20 flex items-start gap-4"
          >
            <AlertTriangle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-display font-bold text-red-800 dark:text-red-400 mb-1">Important Notice</p>
              <p className="text-sm text-red-700/80 dark:text-red-400/80">
                Based on your results, we strongly recommend consulting with a healthcare professional as soon as possible.
              </p>
            </div>
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mb-8">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            Preventive Recommendations
          </h2>
          <div className="space-y-3">
            {predictionEntries.map(([disease, d]) => (
              <SuggestionAccordion key={disease} disease={disease} suggestions={getSuggestions(disease, d.level)} />
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="flex flex-wrap gap-3 justify-center">
          <Link to="/report-catalogue" className="btn-ghost">
            View All Reports
          </Link>
          <Link to="/risk-assessment" className="btn-primary">
            <Plus className="w-4 h-4" /> New Assessment
          </Link>
        </motion.div>

        {Object.keys(extractedData?.parameters || {}).length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 }} className="mt-8 glass-card p-5">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-3">Extracted Parameters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {Object.entries(extractedData.parameters).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs">
                  <p className="text-slate-500 capitalize">{k.replace(/_/g, ' ')}</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {v && typeof v === 'object' ? `${v.value || ''} ${v.unit || ''}`.trim() : String(v)}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default Results;
