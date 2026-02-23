import React from 'react';

function Logo({ className = "w-12 h-12", showText = true, textClassName = "text-2xl font-bold text-white", variant = "default" }) {
  // Color variants for different themes
  const colors = {
    default: {
      shieldBg1: '#ffffff',
      shieldBg2: '#f0f9ff',
      border: '#06b6d4',
      cross: '#0891b2',
      heart: '#0891b2',
      pulse: '#ffffff',
      dot1: '#3b82f6',
      dot2: '#0ea5e9',
      dot3: '#06b6d4'
    },
    admin: {
      shieldBg1: '#ffffff',
      shieldBg2: '#f0fdf4',
      border: '#10b981',
      cross: '#059669',
      heart: '#059669',
      pulse: '#ffffff',
      dot1: '#22c55e',
      dot2: '#10b981',
      dot3: '#059669'
    }
  };

  const c = colors[variant];

  return (
    <div className="flex items-center space-x-3">
      {/* Logo SVG - Heart with Pulse Shield */}
      <svg 
        className={className} 
        viewBox="0 0 100 100" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`shieldBg-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: c.shieldBg1, stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: c.shieldBg2, stopOpacity: 1 }} />
          </linearGradient>
        </defs>
        
        {/* White Shield Background */}
        <path
          d="M 50 10 L 22 20 L 22 45 C 22 64, 35 80, 50 88 C 65 80, 78 64, 78 45 L 78 20 Z"
          fill={`url(#shieldBg-${variant})`}
          stroke={c.border}
          strokeWidth="2.5"
        />
        
        {/* Medical Cross - Top Center */}
        <rect x="48" y="12" width="4" height="10" fill={c.cross} rx="2"/>
        <rect x="45" y="15" width="10" height="4" fill={c.cross} rx="2"/>
        
        {/* Heart Shape - Center */}
        <path
          d="M 50 40 C 50 40, 43 32, 36 35 C 32 37, 32 42, 36 47 L 50 62 L 64 47 C 68 42, 68 37, 64 35 C 57 32, 50 40, 50 40 Z"
          fill={c.heart}
          opacity="0.9"
        />
        
        {/* Pulse/ECG Line inside Heart */}
        <path
          d="M 38 47 L 42 47 L 44 42 L 47 52 L 50 47 L 53 43 L 56 51 L 58 47 L 62 47"
          stroke={c.pulse}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        
        {/* AI Indicator Dots - Bottom */}
        <circle cx="35" cy="73" r="2.5" fill={c.dot1} opacity="0.8"/>
        <circle cx="50" cy="75" r="2.5" fill={c.dot2} opacity="0.8"/>
        <circle cx="65" cy="73" r="2.5" fill={c.dot3} opacity="0.8"/>
      </svg>
      
      {/* Text */}
      {showText && (
        <span 
          className={textClassName} 
          style={{ 
            letterSpacing: '-0.015em',
            fontWeight: '700'
          }}
        >
          EarlyCare
        </span>
      )}
    </div>
  );
}

export default Logo;
