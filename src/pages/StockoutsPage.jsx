import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { formatDate, formatShortDate } from '../utils/format';

export function StockoutsPage() {
  const { analytics } = useApp();
  const [horizon, setHorizon] = useState('at_risk'); // 'at_risk' | '3d' | '7d' | '14d' | 'all'
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [inspected, setInspected] = useState(null);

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

  return (
    <div className="space-y-6">
      {/* 3 Calm Horizon Summary Tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setHorizon(horizon === '3d' ? 'at_risk' : '3d')}
          className={`mm-card-interactive p-5 text-left ${horizon === '3d' ? 'border-rose-400 ring-2 ring-rose-500/15' : ''}`}
        >
          <p className="text-xs font-medium text-slate-500">Critical · ≤3 Days</p>
          <p className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">{counts.within3}</p>
          <p className="mt-1 text-xs text-slate-500">Immediate transfer or rush order</p>
        </button>

        <button
          type="button"
          onClick={() => setHorizon(horizon === '7d' ? 'at_risk' : '7d')}
          className={`mm-card-interactive p-5 text-left ${horizon === '7d' ? 'border-amber-400 ring-2 ring-amber-500/15' : ''}`}
        >
          <p className="text-xs font-medium text-slate-500">High Risk · 4–7 Days</p>
          <p className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">{counts.within7}</p>
          <p className="mt-1 text-xs text-slate-500">Rebalance this week</p>
        </button>

        <button
          type="button"
          onClick={() => setHorizon(horizon === '14d' ? 'at_risk' : '14d')}
          className={`mm-card-interactive p-5 text-left ${horizon === '14d' ? 'border-blue-400 ring-2 ring-blue-500/15' : ''}`}
        >
          <p className="text-xs font-medium text-slate-500">Elevated · 8–14 Days</p>
          <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">{counts.within14}</p>
          <p className="mt-1 text-xs text-slate-500">Plan replenishment ahead of lead time</p>
        </button>
      </div>

      {/* Main Forecast Table */}
      <div className="mm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#F7F9FB]/80 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'at_risk', label: `At Risk (${counts.atRisk})` },
              { id: '3d', label: '≤3d' },
              { id: '7d', label: '≤7d' },
              { id: '14d', label: '≤14d' },
              { id: 'all', label: 'All' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setHorizon(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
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
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="ALL">All Facilities</option>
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
          <table className="text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F7F9FB] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Medicine</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Daily Burn</th>
                <th className="px-4 py-3 text-right">Runway</th>
                <th className="px-4 py-3">Est. Stockout</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pos) => {
                const match = analytics.redistributionProposals.find(
                  (p) => p.destinationFacilityId === pos.facilityId && p.medicineId === pos.medicineId
                );
                return (
                  <tr key={pos.key} className="transition hover:bg-[#F7F9FB]">
                    <td className="px-5 py-3.5 font-medium text-navy-900">{pos.medicineName}</td>
                    <td className="px-4 py-3.5 text-slate-600">{pos.facilityCode}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <span className="font-semibold text-navy-900">{pos.usableQuantity}</span>{' '}
                      <span className="text-slate-500">{pos.unit}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">
                      {pos.effectiveDailyConsumption}/d
                    </td>
                    <td className={`px-4 py-3.5 text-right font-semibold tabular-nums ${pos.daysRemaining <= 3 ? 'text-rose-600' : pos.daysRemaining <= 7 ? 'text-amber-600' : 'text-navy-900'}`}>
                      {pos.daysRemaining}d
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                      {pos.estimatedStockoutDate ? formatDate(pos.estimatedStockoutDate) : 'Stable'}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={pos.riskLevel} variant="dot" />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setInspected(pos)}
                          className="font-medium text-slate-500 hover:text-navy-900 hover:underline"
                        >
                          Explain
                        </button>
                        {match ? (
                          <Link to="/app/redistribution" className="font-semibold text-teal-700 hover:underline">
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
        onClose={() => setInspected(null)}
        title={inspected ? inspected.medicineName : ''}
        subtitle={inspected ? `${inspected.facilityName} · ${inspected.riskLevel} Risk` : ''}
        size="lg"
      >
        {inspected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[#F7F9FB] p-3">
                <p className="text-[11px] text-slate-500">Usable Stock</p>
                <p className="mt-1 text-base font-bold text-navy-900 tabular-nums">
                  {inspected.usableQuantity} {inspected.unit}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7F9FB] p-3">
                <p className="text-[11px] text-slate-500">Weighted Burn</p>
                <p className="mt-1 text-base font-bold text-navy-900 tabular-nums">
                  {inspected.effectiveDailyConsumption}/day
                </p>
              </div>
              <div className="rounded-lg bg-rose-50/70 p-3">
                <p className="text-[11px] text-rose-700">Days Left</p>
                <p className="mt-1 text-base font-bold text-rose-700 tabular-nums">{inspected.daysRemaining}d</p>
              </div>
              <div className="rounded-lg bg-[#F7F9FB] p-3">
                <p className="text-[11px] text-slate-500">Lead Time</p>
                <p className="mt-1 text-base font-bold text-navy-900 tabular-nums">{inspected.leadTimeDays} days</p>
              </div>
            </div>

            <p className="rounded-lg bg-[#F7F9FB] p-4 text-xs leading-relaxed text-slate-700">
              {inspected.explanation}
            </p>

            <div>
              <p className="text-xs font-semibold text-navy-900">30-Day Consumption History</p>
              <div className="mt-3 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={inspectedHistoryChart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={20} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="units" stroke="#0D9488" fill="#14B8A6" fillOpacity={0.16} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
