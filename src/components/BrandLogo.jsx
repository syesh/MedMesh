import React from 'react';

export function BrandLogo({ dark = false, compact = false, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          dark
            ? 'bg-gradient-to-br from-teal-400 to-cyan-500 text-navy-950'
            : 'bg-gradient-to-br from-navy-900 to-navy-700 text-teal-300 shadow-sm'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" className="h-[18px] w-[18px]" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M6.5 8.5L14 14M21.5 8.5L14 14M6.5 19.5L14 14M21.5 19.5L14 14"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0.45"
          />
          <rect x="11.8" y="6.5" width="4.4" height="15" rx="1.4" fill="currentColor" />
          <rect x="6.5" y="11.8" width="15" height="4.4" rx="1.4" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <span className={`text-[15px] font-bold tracking-tight ${dark ? 'text-white' : 'text-navy-900'}`}>
          Med<span className={dark ? 'text-teal-400' : 'text-teal-600'}>Mesh</span>
        </span>
      )}
    </div>
  );
}
