import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Sliders,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DEFAULT_SIMULATION } from '../intelligence/engine';
import { MEDICINE_CATEGORIES } from '../data/seedData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { WhyAICard } from '../components/ui/WhyAICard';
import { formatCurrency } from '../utils/format';

const PRESETS = [
  {
    label: 'Baseline (Live)',
    subtitle: '1.0x demand · 0d supplier delay',
    config: DEFAULT_SIMULATION,
  },
  {
    label: '2x Flu Spike @ Facility A',
    subtitle: 'Doubles burn at Victoria Metro',
    config: {
      name: '2x Flu Season Demand Spike at Facility A',
      demandMultiplier: 2.0,
      supplierDelayDays: 0,
      targetFacilityId: 'FAC-A',
      categoryFilter: 'all',
    },
  },
  {
    label: '5-Day Supplier Delay',
    subtitle: '+5d lead time network-wide',
    config: {
      name: '5-Day Regional Supplier Delay',
      demandMultiplier: 1.0,
      supplierDelayDays: 5,
      targetFacilityId: 'all',
      categoryFilter: 'all',
    },
  },
  {
    label: 'Endocrinology & Cold-Chain Surge',
    subtitle: '2.2x Endocrinology · +4d delay',
    config: {
      name: '2.2x Cold-Chain Surge + 4d Delay',
      demandMultiplier: 2.2,
      supplierDelayDays: 4,
      targetFacilityId: 'all',
      categoryFilter: 'Endocrinology',
    },
  },
];

