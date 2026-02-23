import React, { useState, useEffect } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { reportAPI } from '../services/api';

const RiskLevelBadge = ({ level }) => {
  const levelColors = {
    Low: 'bg-green-100 text-green-800 border border-green-200',
    Medium: 'bg-amber-100 text-amber-800 border border-amber-200',
    High: 'bg-red-100 text-red-800 border border-red-200',
    Unknown: 'bg-gray-100 text-gray-800 border border-gray-200',
  };

  return (
    <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-semibold ${levelColors[level] || levelColors.Unknown}`}>
      {level} Risk
    </span>
  );
};

const Results = () => {
  const location = useLocation();
  const { reportId } = useParams(); // Get reportId from URL if navigating from report history
  const [riskPredictions, setRiskPredictions] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [preventiveSuggestions, setPreventiveSuggestions] = useState(null);
  const [selectedDisease, setSelectedDisease] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Get results from navigation state (after upload)
    if (location.state?.results) {
      console.log('Results page loaded with navigation data');
      setRiskPredictions(location.state.results.risk_predictions);
      setExtractedData(location.state.results.extracted_data);
      setPreventiveSuggestions(location.state.results.preventive_suggestions);
      setSelectedDisease(location.state.results.selected_disease || location.state.selectedDisease);
    } else if (reportId) {
      // Fetch results from backend using reportId
      fetchReportResults(reportId);
    }
  }, [location.state, reportId]);

  const fetchReportResults = async (id) => {
    try {
      setLoading(true);
      setError(null);
      console.log('Fetching results for report:', id);
      
      const response = await reportAPI.getReportResults(id);
      
      if (response.data?.results) {
        const results = response.data.results;
        setRiskPredictions(results.risk_predictions);
        setExtractedData(results.extracted_data);
        setPreventiveSuggestions(results.preventive_suggestions);
        setSelectedDisease(results.selected_disease);
        console.log('✓ Results fetched successfully', results);
      }
    } catch (err) {
      console.error('Error fetching results:', err);
      setError('Failed to load results. The report may have been deleted.');
    } finally {
      setLoading(false);
    }
  };

  // Local fallback suggestions if backend doesn't provide them
  const getLocalSuggestions = (disease, riskLevel) => {
    const suggestions = {
      diabetes: {
        Low: [
          'Maintain a balanced diet with whole grains and vegetables',
          'Exercise regularly (30 minutes daily)',
          'Monitor blood sugar levels quarterly',
          'Stay hydrated and limit sugary drinks',
        ],
        Medium: [
          'Reduce refined sugar and carbohydrate intake',
          'Increase physical activity to 45 minutes daily',
          'Monitor blood sugar levels monthly',
          'Consider consulting an endocrinologist',
          'Track your meals and carbohydrate intake',
        ],
        High: [
          'Seek immediate medical consultation',
          'Follow a strict diabetes management plan',
          'Monitor blood sugar daily',
          'Consider insulin therapy as recommended by doctor',
          'Join diabetes support groups',
        ],
      },
      heart_disease: {
        Low: [
          'Maintain a heart-healthy diet (Mediterranean diet)',
          'Exercise regularly',
          'Keep cholesterol levels in check',
          'Manage stress through meditation or yoga',
        ],
        Medium: [
          'Reduce sodium intake',
          'Increase cardiovascular exercises',
          'Quit smoking if applicable',
          'Regular heart checkups every 6 months',
        ],
        High: [
          'Seek immediate cardiac consultation',
          'May require medications for cholesterol management',
          'Severe lifestyle modifications needed',
          'Consider cardiac rehabilitation programs',
        ],
      },
      hypertension: {
        Low: [
          'Maintain a healthy lifestyle',
          'Limit sodium intake to <2300mg daily',
          'Exercise 30 minutes daily',
        ],
        Medium: [
          'Reduce sodium to <1500mg daily',
          'Implement DASH diet',
          'Monitor blood pressure weekly',
        ],
        High: [
          'Immediate medical consultation required',
          'May require antihypertensive medications',
          'Monitor blood pressure daily',
          'Restrict sodium and alcohol intake',
        ],
      },
      cholesterol: {
        Low: [
          'Maintain current healthy lifestyle',
          'Continue regular exercise',
          'Annual cholesterol screening',
        ],
        Medium: [
          'Increase soluble fiber intake',
          'Reduce saturated fat consumption',
          'Add plant sterols to diet',
          'Checkup every 6 months',
        ],
        High: [
          'Consult cardiologist for medication',
          'Strict diet modification required',
          'Monthly cholesterol monitoring',
          'Consider statin therapy',
        ],
      },
    };

    const diseaseKey = disease?.toLowerCase().replace(/\s+/g, '_');
    return suggestions[diseaseKey]?.[riskLevel] || [
      'Consult with a healthcare professional for personalized advice',
    ];
  };

  // Get display data for the selected disease only
  const getDisplayedDiseaseData = () => {
    if (!riskPredictions) return null;
    
    // Normalize the selected disease name for matching
    const normalizeDisease = (name) => name?.toLowerCase().replace(/[\s_-]+/g, '_');
    const selectedNorm = normalizeDisease(selectedDisease);
    
    // Find the matching disease in predictions
    for (const [disease, data] of Object.entries(riskPredictions)) {
      if (normalizeDisease(disease) === selectedNorm) {
        return { disease, data };
      }
    }
    
    // If no match found, return the first prediction (fallback)
    const entries = Object.entries(riskPredictions);
    if (entries.length > 0) {
      return { disease: entries[0][0], data: entries[0][1] };
    }
    
    return null;
  };

  // Get suggestions - prefer backend, fallback to local
  const getSuggestions = (disease, riskLevel) => {
    if (preventiveSuggestions && Object.keys(preventiveSuggestions).length > 0) {
      // Use backend suggestions
      const diseaseKey = disease?.toLowerCase().replace(/[\s_-]+/g, '_');
      return preventiveSuggestions[diseaseKey] || preventiveSuggestions[disease] || getLocalSuggestions(disease, riskLevel);
    }
    return getLocalSuggestions(disease, riskLevel);
  };

  const formatDiseaseName = (name) => {
    return name?.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Unknown';
  };

  const displayData = getDisplayedDiseaseData();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Error Loading Results</h3>
          <p className="text-gray-500 mb-6">{error}</p>
          <Link to="/report-history" className="inline-flex items-center gap-2 bg-sky-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-sky-700 transition-all">
            Go to Report History
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30 p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Health Risk Assessment Results</h1>
              <p className="text-gray-500">
                {selectedDisease 
                  ? `Risk assessment for ${formatDiseaseName(selectedDisease)}`
                  : 'Your personalized health analysis and recommendations'}
              </p>
            </div>
          </div>
        </div>

        {displayData ? (
          <div className="space-y-8">
            {/* Main Risk Card */}
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
              {/* Risk Header */}
              <div className={`p-6 ${
                displayData.data.level === 'Low' ? 'bg-gradient-to-r from-green-500 to-emerald-600' :
                displayData.data.level === 'Medium' ? 'bg-gradient-to-r from-amber-500 to-orange-500' :
                displayData.data.level === 'High' ? 'bg-gradient-to-r from-red-500 to-rose-600' :
                'bg-gradient-to-r from-gray-500 to-gray-600'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="text-white">
                    <h2 className="text-2xl font-bold mb-1">{formatDiseaseName(displayData.disease)}</h2>
                    <p className="text-white/80">Risk Assessment Result</p>
                  </div>
                  <div className="text-right">
                    <div className="text-5xl font-bold text-white">
                      {(displayData.data.score * 100).toFixed(0)}%
                    </div>
                    <div className="text-white/80 text-sm">Risk Score</div>
                  </div>
                </div>
              </div>
              
              {/* Risk Details */}
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-gray-600 font-medium">Risk Level</span>
                  <RiskLevelBadge level={displayData.data.level} />
                </div>
                
                {/* Progress Bar */}
                <div className="mb-6">
                  <div className="flex justify-between text-sm text-gray-500 mb-2">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                  <div className="bg-gray-200 rounded-full h-4 overflow-hidden">
                    <div
                      className={`h-4 rounded-full transition-all duration-500 ${
                        displayData.data.level === 'Low' ? 'bg-gradient-to-r from-green-400 to-green-500' :
                        displayData.data.level === 'Medium' ? 'bg-gradient-to-r from-amber-400 to-amber-500' :
                        displayData.data.level === 'High' ? 'bg-gradient-to-r from-red-400 to-red-500' :
                        'bg-gray-400'
                      }`}
                      style={{ width: `${displayData.data.score * 100}%` }}
                    ></div>
                  </div>
                </div>

                {/* Risk Factors */}
                {displayData.data.factors && Object.keys(displayData.data.factors).length > 0 && (
                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <svg className="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      Contributing Factors
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {Object.entries(displayData.data.factors).map(([factor, value]) => (
                        <div key={factor} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                          <p className="text-xs text-gray-500 capitalize">{factor.replace(/_/g, ' ')}</p>
                          <p className="font-semibold text-gray-900">
                            {typeof value === 'object' ? value.value : value}
                            {typeof value === 'object' && value.unit && <span className="text-gray-500 text-sm ml-1">{value.unit}</span>}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Preventive Suggestions */}
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                </div>
                Preventive Recommendations for {formatDiseaseName(displayData.disease)}
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {getSuggestions(displayData.disease, displayData.data.level).map((suggestion, idx) => (
                  <div key={idx} className="flex items-start gap-3 bg-gradient-to-r from-sky-50 to-blue-50 p-4 rounded-xl border border-sky-100">
                    <div className="w-8 h-8 bg-sky-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-sm">{idx + 1}</span>
                    </div>
                    <p className="text-gray-700 leading-relaxed">{suggestion}</p>
                  </div>
                ))}
              </div>

              {/* Risk-specific warning */}
              {displayData.data.level === 'High' && (
                <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                  <svg className="w-6 h-6 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-red-800">Important Notice</p>
                    <p className="text-red-700 text-sm">Based on your results, we strongly recommend consulting with a healthcare professional as soon as possible for proper evaluation and guidance.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Extracted Medical Parameters */}
            {extractedData?.parameters && Object.keys(extractedData.parameters).length > 0 && (
              <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                  </div>
                  Extracted Medical Parameters
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Object.entries(extractedData.parameters).map(([param, data]) => (
                    <div key={param} className="bg-gray-50 rounded-xl p-4 border-l-4 border-purple-500">
                      <p className="text-sm text-gray-500 capitalize mb-1">{param.replace(/_/g, ' ')}</p>
                      <p className="text-xl font-bold text-gray-900">
                        {typeof data === 'object' ? data.value : data}
                        {typeof data === 'object' && data.unit && <span className="text-gray-500 text-sm ml-1">{data.unit}</span>}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-4 justify-center">
              <Link 
                to="/report-history" 
                className="inline-flex items-center gap-2 bg-white border-2 border-sky-500 text-sky-600 px-6 py-3 rounded-xl font-semibold hover:bg-sky-50 transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                View All Reports
              </Link>
              <Link 
                to="/risk-assessment" 
                className="inline-flex items-center gap-2 bg-gradient-to-r from-sky-600 to-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-sky-700 hover:to-blue-700 transition-all shadow-lg"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                New Assessment
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-12 text-center">
            <div className="w-20 h-20 bg-sky-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Results Available</h3>
            <p className="text-gray-500 mb-6">
              Please upload a medical report first to see your health risk assessment results.
            </p>
            <Link to="/risk-assessment" className="inline-flex items-center gap-2 bg-gradient-to-r from-sky-600 to-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-sky-700 hover:to-blue-600 transition-all shadow-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Start Risk Assessment
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default Results;


