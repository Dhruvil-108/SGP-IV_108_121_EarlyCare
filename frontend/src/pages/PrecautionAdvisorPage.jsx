import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Shield,
  Loader2,
  Plus,
  Trash2,
  Send,
  Heart,
  AlertTriangle,
  CalendarDays,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { showToast } from '../utils/toast';

const PRECAUTION_API_URL = 'http://localhost:5000/api/precaution';
const PDF_GENERATION_API_URL = 'http://localhost:5000/api/generate-precaution-pdf';

const postPrecaution = async (payload) => {
  const response = await fetch(PRECAUTION_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.message || `Server error ${response.status}`;
    throw new Error(message);
  }

  if (data?.error) {
    throw new Error(data?.message || data?.detail || 'Agent returned an error.');
  }

  return data;
};

const getRiskMeta = (risk) => {
  const value = Math.max(0, Math.min(100, Number(risk) || 0));
  if (value <= 30) return { label: 'Low Risk', color: 'green', css: 'text-green-600', stroke: '#16a34a' };
  if (value <= 60) return { label: 'Moderate Risk', color: 'yellow', css: 'text-amber-600', stroke: '#d97706' };
  if (value <= 80) return { label: 'High Risk', color: 'red', css: 'text-red-600', stroke: '#dc2626' };
  return { label: 'Critical Risk', color: 'darkred', css: 'text-rose-800', stroke: '#881337' };
};

const parseInitialFromLocation = (locationState, search) => {
  console.log('Received in Precaution:', locationState);
  
  const stateDisease = locationState?.disease || '';
  // Handle both risk_percentage (from Results) and risk_score (legacy)
  const stateRisk = locationState?.risk_percentage ?? locationState?.risk_score;
  // Handle both lab_values (from Results) and extracted_values (legacy)
  const stateLabs = locationState?.lab_values ?? locationState?.extracted_values;

  if (stateDisease) {
    return {
      disease: String(stateDisease),
      risk_percentage: Number(stateRisk) || 0,
      lab_values: stateLabs && typeof stateLabs === 'object' ? stateLabs : {},
      isAuto: true,
    };
  }

  const params = new URLSearchParams(search || '');
  const disease = params.get('disease') || '';
  const risk = Number(params.get('risk_percentage') || 0);
  let labs = {};
  const rawLabValues = params.get('lab_values');
  if (rawLabValues) {
    try {
      const parsed = JSON.parse(rawLabValues);
      labs = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      labs = {};
    }
  }

  return {
    disease,
    risk_percentage: risk,
    lab_values: labs,
    isAuto: Boolean(disease),
  };
};

