import React from 'react';

function Logo({ className = 'w-9 h-9', showText = true, textClassName = '', variant = 'default' }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${className} rounded-xl bg-gradient-to-br from-blue-600 via-blue-500 to-emerald-500 flex items-center justify-center shadow-md shadow-blue-500/30 ring-1 ring-white/20`}>
        <svg
          viewBox="0 0 64 64"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[78%] h-[78%]"
          aria-label="EarlyCare logo mark"
          role="img"
        >
          <path
            d="M32 8c8.8 5 15.4 4.4 22 4.4v16.5c0 13.3-8.8 21-22 27.1C18.8 49.9 10 42.2 10 28.9V12.4C16.6 12.4 23.2 13 32 8z"
            fill="none"
            stroke="white"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M14 34h8l4-7 5 14 5-10 3 3h12"
            fill="none"
            stroke="white"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="43.5" cy="25" r="2" fill="white" fillOpacity="0.95" />
          <circle cx="48.5" cy="25" r="1.2" fill="white" fillOpacity="0.85" />
          <circle cx="46" cy="21" r="1.2" fill="white" fillOpacity="0.85" />
        </svg>
      </div>
      {showText && (
        <span className={`font-display font-bold text-xl tracking-tight ${textClassName || 'text-slate-900 dark:text-white'}`}>
          Early
          <span className="bg-gradient-to-r from-blue-600 to-emerald-500 bg-clip-text text-transparent">Care</span>
        </span>
      )}
    </div>
  );
}

export default Logo;
