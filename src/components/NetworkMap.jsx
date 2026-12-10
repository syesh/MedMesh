import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * Large, interactive, keyboard-accessible Regional Supply Topology Map.
 * Dynamically positions all active healthcare facilities and animates top redistribution corridors.
 */
const DEFAULT_NODE_COORDS = {
  'FAC-A': { x: 210, y: 98 },
  'FAC-B': { x: 445, y: 98 },
  'FAC-C': { x: 175, y: 238 },
  'FAC-D': { x: 330, y: 48 },
  'FAC-E': { x: 455, y: 238 },
  'FAC-F': { x: 68, y: 168 },
};

const BACKBONE_LINKS = [
  ['FAC-A', 'FAC-B'],
  ['FAC-A', 'FAC-C'],
  ['FAC-A', 'FAC-D'],
  ['FAC-B', 'FAC-D'],
  ['FAC-B', 'FAC-E'],
  ['FAC-C', 'FAC-E'],
  ['FAC-A', 'FAC-F'],
  ['FAC-C', 'FAC-F'],
];

function getNodePosition(facId, index, total) {
  if (DEFAULT_NODE_COORDS[facId]) return DEFAULT_NODE_COORDS[facId];
  const angle = (index / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
  return {
    x: Math.round(280 + Math.cos(angle) * 195),
    y: Math.round(150 + Math.sin(angle) * 100),
  };
}

function handleSvgKeyDown(e, action) {
  if (e.key === 'Enter') {
    e.preventDefault();
    action();
  } else if (e.key === ' ') {
    e.preventDefault();
  }
}

function handleSvgKeyUp(e, action) {
  if (e.key === ' ') {
    e.preventDefault();
    action();
  }
}

export function NetworkMap({
  facilitySummaries,
  proposals,
  onSelectFacility,
  onSelectProposal,
}) {
  const activeFacilities = useMemo(
    () => (facilitySummaries || []).filter((f) => f.status === 'Active'),
    [facilitySummaries]
  );

  const nodeCoords = useMemo(() => {
    const map = new Map();
    activeFacilities.forEach((fac, idx) => {
      map.set(fac.id, getNodePosition(fac.id, idx, activeFacilities.length));
    });
    return map;
  }, [activeFacilities]);

  const topProposals = (proposals || []).slice(0, 3);

  return (
    <div className="mm-card flex h-full flex-col justify-between p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-navy-900">Regional Supply Topology</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Live inter-facility transfer corridors and hospital status
          </p>
        </div>
        <div className="flex items-center gap-3.5 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
            Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
            Watch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Healthy
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-teal-50/50">
        <svg
          viewBox="0 0 560 302"
          className="block h-auto w-full select-none"
          role="img"
          aria-label={`Regional healthcare supply topology showing ${activeFacilities.length} active facilities and ${topProposals.length} priority transfer corridors`}
        >
          <defs>
            <pattern id="mmDotGrid" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.1" fill="#cbd5e1" opacity="0.5" />
            </pattern>
            <marker
              id="mmArrowTeal"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#0d9488" />
            </marker>
          </defs>

          <rect width="560" height="302" fill="url(#mmDotGrid)" />

          {/* Regional backbone links */}
          {BACKBONE_LINKS.map(([u, v]) => {
            const p1 = nodeCoords.get(u);
            const p2 = nodeCoords.get(v);
            if (!p1 || !p2) return null;
            return (
              <line
                key={`${u}-${v}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#e2e8f0"
                strokeWidth="1.6"
              />
            );
          })}

          {/* Priority animated transfer corridors */}
          {topProposals.map((prop, idx) => {
            const from = nodeCoords.get(prop.sourceFacilityId);
            const to = nodeCoords.get(prop.destinationFacilityId);
            if (!from || !to) return null;

            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const curveShift = idx === 0 ? -30 : idx === 1 ? 32 : -20;
            const ctrlX = midX - (dy / dist) * curveShift;
            const ctrlY = midY + (dx / dist) * curveShift;

            const angle = Math.atan2(to.y - ctrlY, to.x - ctrlX);
            const endX = to.x - Math.cos(angle) * 26;
            const endY = to.y - Math.sin(angle) * 26;
            const labelX = (from.x + 2 * ctrlX + to.x) / 4;
            const labelY = (from.y + 2 * ctrlY + to.y) / 4;
            const shortMed = prop.medicineName.split('—')[0].trim().slice(0, 11);

            return (
              <g
                key={prop.id}
                role="button"
                tabIndex={0}
                aria-label={`Review transfer: ${prop.recommendedQty} ${prop.unit} of ${prop.medicineName} from ${prop.sourceFacilityCode} to ${prop.destinationFacilityCode}`}
                onClick={() => onSelectProposal?.(prop)}
                onKeyDown={(e) => handleSvgKeyDown(e, () => onSelectProposal?.(prop))}
                onKeyUp={(e) => handleSvgKeyUp(e, () => onSelectProposal?.(prop))}
                className="cursor-pointer focus:outline-none"
              >
                <path
                  d={`M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
                  fill="none"
                  stroke={idx === 0 ? '#0d9488' : '#14b8a6'}
                  strokeWidth={idx === 0 ? 2.8 : 2}
                  strokeDasharray="7 5"
                  className="mm-dash-flow"
                  markerEnd="url(#mmArrowTeal)"
                />
                <g transform={`translate(${labelX}, ${labelY})`}>
                  <rect
                    x="-62"
                    y="-12"
                    width="124"
                    height="24"
                    rx="12"
                    fill="#ffffff"
                    stroke={idx === 0 ? '#0d9488' : '#94a3b8'}
                    strokeWidth="1.4"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10.5"
                    fontWeight="700"
                    fill={idx === 0 ? '#0f766e' : '#334155'}
                  >
                    {shortMed} · {prop.recommendedQty}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Facility Nodes */}
          {activeFacilities.map((fac) => {
            const pos = nodeCoords.get(fac.id);
            if (!pos) return null;

            const isCrit = fac.criticalCount > 0;
            const isWarn = !isCrit && (fac.highRiskCount > 0 || fac.expiringSoonCount > 0);
            const ringColor = isCrit ? '#e11d48' : isWarn ? '#d97706' : '#10b981';
            const fillBg = isCrit ? '#fff1f2' : isWarn ? '#fffbeb' : '#ecfdf5';
            const badgeLetter = fac.code.replace('Facility ', '').slice(0, 2);
            const shortLabel = fac.shortName.includes('(')
              ? fac.shortName.split('(')[1].replace(')', '').trim()
              : fac.code;

            return (
              <g
                key={fac.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${fac.shortName}: ${fac.criticalCount} critical shortages, health score ${fac.healthScore} out of 100`}
                onClick={() => onSelectFacility?.(fac)}
                onKeyDown={(e) => handleSvgKeyDown(e, () => onSelectFacility?.(fac))}
                onKeyUp={(e) => handleSvgKeyUp(e, () => onSelectFacility?.(fac))}
                className="cursor-pointer focus:outline-none"
              >
                {isCrit && <circle r="27" fill="#f43f5e" opacity="0.14" />}
                <circle r="21" fill={fillBg} stroke={ringColor} strokeWidth="2.5" />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="12.5"
                  fontWeight="800"
                  fill="#0b192c"
                >
                  {badgeLetter}
                </text>
                <text
                  y="33"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0b192c"
                >
                  {shortLabel.slice(0, 17)}
                </text>
                <text
                  y="46"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill={isCrit ? '#be123c' : '#64748b'}
                >
                  {isCrit
                    ? `${fac.criticalCount} critical`
                    : !fac.coldChainCapable
                      ? 'No cold-chain'
                      : `Health ${fac.healthScore}%`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        {topProposals.length > 0 ? (
          <>
            <span>Interactive topology synced live with forecasts and active transfers</span>
            <button
              type="button"
              onClick={() => onSelectProposal?.(topProposals[0])}
              className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              <span>Authorize top corridor ({topProposals[0].sourceFacilityCode} → {topProposals[0].destinationFacilityCode})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <span className="font-semibold text-emerald-700">
            All regional transfer corridors are currently balanced.
          </span>
        )}
      </div>
    </div>
  );
}
