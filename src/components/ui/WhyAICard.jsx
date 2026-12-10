import React, { useId, useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

/**
 * Structured Explainable AI card ("Why MedMesh Recommends This")
 * Surfaces Root Cause, Affected Facilities, Risk Impact, and Recommended Action.
 */
export function WhyAICard({ explanation, defaultOpen = false, compact = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  if (!explanation) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-[#F7F9FB]/80">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-slate-100/70"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-navy-900">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
          <span>Why MedMesh Recommends This</span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className={`border-t border-slate-200/70 bg-white ${
            compact ? 'space-y-3 p-3.5' : 'grid grid-cols-1 gap-4 p-4 md:grid-cols-2'
          }`}
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Root Cause
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">{explanation.rootCause}</p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Affected Facilities
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              {(explanation.affectedFacilities || []).join(' · ')}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Risk Impact
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">{explanation.riskImpact}</p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
              Recommended Action
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-navy-900">
              {explanation.recommendedAction}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
