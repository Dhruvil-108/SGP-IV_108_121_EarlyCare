import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../../services/api';
import { FileText, Shield, Calendar, AlertTriangle } from 'lucide-react';

const normalizeDiseaseKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[_\s-]/g, '')
  .replace(/[^a-z]/g, '');

const extractScore = (prediction) => {
  if (!prediction || typeof prediction !== 'object') return null;
  const raw = prediction.score ?? prediction.risk_score ?? prediction.score_percent;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  return value <= 1 ? value * 100 : value;
};

const getRiskCriteria = (riskLevel) => {
  const criteria = {
    'Low': 'Score 0-30%: Minimal health risk indicators detected',
    'Mild Risk': 'Score 30-50%: Minor health concerns present',
    'Moderate': 'Score 50-70%: Moderate health factors requiring attention',
    'Moderate Risk': 'Score 50-70%: Moderate health factors requiring attention',
    'High': 'Score 70-85%: Significant health risk indicators',
    'High Risk': 'Score 70-85%: Significant health risk indicators',
    'Critical': 'Score 85-100%: Critical health conditions detected',
    'Critical Risk': 'Score 85-100%: Critical health conditions detected',
  };
  return criteria[riskLevel] || 'Upload report to generate risk assessment';
};

function HealthSummary() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const fetchSummary = async (withLoader = false) => {
      if (withLoader) setLoading(true);
      try {
        const res = await analyticsAPI.getDashboardSummary();
        if (!mounted) return;
        setSummary({
          ...(res.data.summary || {}),
          risks: res.data.risks || {},
        });
      } catch (err) { /* silent */ }
      finally {
        if (mounted && withLoader) setLoading(false);
      }
    };

    fetchSummary(true);

    const intervalId = setInterval(() => fetchSummary(false), 15000);
    const onFocus = () => fetchSummary(false);

    window.addEventListener('focus', onFocus);

    return () => {
      mounted = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass-card p-5">
            <div className="skeleton h-4 w-20 mb-3" />
            <div className="skeleton h-8 w-24 mb-2" />
            <div className="skeleton h-3 w-32" />
          </div>
        ))}
      </div>
    );
  }

  const totalReports = summary?.total_reports || 0;
  const hasReports = totalReports > 0;
  const riskLevel = hasReports ? (summary?.overall_risk_level || 'Low') : 'No Data';
  const riskColor =
    riskLevel === 'Critical'
      ? 'text-red-700'
      : riskLevel === 'High'
        ? 'text-red-500'
        : riskLevel === 'Moderate'
          ? 'text-amber-500'
          : riskLevel === 'Low'
            ? 'text-green-500'
            : 'text-slate-500 dark:text-slate-300';
  const riskBg =
    riskLevel === 'Critical'
      ? 'bg-red-100 dark:bg-red-900/20 border-red-300 dark:border-red-700/40'
      : riskLevel === 'High'
        ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20'
        : riskLevel === 'Moderate'
          ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20'
          : riskLevel === 'Low'
            ? 'bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/20'
            : 'bg-slate-100 dark:bg-slate-700/30 border-slate-200 dark:border-slate-600/40';
  const riskGlow =
    riskLevel === 'Critical'
      ? 'shadow-glow-red'
      : riskLevel === 'High'
        ? 'shadow-glow-red'
        : riskLevel === 'Moderate'
          ? 'shadow-glow-amber'
          : riskLevel === 'Low'
            ? 'shadow-glow-green'
            : '';

      // Compute the disease with the highest numeric risk score from the risks object
      const risksObj = summary?.risks || {};
      const scoredEntries = Object.entries(risksObj)
        .map(([disease, prediction]) => [disease, extractScore(prediction)])
        .filter(([, score]) => score !== null);

      let highestRiskLabel = 'None';
      if (scoredEntries.length > 0) {
        const highest = scoredEntries.reduce((max, cur) => (cur[1] > max[1] ? cur : max));
        highestRiskLabel = highest[0].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      }

  const cards = [
    {
      icon: FileText, label: 'Total Reports', value: summary?.total_reports || 0,
      sub: 'Medical reports uploaded',
      iconBg: 'bg-blue-50 dark:bg-blue-500/10', iconColor: 'text-blue-600 dark:text-blue-400',
    },
    {
      icon: Shield, label: 'Risk Status', value: riskLevel,
      sub: getRiskCriteria(riskLevel),
      valueClass: riskColor,
      iconBg: riskBg, iconColor: riskColor, cardGlow: riskGlow,
    },
    {
      icon: Calendar, label: 'Last Checkup',
      value: summary?.last_report_date
        ? new Date(summary.last_report_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : 'None',
      sub: summary?.last_report_date ? 'Most recent report' : 'Upload your first report',
      iconBg: 'bg-purple-50 dark:bg-purple-500/10', iconColor: 'text-purple-600 dark:text-purple-400',
    },
    {
      icon: AlertTriangle, label: 'Most At Risk',
      value: highestRiskLabel,
      sub: 'Highest risk condition',
      iconBg: 'bg-amber-50 dark:bg-amber-500/10', iconColor: 'text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {cards.map((card, i) => (
        <div key={i} className={`glass-card-hover p-5 ${card.cardGlow || ''}`}>
          <div className="flex items-center justify-between mb-3">
            <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center`}>
              <card.icon className={`w-5 h-5 ${card.iconColor}`} />
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{card.label}</p>
          <p className={`text-2xl font-display font-extrabold ${card.valueClass || 'text-slate-900 dark:text-white'} truncate`}>
            {card.value}
          </p>
          <p className="text-xs text-slate-400 mt-1">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}

export default HealthSummary;
