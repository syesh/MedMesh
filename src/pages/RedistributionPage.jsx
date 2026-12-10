import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PackageCheck,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDate, formatDateTime, formatTransitTime } from '../utils/format';

/**
 * Smart Resource Redistribution — aligned with Google Stitch "MedMesh — Smart Redistribution":
 * Clean segmented toggle, spacious airy proposal cards with horizontal route strip,
 * concise rationale, and human-in-the-loop approval through atomic delivery completion.
 */
export function RedistributionPage() {
  const {
    state,
    analytics,
    approveRedistributionProposal,
    rejectRedistributionProposal,
    restoreRejectedProposal,
    updateTransferStatus,
  } = useApp();

  const [activeTab, setActiveTab] = useState('proposals'); // 'proposals' | 'transfers' | 'rejected'
  const [reviewProposal, setReviewProposal] = useState(null);
  const [approveQty, setApproveQty] = useState('');
  const [approveError, setApproveError] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('Local clinical reserve needed');

  const facMap = useMemo(() => new Map(state.facilities.map((f) => [f.id, f])), [state.facilities]);

  const openApproveModal = (proposal) => {
    setReviewProposal(proposal);
    setApproveQty(String(proposal.recommendedQty));
    setApproveError('');
  };

  const handleConfirmApprove = (e) => {
    e.preventDefault();
    if (!reviewProposal) return;
    const res = approveRedistributionProposal(reviewProposal, Number(approveQty));
    if (!res.ok) {
      setApproveError(res.error);
      return;
    }
    setReviewProposal(null);
    setActiveTab('transfers');
  };

  const handleConfirmReject = (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    rejectRedistributionProposal(rejectTarget, rejectReason.trim() || 'Deferred by reviewer');
    setRejectTarget(null);
  };

  const rejectedCount = (state.rejectedProposals || []).length;

  useEffect(() => {
    if (activeTab === 'rejected' && rejectedCount === 0) {
      setActiveTab('proposals');
    }
  }, [activeTab, rejectedCount]);

  return (
    <div className="space-y-6">
      {/* Header & Clean Segmented Toggle */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          Rebalance surplus inventory to prevent shortages and avoid expiry wastage.
        </p>

        <div className="inline-flex rounded-lg border border-slate-200/80 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('proposals')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
              activeTab === 'proposals' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            Recommended ({analytics.redistributionProposals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transfers')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
              activeTab === 'transfers' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            Transfers ({state.transfers.length})
          </button>
          {rejectedCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('rejected')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'rejected' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Rejected ({rejectedCount})
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: RECOMMENDED PROPOSALS */}
      {activeTab === 'proposals' && (
        <div className="space-y-4">
          {analytics.redistributionProposals.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="All redistribution matches have been handled"
              description="Track approved shipments under Transfers, or reset demo data from the user menu to replay the scenario."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('transfers')}
                  className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  View Transfers
                </button>
              }
            />
          ) : (
            analytics.redistributionProposals.map((prop) => (
              <article key={prop.id} className="mm-card p-5 transition hover:border-slate-300/90">
                {/* Card Top Row */}
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-[15px] font-semibold text-navy-900">{prop.medicineName}</h2>
                      <StatusBadge status={prop.priority} variant="dot" />
                      {prop.preventsExpiryWastage && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          Saves {formatCurrency(prop.estimatedWastageSaved)} expiry
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Batch <span className="font-mono text-slate-700">{prop.batchNumber}</span> · Expires{' '}
                      {formatDate(prop.batchExpiryDate)} ({prop.batchDaysUntilExpiry}d left)
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(prop);
                        setRejectReason('Local clinical reserve needed');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-rose-600"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openApproveModal(prop)}
                      className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                    >
                      Review & Approve
                    </button>
                  </div>
                </div>

                {/* Horizontal Visual Route Strip */}
                <div className="mt-4 grid items-center gap-3 rounded-xl bg-[#F7F9FB] p-4 md:grid-cols-11">
                  <div className="md:col-span-4">
                    <p className="text-[11px] font-medium text-slate-400">From · Surplus</p>
                    <p className="mt-0.5 text-sm font-semibold text-navy-900">{prop.sourceFacilityCode}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {prop.sourceAvailableStock} {prop.unit} on hand (+{prop.sourceSurplusStock} surplus)
                    </p>
                  </div>

                  <div className="flex flex-col items-start md:col-span-3 md:items-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200/70 tabular-nums">
                      Transfer {prop.recommendedQty} {prop.unit}
                      <ArrowRight className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                    </span>
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatTransitTime(prop.estimatedDeliveryHours)} · {prop.distanceKm} km
                    </span>
                  </div>

                  <div className="md:col-span-4 md:text-right">
                    <p className="text-[11px] font-medium text-rose-500">To · Shortage Risk</p>
                    <p className="mt-0.5 text-sm font-semibold text-navy-900">{prop.destinationFacilityCode}</p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {prop.destinationCurrentStock} {prop.unit} left ({prop.destinationDaysRemaining}d →{' '}
                      <strong className="text-emerald-700">{prop.newDestDaysRemaining}d</strong>)
                    </p>
                  </div>
                </div>

                {/* Concise Rationale */}
                <p className="mt-3.5 text-xs leading-relaxed text-slate-600">{prop.expectedImpact}</p>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE & COMPLETED TRANSFERS */}
      {activeTab === 'transfers' && (
        <div className="space-y-3.5">
          {state.transfers.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No transfers yet"
              description="Approve a recommendation to start a tracked inter-facility transfer."
            />
          ) : (
            state.transfers.map((trf) => {
              const src = facMap.get(trf.sourceFacilityId);
              const dst = facMap.get(trf.destinationFacilityId);
              const step =
                trf.status === 'Pending Dispatch' ? 1 : trf.status === 'In Transit' ? 2 : trf.status === 'Completed' ? 3 : 0;

              return (
                <div key={trf.id} className="mm-card p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-slate-500">{trf.id}</span>
                        <StatusBadge status={trf.status} />
                      </div>
                      <h2 className="mt-1.5 text-sm font-semibold text-navy-900">{trf.medicineName}</h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <strong className="text-navy-900">
                          {trf.quantity} {trf.unit}
                        </strong>{' '}
                        (Batch {trf.batchNumber}) · {src?.code || trf.sourceFacilityId} → {dst?.code || trf.destinationFacilityId} ·{' '}
                        {formatTransitTime(trf.estimatedDeliveryHours)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {trf.status === 'Pending Dispatch' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateTransferStatus(trf.id, 'In Transit')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                          >
                            <Truck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                            <span>Dispatch</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTransferStatus(trf.id, 'Completed')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Complete Transfer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTransferStatus(trf.id, 'Cancelled')}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-600"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {trf.status === 'In Transit' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateTransferStatus(trf.id, 'Completed')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Confirm Delivery</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTransferStatus(trf.id, 'Cancelled')}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-600"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {trf.status === 'Completed' && (
                        <span className="text-xs font-medium text-emerald-700">
                          Delivered {formatDateTime(trf.completedAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {trf.status !== 'Cancelled' && (
                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                      {['Approved', 'In Transit', 'Delivered & Synced'].map((label, idx) => (
                        <div key={label} className="space-y-1">
                          <div className={`h-1 rounded-full ${step >= idx + 1 ? 'bg-teal-500' : 'bg-slate-200'}`} />
                          <p className={`text-[11px] ${step >= idx + 1 ? 'font-medium text-navy-900' : 'text-slate-400'}`}>
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: REJECTED */}
      {activeTab === 'rejected' && (
        <div className="space-y-3">
          {(state.rejectedProposals || []).map((rej) => (
            <div key={rej.id} className="mm-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-navy-900">
                  {rej.medicineName} ({rej.quantity} {rej.unit})
                </p>
                <p className="text-xs text-slate-500">
                  {rej.sourceFacilityCode} → {rej.destinationFacilityCode} · {rej.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => restoreRejectedProposal(rej.proposalKey)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Restore</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Review & Approve Modal */}
      <Modal
        open={Boolean(reviewProposal)}
        onClose={() => setReviewProposal(null)}
        title="Approve Transfer"
        subtitle={reviewProposal ? `${reviewProposal.medicineName} · ${reviewProposal.sourceFacilityCode} → ${reviewProposal.destinationFacilityCode}` : ''}
      >
        {reviewProposal && (
          <form onSubmit={handleConfirmApprove} className="space-y-4">
            <div className="rounded-lg bg-[#F7F9FB] p-3.5 text-xs leading-relaxed text-slate-600">
              {reviewProposal.rationale}
            </div>

            {approveError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {approveError}
              </p>
            )}

            <div>
              <label htmlFor="approve-qty" className="block text-xs font-medium text-slate-700">
                Transfer Quantity ({reviewProposal.unit}) · Max available: {reviewProposal.batchAvailableQty}
              </label>
              <input
                id="approve-qty"
                type="number"
                min="1"
                max={reviewProposal.batchAvailableQty}
                required
                value={approveQty}
                onChange={(e) => {
                  setApproveQty(e.target.value);
                  setApproveError('');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-navy-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewProposal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Approve Transfer
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Proposal"
        subtitle={rejectTarget ? `${rejectTarget.medicineName} (${rejectTarget.sourceFacilityCode} → ${rejectTarget.destinationFacilityCode})` : ''}
        size="sm"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label htmlFor="reject-reason" className="block text-xs font-medium text-slate-700">
              Reason
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Reject
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
