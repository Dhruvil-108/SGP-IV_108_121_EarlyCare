import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const DiseaseCard = ({ disease, icon, description, color = 'sky' }) => {
  const [isHovered, setIsHovered] = useState(false);
  const navigate = useNavigate();

  const handleClick = () => {
    navigate('/upload-report', { state: { selectedDisease: disease } });
  };

  const colorClasses = {
    sky: {
      gradient: 'from-sky-500 to-sky-600',
      bg: 'bg-sky-50',
      border: 'border-sky-200',
      text: 'text-sky-600',
      badge: 'bg-sky-100 text-sky-700',
    },
    teal: {
      gradient: 'from-blue-500 to-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-600',
      badge: 'bg-blue-100 text-blue-700',
    },
    cyan: {
      gradient: 'from-cyan-500 to-cyan-600',
      bg: 'bg-cyan-50',
      border: 'border-cyan-200',
      text: 'text-cyan-600',
      badge: 'bg-cyan-100 text-cyan-700',
    },
  };

  const colors = colorClasses[color] || colorClasses.sky;

  return (
    <div
      className="cursor-pointer group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
    >
      <div
        className={`bg-white rounded-2xl shadow-lg border ${colors.border} p-6 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 relative overflow-hidden`}
      >
        {/* Background Gradient on Hover */}
        <div className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-300`}></div>
        
        <div className="relative flex flex-col items-center justify-center h-full">
          {/* Icon Container */}
          <div className={`w-20 h-20 ${colors.bg} rounded-2xl flex items-center justify-center mb-4 text-4xl shadow-lg group-hover:scale-110 transition-transform duration-300`}>
            {icon}
          </div>
          
          {/* Disease Name */}
          <h3 className="text-xl font-bold text-center text-gray-900 mb-2">
            {disease}
          </h3>
          
          {/* Description */}
          <p className="text-sm text-gray-500 text-center mb-4 leading-relaxed">
            {description}
          </p>
          
          {/* CTA Button */}
          <div className={`w-full transition-all duration-300 ${isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
            <button
              className={`w-full bg-gradient-to-r ${colors.gradient} text-white px-4 py-2.5 rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2`}
              onClick={(e) => {
                e.stopPropagation();
                handleClick();
              }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Upload Report
            </button>
          </div>
          
          {/* Static Badge when not hovered */}
          <div className={`transition-all duration-300 ${isHovered ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'}`}>
            <span className={`${colors.badge} text-xs font-semibold px-3 py-1 rounded-full`}>
              Click to Assess
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiseaseCard;


