import React from 'react';

/**
 * Refined Clinical Minimalism status indicator (Stitch MedMesh Clinical spec):
 * Quiet 6px circular semantic dot paired with crisp medium-weight typography —
 * eliminating noisy heavy-bordered pill clutter.
 */

const TONE_MAP = {
  Healthy: { dot: 'bg-emerald-500', text: 'text-emerald-700', chip: 'bg-emerald-50/80 text-emerald-700' },
  Valid: { dot: 'bg-emerald-500', text: 'text-emerald-700', chip: 'bg-emerald-50/80 text-emerald-700' },
  Active: { dot: 'bg-emerald-500', text: 'text-emerald-700', chip: 'bg-emerald-50/80 text-emerald-700' },
  Completed: { dot: 'bg-emerald-500', text: 'text-emerald-700', chip: 'bg-emerald-50/80 text-emerald-700' },
  Received: { dot: 'bg-emerald-500', text: 'text-emerald-700', chip: 'bg-emerald-50/80 text-emerald-700' },
  'Resolved by Redistribution': { dot: 'bg-teal-500', text: 'text-teal-700', chip: 'bg-teal-50/80 text-teal-700' },
  Deferred: { dot: 'bg-teal-500', text: 'text-teal-700', chip: 'bg-teal-50/80 text-teal-700' },

  'Low Stock': { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  High: { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  Warning: { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  Elevated: { dot: 'bg-amber-400', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  'Expiring ≤30d': { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  'Expiring ≤15d': { dot: 'bg-orange-500', text: 'text-orange-700', chip: 'bg-orange-50/80 text-orange-800' },
  'Pending Approval': { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },
  'Pending Dispatch': { dot: 'bg-amber-500', text: 'text-amber-700', chip: 'bg-amber-50/80 text-amber-800' },

  Critical: { dot: 'bg-rose-500', text: 'text-rose-700', chip: 'bg-rose-50/90 text-rose-700' },
  'Urgent Purchase Required': { dot: 'bg-rose-500', text: 'text-rose-700', chip: 'bg-rose-50/90 text-rose-700' },
  Expired: { dot: 'bg-rose-600', text: 'text-rose-800', chip: 'bg-rose-100/90 text-rose-800' },
  'Expiring ≤7d': { dot: 'bg-rose-500', text: 'text-rose-700', chip: 'bg-rose-50/90 text-rose-700' },
  Rejected: { dot: 'bg-rose-500', text: 'text-rose-700', chip: 'bg-rose-50/90 text-rose-700' },
  Cancelled: { dot: 'bg-slate-400', text: 'text-slate-600', chip: 'bg-slate-100 text-slate-600' },
  Depleted: { dot: 'bg-slate-300', text: 'text-slate-500', chip: 'bg-slate-100 text-slate-500' },
  Inactive: { dot: 'bg-slate-400', text: 'text-slate-500', chip: 'bg-slate-100 text-slate-600' },

  'In Transit': { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  Approved: { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  Ordered: { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  'Purchase Required': { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  'Expiring ≤60d': { dot: 'bg-sky-500', text: 'text-sky-700', chip: 'bg-sky-50/80 text-sky-700' },
  Info: { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  Medium: { dot: 'bg-blue-500', text: 'text-blue-700', chip: 'bg-blue-50/80 text-blue-700' },
  Normal: { dot: 'bg-slate-400', text: 'text-slate-600', chip: 'bg-slate-100 text-slate-700' },
};

export function StatusBadge({ status, label, variant = 'chip', className = '' }) {
  const tone = TONE_MAP[status] || {
    dot: 'bg-slate-400',
    text: 'text-slate-600',
    chip: 'bg-slate-100 text-slate-700',
  };

  if (variant === 'dot') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${tone.text} ${className}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
        <span>{label || status}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone.chip} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
      <span>{label || status}</span>
    </span>
  );
}
