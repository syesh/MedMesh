import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  Package,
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
import { formatCurrency, formatNumber, formatShortDate } from '../utils/format';

/**
 * Supply Overview Dashboard — aligned with Google Stitch "MedMesh Clinical" design:
 * 1. Four clean, airy executive KPI cards
 * 2. Calm Priority Redistribution Spotlight banner
 * 3. Two balanced side-by-side analytics charts
 * 4. Minimal "Immediate Attention Required" table
 */
export function DashboardPage() {
  const { analytics } = useApp();
  const { kpis } = analytics;
  const topProposal = analytics.redistributionProposals[0];

  const kpiCards = [
    {
      label: 'Usable Inventory',
      value: formatNumber(kpis.totalAvailableInventory),
      sub: `${kpis.totalMedicinesTracked} medicines across ${kpis.totalFacilities} facilities`,
      icon: Package,
      iconTone: 'text-teal-600 bg-teal-50',
      to: '/app/inventory',
    },
    {
      label: 'At Stockout Risk',
      value: formatNumber(kpis.stockoutRiskCount),
      sub: `${kpis.criticalShortageCount} critical within 3 days`,
      icon: TrendingDown,
      iconTone: kpis.criticalShortageCount > 0 ? 'text-rose-600 bg-rose-50' : 'text-emerald-600 bg-emerald-50',
      valueTone: kpis.criticalShortageCount > 0 ? 'text-rose-600' : 'text-navy-900',
      to: '/app/stockouts',
    },
    {
      label: 'Expiring Soon',
      value: formatNumber(kpis.approachingExpiryCount),
      sub: `${kpis.expiredBatchCount} expired · ${formatCurrency(kpis.totalProjectedWastageCost)} at risk`,
      icon: CalendarClock,
      iconTone: 'text-amber-600 bg-amber-50',
      to: '/app/expiry',
    },
    {
      label: 'Redistribution Matches',
      value: formatNumber(kpis.pendingRedistributions),
      sub: `${formatCurrency(kpis.avoidedProcurementSpend)} avoidable spend`,
      icon: ArrowLeftRight,
      iconTone: 'text-emerald-600 bg-emerald-50',
      valueTone: 'text-teal-700',
      to: '/app/redistribution',
    },
  ];

  const facilityChartData = analytics.facilitySummaries
    .filter((f) => f.status === 'Active')
    .map((f) => ({
      name: f.code.replace('Facility ', 'Fac '),
      units: f.usableUnits,
    }));

  const consumptionData = analytics.networkConsumptionTrend.map((pt) => ({
    date: formatShortDate(pt.date),
    units: pt.totalUnits,
  }));

  const urgentRows = analytics.stockoutPositions.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Executive KPI Cards */}
      <section aria-label="Key supply indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.to} className="mm-card-interactive flex items-start justify-between p-5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${card.valueTone || 'text-navy-900'}`}>
                  {card.value}
                </p>
                <p className="mt-1.5 truncate text-xs text-slate-500">{card.sub}</p>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconTone}`}>
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Row 2: Calm Priority Redistribution Spotlight */}
      {topProposal ? (
        <section
          aria-label="Top priority redistribution"
          className="mm-card flex flex-col justify-between gap-4 border-teal-200/80 bg-gradient-to-r from-teal-50/60 via-white to-white p-5 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Top Redistribution Opportunity
              </span>
              {topProposal.preventsExpiryWastage && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Rescues {topProposal.batchDaysUntilExpiry}d expiring batch · Saves {formatCurrency(topProposal.estimatedWastageSaved)}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-navy-900">
              Move {topProposal.recommendedQty} {topProposal.unit} of {topProposal.medicineName} from{' '}
              {topProposal.sourceFacilityCode} to {topProposal.destinationFacilityCode}
            </p>
            <p className="text-xs text-slate-500">
              {topProposal.destinationFacilityCode} has {topProposal.destinationCurrentStock} {topProposal.unit} left ({topProposal.destinationDaysRemaining} days) · {topProposal.estimatedDeliveryHours}h transit adds +{topProposal.runwayAddedDays} days of runway.
            </p>
          </div>
          <Link
            to="/app/redistribution"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-700"
          >
            <span>Review Transfer</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <section
          aria-label="Redistribution status"
          className="mm-card flex flex-col justify-between gap-3 border-emerald-200/70 bg-emerald-50/40 px-5 py-4 sm:flex-row sm:items-center"
        >
          <p className="text-xs font-medium text-emerald-900">
            All recommended inter-facility redistributions have been actioned.
          </p>
          <Link to="/app/redistribution" className="text-xs font-semibold text-teal-700 hover:underline">
            View Transfer History →
          </Link>
        </section>
      )}

      {/* Row 3: Two Clean Side-by-Side Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="mm-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-navy-900">Facility Inventory Comparison</h2>
              <p className="mt-0.5 text-xs text-slate-500">Usable non-expired units per facility</p>
            </div>
            <Link to="/app/facilities" className="text-xs font-medium text-teal-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-5 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facilityChartData} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                  formatter={(v) => [formatNumber(v), 'Usable Units']}
                />
                <Bar dataKey="units" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-navy-900">30-Day Medicine Consumption</h2>
              <p className="mt-0.5 text-xs text-slate-500">Daily network dispensing volume</p>
            </div>
            <Link to="/app/stockouts" className="text-xs font-medium text-teal-700 hover:underline">
              Forecasts
            </Link>
          </div>
          <div className="mt-5 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={consumptionData} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="medmeshSmoothArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={24} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                  formatter={(v) => [`${v} units`, 'Daily Volume']}
                />
                <Area type="monotone" dataKey="units" stroke="#2563EB" strokeWidth={2} fill="url(#medmeshSmoothArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Clean Minimal "Immediate Attention Required" Table */}
      <div className="mm-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-navy-900">Immediate Attention Required</h2>
            <p className="mt-0.5 text-xs text-slate-500">Lowest-runway medicines across the network</p>
          </div>
          <Link to="/app/stockouts" className="text-xs font-medium text-teal-700 hover:underline">
            View all forecasts →
          </Link>
        </div>

        <div tabIndex={0} role="region" aria-label="Immediate attention required table" className="mm-table-region">
          <table className="text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F7F9FB] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Medicine</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Runway</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-5 py-3 text-right">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {urgentRows.map((pos) => {
                const match = analytics.redistributionProposals.find(
                  (p) => p.destinationFacilityId === pos.facilityId && p.medicineId === pos.medicineId
                );
                return (
                  <tr key={pos.key} className="transition hover:bg-[#F7F9FB]">
                    <td className="px-5 py-3.5 font-medium text-navy-900">{pos.medicineName}</td>
                    <td className="px-4 py-3.5 text-slate-600">{pos.facilityCode}</td>
                    <td className="px-4 py-3.5 text-right font-medium tabular-nums text-navy-900">
                      {pos.usableQuantity} {pos.unit}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-rose-600">
                      {pos.daysRemaining}d
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={pos.riskLevel} variant="dot" />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {match ? (
                        <Link
                          to="/app/redistribution"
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
    </div>
  );
}
