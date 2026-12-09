import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';

export function ExpiryPage() {
  const { analytics, deleteInventoryBatch } = useApp();
  const [bucketFilter, setBucketFilter] = useState('all'); // 'all' | 'expired' | '15d' | '30d' | '60d'
  const [disposeTarget, setDisposeTarget] = useState(null);

  const filtered = useMemo(() => {
    return analytics.atRiskExpiryBatches
      .filter((b) => {
        if (bucketFilter === 'expired') return b.isExpired;
        if (bucketFilter === '15d') return !b.isExpired && b.daysUntilExpiry <= 15;
        if (bucketFilter === '30d') return !b.isExpired && b.daysUntilExpiry <= 30;
        if (bucketFilter === '60d') return !b.isExpired && b.daysUntilExpiry <= 60;
        return true;
      })
      .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
  }, [analytics.atRiskExpiryBatches, bucketFilter]);

  const rescuableBatches = useMemo(
    () => new Set(analytics.redistributionProposals.map((p) => p.batchId)),
    [analytics.redistributionProposals]
  );

  return (
    <div className="space-y-6">
      {/* 3 Calm Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="mm-card p-5">
          <p className="text-xs font-medium text-slate-500">Already Expired</p>
          <p className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {analytics.expiryBuckets.expired.length} batches
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics.kpis.totalExpiredUnits} units · blocked from redistribution
          </p>
        </div>

        <div className="mm-card p-5">
          <p className="text-xs font-medium text-slate-500">Expiring Within 30 Days</p>
          <p className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">
            {analytics.kpis.approachingExpiryCount} batches
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {formatNumber(analytics.kpis.totalExpiryRiskUnits)} units at shelf-life risk
          </p>
        </div>

        <div className="mm-card p-5">
          <p className="text-xs font-medium text-slate-500">Estimated Wastage Exposure</p>
          <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">
            {formatCurrency(analytics.kpis.totalProjectedWastageCost)}
          </p>
          <p className="mt-1 text-xs text-teal-700">
            {rescuableBatches.size} near-expiry batch(es) matched for transfer
          </p>
        </div>
      </div>

      {/* Main Expiry Table */}
      <div className="mm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#F7F9FB]/80 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `All (${analytics.atRiskExpiryBatches.length})` },
              { id: 'expired', label: `Expired (${analytics.expiryBuckets.expired.length})` },
              { id: '15d', label: '≤15 Days' },
              { id: '30d', label: '≤30 Days' },
              { id: '60d', label: '≤60 Days' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBucketFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  bucketFilter === tab.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-white hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Expired batches are never eligible for transfer
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={CalendarClock}
              title="No batches in this expiry window"
              description="All items in this timeframe have been resolved or disposed."
            />
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Medicine expiry monitor table" className="mm-table-region">
            <table className="text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F7F9FB] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Medicine & Batch</th>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3 text-right">Est. Wastage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => {
                  const hasTransferProposal = rescuableBatches.has(b.id);
                  return (
                    <tr key={b.id} className={b.isExpired ? 'bg-rose-50/35' : 'transition hover:bg-[#F7F9FB]'}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">{b.medicineName}</p>
                        <p className="font-mono text-[11px] text-slate-400">{b.batchNumber}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{b.facilityCode}</td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-navy-900">
                        {b.quantity} {b.unit}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <p className={b.isExpired ? 'font-medium text-rose-700' : 'text-navy-900'}>
                          {formatDate(b.expiryDate)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {b.isExpired ? `Expired ${Math.abs(b.daysUntilExpiry)}d ago` : `${b.daysUntilExpiry}d left`}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-rose-600">
                        {formatCurrency(b.projectedWastageCost)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={b.expiryStatus} variant="dot" />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {b.isExpired ? (
                          <button
                            type="button"
                            onClick={() => setDisposeTarget(b)}
                            className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Quarantine & Dispose</span>
                          </button>
                        ) : hasTransferProposal ? (
                          <Link
                            to="/app/redistribution"
                            className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                          >
                            Rescue via Transfer →
                          </Link>
                        ) : (
                          <span className="text-slate-400">
                            {b.daysUntilExpiry <= 10 ? 'Prioritize local use' : 'Monitor'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(disposeTarget)}
        onCancel={() => setDisposeTarget(null)}
        onConfirm={() => {
          if (disposeTarget) {
            deleteInventoryBatch(disposeTarget.id, 'Quarantined & disposed expired pharmaceutical batch');
          }
          setDisposeTarget(null);
        }}
        title={`Dispose expired batch ${disposeTarget?.batchNumber}?`}
        message={`Permanently removes ${disposeTarget?.quantity} expired ${disposeTarget?.unit} of ${disposeTarget?.medicineName} from ${disposeTarget?.facilityCode}.`}
        confirmLabel="Confirm Disposal"
        variant="danger"
      />
    </div>
  );
}
