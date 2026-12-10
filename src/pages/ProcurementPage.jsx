import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, CheckCircle2, Download, Plus, ShoppingCart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { downloadCSV, objectsToCSV } from '../utils/csv';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';

export function ProcurementPage() {
  const { state, analytics, createProcurementOrder, updateProcurementStatus } = useApp();
  const [activeTab, setActiveTab] = useState('recommendations'); // 'recommendations' | 'orders'
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({
    medicineId: '',
    medicineName: '',
    facilityId: state.facilities[0]?.id || 'FAC-A',
    supplier: 'Apex Clinical Supply',
    quantity: 40,
    unit: 'vials',
    unitCost: 240,
    leadTimeDays: 5,
    priority: 'High',
    rationale: '',
  });

  const facMap = useMemo(() => new Map(state.facilities.map((f) => [f.id, f.code])), [state.facilities]);

  const requiredRecs = analytics.procurementRequiredList;
  const deferredRecs = analytics.procurementRecommendations.filter((r) => r.fullyResolvedByRedistribution);

  const openCreateFromRec = (rec) => {
    setOrderForm({
      medicineId: rec.medicineId,
      medicineName: rec.medicineName,
      facilityId: rec.facilityId,
      supplier: rec.supplier,
      quantity: rec.recommendedOrderQty,
      unit: rec.unit,
      unitCost: rec.unitCost,
      leadTimeDays: rec.leadTimeDays,
      priority: rec.priority === 'Deferred' ? 'Normal' : rec.priority,
      rationale: rec.explanation,
    });
    setOrderModalOpen(true);
  };

  const openCustomPO = () => {
    setOrderForm({
      medicineId: '',
      medicineName: '',
      facilityId: state.facilities[0]?.id || 'FAC-A',
      supplier: '',
      quantity: '',
      unit: 'vials',
      unitCost: '',
      leadTimeDays: 5,
      priority: 'High',
      rationale: '',
    });
    setOrderModalOpen(true);
  };

  const handleSubmitPO = (e) => {
    e.preventDefault();
    createProcurementOrder(orderForm);
    setOrderModalOpen(false);
    setActiveTab('orders');
  };

  const handleExportProcurementCSV = () => {
    const csv = objectsToCSV(requiredRecs, [
      { key: 'medicineName', label: 'Medicine' },
      { key: 'facilityCode', label: 'Facility' },
      { key: 'supplier', label: 'Supplier' },
      { key: 'currentUsableQty', label: 'On Hand' },
      { key: 'daysRemaining', label: 'Runway Days' },
      { key: 'recommendedOrderQty', label: 'Recommended Order Qty' },
      { key: 'unit', label: 'Unit' },
      { key: 'recommendedReorderDate', label: 'Order By' },
      { key: 'estimatedCost', label: 'Estimated Cost (INR)' },
      { key: 'priority', label: 'Priority' },
    ]);
    downloadCSV('medmesh-procurement-plan.csv', csv);
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          External purchases are recommended only when internal redistribution cannot cover a shortage.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200/80 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('recommendations')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'recommendations' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Recommended ({requiredRecs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'orders' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Orders ({state.procurementOrders.length})
            </button>
          </div>
          {requiredRecs.length > 0 && (
            <button
              type="button"
              onClick={handleExportProcurementCSV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCustomPO}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* Calm Redistribution-First Savings Callout */}
      {deferredRecs.length > 0 && (
        <div className="mm-card flex flex-col justify-between gap-3 border-teal-200/70 bg-teal-50/40 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-xs text-teal-900">
            <ArrowLeftRight className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
            <span>
              <strong>{deferredRecs.length} shortage(s)</strong> (including Medicine X, Y & Z) are resolved faster through internal transfers — saving{' '}
              <strong className="tabular-nums">{formatCurrency(analytics.kpis.avoidedProcurementSpend)}</strong> in unnecessary purchases.
            </span>
          </div>
          <Link to="/app/redistribution" className="shrink-0 text-xs font-semibold text-teal-700 hover:underline">
            Review Transfers →
          </Link>
        </div>
      )}

      {activeTab === 'recommendations' ? (
        <div className="mm-card overflow-hidden">
          {requiredRecs.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={CheckCircle2}
                title="No external purchases required"
                description="All current facility demand is covered by on-hand stock or internal transfers."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Recommended purchase orders table" className="mm-table-region">
              <table className="text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">Medicine</th>
                    <th scope="col" className="px-4 py-3.5">Facility</th>
                    <th scope="col" className="px-4 py-3.5 text-right">On Hand</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Order Qty</th>
                    <th scope="col" className="px-4 py-3.5">Order By</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Est. Cost</th>
                    <th scope="col" className="px-4 py-3.5">Priority</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requiredRecs.map((rec) => (
                    <tr key={rec.id} className="transition hover:bg-[#F7F9FB]">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-navy-900">{rec.medicineName}</p>
                        <p className="text-xs text-slate-500">
                          {rec.supplier} · {rec.leadTimeDays}d lead
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">{rec.facilityCode}</td>
                      <td className="px-4 py-4 text-right font-semibold tabular-nums text-rose-600">
                        {rec.currentUsableQty} ({rec.daysRemaining}d)
                      </td>
                      <td className="px-4 py-4 text-right font-bold tabular-nums text-navy-900">
                        {formatNumber(rec.recommendedOrderQty)} {rec.unit}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                        {formatDate(rec.recommendedReorderDate)}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold tabular-nums text-navy-900">
                        {formatCurrency(rec.estimatedCost)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={rec.priority} variant="dot" />
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCreateFromRec(rec)}
                          className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        >
                          Create Order →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="mm-card overflow-hidden">
          {state.procurementOrders.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={ShoppingCart}
                title="No purchase orders yet"
                description="Create an order from the Recommended tab to track approval and delivery."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Purchase orders list" className="mm-table-region">
              <table className="text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">Order &amp; Medicine</th>
                    <th scope="col" className="px-4 py-3.5">Facility</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Quantity</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Est. Cost</th>
                    <th scope="col" className="px-4 py-3.5">Expected</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.procurementOrders.map((po) => (
                    <tr key={po.id} className="transition hover:bg-[#F7F9FB]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">{po.medicineName}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {po.id} · {po.supplier}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{facMap.get(po.facilityId) || po.facilityId}</td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-navy-900">
                        {formatNumber(po.quantity)} {po.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                        {formatCurrency(po.estimatedCost)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDate(po.expectedDeliveryDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={po.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {po.status === 'Pending Approval' && (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => updateProcurementStatus(po.id, 'Approved')}
                              className="font-semibold text-teal-700 hover:underline"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => updateProcurementStatus(po.id, 'Rejected')}
                              className="font-medium text-slate-500 hover:text-rose-600"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {po.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={() => updateProcurementStatus(po.id, 'Ordered')}
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            Mark Ordered
                          </button>
                        )}
                        {po.status === 'Ordered' && (
                          <button
                            type="button"
                            onClick={() => updateProcurementStatus(po.id, 'Received')}
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            Receive Stock →
                          </button>
                        )}
                        {po.status === 'Received' && <span className="text-slate-400">In Inventory</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Purchase Order Modal */}
      <Modal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title="Create Purchase Order"
        subtitle="Submit an external replenishment order for approval."
      >
        <form onSubmit={handleSubmitPO} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="po-med" className="block text-xs font-medium text-slate-700">
                Medicine <span className="text-rose-500">*</span>
              </label>
              <input
                id="po-med"
                type="text"
                required
                value={orderForm.medicineName}
                onChange={(e) => setOrderForm({ ...orderForm, medicineName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="po-fac" className="block text-xs font-medium text-slate-700">
                Facility
              </label>
              <select
                id="po-fac"
                value={orderForm.facilityId}
                onChange={(e) => setOrderForm({ ...orderForm, facilityId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {state.facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="po-qty" className="block text-xs font-medium text-slate-700">
                Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="po-qty"
                type="number"
                min="1"
                required
                value={orderForm.quantity}
                onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="po-unit" className="block text-xs font-medium text-slate-700">
                Unit
              </label>
              <input
                id="po-unit"
                type="text"
                value={orderForm.unit}
                onChange={(e) => setOrderForm({ ...orderForm, unit: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="po-cost" className="block text-xs font-medium text-slate-700">
                Unit Cost (₹)
              </label>
              <input
                id="po-cost"
                type="number"
                min="1"
                value={orderForm.unitCost}
                onChange={(e) => setOrderForm({ ...orderForm, unitCost: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#F7F9FB] px-4 py-3 text-xs">
            <span className="text-slate-500">Estimated Total</span>
            <strong className="text-sm font-bold text-navy-900 tabular-nums">
              {formatCurrency((Number(orderForm.quantity) || 0) * (Number(orderForm.unitCost) || 0))}
            </strong>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Submit Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
