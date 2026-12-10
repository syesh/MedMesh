import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Truck,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { WhyAICard } from '../components/ui/WhyAICard';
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
    executeRedistributionImmediately,
    rejectRedistributionProposal,
    restoreRejectedProposal,
    updateTransferStatus,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('proposals'); // 'proposals' | 'transfers' | 'rejected'
  const [proposalFilter, setProposalFilter] = useState('all'); // 'all' | 'critical' | 'expiry' | 'cold'
  const [reviewProposal, setReviewProposal] = useState(null);
  const [approveQty, setApproveQty] = useState('');
  const [approveError, setApproveError] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Auto-open specific proposal when deep-linked via ?proposal=<id>
  useEffect(() => {
    const targetId = searchParams.get('proposal');
    if (!targetId) return;
    const match = analytics.redistributionProposals.find((p) => p.id === targetId);
    if (match) {
      setActiveTab('proposals');
      setReviewProposal(match);
      setApproveQty(String(match.recommendedQty));
      setApproveError('');
    }
    searchParams.delete('proposal');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams, analytics.redistributionProposals]);

  const facMap = useMemo(() => new Map(state.facilities.map((f) => [f.id, f])), [state.facilities]);

  const filteredProposals = useMemo(() => {
    return analytics.redistributionProposals.filter((p) => {
      if (proposalFilter === 'critical') return p.priority === 'Critical';
      if (proposalFilter === 'expiry') return p.preventsExpiryWastage;
      if (proposalFilter === 'cold') return p.coldChainRequired;
      return true;
    });
  }, [analytics.redistributionProposals, proposalFilter]);

  const liveModalMetrics = useMemo(() => {
    if (!reviewProposal) return null;
    const parsed = Number.parseInt(approveQty, 10);
    const maxAllowed = Math.max(1, reviewProposal.batchAvailableQty || 1);
    const qty = Number.isNaN(parsed) ? 0 : Math.min(maxAllowed, Math.max(0, parsed));
    const destAfter =
      reviewProposal.destinationDailyConsumption > 0
        ? Number(
            (
              (reviewProposal.destinationCurrentStock + qty) /
              reviewProposal.destinationDailyConsumption
            ).toFixed(1)
          )
        : 999;
    const donorAfter =
      reviewProposal.sourceDailyConsumption > 0
        ? Number(
            (
              Math.max(0, reviewProposal.sourceAvailableStock - qty) /
              reviewProposal.sourceDailyConsumption
            ).toFixed(1)
          )
        : 999;
    const mobilizedValue = Number((qty * (reviewProposal.unitCost || 10)).toFixed(0));
    const donorReserveProtected =
      reviewProposal.sourceAvailableStock - qty >= (reviewProposal.sourceReserveRequired || 0);
    return { qty, destAfter, donorAfter, mobilizedValue, donorReserveProtected };
  }, [reviewProposal, approveQty]);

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

  const handleInstantExecute = () => {
    if (!reviewProposal) return;
    const res = executeRedistributionImmediately(reviewProposal, Number(approveQty));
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
        <p className="text-sm text-slate-600">
          Rebalance surplus inventory across facilities to prevent shortages and rescue expiring batches.
        </p>

        <div className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('proposals')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'proposals' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            Recommended ({analytics.redistributionProposals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transfers')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'transfers' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            Transfers ({state.transfers.length})
          </button>
          {rejectedCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('rejected')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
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
          {analytics.redistributionProposals.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter redistribution proposals">
                {[
                  { id: 'all', label: `All (${analytics.redistributionProposals.length})` },
                  {
                    id: 'critical',
                    label: `Critical (${analytics.redistributionProposals.filter((p) => p.priority === 'Critical').length})`,
                  },
                  {
                    id: 'expiry',
                    label: `Expiry Rescue (${analytics.redistributionProposals.filter((p) => p.preventsExpiryWastage).length})`,
                  },
                  {
                    id: 'cold',
                    label: `Cold Chain (${analytics.redistributionProposals.filter((p) => p.coldChainRequired).length})`,
                  },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={proposalFilter === chip.id}
                    onClick={() => setProposalFilter(chip.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      proposalFilter === chip.id
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-navy-900'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              {analytics.blockedRedistributions.length > 0 && (
                <span className="text-[11px] font-medium text-slate-500">
                  {analytics.blockedRedistributions.length} route(s) auto-blocked by cold-chain or shelf-life guards
                </span>
              )}
            </div>
          )}

          {filteredProposals.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={
                analytics.redistributionProposals.length === 0
                  ? 'All redistribution matches have been handled'
                  : 'No proposals match this filter'
              }
              description={
                analytics.redistributionProposals.length === 0
                  ? 'All active inter-facility recommendations have been processed. Track shipments under Transfers.'
                  : 'Switch back to All proposals to inspect every active inter-facility match.'
              }
              action={
                <button
                  type="button"
                  onClick={() =>
                    analytics.redistributionProposals.length === 0
                      ? setActiveTab('transfers')
                      : setProposalFilter('all')
                  }
                  className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  {analytics.redistributionProposals.length === 0 ? 'View Transfers' : 'Show All Proposals'}
                </button>
              }
            />
          ) : (
            filteredProposals.map((prop) => (
              <article key={prop.id} className="mm-card p-6 transition hover:border-teal-300/80">
                {/* Card Top Row */}
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-navy-900">{prop.medicineName}</h2>
                      <StatusBadge status={prop.priority} variant="dot" />
                      {prop.preventsExpiryWastage && (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Saves {formatCurrency(prop.estimatedWastageSaved)} expiry
                        </span>
                      )}
                      {prop.coldChainRequired && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                          <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                          2–8°C Verified
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      Batch <span className="font-mono font-medium text-slate-700">{prop.batchNumber}</span> · Expires{' '}
                      {formatDate(prop.batchExpiryDate)} ({prop.batchDaysUntilExpiry}d left)
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(prop);
                        setRejectReason('');
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-rose-600"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openApproveModal(prop)}
                      className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
                    >
                      Review &amp; Approve
                    </button>
                  </div>
                </div>

                {/* Horizontal Visual Route Strip */}
                <div className="mt-5 grid items-center gap-4 rounded-2xl bg-[#F4F7FB] p-5 md:grid-cols-11">
                  <div className="md:col-span-4">
                    <p className="text-xs font-semibold text-slate-400">From · Surplus Donor</p>
                    <p className="mt-0.5 text-base font-bold text-navy-900">{prop.sourceFacilityCode}</p>
                    <p className="text-sm text-slate-600 tabular-nums">
                      {prop.sourceAvailableStock} {prop.unit} on hand (+{prop.sourceSurplusStock} surplus)
                    </p>
                  </div>

                  <div className="flex flex-col items-start md:col-span-3 md:items-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-4 py-1.5 text-sm font-bold text-teal-800 ring-1 ring-teal-200 tabular-nums">
                      Transfer {prop.recommendedQty} {prop.unit}
                      <ArrowRight className="h-4 w-4 text-teal-600" aria-hidden="true" />
                    </span>
                    <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatTransitTime(prop.estimatedDeliveryHours)} · {prop.distanceKm} km
                    </span>
                  </div>

                  <div className="md:col-span-4 md:text-right">
                    <p className="text-xs font-semibold text-rose-500">To · Shortage Recipient</p>
                    <p className="mt-0.5 text-base font-bold text-navy-900">{prop.destinationFacilityCode}</p>
                    <p className="text-sm text-slate-600 tabular-nums">
                      {prop.destinationCurrentStock} {prop.unit} left ({prop.destinationDaysRemaining}d →{' '}
                      <strong className="text-emerald-700">{prop.newDestDaysRemaining}d</strong>)
                    </p>
                  </div>
                </div>

                {/* Concise Rationale + Collapsible Why AI Card */}
                <p className="mt-4 text-sm leading-relaxed text-slate-600">{prop.expectedImpact}</p>
                {prop.aiExplanation && (
                  <div className="mt-3.5">
                    <WhyAICard explanation={prop.aiExplanation} compact />
                  </div>
                )}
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

      {/* Review & Approve Modal with Live Impact Recalculation */}
      <Modal
        open={Boolean(reviewProposal)}
        onClose={() => setReviewProposal(null)}
        title="Authorize Transfer Proposal"
        subtitle={reviewProposal ? `${reviewProposal.medicineName} · ${reviewProposal.sourceFacilityCode} → ${reviewProposal.destinationFacilityCode}` : ''}
      >
        {reviewProposal && liveModalMetrics && (
          <form onSubmit={handleConfirmApprove} className="space-y-4">
            {/* Live Route Impact Card */}
            <div className="grid grid-cols-3 items-center gap-2 rounded-xl border border-slate-200/80 bg-[#F7F9FB] p-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Donor</p>
                <p className="mt-0.5 text-xs font-bold text-navy-900">{reviewProposal.sourceFacilityCode}</p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  After: <strong className={liveModalMetrics.donorReserveProtected ? 'text-emerald-700' : 'text-amber-700'}>{liveModalMetrics.donorAfter}d</strong>
                </p>
              </div>
              <div className="text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                  {liveModalMetrics.qty} {reviewProposal.unit}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
                <p className="mt-1 text-[10px] text-slate-500">
                  {formatTransitTime(reviewProposal.estimatedDeliveryHours)} · {reviewProposal.distanceKm} km
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-500">Recipient</p>
                <p className="mt-0.5 text-xs font-bold text-navy-900">{reviewProposal.destinationFacilityCode}</p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  <span className="text-rose-600">{reviewProposal.destinationDaysRemaining}d</span> →{' '}
                  <strong className="text-emerald-700">{liveModalMetrics.destAfter}d</strong>
                </p>
              </div>
            </div>

            {approveError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {approveError}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 p-3.5">
                <label htmlFor="approve-qty" className="block text-xs font-medium text-slate-700">
                  Transfer Qty ({reviewProposal.unit}) · Max {reviewProposal.batchAvailableQty}
                </label>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <input
                    id="approve-qty"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={reviewProposal.batchAvailableQty}
                    required
                    value={approveQty}
                    onChange={(e) => {
                      setApproveQty(e.target.value);
                      setApproveError('');
                    }}
                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold tabular-nums text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                  <span className="text-[11px] text-slate-500">
                    Optimal: <strong className="text-navy-900">{reviewProposal.recommendedQty}</strong>
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
                <p className="text-[11px] font-medium text-emerald-800">Estimated Mobilized Value</p>
                <p className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(liveModalMetrics.mobilizedValue)}
                </p>
                <p className="text-[11px] text-slate-600">
                  {reviewProposal.preventsExpiryWastage
                    ? `Rescues ${liveModalMetrics.qty} expiring ${reviewProposal.unit} via FEFO`
                    : 'Prevents clinical stockout disruption'}
                </p>
              </div>
            </div>

            {/* Verified Constraints Checklist */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center gap-2 rounded-lg bg-[#F7F9FB] px-3 py-2 text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>FEFO Batch {reviewProposal.batchNumber}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-[#F7F9FB] px-3 py-2 text-slate-700">
                <Snowflake className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                <span>{reviewProposal.coldChainRequired ? '2–8°C Cold-Chain Verified' : 'Ambient Transport Valid'}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-[#F7F9FB] px-3 py-2 text-slate-700">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                <span>Post-transit shelf life: {reviewProposal.batchDaysUntilExpiry}d</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-[#F7F9FB] px-3 py-2 text-slate-700">
                <Clock className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                <span>
                  {liveModalMetrics.donorReserveProtected ? 'Donor reserve protected' : 'Exceeds donor safety buffer'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setReviewProposal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-white px-4 py-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Queue for Dispatch</span>
              </button>
              <button
                type="button"
                onClick={handleInstantExecute}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Approve &amp; Complete Now</span>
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
              placeholder="Enter reason for deferring this transfer..."
              className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm"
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
