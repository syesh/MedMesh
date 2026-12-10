import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { WhyAICard } from '../components/ui/WhyAICard';
import { Modal } from '../components/ui/Modal';
import { formatDate, formatShortDate } from '../utils/format';

export function StockoutsPage() {
  const { analytics } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [horizon, setHorizon] = useState('at_risk'); // 'at_risk' | '3d' | '7d' | '14d' | 'all'
  const [facilityFilter, setFacilityFilter] = useState(() => searchParams.get('facility') || 'ALL');
  const [inspectedKey, setInspectedKey] = useState(null);

  useEffect(() => {
    const paramFac = searchParams.get('facility');
    if (paramFac) {
      setFacilityFilter(paramFac);
      setHorizon('all');
    }
  }, [searchParams]);

  const inspected = useMemo(
    () => (inspectedKey ? analytics.stockoutPositions.find((p) => p.key === inspectedKey) || null : null),
    [analytics.stockoutPositions, inspectedKey]
  );

  const counts = useMemo(
    () => ({
      within3: analytics.stockoutPositions.filter((p) => p.daysRemaining <= 3).length,
      within7: analytics.stockoutPositions.filter((p) => p.daysRemaining > 3 && p.daysRemaining <= 7).length,
      within14: analytics.stockoutPositions.filter((p) => p.daysRemaining > 7 && p.daysRemaining <= 14).length,
      atRisk: analytics.stockoutPositions.filter((p) => p.isShortageRisk).length,
    }),
    [analytics.stockoutPositions]
  );

  const filtered = useMemo(() => {
    return analytics.stockoutPositions.filter((p) => {
      if (facilityFilter !== 'ALL' && p.facilityId !== facilityFilter) return false;
      if (horizon === '3d') return p.daysRemaining <= 3;
      if (horizon === '7d') return p.daysRemaining <= 7;
      if (horizon === '14d') return p.daysRemaining <= 14;
      if (horizon === 'at_risk') return p.isShortageRisk;
      return true;
    });
  }, [analytics.stockoutPositions, facilityFilter, horizon]);

  const inspectedHistoryChart = useMemo(() => {
    if (!inspected) return [];
    return (inspected.history || []).map((pt) => ({
      date: formatShortDate(pt.date),
      units: pt.units,
    }));
  }, [inspected]);

  const handleFacilityChange = (val) => {
    setFacilityFilter(val);
    if (val === 'ALL') {
      searchParams.delete('facility');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ facility: val }, { replace: true });
    }
  };

  return (
    <div className="space-y-7">
      {/* 3 Spacious Horizon Summary Tiles */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setHorizon(horizon === '3d' ? 'at_risk' : '3d')}
          className={`mm-card-interactive border-t-4 border-t-rose-500 p-6 text-left ${horizon === '3d' ? 'border-rose-400 ring-2 ring-rose-500/20' : ''}`}
        >
          <p className="text-sm font-semibold text-slate-500">Critical · ≤3 Days</p>
          <p className="mt-2.5 text-3xl font-extrabold text-rose-600 tabular-nums">{counts.within3}</p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">Immediate transfer or rush order</p>
        </button>

        <button
          type="button"
          onClick={() => setHorizon(horizon === '7d' ? 'at_risk' : '7d')}
          className={`mm-card-interactive border-t-4 border-t-amber-500 p-6 text-left ${horizon === '7d' ? 'border-amber-400 ring-2 ring-amber-500/20' : ''}`}
        >
          <p className="text-sm font-semibold text-slate-500">High Risk · 4–7 Days</p>
          <p className="mt-2.5 text-3xl font-extrabold text-amber-600 tabular-nums">{counts.within7}</p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">Rebalance across network this week</p>
        </button>

        <button
          type="button"
          onClick={() => setHorizon(horizon === '14d' ? 'at_risk' : '14d')}
          className={`mm-card-interactive border-t-4 border-t-blue-500 p-6 text-left ${horizon === '14d' ? 'border-blue-400 ring-2 ring-blue-500/20' : ''}`}
        >
          <p className="text-sm font-semibold text-slate-500">Elevated · 8–14 Days</p>
          <p className="mt-2.5 text-3xl font-extrabold text-navy-900 tabular-nums">{counts.within14}</p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">Plan replenishment ahead of lead time</p>
        </button>
      </div>

      {/* Main Forecast Table */}
      <div className="mm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#F7F9FB]/90 px-6 py-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'at_risk', label: `At Risk (${counts.atRisk})` },
              { id: '3d', label: '≤3d' },
              { id: '7d', label: '≤7d' },
              { id: '14d', label: '≤14d' },
              { id: 'all', label: 'All Positions' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setHorizon(t.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  horizon === t.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-white hover:text-navy-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by facility"
            value={facilityFilter}
            onChange={(e) => handleFacilityChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-navy-900"
          >
            <option value="ALL">All Active Facilities</option>
            {analytics.facilitySummaries
              .filter((f) => f.status === 'Active')
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.shortName}
                </option>
              ))}
          </select>
        </div>

        <div tabIndex={0} role="region" aria-label="Stockout forecast table" className="mm-table-region">
          <table className="text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">Medicine</th>
                <th scope="col" className="px-4 py-3.5">Facility</th>
                <th scope="col" className="px-4 py-3.5 text-right">Stock</th>
                <th scope="col" className="px-4 py-3.5 text-right">Daily Burn</th>
                <th scope="col" className="px-4 py-3.5 text-right">Runway</th>
                <th scope="col" className="px-4 py-3.5">Est. Stockout</th>
                <th scope="col" className="px-4 py-3.5">Risk</th>
                <th scope="col" className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pos) => {
                const match = analytics.redistributionProposals.find(
                  (p) => p.destinationFacilityId === pos.facilityId && p.medicineId === pos.medicineId
                );
                return (
                  <tr key={pos.key} className="transition hover:bg-[#F7F9FB]">
                    <td className="px-6 py-4 font-semibold text-navy-900">{pos.medicineName}</td>
                    <td className="px-4 py-4 text-slate-600">{pos.facilityCode}</td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      <span className="font-semibold text-navy-900">{pos.usableQuantity}</span>{' '}
                      <span className="text-slate-500">{pos.unit}</span>
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums text-slate-600">
                      {pos.effectiveDailyConsumption}/d
                    </td>
                    <td
                      className={`px-4 py-4 text-right font-bold tabular-nums ${
                        pos.daysRemaining <= 3
                          ? 'text-rose-600'
                          : pos.daysRemaining <= 7
                            ? 'text-amber-600'
                            : 'text-navy-900'
                      }`}
                    >
                      {pos.daysRemaining}d
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                      {pos.estimatedStockoutDate ? formatDate(pos.estimatedStockoutDate) : 'Stable'}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={pos.riskLevel} variant="dot" />
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3.5">
                        <button
                          type="button"
                          onClick={() => setInspectedKey(pos.key)}
                          className="font-semibold text-slate-600 hover:text-navy-900 hover:underline"
                        >
                          Forecast
                        </button>
                        {match ? (
                          <Link
                            to={`/app/redistribution?proposal=${encodeURIComponent(match.id)}`}
                            className="font-semibold text-teal-700 hover:underline"
                          >
                            Transfer →
                          </Link>
                        ) : pos.isShortageRisk ? (
                          <Link to="/app/procurement" className="font-semibold text-blue-600 hover:underline">
                            Order →
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explainable Forecast Modal */}
      <Modal
        open={Boolean(inspected)}
        onClose={() => setInspectedKey(null)}
        title={inspected ? inspected.medicineName : ''}
        subtitle={inspected ? `${inspected.facilityName} · ${inspected.riskLevel} Risk` : ''}
        size="lg"
      >
        {inspected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F4F7FB] p-3.5">
                <p className="text-xs text-slate-500">Usable Stock</p>
                <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                  {inspected.usableQuantity} {inspected.unit}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F7FB] p-3.5">
                <p className="text-xs text-slate-500">Weighted Burn</p>
                <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                  {inspected.effectiveDailyConsumption}/day
                </p>
              </div>
              <div className="rounded-xl bg-rose-50/80 p-3.5">
                <p className="text-xs text-rose-700">Days Left</p>
                <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums">{inspected.daysRemaining}d</p>
              </div>
              <div className="rounded-xl bg-[#F4F7FB] p-3.5">
                <p className="text-xs text-slate-500">Lead Time</p>
                <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">{inspected.leadTimeDays} days</p>
              </div>
            </div>

            <WhyAICard explanation={inspected.aiExplanation} defaultOpen />

            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-navy-900">
                  21-Day Projected Depletion vs. Safety Floor ({inspected.safetyStockUnits} {inspected.unit})
                </p>
                <div className="mt-3 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={inspected.depletionSeries || []} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} interval={3} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                      <ReferenceLine
                        y={inspected.safetyStockUnits}
                        stroke="#D97706"
                        strokeDasharray="4 4"
                        label={{ value: 'Safety', position: 'insideTopRight', fill: '#B45309', fontSize: 11 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="projectedStock"
                        name="Projected Stock"
                        stroke={inspected.riskLevel === 'Critical' ? '#E11D48' : '#0D9488'}
                        fill={inspected.riskLevel === 'Critical' ? '#F43F5E' : '#14B8A6'}
                        fillOpacity={0.16}
                        strokeWidth={2.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-navy-900">30-Day Consumption History</p>
                <div className="mt-3 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={inspectedHistoryChart} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={22} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                      <Area type="monotone" dataKey="units" name="Daily Burn" stroke="#2563EB" fill="#3B82F6" fillOpacity={0.14} strokeWidth={2.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