export function SimulatorPage() {
  const {
    state,
    analytics,
    baselineAnalytics,
    simulation,
    isSimulationActive,
    setSimulation,
    resetSimulation,
  } = useApp();

  const activeFacilities = useMemo(
    () => state.facilities.filter((f) => f.status === 'Active'),
    [state.facilities]
  );

  const baselineCritCount = baselineAnalytics.kpis.criticalShortageCount;
  const simCritCount = analytics.kpis.criticalShortageCount;
  const critDelta = simCritCount - baselineCritCount;

  const resilienceDelta =
    analytics.kpis.networkResilienceIndex - baselineAnalytics.kpis.networkResilienceIndex;

  const totalSimProcurementCost = useMemo(
    () => analytics.procurementRequiredList.reduce((s, r) => s + r.estimatedCost, 0),
    [analytics.procurementRequiredList]
  );

  const facilityRunwayChart = useMemo(() => {
    return activeFacilities.map((fac) => {
      const basePos = baselineAnalytics.stockoutPositions.filter((p) => p.facilityId === fac.id);
      const simPos = analytics.stockoutPositions.filter((p) => p.facilityId === fac.id);
      const baseAvg =
        basePos.length > 0
          ? Number((basePos.reduce((s, p) => s + Math.min(p.daysRemaining, 45), 0) / basePos.length).toFixed(1))
          : 0;
      const simAvg =
        simPos.length > 0
          ? Number((simPos.reduce((s, p) => s + Math.min(p.daysRemaining, 45), 0) / simPos.length).toFixed(1))
          : 0;

      return {
        facility: fac.code.replace('Facility ', 'Fac '),
        'Baseline (days)': baseAvg,
        'Simulated (days)': simAvg,
      };
    });
  }, [activeFacilities, baselineAnalytics.stockoutPositions, analytics.stockoutPositions]);

  const newlyCritical = useMemo(() => {
    const baseMap = new Map(baselineAnalytics.stockoutPositions.map((p) => [p.key, p]));
    return analytics.stockoutPositions.filter((simPos) => {
      const base = baseMap.get(simPos.key);
      return simPos.riskLevel === 'Critical' && base && base.riskLevel !== 'Critical';
    });
  }, [baselineAnalytics.stockoutPositions, analytics.stockoutPositions]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="mm-card flex flex-col justify-between gap-4 border-teal-200/70 bg-gradient-to-r from-[#0B192C] via-[#132945] to-[#0B192C] p-6 text-white sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300">
            <Sliders className="h-3 w-3" aria-hidden="true" />
            What-If Stress Testing Engine
          </span>
          <h2 className="mt-2.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
            Simulate Demand Spikes &amp; Supplier Disruptions
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
            Stress-test the entire {activeFacilities.length}-facility supply network in real time. Active simulations live-update forecasts, redistribution proposals, procurement urgency, and AI Assistant recommendations across every screen.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isSimulationActive && (
            <button
              type="button"
              onClick={resetSimulation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset to Baseline</span>
            </button>
          )}
          <Link
            to="/app/redistribution"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-navy-950 transition hover:bg-teal-400"
          >
            <span>Open Redistribution Hub</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Scenario Presets */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {PRESETS.map((preset) => {
          const active =
            simulation.demandMultiplier === preset.config.demandMultiplier &&
            simulation.supplierDelayDays === preset.config.supplierDelayDays &&
            simulation.targetFacilityId === preset.config.targetFacilityId &&
            simulation.categoryFilter === preset.config.categoryFilter;

          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => setSimulation(preset.config)}
              className={`rounded-xl border p-4 text-left transition ${
                active
                  ? 'border-teal-600 bg-teal-50/60 ring-2 ring-teal-500/20'
                  : 'border-slate-200/80 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                    active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {active && (
                  <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Active
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm font-bold text-navy-900">{preset.label}</p>
              <p className="mt-0.5 text-xs text-slate-500">{preset.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Controls & Baseline-vs-Simulated Comparison */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Parameter Controls */}
        <section className="mm-card space-y-5 p-5">
          <div>
            <h3 className="text-sm font-semibold text-navy-900">Scenario Parameters</h3>
            <p className="mt-0.5 text-xs text-slate-500">Adjust multipliers to test resilience boundaries</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <label htmlFor="sim-demand-slider" className="font-medium text-slate-700">
                Demand Spike Multiplier
              </label>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 tabular-nums">
                {simulation.demandMultiplier.toFixed(1)}x
              </span>
            </div>
            <input
              id="sim-demand-slider"
              type="range"
              min="1.0"
              max="3.0"
              step="0.1"
              value={simulation.demandMultiplier}
              onChange={(e) =>
                setSimulation({
                  ...simulation,
                  name: 'Custom Stress Scenario',
                  demandMultiplier: Number(e.target.value),
                })
              }
              className="mm-slider w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>1.0x (Live)</span>
              <span>2.0x</span>
              <span>3.0x</span>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <label htmlFor="sim-delay-slider" className="font-medium text-slate-700">
                Supplier Lead-Time Delay
              </label>
              <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 tabular-nums">
                +{simulation.supplierDelayDays}d
              </span>
            </div>
            <input
              id="sim-delay-slider"
              type="range"
              min="0"
              max="14"
              step="1"
              value={simulation.supplierDelayDays}
              onChange={(e) =>
                setSimulation({
                  ...simulation,
                  name: 'Custom Stress Scenario',
                  supplierDelayDays: Number(e.target.value),
                })
              }
              className="mm-slider w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>0d</span>
              <span>+7d</span>
              <span>+14d</span>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label htmlFor="sim-facility-select" className="mb-1 block text-xs font-medium text-slate-700">
                Facility Scope
              </label>
              <select
                id="sim-facility-select"
                value={simulation.targetFacilityId}
                onChange={(e) =>
                  setSimulation({
                    ...simulation,
                    name: 'Custom Stress Scenario',
                    targetFacilityId: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900"
              >
                <option value="all">All {activeFacilities.length} Active Facilities</option>
                {activeFacilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sim-category-select" className="mb-1 block text-xs font-medium text-slate-700">
                Medicine Category Scope
              </label>
              <select
                id="sim-category-select"
                value={simulation.categoryFilter}
                onChange={(e) =>
                  setSimulation({
                    ...simulation,
                    name: 'Custom Stress Scenario',
                    categoryFilter: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900"
              >
                <option value="all">All Medicine Categories</option>
                {MEDICINE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Live Impact Metrics + Comparison Chart */}
        <section className="mm-card space-y-5 p-5 xl:col-span-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-[#F7F9FB] p-3.5">
              <p className="text-[11px] text-slate-500">Critical Shortages</p>
              <p className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
                {simCritCount}
                {critDelta > 0 && (
                  <span className="ml-1 text-xs font-semibold text-rose-700">(+{critDelta})</span>
                )}
              </p>
            </div>
            <div className="rounded-lg bg-[#F7F9FB] p-3.5">
              <p className="text-[11px] text-slate-500">Resilience Index</p>
              <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                {analytics.kpis.networkResilienceIndex}
                {resilienceDelta !== 0 && (
                  <span className={`ml-1 text-xs font-semibold ${resilienceDelta < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    ({resilienceDelta > 0 ? '+' : ''}{resilienceDelta})
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-lg bg-[#F7F9FB] p-3.5">
              <p className="text-[11px] text-slate-500">Transfer Matches</p>
              <p className="mt-1 text-xl font-bold text-teal-700 tabular-nums">
                {analytics.redistributionProposals.length}
              </p>
            </div>
            <div className="rounded-lg bg-[#F7F9FB] p-3.5">
              <p className="text-[11px] text-slate-500">Est. External PO Spend</p>
              <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                {formatCurrency(totalSimProcurementCost)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold text-navy-900">
              Average Facility Runway: Baseline vs. Active Scenario (Days, capped at 45d)
            </h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={facilityRunwayChart} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="facility" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Baseline (days)" fill="#CBD5E1" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  <Bar
                    dataKey="Simulated (days)"
                    fill={isSimulationActive ? '#0D9488' : '#10B981'}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {newlyCritical.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5"
            >
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                Newly triggered critical shortages:
              </span>
              {newlyCritical.map((p) => (
                <span
                  key={p.key}
                  className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-rose-700 tabular-nums"
                >
                  {p.facilityCode} · {p.medicineName.split('—')[0].trim()} ({p.daysRemaining}d)
                </span>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* AI Mitigation Playbook */}
      {analytics.redistributionProposals.length > 0 && (
        <section className="mm-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-navy-900">
                AI Mitigation Playbook — &ldquo;{simulation.name}&rdquo;
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Top ranked transfers generated under active scenario constraints
              </p>
            </div>
            <Link to="/app/redistribution" className="text-xs font-semibold text-teal-700 hover:underline">
              Review all {analytics.redistributionProposals.length} proposals →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {analytics.redistributionProposals.slice(0, 4).map((prop) => (
              <div
                key={prop.id}
                className="space-y-3 rounded-xl border border-slate-200/80 bg-[#F7F9FB]/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={prop.priority} variant="dot" />
                      {prop.preventsExpiryWastage && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          FEFO Expiry Rescue
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-navy-900">
                      {prop.medicineName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      {prop.sourceFacilityCode} → {prop.destinationFacilityCode} ·{' '}
                      <strong className="text-navy-900">
                        {prop.recommendedQty} {prop.unit}
                      </strong>{' '}
                      · Runway {prop.destinationDaysRemaining}d →{' '}
                      <strong className="text-emerald-700">{prop.newDestDaysRemaining}d</strong>
                    </p>
                  </div>

                  <Link
                    to={`/app/redistribution?proposal=${encodeURIComponent(prop.id)}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                  >
                    <span>Authorize</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <WhyAICard explanation={prop.aiExplanation} compact />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