function PrecautionAdvisorPage() {
  const location = useLocation();

  const initialData = useMemo(
    () => parseInitialFromLocation(location.state, location.search),
    [location.state, location.search]
  );

  const [disease, setDisease] = useState(initialData.disease || '');
  const [riskPercentage, setRiskPercentage] = useState(initialData.risk_percentage || 0);
  const [labRows, setLabRows] = useState(() => {
    const rows = Object.entries(initialData.lab_values || {}).map(([test, value]) => ({
      test: String(test),
      value: String(value),
    }));
    return rows.length ? rows : [{ test: '', value: '' }];
  });

  const [isAutoMode, setIsAutoMode] = useState(initialData.isAuto);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const [chatInput, setChatInput] = useState('');
  const [history, setHistory] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [checkedDaily, setCheckedDaily] = useState({});

  const autoRunRef = useRef(false);

  const normalizedLabValues = useMemo(() => {
    return labRows.reduce((acc, row) => {
      const test = (row.test || '').trim();
      const value = (row.value || '').trim();
      if (test && value) acc[test] = value;
      return acc;
    }, {});
  }, [labRows]);

  const riskMeta = getRiskMeta(riskPercentage);

  const sortedPrecautions = useMemo(() => {
    if (!report?.precautions || !Array.isArray(report.precautions)) return [];
    const rank = { Immediate: 0, Important: 1, Recommended: 2 };
    return [...report.precautions].sort((a, b) => (rank[a?.priority] ?? 99) - (rank[b?.priority] ?? 99));
  }, [report]);

  const generateAndSendPDF = async (reportData) => {
    try {
      const userId = localStorage.getItem('userId') || '';
      
      if (!userId) {
        console.warn('User ID not found in localStorage');
        return; // Silently skip if userId not available
      }

      const pdfPayload = {
        user_id: userId,
        disease: disease.trim(),
        risk_percentage: Number(riskPercentage) || 0,
        lab_values: normalizedLabValues,
        precautions_response: reportData,
      };

      const response = await fetch(PDF_GENERATION_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(pdfPayload),
      });

      const result = await response.json();

      if (response.ok) {
        showToast.success('PDF Sent', 'Your precaution plan has been emailed to you');
      } else {
        console.warn('PDF generation warning:', result.message);
        // Don't show error toast - just log it
      }
    } catch (err) {
      console.warn('PDF generation error:', err.message);
      // Don't show error toast - silently fail
    }
  };

  const generateReport = async ({ firstMessage }) => {
    if (!disease.trim()) return;

    setError('');
    setIsLoadingReport(true);

    try {
      const payload = {
        message: '',
        history: [],
        disease: disease.trim(),
        risk_percentage: Number(riskPercentage) || 0,
        lab_values: normalizedLabValues,
        is_first_message: Boolean(firstMessage),
      };

      const data = await postPrecaution(payload);

      setReport(data);

      const starter = data?.chat_starter || 'What part of your precaution plan should we personalize first?';
      setChatMessages([{ role: 'assistant', text: starter, related_precautions: [], followup_suggestions: [] }]);
      setHistory([{ role: 'assistant', content: starter }]);
      setCheckedDaily({});

      // Generate and send PDF
      if (firstMessage && Boolean(firstMessage)) {
        generateAndSendPDF(data);
      }
    } catch (err) {
      setError(`Network Error: ${err?.message || 'Failed to generate precaution plan.'}`);
    } finally {
      setIsLoadingReport(false);
    }
  };

  // Auto-fill form when coming from Results page
  useEffect(() => {
    if (location.state?.from === 'results_page') {
      if (location.state.disease) {
        setDisease(location.state.disease);
      }
      if (location.state.risk_percentage !== undefined) {
        setRiskPercentage(Number(location.state.risk_percentage) || 0);
      }
      if (location.state.lab_values && typeof location.state.lab_values === 'object') {
        const labEntries = Object.entries(location.state.lab_values).map(([test, value]) => ({
          test: String(test),
          value: String(value),
        }));
        if (labEntries.length > 0) {
          setLabRows(labEntries);
        }
      }
    }
  }, [location.state?.from]);

  useEffect(() => {
    if (!isAutoMode || autoRunRef.current) return;
    if (!disease.trim()) return;
    autoRunRef.current = true;
    generateReport({ firstMessage: true });
  }, [isAutoMode, disease]);

  const addLabRow = () => {
    if (labRows.length >= 10) return;
    setLabRows((prev) => [...prev, { test: '', value: '' }]);
  };

  const updateLabRow = (index, field, value) => {
    setLabRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const removeLabRow = (index) => {
    setLabRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.length ? next : [{ test: '', value: '' }];
    });
  };

  const sendChat = async (messageText) => {
    const text = (messageText || '').trim();
    if (!text || !report) return;

    const userMessage = { role: 'user', text };
    setChatMessages((prev) => [...prev, userMessage]);
    setChatInput('');
    setIsSendingChat(true);
    setError('');

    try {
      const data = await postPrecaution({
        message: text,
        history,
        disease: disease.trim(),
        risk_percentage: Number(riskPercentage) || 0,
        lab_values: normalizedLabValues,
        is_first_message: false,
      });

      const assistantMessage = {
        role: 'assistant',
        text: data?.response || 'I can help you with your precautions.',
        related_precautions: Array.isArray(data?.related_precautions) ? data.related_precautions : [],
        followup_suggestions: Array.isArray(data?.followup_suggestions) ? data.followup_suggestions : [],
      };

      setChatMessages((prev) => [...prev, assistantMessage]);
      setHistory((prev) => [
        ...prev,
        { role: 'user', content: text },
        { role: 'assistant', content: assistantMessage.text },
      ]);
    } catch (err) {
      setError(`Network Error: ${err?.message || 'Failed to get chat response.'}`);
    } finally {
      setIsSendingChat(false);
    }
  };

  const resetAll = () => {
    setDisease('');
    setRiskPercentage(0);
    setLabRows([{ test: '', value: '' }]);
    setIsAutoMode(false);
    setReport(null);
    setError('');
    setChatInput('');
    setHistory([]);
    setChatMessages([]);
    setCheckedDaily({});
    autoRunRef.current = false;
  };

  const canSubmit = disease.trim().length > 0;

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">Precaution Advisor</h1>
              <p className="text-slate-500 text-sm">Personalized precautions based on disease risk and lab values.</p>
            </div>
          </div>

          {report && (
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => generateAndSendPDF(report)} 
                className="btn-ghost"
              >
                <Download className="w-4 h-4" /> Email Plan
              </button>
              <button onClick={resetAll} className="btn-ghost">
                <RotateCcw className="w-4 h-4" /> Start New Analysis
              </button>
            </div>
          )}
        </div>

        {isAutoMode && (
          <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 p-4 text-sm text-blue-800 dark:text-blue-300">
            Precaution plan generated based on your Risk Assessment results
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {!report && (
          <div className="glass-card p-6 md:p-8 space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">Disease / Condition</label>
              <input
                type="text"
                value={disease}
                onChange={(e) => setDisease(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm"
                placeholder="e.g. Type 2 Diabetes, Hypertension, PCOS, Thyroid, Anemia..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">Predicted Risk Percentage</label>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className={`text-4xl font-extrabold ${riskMeta.css}`}>{Number(riskPercentage) || 0}%</p>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {riskMeta.label}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Number(riskPercentage) || 0}
                  onChange={(e) => setRiskPercentage(Number(e.target.value) || 0)}
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">Lab Values from your report (optional)</label>
                <button type="button" onClick={addLabRow} disabled={labRows.length >= 10} className="btn-ghost disabled:opacity-50">
                  <Plus className="w-4 h-4" /> Add Lab Value
                </button>
              </div>

              <div className="space-y-3">
                {labRows.map((row, idx) => (
                  <div key={`${idx}-${row.test}`} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3">
                    <input
                      type="text"
                      value={row.test}
                      onChange={(e) => updateLabRow(idx, 'test', e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm"
                      placeholder="Test name (e.g. Fasting Glucose)"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => updateLabRow(idx, 'value', e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm"
                      placeholder="Value (e.g. 132 mg/dL)"
                    />
                    <button type="button" onClick={() => removeLabRow(idx)} className="btn-ghost text-red-600 dark:text-red-400">
                      <Trash2 className="w-4 h-4" /> Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {!isAutoMode && (
              <button
                type="button"
                onClick={() => generateReport({ firstMessage: true })}
                disabled={!canSubmit || isLoadingReport}
                className="btn-primary disabled:opacity-50"
              >
                {isLoadingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Get My Precaution Plan
              </button>
            )}
          </div>
        )}

        {isLoadingReport && (
          <div className="glass-card p-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-sm text-slate-600 dark:text-slate-300">Generating your personalized precaution plan...</p>
          </div>
        )}

        {report && !isLoadingReport && (
          <div className="space-y-6">
            <div className="glass-card p-6 md:p-8">
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-4 text-sm text-slate-700 dark:text-slate-200 mb-5">
                {report.prediction_context}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
                <div>
                  <h2 className="text-3xl font-display font-extrabold text-slate-900 dark:text-white mb-2">{report.disease || disease}</h2>
                  <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {report.risk_level || riskMeta.label}
                  </span>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{report.risk_summary}</p>
                </div>

                <div className="flex items-center justify-center">
                  <div className="relative w-36 h-36">
                    <svg viewBox="0 0 120 120" className="w-36 h-36 -rotate-90">
                      <circle cx="60" cy="60" r="52" stroke="#e2e8f0" strokeWidth="10" fill="none" />
                      <circle
                        cx="60"
                        cy="60"
                        r="52"
                        stroke={getRiskMeta(riskPercentage).stroke}
                        strokeWidth="10"
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={Math.PI * 2 * 52}
                        strokeDashoffset={(1 - Math.max(0, Math.min(100, Number(riskPercentage) || 0)) / 100) * Math.PI * 2 * 52}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{Math.max(0, Math.min(100, Number(riskPercentage) || 0))}%</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-3">Precaution Categories</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {sortedPrecautions.map((cat, idx) => (
                  <div key={`${cat?.category || 'cat'}-${idx}`} className="glass-card p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{cat?.icon || '🛡️'}</span>
                        <h4 className="text-lg font-bold text-slate-900 dark:text-white">{cat?.category || 'Category'}</h4>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${cat?.priority_color === 'red' ? 'bg-red-100 text-red-700' : cat?.priority_color === 'orange' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                        {cat?.priority || 'Recommended'}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {(cat?.items || []).map((item, i) => (
                        <div key={`${idx}-${i}`} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <p className="font-semibold text-slate-900 dark:text-white">{item?.action}</p>
                            <span className={`text-xs px-2 py-1 rounded-full ${item?.impact === 'High' ? 'bg-red-100 text-red-700' : item?.impact === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                              {item?.impact || 'Low'}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 italic">{item?.reason}</p>
                          
                          {cat?.category === 'Diet' && (Array.isArray(item?.examples) || Array.isArray(item?.avoid)) && (
                            <>
                              {Array.isArray(item?.examples) && item.examples.length > 0 && (
                                <div className="space-y-2">
                                  <p className='text-xs font-semibold text-green-700 dark:text-green-400'>✓ Eat These</p>
                                  {item.examples.map((ex, ei) => (
                                    <div key={`ex-${ei}`} className="rounded-lg bg-green-50 dark:bg-green-900/20 p-2.5">
                                      <p className="font-semibold text-slate-900 dark:text-white text-sm">{ex?.name}</p>
                                      <div className="flex flex-wrap gap-2 mt-1">
                                        <span className="text-xs px-2 py-1 rounded-full bg-green-200 text-green-800 dark:bg-green-700 dark:text-green-200">{ex?.quantity}</span>
                                        <span className="text-xs px-2 py-1 rounded-full bg-blue-200 text-blue-800 dark:bg-blue-700 dark:text-blue-200">{ex?.timing}</span>
                                      </div>
                                      <p className="text-xs text-slate-600 dark:text-slate-400 italic mt-1">{ex?.benefit}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {Array.isArray(item?.avoid) && item.avoid.length > 0 && (
                                <div className="space-y-2">
                                  <p className='text-xs font-semibold text-red-700 dark:text-red-400'>❌ Avoid These</p>
                                  {item.avoid.map((av, ai) => (
                                    <div key={`av-${ai}`} className="rounded-lg bg-red-50 dark:bg-red-900/20 p-2.5">
                                      <p className="font-semibold text-red-700 dark:text-red-300 text-sm">{av?.name}</p>
                                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{av?.reason}</p>
                                      <div className="flex items-center gap-1 mt-1.5 text-xs text-green-700 dark:text-green-300">
                                        <span>✅ Replace with:</span>
                                        <span className="font-medium">{av?.substitute}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                          
                          {cat?.category === 'Exercise' && (Array.isArray(item?.exercises) || Array.isArray(item?.avoid_exercises)) && (
                            <>
                              {Array.isArray(item?.exercises) && item.exercises.length > 0 && (
                                <div className="space-y-2">
                                  <p className='text-xs font-semibold text-green-700 dark:text-green-400'>Exercises</p>
                                  {item.exercises.map((ex, ei) => (
                                    <div key={`ex-${ei}`} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 space-y-1.5">
                                      <p className="font-semibold text-slate-900 dark:text-white text-sm">{ex?.name}</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-700 dark:text-blue-200">{ex?.duration}</span>
                                        <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-700 dark:text-blue-200">{ex?.frequency}</span>
                                        <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-700 dark:text-blue-200">{ex?.timing}</span>
                                        <span className={`text-xs px-2 py-1 rounded-full ${ex?.intensity === 'High' ? 'bg-red-100 text-red-800 dark:bg-red-700 dark:text-red-200' : ex?.intensity === 'Moderate' ? 'bg-amber-100 text-amber-800 dark:bg-amber-700 dark:text-amber-200' : 'bg-green-100 text-green-800 dark:bg-green-700 dark:text-green-200'}`}>{ex?.intensity}</span>
                                      </div>
                                      <p className="text-xs text-slate-600 dark:text-slate-400 italic">{ex?.how_to}</p>
                                      <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-1.5 text-xs text-green-800 dark:text-green-300">{ex?.benefit}</div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {item?.weekly_target && (
                                <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-2.5 text-xs font-medium text-blue-800 dark:text-blue-300">
                                  📊 Weekly Target: {item.weekly_target}
                                </div>
                              )}
                              {Array.isArray(item?.avoid_exercises) && item.avoid_exercises.length > 0 && (
                                <div className="space-y-2">
                                  <p className='text-xs font-semibold text-red-700 dark:text-red-400'>❌ Avoid Exercises</p>
                                  {item.avoid_exercises.map((av, ai) => (
                                    <div key={`av-${ai}`} className="rounded-lg bg-red-50 dark:bg-red-900/20 p-2.5">
                                      <p className="font-semibold text-red-700 dark:text-red-300 text-sm">{av?.name}</p>
                                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{av?.reason}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {report?.meal_plan && (
              <div>
                <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-4">Your Daily Meal Plan</h3>
                <div className="glass-card p-6 space-y-4">
                  {Object.entries(report.meal_plan).filter(([k]) => k !== 'foods_to_strictly_avoid').map(([mealType, mealData]) => (
                    <div key={`meal-${mealType}`} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-xs font-semibold">{mealData?.time}</span>
                        <p className="font-semibold text-slate-900 dark:text-white capitalize">{mealType.replace(/_/g, ' ')}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(mealData?.items) && mealData.items.map((item, idx) => (
                          <div key={`${mealType}-item-${idx}`} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs">
                            <p className="font-semibold text-slate-900 dark:text-white">{item?.food}</p>
                            <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5">{item?.quantity}</p>
                            <p className="text-slate-500 dark:text-slate-500 text-[11px] italic mt-0.5">{item?.benefit}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {report.meal_plan?.foods_to_strictly_avoid && Array.isArray(report.meal_plan.foods_to_strictly_avoid) && (
                    <div className="rounded-xl border-2 border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-900/20 p-4 mt-4">
                      <p className="font-semibold text-red-800 dark:text-red-300 mb-3">Strictly Avoid</p>
                      <div className="space-y-2">
                        {report.meal_plan.foods_to_strictly_avoid.map((food, idx) => (
                          <div key={`avoid-food-${idx}`} className="text-sm">
                            <p className="text-red-700 dark:text-red-300 font-semibold">❌ {food?.food}</p>
                            <p className="text-red-600 dark:text-red-400 text-xs mt-0.5">{food?.reason}</p>
                            <p className="text-green-700 dark:text-green-400 text-xs mt-1">✅ Replace with: <span className="font-medium">{food?.substitute}</span></p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {report?.exercise_schedule && (
              <div>
                <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-4">Your Daily Exercise Schedule</h3>
                <div className="glass-card p-6 space-y-4">
                  {report.exercise_schedule?.morning_routine && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 text-xs font-semibold">{report.exercise_schedule.morning_routine?.time}</span>
                        <p className="font-semibold text-slate-900 dark:text-white">Morning Routine</p>
                      </div>
                      <div className="space-y-2">
                        {Array.isArray(report.exercise_schedule.morning_routine?.exercises) && report.exercise_schedule.morning_routine.exercises.map((ex, idx) => (
                          <div key={`morn-ex-${idx}`} className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3">
                            <p className="font-semibold text-slate-900 dark:text-white text-sm">{ex?.name}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{ex?.duration} • {ex?.sets_reps}</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 italic mt-1">{ex?.benefit}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {report.exercise_schedule?.main_workout && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 text-xs font-semibold">{report.exercise_schedule.main_workout?.time}</span>
                        <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 text-xs font-semibold">{report.exercise_schedule.main_workout?.frequency}</span>
                        <p className="font-semibold text-slate-900 dark:text-white">Main Workout</p>
                      </div>
                      <div className="space-y-2">
                        {Array.isArray(report.exercise_schedule.main_workout?.exercises) && report.exercise_schedule.main_workout.exercises.map((ex, idx) => (
                          <div key={`main-ex-${idx}`} className="rounded-lg bg-purple-50 dark:bg-purple-900/20 p-3">
                            <p className="font-semibold text-slate-900 dark:text-white text-sm">{ex?.name}</p>
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              <span className="text-xs px-2 py-1 rounded-full bg-purple-200 text-purple-800 dark:bg-purple-700 dark:text-purple-200">{ex?.duration}</span>
                              <span className={`text-xs px-2 py-1 rounded-full ${ex?.intensity === 'High' ? 'bg-red-200 text-red-800 dark:bg-red-700 dark:text-red-200' : ex?.intensity === 'Moderate' ? 'bg-amber-200 text-amber-800 dark:bg-amber-700 dark:text-amber-200' : 'bg-green-200 text-green-800 dark:bg-green-700 dark:text-green-200'}`}>{ex?.intensity}</span>
                            </div>
                            <p className="text-xs text-purple-700 dark:text-purple-300 italic mt-1.5">{ex?.benefit}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {report.exercise_schedule?.evening_routine && Array.isArray(report.exercise_schedule.evening_routine?.exercises) && report.exercise_schedule.evening_routine.exercises.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200 text-xs font-semibold">{report.exercise_schedule.evening_routine?.time}</span>
                        <p className="font-semibold text-slate-900 dark:text-white">Evening Routine</p>
                      </div>
                      <div className="space-y-2">
                        {report.exercise_schedule.evening_routine.exercises.map((ex, idx) => (
                          <div key={`eve-ex-${idx}`} className="rounded-lg bg-indigo-50 dark:bg-indigo-900/20 p-3">
                            <p className="font-semibold text-slate-900 dark:text-white text-sm">{ex?.name}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{ex?.duration}</p>
                            <p className="text-xs text-indigo-700 dark:text-indigo-300 italic mt-1">{ex?.benefit}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {report.exercise_schedule?.exercises_to_avoid && Array.isArray(report.exercise_schedule.exercises_to_avoid) && (
                    <div className="rounded-xl border-2 border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-900/20 p-4">
                      <p className="font-semibold text-red-800 dark:text-red-300 mb-3">❌ Exercises to Avoid</p>
                      <div className="space-y-2">
                        {report.exercise_schedule.exercises_to_avoid.map((ex, idx) => (
                          <div key={`avoid-ex-${idx}`} className="text-sm">
                            <p className="text-red-700 dark:text-red-300 font-semibold">{ex?.name}</p>
                            <p className="text-red-600 dark:text-red-400 text-xs mt-0.5">{ex?.reason}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {report.exercise_schedule?.weekly_target && (
                    <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-3 text-sm font-medium text-blue-800 dark:text-blue-300">
                      📊 Weekly Target: {report.exercise_schedule.weekly_target}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-3">How Your Lab Values Contributed to Your Risk</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(report.lab_value_analysis || []).map((item, idx) => (
                  <div key={`${item?.test || 'lab'}-${idx}`} className="glass-card p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">{item?.test} - {item?.value}</h4>
                      <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">{item?.contribution_to_risk}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm text-slate-700 dark:text-slate-300 mb-3">
                      {item?.impact_on_disease}
                    </div>
                    <div className="rounded-xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 p-3 text-sm text-green-800 dark:text-green-300">
                      <span className="font-semibold">Targeted precaution:</span> {item?.specific_precaution}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card p-6">
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-blue-600" />
                Your Weekly Plan
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day, idx) => {
                  const dayData = report?.weekly_plan?.[day];
                  return (
                    <div key={`day-${day}`} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                      <p className="font-bold text-slate-900 dark:text-white capitalize text-sm mb-3">{day}</p>
                      <div className="space-y-2 text-xs">
                        {dayData?.diet_focus && (
                          <div className="flex gap-2 items-start">
                            <span className="text-base mt-0.5">🥗</span>
                            <div>
                              <p className="font-semibold text-slate-700 dark:text-slate-300">Diet</p>
                              <p className="text-slate-600 dark:text-slate-400">{dayData.diet_focus}</p>
                            </div>
                          </div>
                        )}
                        {dayData?.exercise && (
                          <div className="flex gap-2 items-start">
                            <span className="text-base mt-0.5">🏃</span>
                            <div>
                              <p className="font-semibold text-slate-700 dark:text-slate-300">Exercise</p>
                              <p className="text-slate-600 dark:text-slate-400">{dayData.exercise}</p>
                            </div>
                          </div>
                        )}
                        {dayData?.monitoring && (
                          <div className="flex gap-2 items-start">
                            <span className="text-base mt-0.5">📊</span>
                            <div>
                              <p className="font-semibold text-slate-700 dark:text-slate-300">Monitor</p>
                              <p className="text-slate-600 dark:text-slate-400">{dayData.monitoring}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {report?.weekly_plan?.daily_must && Array.isArray(report.weekly_plan.daily_must) && (
                <div className="rounded-xl border-2 border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-900/20 p-4">
                  <p className="font-semibold text-green-800 dark:text-green-300 mb-3">Daily Must-Do</p>
                  <div className="space-y-2">
                    {report.weekly_plan.daily_must.map((task, idx) => (
                      <label key={`must-${idx}`} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(checkedDaily[idx])}
                          onChange={() => setCheckedDaily((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className="w-4 h-4 rounded"
                        />
                        <span className={checkedDaily[idx] ? 'line-through text-slate-500' : ''}>{task}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="glass-card p-6">
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-3">Warning Signs to Watch For</h3>
              <div className="space-y-3">
                {(report?.warning_signs || []).map((warn, idx) => (
                  <div key={`warn-${idx}`} className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-800 dark:text-red-300">{warn?.sign}</p>
                      <p className="text-sm text-red-700 dark:text-red-400">{warn?.action}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-3">Follow-up Timeline</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass-card p-5">
                  <p className="text-sm font-semibold text-slate-500 mb-2">1 Week</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{report?.followup_timeline?.['1_week']}</p>
                </div>
                <div className="glass-card p-5">
                  <p className="text-sm font-semibold text-slate-500 mb-2">1 Month</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{report?.followup_timeline?.['1_month']}</p>
                </div>
                <div className="glass-card p-5">
                  <p className="text-sm font-semibold text-slate-500 mb-2">3 Months</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{report?.followup_timeline?.['3_months']}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 p-5 flex items-start gap-3">
              <Heart className="w-5 h-5 text-green-700 mt-0.5" />
              <p className="text-green-800 dark:text-green-300 text-base font-medium">{report?.motivational_note}</p>
            </div>

            <div className="glass-card p-6">
              <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-4">Ask Me Anything About Your Precautions</h3>

              <div className="space-y-3 mb-4 max-h-[420px] overflow-y-auto pr-1">
                {chatMessages.map((msg, idx) => (
                  <div key={`chat-${idx}`} className={`rounded-2xl p-4 ${msg.role === 'user' ? 'bg-blue-600 text-white ml-8' : 'bg-slate-100 dark:bg-slate-800 mr-8 text-slate-800 dark:text-slate-200'}`}>
                    <p className="text-sm leading-relaxed">{msg.text}</p>

                    {msg.role === 'assistant' && Array.isArray(msg.related_precautions) && msg.related_precautions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {msg.related_precautions.map((tip, i) => (
                          <span key={`tip-${idx}-${i}`} className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            {tip}
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.role === 'assistant' && Array.isArray(msg.followup_suggestions) && msg.followup_suggestions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {msg.followup_suggestions.map((suggestion, i) => (
                          <button
                            key={`s-${idx}-${i}`}
                            type="button"
                            onClick={() => sendChat(suggestion)}
                            disabled={isSendingChat}
                            className="text-xs px-2.5 py-1.5 rounded-full border border-slate-300 dark:border-slate-600 hover:bg-white dark:hover:bg-slate-700"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') sendChat(chatInput);
                  }}
                  placeholder="Ask a follow-up question about your precautions..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => sendChat(chatInput)}
                  disabled={isSendingChat || !chatInput.trim()}
                  className="btn-primary disabled:opacity-50"
                >
                  {isSendingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Send
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              This guidance supports your risk prediction and does not replace professional diagnosis. Consult your doctor for final care decisions.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PrecautionAdvisorPage;
