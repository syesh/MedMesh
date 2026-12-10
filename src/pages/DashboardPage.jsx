import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { NetworkMap } from '../components/NetworkMap';
import { formatCurrency, formatDateTime, formatNumber, formatShortDate } from '../utils/format';

export function DashboardPage() {
  const { state, analytics, isSimulationActive, simulation } = useApp();
  const navigate = useNavigate();
  const { kpis } = analytics;
  const topProposal = analytics.redistributionProposals[0];

  const resilienceScore = kpis.networkResilienceIndex;
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - resilienceScore / 100);
  const ringStroke =
    kpis.criticalShortageCount >= 4
      ? '#fbbf24'
      : kpis.criticalShortageCount > 0
        ? '#2dd4bf'
        : '#34d399';

  const kpiCards = [
    {
      label: 'At Stockout Risk',
      value: formatNumber(kpis.stockoutRiskCount),
      sub: `${kpis.criticalShortageCount} critical within 3 days`,
      icon: TrendingDown,
      iconTone: kpis.criticalShortageCount > 0 ? 'text-rose-600 bg-rose-50' : 'text-emerald-600 bg-emerald-50',
      valueTone: kpis.criticalShortageCount > 0 ? 'text-rose-600' : 'text-navy-900',
      borderAccent: 'border-t-rose-500',
      to: '/app/stockouts',
    },
    {
      label: 'Expiring Soon',
      value: formatNumber(kpis.approachingExpiryCount),
      sub: `${kpis.expiredBatchCount} expired · ${formatCurrency(kpis.totalProjectedWastageCost)} exposure`,
      icon: CalendarClock,
      iconTone: 'text-amber-600 bg-amber-50',
      borderAccent: 'border-t-amber-500',
      to: '/app/expiry',
    },
    {
      label: 'Wastage Prevented',
      value: `${formatNumber(kpis.rescuedExpiryUnits)} u`,
      sub:
        kpis.rescuedExpiryUnits > 0
          ? `${formatCurrency(kpis.rescuedExpiryValue)} saved · ${kpis.potentialRescuableUnits}u ready`
          : `${kpis.potentialRescuableUnits} expiring units ready to rescue`,
      icon: ShieldCheck,
      iconTone: 'text-emerald-600 bg-emerald-50',
      valueTone: 'text-emerald-700',
      borderAccent: 'border-t-emerald-500',
      to: '/app/redistribution',
    },
    {
      label: 'Redistribution Matches',
      value: formatNumber(kpis.pendingRedistributions),
      sub: `${formatCurrency(kpis.avoidedProcurementSpend)} avoidable PO spend`,
      icon: ArrowLeftRight,
      iconTone: 'text-teal-600 bg-teal-50',
      valueTone: 'text-teal-700',
      borderAccent: 'border-t-teal-500',
      to: '/app/redistribution',
    },
  ];

  const activeFacilities = analytics.facilitySummaries.filter((f) => f.status === 'Active');

  const facilityChartData = activeFacilities.map((f) => ({
    name: f.code.replace('Facility ', 'Fac '),
    units: f.usableUnits,
  }));

  const consumptionData = analytics.networkConsumptionTrend.map((pt) => ({
    date: formatShortDate(pt.date),
    units: pt.totalUnits,
  }));

  const urgentRows = analytics.stockoutPositions.slice(0, 6);

  return (
    <div className="space-y-7">
      {/* Row 1: Executive Command Banner with Network Resilience Index Ring */}
      <section
        aria-label="Network resilience overview"
        className="relative overflow-hidden rounded-2xl border border-teal-400/20 bg-gradient-to-br from-[#0B192C] via-[#102742] to-[#0B192C] p-6 text-white shadow-elevated sm:p-7"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-5 sm:items-center">
            {/* Large Animated Resilience Index Ring */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="7"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-white tabular-nums">{resilienceScore}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-200/85">
                  Index
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300/25 bg-teal-400/15 px-3 py-1 text-xs font-semibold text-teal-200">
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                  Live Network Command
                </span>
                {isSimulationActive && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200">
                    Simulation: {simulation.name}
                  </span>
                )}
              </div>

              <h2 className="text-xl font-bold leading-snug text-white sm:text-2xl">
                {kpis.criticalShortageCount > 0
                  ? `${kpis.criticalShortageCount} critical shortages & ${kpis.approachingExpiryCount} expiring batches detected`
                  : 'Regional medicine supply network stabilized'}
              </h2>

              <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                {topProposal
                  ? `Top priority: transfer ${topProposal.recommendedQty} ${topProposal.unit} of ${topProposal.medicineName} from ${topProposal.sourceFacilityCode} to ${topProposal.destinationFacilityCode} (${topProposal.estimatedDeliveryHours}h transit) — adds +${topProposal.runwayAddedDays}d runway${topProposal.preventsExpiryWastage ? ` and rescues ${formatCurrency(topProposal.estimatedWastageSaved)} in near-expiry stock` : ''}.`
                  : `${formatNumber(kpis.totalAvailableInventory)} usable units balanced across ${kpis.totalFacilities} active facilities. Run a What-If stress test or inspect supplier procurement.`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {topProposal ? (
              <Link
                to={`/app/redistribution?proposal=${encodeURIComponent(topProposal.id)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-teal-400"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                <span>
                  Authorize {topProposal.sourceFacilityCode.replace('Facility ', '')}→
                  {topProposal.destinationFacilityCode.replace('Facility ', '')} Transfer
                </span>
              </Link>
            ) : (
              <Link
                to="/app/procurement"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-navy-950 transition hover:bg-teal-400"
              >
                <span>Review Procurement</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            <Link
              to="/app/simulator"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <Sliders className="h-4 w-4 text-teal-300" aria-hidden="true" />
              <span>What-If Simulator</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Row 2: 4 Large Executive KPI Cards */}
      <section aria-label="Key supply indicators" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className={`mm-card-interactive flex items-start justify-between border-t-4 p-6 ${card.borderAccent}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-500">{card.label}</p>
                <p className={`mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums ${card.valueTone || 'text-navy-900'}`}>
                  {card.value}
                </p>
                <p className="mt-2 truncate text-xs font-medium text-slate-500">{card.sub}</p>
              </div>
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconTone}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Row 3: Interactive Regional Supply Topology Map + Facility Health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <NetworkMap
            facilitySummaries={analytics.facilitySummaries}
            proposals={analytics.redistributionProposals}
            onSelectFacility={(fac) =>
              navigate(`/app/stockouts?facility=${encodeURIComponent(fac.id)}`)
            }
            onSelectProposal={(prop) =>
              navigate(`/app/redistribution?proposal=${encodeURIComponent(prop.id)}`)
            }
          />
        </div>

        <div className="mm-card flex flex-col justify-between p-6 xl:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Building2 className="h-5 w-5 text-teal-600" aria-hidden="true" />
                <span>Facility Health</span>
              </h2>
              <Link to="/app/facilities" className="text-xs font-semibold text-teal-700 hover:underline">
                Manage all →
              </Link>
            </div>

            <div className="space-y-3.5">
              {activeFacilities.map((fac) => {
                const statusLabel =
                  fac.criticalCount > 0
                    ? `${fac.criticalCount} Critical`
                    : fac.highRiskCount > 0
                      ? `${fac.highRiskCount} Watch`
                      : 'Healthy';
                const statusKey =
                  fac.criticalCount > 0 ? 'Critical' : fac.highRiskCount > 0 ? 'High' : 'Healthy';
                const barTone =
                  fac.healthScore >= 85
                    ? 'bg-emerald-500'
                    : fac.healthScore >= 65
                      ? 'bg-amber-500'
                      : 'bg-rose-500';

                return (
                  <Link
                    key={fac.id}
                    to={`/app/stockouts?facility=${encodeURIComponent(fac.id)}`}
                    className="block rounded-xl p-2.5 -mx-2.5 transition hover:bg-[#F4F7FB]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">{fac.shortName}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatNumber(fac.usableUnits)} units · {fac.beds} beds
                          {!fac.coldChainCapable ? ' · No cold-chain' : ''}
                        </p>
                      </div>
                      <StatusBadge status={statusKey} label={statusLabel} variant="dot" />
                    </div>
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barTone}`}
                          style={{ width: `${fac.healthScore}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-xs font-bold text-slate-600 tabular-nums">
                        {fac.healthScore}%
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Two Spacious Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="mm-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">Facility Inventory Comparison</h2>
              <p className="mt-0.5 text-sm text-slate-500">Usable non-expired units per active facility</p>
            </div>
            <Link to="/app/inventory" className="text-xs font-semibold text-teal-700 hover:underline">
              Open Inventory →
            </Link>
          </div>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facilityChartData} margin={{ top: 4, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 13 }}
                  formatter={(v) => [formatNumber(v), 'Usable Units']}
                />
                <Bar dataKey="units" fill="#0D9488" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">30-Day Medicine Consumption</h2>
              <p className="mt-0.5 text-sm text-slate-500">Aggregate daily network dispensing volume</p>
            </div>
            <Link to="/app/stockouts" className="text-xs font-semibold text-teal-700 hover:underline">
              View Forecasts →
            </Link>
          </div>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={consumptionData} margin={{ top: 4, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="medmeshSmoothArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748B' }} minTickGap={26} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 13 }}
                  formatter={(v) => [`${v} units`, 'Daily Volume']}
                />
                <Area type="monotone" dataKey="units" stroke="#2563EB" strokeWidth={2.5} fill="url(#medmeshSmoothArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 5: Spacious "Immediate Attention Required" Table */}
      <div className="mm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-navy-900">Immediate Attention Required</h2>
            <p className="mt-0.5 text-sm text-slate-500">Lowest-runway medicines across the network</p>
          </div>
          <Link to="/app/stockouts" className="text-xs font-semibold text-teal-700 hover:underline">
            View all forecasts →
          </Link>
        </div>

        <div tabIndex={0} role="region" aria-label="Immediate attention required table" className="mm-table-region">
          <table className="text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">Medicine</th>
                <th scope="col" className="px-4 py-3.5">Facility</th>
                <th scope="col" className="px-4 py-3.5 text-right">Stock</th>
                <th scope="col" className="px-4 py-3.5 text-right">Runway</th>
                <th scope="col" className="px-4 py-3.5">Risk</th>
                <th scope="col" className="px-6 py-3.5 text-right">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {urgentRows.map((pos) => {
                const match = analytics.redistributionProposals.find(
                  (p) => p.destinationFacilityId === pos.facilityId && p.medicineId === pos.medicineId
                );
                return (
                  <tr key={pos.key} className="transition hover:bg-[#F7F9FB]">
                    <td className="px-6 py-4 font-semibold text-navy-900">{pos.medicineName}</td>
                    <td className="px-4 py-4 text-slate-600">{pos.facilityCode}</td>
                    <td className="px-4 py-4 text-right font-medium tabular-nums text-navy-900">
                      {pos.usableQuantity} {pos.unit}
                    </td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums text-rose-600">
                      {pos.daysRemaining}d
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={pos.riskLevel} variant="dot" />
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      {match ? (
                        <Link
                          to={`/app/redistribution?proposal=${encodeURIComponent(match.id)}`}
                          className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        >
                          Transfer {match.recommendedQty} from {match.sourceFacilityCode} →
                        </Link>
                      ) : (
                        <Link
                          to="/app/procurement"
                          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          Order {pos.suggestedReorderQty} {pos.unit} →
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 6: Recent Operations Audit Trail */}
      {(state.auditLogs || []).length > 0 && (
        <section aria-label="Recent operations audit trail" className="mm-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <ClipboardList className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-navy-900">Recent Operations Audit Trail</h2>
                <p className="text-xs text-slate-500">Live log of transfers, stock adjustments, and procurement actions</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 tabular-nums">
              {state.auditLogs.length} events
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {state.auditLogs.slice(0, 5).map((entry) => (
              <li key={entry.id} className="flex flex-col justify-between gap-2 px-6 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                      {entry.category}
                    </span>
                    <span className="text-sm font-semibold text-navy-900">{entry.action}</span>
                    <span className="text-xs text-slate-500">by {entry.actor}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{entry.details}</p>
                </div>
                <span className="shrink-0 text-xs font-medium text-slate-400 tabular-nums">
                  {formatDateTime(entry.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
