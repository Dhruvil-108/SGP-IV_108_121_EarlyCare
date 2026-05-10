import React, { useState, useEffect } from 'react';
import { reportAPI } from '../services/api';
import { showToast } from '../utils/toast';

const normalizeDiseaseKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[_\s-]/g, '');

const normalizeParamKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[_\s-]/g, '');

const parseNumericValue = (raw) => {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const cleaned = String(raw).replace(/[^0-9.+-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

const getReportDate = (report) => {
  const raw = report?.created_at || report?.upload_date || report?.test_date;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
};

const getRiskPredictions = (report) => report?.risk_predictions || report?.report_data?.risk_predictions || {};
const getParameters = (report) => report?.parameters || report?.report_data?.parameters || {};

const DISEASE_PARAMETER_MAP = {
  diabetes: [
    { label: 'Glucose', keys: ['glucose', 'fastingbloodglucose', 'fastingglucose', 'bloodglucose'] },
    { label: 'HbA1c', keys: ['hba1c', 'hb1ac'] },
  ],
  heartdisease: [
    { label: 'Heart Rate', keys: ['heartrate', 'pulse', 'pulse_rate'] },
    { label: 'Troponin', keys: ['troponin'] },
    { label: 'ECG', keys: ['ecg'] },
  ],
  hypertension: [
    { label: 'Systolic', keys: ['systolic', 'bloodpressuresystolic', 'sbp'] },
    { label: 'Diastolic', keys: ['diastolic', 'bloodpressurediastolic', 'dbp'] },
  ],
  cholesterol: [
    { label: 'LDL', keys: ['ldl'] },
    { label: 'HDL', keys: ['hdl'] },
    { label: 'Triglycerides', keys: ['triglycerides', 'triglyceride'] },
    { label: 'Cholesterol', keys: ['cholesterol', 'totalcholesterol'] },
  ],
};

const DISEASE_RISK_KEY_MAP = {
  diabetes: 'diabetes',
  heartdisease: 'heart_disease',
  hypertension: 'hypertension',
  cholesterol: 'cholesterol',
};

const reportMatchesDisease = (report, selectedDisease) => {
  const selectedKey = normalizeDiseaseKey(selectedDisease);
  const diseaseType = normalizeDiseaseKey(report?.disease_type || report?.disease || '');
  if (diseaseType && diseaseType.includes(selectedKey)) return true;

  const predictions = getRiskPredictions(report);
  return Object.keys(predictions).some((k) => normalizeDiseaseKey(k) === selectedKey);
};

const buildNormalizedParamMap = (report) => {
  const params = getParameters(report);
  const normalized = {};

  Object.entries(params || {}).forEach(([rawKey, rawVal]) => {
    const key = normalizeParamKey(rawKey);
    if (!key) return;

    const value = rawVal && typeof rawVal === 'object' ? parseNumericValue(rawVal.value) : parseNumericValue(rawVal);
    const unit = rawVal && typeof rawVal === 'object' ? (rawVal.unit || '') : '';

    normalized[key] = { value, unit, rawKey };
  });

  return normalized;
};

const getDiseaseRiskScore = (report, selectedDisease) => {
  const selectedKey = normalizeDiseaseKey(selectedDisease);
  const predictionKey = DISEASE_RISK_KEY_MAP[selectedKey] || selectedDisease.toLowerCase();
  const predictions = getRiskPredictions(report);
  const prediction = predictions[predictionKey] || {};

  const raw = prediction.risk_score ?? prediction.score ?? prediction.score_percent;
  const score = parseNumericValue(raw);
  if (score === null) return 0;
  return score <= 1 ? score * 100 : score;
};

const buildComparisonFromReports = (latestReport, previousReport, selectedDisease) => {
  const selectedKey = normalizeDiseaseKey(selectedDisease);
  const parameterDefs = DISEASE_PARAMETER_MAP[selectedKey] || [];

  const latestParams = buildNormalizedParamMap(latestReport);
  const previousParams = buildNormalizedParamMap(previousReport);

  const parameter_changes = {};
  parameterDefs.forEach(({ label, keys }) => {
    const normalizedKeys = keys.map((k) => normalizeParamKey(k));
    const latestEntry = normalizedKeys.map((k) => latestParams[k]).find(Boolean) || null;
    const previousEntry = normalizedKeys.map((k) => previousParams[k]).find(Boolean) || null;

    const current = latestEntry?.value ?? null;
    const previous = previousEntry?.value ?? null;

    if (current === null && previous === null) return;

    const change = current !== null && previous !== null ? current - previous : null;
    const indicator = change === null ? '→' : change > 0 ? '↑' : change < 0 ? '↓' : '→';

    parameter_changes[label] = {
      current,
      previous,
      change,
      indicator,
      unit: latestEntry?.unit || previousEntry?.unit || '',
    };
  });

  const latestScore = getDiseaseRiskScore(latestReport, selectedDisease);
  const previousScore = getDiseaseRiskScore(previousReport, selectedDisease);
  const risk_change = latestScore - previousScore;

  let overall_trend = 'Stable';
  if (risk_change > 0.5) overall_trend = 'Deteriorating';
  else if (risk_change < -0.5) overall_trend = 'Improving';

  const latestDate = getReportDate(latestReport);
  const previousDate = getReportDate(previousReport);
  const days_between = Math.abs((latestDate - previousDate) / (1000 * 60 * 60 * 24));

  const recommendations = overall_trend === 'Deteriorating'
    ? [
      'Consider consulting with your doctor for further review.',
      'Track this condition more frequently in upcoming reports.',
    ]
    : overall_trend === 'Improving'
      ? [
        'Great progress. Continue your current care routine.',
        'Maintain regular follow-up testing.',
      ]
      : [
        'Your trend is stable. Continue monitoring regularly.',
        'Keep lifestyle and medication adherence consistent.',
      ];

  return {
    mode: 'comparison',
    overall_trend,
    risk_change,
    days_between,
    parameter_changes,
    recommendations,
    latest_report_date: latestDate.toISOString(),
    previous_report_date: previousDate.toISOString(),
  };
};

const buildSingleReportView = (report, selectedDisease) => {
  const selectedKey = normalizeDiseaseKey(selectedDisease);
  const parameterDefs = DISEASE_PARAMETER_MAP[selectedKey] || [];
  const params = buildNormalizedParamMap(report);

  const parameter_changes = {};
  parameterDefs.forEach(({ label, keys }) => {
    const normalizedKeys = keys.map((k) => normalizeParamKey(k));
    const entry = normalizedKeys.map((k) => params[k]).find(Boolean) || null;
    if (!entry || entry.value === null) return;

    parameter_changes[label] = {
      current: entry.value,
      previous: null,
      change: null,
      indicator: '→',
      unit: entry.unit || '',
    };
  });

  return {
    mode: 'single_report',
    message: 'Only one report available. Comparison requires at least two reports.',
    overall_trend: 'Stable',
    risk_change: 0,
    days_between: 0,
    parameter_changes,
    recommendations: ['Upload one more report for this disease to enable comparison.'],
    latest_report_date: getReportDate(report).toISOString(),
    previous_report_date: null,
  };
};

const buildNoReportsView = () => ({
  mode: 'no_reports',
  message: 'No reports available for this disease',
  overall_trend: 'Stable',
  risk_change: 0,
  days_between: 0,
  parameter_changes: {},
  recommendations: ['Upload a report for this disease to start comparison.'],
  latest_report_date: null,
  previous_report_date: null,
});

const ComparisonCard = ({ disease, icon, onCompare }) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleCompare = async () => {
    setIsLoading(true);
    try {
      await onCompare(disease);
    } catch (error) {
      const errorMsg = error.response?.data?.error ||
        'Unable to fetch comparison data.';
      showToast.error('Comparison failed', errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 hover:shadow-xl transition-all group">
      <div className="flex flex-col items-center justify-center h-full">
        <div className="w-20 h-20 bg-gradient-to-br from-sky-100 to-blue-100 rounded-2xl flex items-center justify-center text-4xl mb-6 group-hover:scale-110 transition-transform">
          {icon}
        </div>
        <h3 className="text-xl font-bold text-center text-gray-900 mb-6">{disease}</h3>
        <button
          onClick={handleCompare}
          disabled={isLoading}
          className="bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-600 disabled:from-gray-400 disabled:to-gray-400 text-white px-6 py-3 rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Loading...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Compare Reports
            </>
          )}
        </button>
      </div>
    </div>
  );
};

const ComparisonResults = ({ data, disease, onBack }) => {
  const getHealthTrendIcon = (trend) => {
    if (trend === 'Improving') return '📈 ';
    if (trend === 'Stable') return '➡️ ';
    if (trend === 'Deteriorating') return '📉 ';
    return '❓ ';
  };

  const getTrendColor = (trend) => {
    if (trend === 'Improving') return 'text-sky-600';
    if (trend === 'Stable') return 'text-blue-600';
    if (trend === 'Deteriorating') return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-screen overflow-y-auto">
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Health Analysis - {disease}</h2>
            </div>
            <button
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-700 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {/* Overall Trend */}
            <div className="bg-gradient-to-br from-sky-50 to-sky-100 rounded-2xl p-6 border border-sky-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Overall Trend</h3>
              <p className={`text-3xl font-bold ${getTrendColor(data.overall_trend)}`}>
                {getHealthTrendIcon(data.overall_trend)} {data.overall_trend}
              </p>
              <p className="text-sm text-gray-600 mt-2">
                Based on comparison between last two reports
              </p>
            </div>

            {/* Status Change */}
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Risk Change</h3>
              <p className="text-2xl font-bold text-gray-800">
                {data.risk_change > 0 ? '↑' : data.risk_change < 0 ? '↓' : '→'} {Math.abs(data.risk_change).toFixed(1)}%
              </p>
              <p className="text-sm text-gray-600 mt-2">
                {data.risk_change > 0 ? 'Risk increased' : data.risk_change < 0 ? 'Risk decreased' : 'Risk stable'}
              </p>
            </div>

            {/* Days Between Tests */}
            <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 rounded-2xl p-6 border border-cyan-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Time Period</h3>
              <p className="text-2xl font-bold text-gray-800">{Math.round(data.days_between || 0)} days</p>
              <p className="text-sm text-gray-600 mt-2">Between test comparisons</p>
            </div>
          </div>

          {data.mode === 'no_reports' && (
            <div className="mb-8 bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-800 font-medium">
              No reports available for this disease
            </div>
          )}

          {data.mode === 'single_report' && (
            <div className="mb-8 bg-sky-50 border border-sky-200 p-4 rounded-xl text-sky-800 font-medium">
              Only one report available. Comparison requires at least two reports.
            </div>
          )}

          {/* Parameter Changes */}
          <div className="mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Parameter Changes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.parameter_changes &&
                Object.entries(data.parameter_changes).map(([param, change]) => (
                  <div key={param} className="border-l-4 border-sky-500 bg-sky-50/50 p-4 rounded-xl">
                    <p className="text-sm text-gray-600 capitalize font-semibold">
                      {param.replace('_', ' ')}
                    </p>
                    <p className="text-lg text-gray-900 font-medium">
                      {change.previous ?? '—'} → {change.current ?? '—'}
                    </p>
                    <p
                      className={`text-sm font-semibold mt-1 ${
                        change.change === null ? 'text-gray-600' : change.change >= 0 ? 'text-red-600' : 'text-sky-600'
                      }`}
                    >
                      {change.change === null
                        ? `${change.indicator} Stable`
                        : `${change.indicator} ${change.change >= 0 ? '+' : ''}${change.change.toFixed(2)} ${change.unit || ''}`}
                    </p>
                  </div>
                ))}
            </div>
          </div>

          {/* Recommendations */}
          <div className="bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 p-6 rounded-2xl">
            <h3 className="text-lg font-bold text-amber-900 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              Health Recommendations
            </h3>
            <ul className="space-y-2 text-amber-800">
              {data.recommendations &&
                data.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-3 bg-white/50 p-3 rounded-xl">
                    <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{rec}</span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

const Comparison = () => {
  const [comparisonData, setComparisonData] = useState(null);
  const [selectedDisease, setSelectedDisease] = useState(null);
  const [allReports, setAllReports] = useState([]);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const response = await reportAPI.getReports();
        const reports = response?.data?.reports || [];
        setAllReports(Array.isArray(reports) ? reports : []);
      } catch (error) {
        showToast.error('Failed to load reports', error.response?.data?.error || 'Unable to fetch your reports');
      }
    };

    fetchReports();
  }, []);

  const diseases = [
    { name: 'Diabetes', icon: '🩺' },
    { name: 'Heart Disease', icon: '❤️' },
    { name: 'Hypertension', icon: '🩸' },
    { name: 'Cholesterol', icon: '⚗️' },
  ];

  const handleCompare = async (disease) => {
    const diseaseReports = [...allReports]
      .filter((report) => reportMatchesDisease(report, disease))
      .sort((a, b) => getReportDate(b) - getReportDate(a));

    const latestReport = diseaseReports[0] || null;
    const previousReport = diseaseReports[1] || null;

    console.log('Selected Disease:', disease);
    console.log('Filtered Reports:', diseaseReports);
    console.log('Latest:', latestReport);
    console.log('Previous:', previousReport);

    setSelectedDisease(disease);

    if (diseaseReports.length === 0) {
      setComparisonData(buildNoReportsView());
      showToast.info('No reports found', 'No reports available for this disease');
      return;
    }

    if (diseaseReports.length === 1) {
      setComparisonData(buildSingleReportView(latestReport, disease));
      showToast.warning('Only one report', 'Comparison requires at least two reports');
      return;
    }

    setComparisonData(buildComparisonFromReports(latestReport, previousReport, disease));
    showToast.info('Comparing reports', 'Comparing your last two reports for this disease');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Health Report Comparison</h1>
              <p className="text-gray-500">Compare your latest medical reports to track your health progress</p>
            </div>
          </div>
        </div>

        {selectedDisease && comparisonData && (
          <ComparisonResults
            data={comparisonData}
            disease={selectedDisease}
            onBack={() => {
              setComparisonData(null);
              setSelectedDisease(null);
            }}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {diseases.map((disease, index) => (
            <ComparisonCard
              key={index}
              disease={disease.name}
              icon={disease.icon}
              onCompare={handleCompare}
            />
          ))}
        </div>

        <div className="mt-12 bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-200 p-8 rounded-2xl">
          <h3 className="text-xl font-bold text-sky-900 mb-4 flex items-center gap-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            How Comparison Works
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white/70 p-4 rounded-xl text-center">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2 text-sky-600 font-bold">1</div>
              <p className="text-sm text-sky-800"><strong>Select a Disease</strong></p>
              <p className="text-xs text-gray-600">Click on any disease card to compare reports</p>
            </div>
            <div className="bg-white/70 p-4 rounded-xl text-center">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2 text-sky-600 font-bold">2</div>
              <p className="text-sm text-sky-800"><strong>Automatic Matching</strong></p>
              <p className="text-xs text-gray-600">System fetches your last two reports for that disease</p>
            </div>
            <div className="bg-white/70 p-4 rounded-xl text-center">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2 text-sky-600 font-bold">3</div>
              <p className="text-sm text-sky-800"><strong>Parameter Analysis</strong></p>
              <p className="text-xs text-gray-600">Compares all medical parameters side-by-side</p>
            </div>
            <div className="bg-white/70 p-4 rounded-xl text-center">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2 text-sky-600 font-bold">4</div>
              <p className="text-sm text-sky-800"><strong>Health Trend</strong></p>
              <p className="text-xs text-gray-600">Shows if your health is improving, stable, or deteriorating</p>
            </div>
            <div className="bg-white/70 p-4 rounded-xl text-center">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2 text-sky-600 font-bold">5</div>
              <p className="text-sm text-sky-800"><strong>Recommendations</strong></p>
              <p className="text-xs text-gray-600">Get personalized suggestions based on trends</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Comparison;


