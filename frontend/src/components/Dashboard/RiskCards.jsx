import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../../services/api';

function RiskCards() {
  const [riskData, setRiskData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchRiskData();
  }, []);

  const fetchRiskData = async () => {
    try {
      const response = await analyticsAPI.getDashboardSummary();
      setRiskData(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch risk data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl p-6 border border-gray-100 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
            <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
            <div className="h-2 bg-gray-200 rounded w-full mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/3"></div>
          </div>
        ))}
      </div>
    );
  }

  const getRiskColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'low':
        return 'bg-gradient-to-br from-sky-50 to-sky-100 border-sky-200';
      case 'medium':
        return 'bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200';
      case 'high':
        return 'bg-gradient-to-br from-red-50 to-red-100 border-red-200';
      default:
        return 'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-200';
    }
  };

  const getRiskTextColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'low':
        return 'text-sky-700';
      case 'medium':
        return 'text-amber-700';
      case 'high':
        return 'text-red-700';
      default:
        return 'text-gray-700';
    }
  };

  const getProgressColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'low':
        return 'bg-sky-500';
      case 'medium':
        return 'bg-amber-500';
      case 'high':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getIcon = (disease) => {
    switch (disease) {
      case 'Diabetes':
        return (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        );
      case 'Heart Disease':
        return (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        );
      case 'Hypertension':
        return (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        );
      case 'Cholesterol':
        return (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
          </svg>
        );
      default:
        return null;
    }
  };

  const diseases = ['Diabetes', 'Heart Disease', 'Hypertension', 'Cholesterol'];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {diseases.map((disease) => {
        const diseaseData = riskData?.risks?.[disease.toLowerCase()] || {};
        const riskLevel = diseaseData.level || 'Unknown';
        const riskScore = diseaseData.score || 0;

        return (
          <div
            key={disease}
            className={`border rounded-2xl p-5 ${getRiskColor(riskLevel)} hover:shadow-lg transition-all`}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getRiskTextColor(riskLevel)} bg-white/60`}>
                {getIcon(disease)}
              </div>
              <h3 className="font-bold text-gray-900">{disease}</h3>
            </div>
            <div className="mb-3">
              <p className="text-sm text-gray-500">Risk Level</p>
              <p className={`text-xl font-bold ${getRiskTextColor(riskLevel)}`}>{riskLevel}</p>
            </div>
            <div className="w-full bg-white/60 rounded-full h-2.5 mb-2">
              <div
                className={`h-2.5 rounded-full ${getProgressColor(riskLevel)}`}
                style={{ width: `${riskScore * 100}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              Score: <span className="font-semibold">{(riskScore * 100).toFixed(1)}%</span>
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default RiskCards;
