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

  const rescuableProposalByBatch = useMemo(
    () => new Map(analytics.redistributionProposals.map((p) => [p.batchId, p])),
    [analytics.redistributionProposals]
  );

  return (
    <div className="space-y-7">
      {/* 3 Spacious Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="mm-card border-t-4 border-t-rose-500 p-6">
          <p className="text-sm font-semibold text-slate-500">Already Expired</p>
          <p className="mt-2.5 text-3xl font-extrabold text-rose-600 tabular-nums">
            {analytics.expiryBuckets.expired.length} batches
          </p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            {analytics.kpis.totalExpiredUnits} units · blocked from redistribution
          </p>
        </div>

        <div className="mm-card border-t-4 border-t-amber-500 p-6">
          <p className="text-sm font-semibold text-slate-500">Expiring Within 30 Days</p>
          <p className="mt-2.5 text-3xl font-extrabold text-amber-600 tabular-nums">
            {analytics.kpis.approachingExpiryCount} batches
          </p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            {formatNumber(analytics.kpis.totalExpiryRiskUnits)} units at shelf-life risk
          </p>
        </div>

        <div className="mm-card border-t-4 border-t-teal-500 p-6">
          <p className="text-sm font-semibold text-slate-500">Estimated Wastage Exposure</p>
          <p className="mt-2.5 text-3xl font-extrabold text-navy-900 tabular-nums">
            {formatCurrency(analytics.kpis.totalProjectedWastageCost)}
          </p>
          <p className="mt-1.5 text-xs font-semibold text-teal-700">
            {rescuableProposalByBatch.size} near-expiry batch(es) matched for transfer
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
            <table className="text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-6 py-3.5">Medicine &amp; Batch</th>
                  <th scope="col" className="px-4 py-3.5">Facility</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Quantity</th>
                  <th scope="col" className="px-4 py-3.5">Expiry Date</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Est. Wastage</th>
                  <th scope="col" className="px-4 py-3.5">Status</th>
                  <th scope="col" className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => {
                  const matchedProposal = rescuableProposalByBatch.get(b.id);
                  return (
                    <tr key={b.id} className={b.isExpired ? 'bg-rose-50/35' : 'transition hover:bg-[#F7F9FB]'}>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-navy-900">{b.medicineName}</p>
                        <p className="font-mono text-xs text-slate-400">{b.batchNumber}</p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">{b.facilityCode}</td>
                      <td className="px-4 py-4 text-right font-semibold tabular-nums text-navy-900">
                        {b.quantity} {b.unit}
                      </td>
                      <td className="px-4 py-4 tabular-nums">
                        <p className={b.isExpired ? 'font-semibold text-rose-700' : 'font-medium text-navy-900'}>
                          {formatDate(b.expiryDate)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.isExpired ? `Expired ${Math.abs(b.daysUntilExpiry)}d ago` : `${b.daysUntilExpiry}d left`}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right font-bold tabular-nums text-rose-600">
                        {formatCurrency(b.projectedWastageCost)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={b.expiryStatus} variant="dot" />
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {b.isExpired ? (
                          <button
                            type="button"
                            onClick={() => setDisposeTarget(b)}
                            className="inline-flex items-center gap-1.5 font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            <span>Quarantine &amp; Dispose</span>
                          </button>
                        ) : matchedProposal ? (
                          <Link
                            to={`/app/redistribution?proposal=${encodeURIComponent(matchedProposal.id)}`}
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
