/**
 * StatsCard Component
 * ===================
 * Reusable card component for displaying dashboard statistics.
 * 
 * Features:
 * - Icon with colored background
 * - Main value with label
 * - Optional trend indicator
 * - Hover animation
 * - Professional green theme
 */

import React from 'react';

/**
 * @param {Object} props
 * @param {string} props.title - Card title/label
 * @param {string|number} props.value - Main statistic value
 * @param {React.Component} props.icon - Heroicon component
 * @param {string} props.iconColor - Tailwind color class for icon bg
 * @param {string} props.trend - Trend value (e.g., "+12%")
 * @param {string} props.trendType - 'up', 'down', or 'neutral'
 * @param {string} props.description - Additional context text
 */
const StatsCard = ({
  title,
  value,
  icon: Icon,
  iconColor = 'bg-emerald-500',
  trend,
  trendType = 'neutral',
  description
}) => {
  // Determine trend color based on type
  const getTrendColor = () => {
    switch (trendType) {
      case 'up':
        return 'text-emerald-600 bg-emerald-50';
      case 'down':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-500 bg-gray-50';
    }
  };

  // Trend arrow indicator
  const getTrendArrow = () => {
    if (trendType === 'up') return '↑';
    if (trendType === 'down') return '↓';
    return '';
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-lg hover:border-emerald-200 transition-all duration-300">
      <div className="flex items-start justify-between">
        {/* Icon */}
        <div className={`flex-shrink-0 p-3 rounded-xl ${iconColor} shadow-sm`}>
          {Icon && <Icon className="h-6 w-6 text-white" />}
        </div>

        {/* Trend indicator */}
        {trend && (
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${getTrendColor()}`}>
            {getTrendArrow()} {trend}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="mt-4">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
        
        {/* Description */}
        {description && (
          <p className="mt-2 text-xs text-gray-400">{description}</p>
        )}
      </div>
    </div>
  );
};

export default StatsCard;
