import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';

const getStatusRowClass = (status) => {
  if (status === 'needs_attention') return 'bg-red-50';
  if (status === 'slightly_off') return 'bg-yellow-50';
  return 'bg-green-50';
};

// Circular progress component for health score
const HealthScoreCircle = ({ score }) => {
  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (score / 100) * circumference;
  
  let color = '#ef4444'; // red (0-49)
  if (score >= 75) color = '#22c55e'; // green (75-100)
  else if (score >= 50) color = '#eab308'; // yellow (50-74)

  const getLabel = () => {
    if (score >= 75) return 'Excellent';
    if (score >= 50) return 'Good';
    return 'Fair';
  };

  return (
    <div className="flex flex-col items-center">
      <div style={{ position: 'relative', width: '150px', height: '150px' }}>
        <svg width="150" height="150" style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx="75"
            cy="75"
            r="45"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
          />
          <circle
            cx="75"
            cy="75"
            r="45"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.5s ease' }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
          }}
        >
          <div className="text-3xl font-bold" style={{ color }}>{score}</div>
          <div className="text-xs text-slate-600">/ 100</div>
        </div>
      </div>
      <div className="text-sm font-semibold mt-4" style={{ color }}>{getLabel()}</div>
    </div>
  );
};

function LabReportAnalyzer() {
  const [userInput, setUserInput] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [agentResult, setAgentResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [comparisonData, setComparisonData] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);

  // Fetch comparison data when agent result arrives
  useEffect(() => {
    if (agentResult && agentResult.results && !agentResult.error) {
      fetchComparisonData(agentResult.results);
    }
  }, [agentResult]);

  const fetchComparisonData = async (results) => {
    setComparisonLoading(true);
    try {
      const res = await fetch('http://localhost:5000/api/lab/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results }),
      });

      const data = await res.json();
      if (!data.error) {
        setComparisonData(data);
      }
    } catch (err) {
      console.error('Error fetching comparison data:', err);
    } finally {
      setComparisonLoading(false);
    }
  };

  const sendMessage = async (message, file) => {
    const trimmed = (message || '').trim();
    if (!trimmed && !file || loading) return;

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('message', trimmed);
      formData.append('history', JSON.stringify(conversationHistory));
      if (file) {
        formData.append('file', file);
      }

      const res = await fetch('http://localhost:5000/api/lab', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      const userMessage = trimmed + (file ? ` [Uploaded: ${file.name}]` : '');
      const updatedHistory = [
        ...conversationHistory,
        { role: 'user', content: userMessage },
        { role: 'assistant', content: JSON.stringify(data) },
      ];

      setConversationHistory(updatedHistory);
      setAgentResult(data);
      setComparisonData(null);
      setUserInput('');
      setUploadedFile(null);
    } catch {
      setError('Could not connect to Lab Agent. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
    }
  };

  const handleSubmitWithFile = (e) => {
    e.preventDefault();
    sendMessage(userInput, uploadedFile);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(userInput);
  };

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="glass-card p-6 mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">📄 Lab Report Analyzer</h1>
          <p className="text-sm text-slate-500 mt-2">Chat with your dedicated AI lab analyzer.</p>
        </div>

        <div className="glass-card p-6">
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {conversationHistory.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={`rounded-lg px-3 py-2 text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-100 text-blue-900 ml-auto max-w-[85%]'
                    : 'bg-slate-100 text-slate-800 mr-auto max-w-[85%]'
                }`}
              >
                {msg.role === 'assistant' ? 'Agent response received.' : msg.content}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmitWithFile} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="Paste values, e.g. HbA1c: 6.1, Hemoglobin: 11.2"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <span className="inline-flex items-center px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 text-sm font-medium">
                  📎 {uploadedFile ? 'File Selected' : 'Attach'}
                </span>
              </label>
              <button
                type="submit"
                disabled={!userInput.trim() && !uploadedFile || loading}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending...' : 'Send'}
              </button>
            </div>
            {uploadedFile && (
              <div className="text-sm text-slate-600 dark:text-slate-400">
                📁 {uploadedFile.name} ({(uploadedFile.size / 1024).toFixed(2)} KB)
              </div>
            )}
          </form>

          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
        </div>

        {agentResult && !agentResult.error && (
          <div className="glass-card p-6 mt-6 overflow-x-auto">
            <p className="font-semibold text-slate-900 dark:text-white mb-4">{agentResult.summary}</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2">Test</th>
                  <th className="py-2">Value</th>
                  <th className="py-2">Normal Range</th>
                  <th className="py-2">Meaning</th>
                  <th className="py-2">Symptoms if Abnormal</th>
                </tr>
              </thead>
              <tbody>
                {(agentResult.results || []).map((row, index) => (
                  <tr key={`${row.test || 'row'}-${index}`} className={`border-b border-slate-100 dark:border-slate-800 align-top ${getStatusRowClass(row.status)}`}>
                    <td className="py-3 pr-3 font-medium">{row.test}</td>
                    <td className="py-3 pr-3">{row.value}</td>
                    <td className="py-3 pr-3">{row.normal_range}</td>
                    <td className="py-3 pr-3">{row.meaning}</td>
                    <td className="py-3 pr-3">{row.symptoms_if_abnormal || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-sm font-medium">
                Recommended: {agentResult.recommended_doctor}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(agentResult.followup_actions || []).map((action, index) => (
                <button
                  key={`${action}-${index}`}
                  type="button"
                  onClick={() => setUserInput(action)}
                  className="px-3 py-1.5 rounded-full text-sm bg-blue-100 hover:bg-blue-200 text-blue-800"
                >
                  {action}
                </button>
              ))}
            </div>

            <p className="mt-4 text-xs italic text-slate-500">{agentResult.disclaimer}</p>
          </div>
        )}

        {/* Comparison Data Section */}
        {agentResult && !agentResult.error && comparisonLoading && (
          <div className="glass-card p-6 mt-6 text-center">
            <p className="text-slate-600 dark:text-slate-400">
              ⏳ Analyzing your results against population data...
            </p>
          </div>
        )}

        {comparisonData && !comparisonData.error && (
          <div className="mt-6 space-y-6">
            {/* Overall Health Score Section */}
            <div className="glass-card p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Your Health Score</h2>
              
              <div className="flex flex-col items-center mb-8">
                <HealthScoreCircle score={comparisonData.overall_analysis.health_score} />
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-4 max-w-md text-center">
                  {comparisonData.overall_analysis.summary_insight}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg text-center">
                  <p className="text-xs text-slate-600 dark:text-slate-400">Strongest Result</p>
                  <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                    {comparisonData.overall_analysis.strongest_result}
                  </p>
                </div>
                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg text-center">
                  <p className="text-xs text-slate-600 dark:text-slate-400">Needs Attention</p>
                  <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                    {comparisonData.overall_analysis.weakest_result}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">Action Priority</p>
                <ol className="space-y-2">
                  {(comparisonData.overall_analysis.action_priority || []).map((action, idx) => (
                    <li key={idx} className="text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{idx + 1}.</span> {action}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Per-Test Comparison Cards */}
            {(comparisonData.comparisons || []).map((comp, idx) => (
              <div key={idx} className="glass-card p-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                  {comp.test}
                </h3>
                <p className="text-sm text-slate-500 mb-6">
                  Your value: <span className="font-semibold">{comp.user_value} {comp.unit}</span>
                </p>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  {/* Age Group Line Chart */}
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                      Your {comp.test} vs Age Group Averages
                    </p>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={
                        comp.age_group_data.labels.map((label, i) => ({
                          name: label,
                          'Population Average': comp.age_group_data.population_avg[i],
                          'Your Value': comp.age_group_data.user_value_line[i],
                        }))
                      }>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        {comp.risk_zones.normal && (
                          <ReferenceArea
                            y1={comp.risk_zones.normal.min}
                            y2={comp.risk_zones.normal.max}
                            fill="#22c55e"
                            fillOpacity={0.1}
                          />
                        )}
                        {comp.risk_zones.borderline && (
                          <ReferenceArea
                            y1={comp.risk_zones.borderline.min}
                            y2={comp.risk_zones.borderline.max}
                            fill="#eab308"
                            fillOpacity={0.1}
                          />
                        )}
                        {comp.risk_zones.critical && (
                          <ReferenceArea
                            y1={comp.risk_zones.critical.min}
                            y2={comp.risk_zones.critical.max}
                            fill="#ef4444"
                            fillOpacity={0.1}
                          />
                        )}
                        <ReferenceLine y={comp.user_value} stroke="#f59e0b" strokeDasharray="5 5" />
                        <Line
                          type="monotone"
                          dataKey="Population Average"
                          stroke="#3b82f6"
                          strokeWidth={2}
                        />
                        <Line
                          type="stepAfter"
                          dataKey="Your Value"
                          stroke="#f59e0b"
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Gender Bar Chart */}
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                      {comp.test} — Gender Comparison
                    </p>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={
                        comp.gender_data.labels.map((label, i) => ({
                          name: label,
                          value: comp.gender_data.values[i],
                          fill: comp.gender_data.colors[i],
                        }))
                      }>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        {comp.risk_zones.normal && comp.risk_zones.normal.max && (
                          <ReferenceLine
                            y={comp.risk_zones.normal.max}
                            stroke="#22c55e"
                            strokeDasharray="5 5"
                            label={{ value: 'Normal Max', position: 'right', fill: '#22c55e' }}
                          />
                        )}
                        <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]}>
                          {comp.gender_data.labels.map((_, i) => (
                            <Bar key={i} dataKey="value" fill={comp.gender_data.colors[i]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Insights */}
                <div className="space-y-3">
                  <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border-l-4 border-blue-400">
                    <p className="text-sm text-blue-700 dark:text-blue-400">
                      <span className="font-semibold">📊 Percentile: </span>
                      {comp.percentile}
                    </p>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-lg">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      <span className="font-semibold">📈 Trend: </span>
                      {comp.trend_insight}
                    </p>
                  </div>

                  <div className={`p-3 rounded-lg border-l-4 ${
                    comp.user_value >= comp.risk_zones.normal.min && comp.user_value <= comp.risk_zones.normal.max
                      ? 'bg-green-50 dark:bg-green-900/20 border-green-400'
                      : comp.user_value >= comp.risk_zones.borderline.min && comp.user_value <= comp.risk_zones.borderline.max
                      ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-400'
                      : 'bg-red-50 dark:bg-red-900/20 border-red-400'
                  }`}>
                    <p className={`text-sm font-semibold ${
                      comp.user_value >= comp.risk_zones.normal.min && comp.user_value <= comp.risk_zones.normal.max
                        ? 'text-green-700 dark:text-green-400'
                        : comp.user_value >= comp.risk_zones.borderline.min && comp.user_value <= comp.risk_zones.borderline.max
                        ? 'text-yellow-700 dark:text-yellow-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}>
                      ⚠️ Health Risk: {comp.risk_insight}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {agentResult?.error && (
          <div className="glass-card p-6 mt-6">
            <p className="text-sm text-red-600">Agent returned a non-JSON response.</p>
            <pre className="text-xs mt-2 whitespace-pre-wrap break-words text-slate-700">{agentResult.raw}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

export default LabReportAnalyzer;
