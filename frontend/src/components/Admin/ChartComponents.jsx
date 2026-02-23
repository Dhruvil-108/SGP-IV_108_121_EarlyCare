/**
 * ChartComponents for Admin Dashboard
 * ====================================
 * Reusable chart components for data visualization.
 * Uses simple SVG-based charts for performance.
 * 
 * Components:
 * - DonutChart: For distribution data
 * - BarChart: For trend/comparison data
 * - LineChart: For time series data
 */

import React from 'react';

// =============================================================================
// DONUT CHART COMPONENT
// =============================================================================

/**
 * DonutChart Component
 * Displays data as a donut/pie chart
 * 
 * @param {Object} props
 * @param {Array} props.data - Array of {label, value, color}
 * @param {number} props.size - Chart diameter in pixels
 * @param {string} props.centerLabel - Text to display in center
 * @param {string|number} props.centerValue - Value to display in center
 */
export const DonutChart = ({
  data = [],
  size = 200,
  centerLabel = '',
  centerValue = ''
}) => {
  const strokeWidth = 30;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // Calculate total for percentages
  const total = data.reduce((sum, item) => sum + (item.value || 0), 0);
  
  // Calculate stroke-dasharray and stroke-dashoffset for each segment
  let accumulatedOffset = 0;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
        />
        
        {/* Data segments */}
        {data.map((item, index) => {
          if (!item.value || total === 0) return null;
          
          const percentage = item.value / total;
          const dashLength = circumference * percentage;
          const dashOffset = circumference - accumulatedOffset;
          
          accumulatedOffset += dashLength;

          return (
            <circle
              key={index}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={item.color || '#10b981'}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dashLength} ${circumference - dashLength}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${center} ${center})`}
              className="transition-all duration-500"
            />
          );
        })}

        {/* Center text */}
        {(centerLabel || centerValue) && (
          <>
            <text
              x={center}
              y={center - 10}
              textAnchor="middle"
              className="text-2xl font-bold fill-gray-900"
            >
              {centerValue}
            </text>
            <text
              x={center}
              y={center + 15}
              textAnchor="middle"
              className="text-sm fill-gray-500"
            >
              {centerLabel}
            </text>
          </>
        )}
      </svg>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap justify-center gap-4">
        {data.map((item, index) => (
          <div key={index} className="flex items-center">
            <div
              className="w-3 h-3 rounded-full mr-2"
              style={{ backgroundColor: item.color || '#10b981' }}
            />
            <span className="text-sm text-gray-600">
              {item.label}: {item.value} ({total > 0 ? Math.round((item.value / total) * 100) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// =============================================================================
// BAR CHART COMPONENT
// =============================================================================

/**
 * BarChart Component
 * Displays data as horizontal or vertical bars
 * 
 * @param {Object} props
 * @param {Array} props.data - Array of {label, value, color}
 * @param {string} props.orientation - 'horizontal' or 'vertical'
 * @param {number} props.height - Chart height in pixels
 * @param {boolean} props.showValues - Whether to show values on bars
 */
export const BarChart = ({
  data = [],
  orientation = 'vertical',
  height = 200,
  showValues = true
}) => {
  const maxValue = Math.max(...data.map(d => d.value || 0), 1);
  const barWidth = orientation === 'vertical' ? 40 : '100%';

  if (orientation === 'horizontal') {
    return (
      <div className="space-y-3">
        {data.map((item, index) => (
          <div key={index}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-600 truncate">{item.label || item._id}</span>
              {showValues && (
                <span className="text-gray-900 font-medium ml-2">{item.value || item.count}</span>
              )}
            </div>
            <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${((item.value || item.count) / maxValue) * 100}%`,
                  backgroundColor: item.color || '#10b981'
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Vertical bars
  return (
    <div className="flex items-end justify-around" style={{ height }}>
      {data.map((item, index) => {
        const barHeight = ((item.value || item.count) / maxValue) * height;
        return (
          <div key={index} className="flex flex-col items-center">
            {showValues && (
              <span className="text-xs text-gray-600 mb-1">{item.value || item.count}</span>
            )}
            <div
              className="rounded-t transition-all duration-500"
              style={{
                width: barWidth,
                height: barHeight,
                backgroundColor: item.color || '#10b981'
              }}
            />
            <span className="text-xs text-gray-500 mt-2 truncate max-w-[60px]">
              {item.label || item._id}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// =============================================================================
// LINE CHART COMPONENT
// =============================================================================

/**
 * SimpleLineChart Component
 * Displays data as a line graph (simplified version)
 * 
 * @param {Object} props
 * @param {Array} props.data - Array of {date, count} or similar
 * @param {number} props.height - Chart height
 * @param {string} props.color - Line color
 */
export const SimpleLineChart = ({
  data = [],
  height = 150,
  color = '#6366f1',
  label = 'Value'
}) => {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-gray-400" style={{ height }}>
        No data available
      </div>
    );
  }

  const width = 100; // Use percentage
  const padding = 20;
  const maxValue = Math.max(...data.map(d => d.count || d.value || 0), 1);
  
  // Calculate points for the line
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1 || 1)) * (100 - padding * 2) + padding;
    const y = height - ((item.count || item.value || 0) / maxValue) * (height - padding * 2) - padding;
    return { x, y, value: item.count || item.value, label: item._id || item.date };
  });

  // Create SVG path
  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  // Create area path (for gradient fill)
  const areaD = `${pathD} L ${points[points.length - 1]?.x || 0} ${height - padding} L ${padding} ${height - padding} Z`;

  return (
    <div className="relative" style={{ height }}>
      <svg width="100%" height={height} preserveAspectRatio="none">
        {/* Gradient definition */}
        <defs>
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((pct) => (
          <line
            key={pct}
            x1={`${padding}%`}
            y1={height - (pct / 100) * (height - padding * 2) - padding}
            x2={`${100 - padding}%`}
            y2={height - (pct / 100) * (height - padding * 2) - padding}
            stroke="#e5e7eb"
            strokeWidth="1"
          />
        ))}

        {/* Area fill */}
        <path
          d={areaD}
          fill="url(#areaGradient)"
        />

        {/* Line */}
        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data points */}
        {points.map((point, index) => (
          <circle
            key={index}
            cx={`${point.x}%`}
            cy={point.y}
            r="4"
            fill="white"
            stroke={color}
            strokeWidth="2"
            className="hover:r-6 transition-all cursor-pointer"
          >
            <title>{`${point.label}: ${point.value}`}</title>
          </circle>
        ))}
      </svg>

      {/* X-axis labels (show first, middle, last) */}
      <div className="flex justify-between px-4 text-xs text-gray-500 mt-1">
        <span>{data[0]?._id || data[0]?.date || ''}</span>
        {data.length > 2 && <span>{data[Math.floor(data.length / 2)]?._id || ''}</span>}
        <span>{data[data.length - 1]?._id || data[data.length - 1]?.date || ''}</span>
      </div>
    </div>
  );
};

// =============================================================================
// PROGRESS RING COMPONENT
// =============================================================================

/**
 * ProgressRing Component
 * Displays a single percentage as a ring/circle
 * 
 * @param {Object} props
 * @param {number} props.percentage - Value from 0-100
 * @param {number} props.size - Ring diameter
 * @param {string} props.color - Ring color
 * @param {string} props.label - Label text
 */
export const ProgressRing = ({
  percentage = 0,
  size = 120,
  color = '#10b981',
  label = ''
}) => {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;
  const center = size / 2;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size}>
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
        />
        
        {/* Progress circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
          className="transition-all duration-500"
        />

        {/* Percentage text */}
        <text
          x={center}
          y={center}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-xl font-bold fill-gray-900"
        >
          {Math.round(percentage)}%
        </text>
      </svg>
      
      {label && (
        <span className="mt-2 text-sm text-gray-600">{label}</span>
      )}
    </div>
  );
};

export default { DonutChart, BarChart, SimpleLineChart, ProgressRing };
