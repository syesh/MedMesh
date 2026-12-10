import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  Edit3,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MEDICINE_CATEGORIES } from '../data/seedData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { downloadCSV, objectsToCSV, parseCSV } from '../utils/csv';
import { addDaysISO, formatDate, formatNumber, getTodayISO } from '../utils/format';

const PAGE_SIZE = 10;

const buildEmptyBatch = (facilityId) => ({
  medicineId: '',
  medicineName: '',
  category: 'Antibiotics',
  manufacturer: '',
  batchNumber: '',
  quantity: '',
  minThreshold: '',
  unit: 'vials',
  manufacturingDate: addDaysISO(getTodayISO(), -30),
  expiryDate: addDaysISO(getTodayISO(), 180),
  facilityId: facilityId || 'FAC-A',
  supplier: '',
  avgDailyConsumption: '',
  leadTimeDays: 5,
  unitCost: '',
  coldChainRequired: false,
});

export function InventoryPage() {
  const {
    state,
    analytics,
    addInventoryBatch,
    updateInventoryBatch,
    adjustStock,
    deleteInventoryBatch,
    importInventoryBatches,
    addToast,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialFacility = searchParams.get('facility') || 'ALL';

  const [searchTerm, setSearchTerm] = useState('');
  const [facilityFilter, setFacilityFilter] = useState(initialFacility);
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    const paramFac = searchParams.get('facility');
    if (paramFac) {
      setFacilityFilter(paramFac);
      setPage(1);
    }
  }, [searchParams]);
  const [sortBy, setSortBy] = useState('expiryDate');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [form, setForm] = useState(() => buildEmptyBatch(state.facilities[0]?.id));
  const [formError, setFormError] = useState('');

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustMode, setAdjustMode] = useState('add');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);

  const existingMedicines = useMemo(() => {
    const map = new Map();
    state.inventory.forEach((b) => {
      if (!map.has(b.medicineName)) {
        map.set(b.medicineName, {
          medicineId: b.medicineId,
          medicineName: b.medicineName,
          category: b.category,
          unit: b.unit,
          unitCost: b.unitCost || 15,
        });
      }
    });
    return Array.from(map.values());
  }, [state.inventory]);

  const filteredBatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = analytics.enrichedBatches.filter((b) => {
      if (facilityFilter !== 'ALL' && b.facilityId !== facilityFilter) return false;
      if (statusFilter !== 'ALL' && b.stockStatus !== statusFilter) return false;
      if (q) {
        const hay = `${b.medicineName} ${b.medicineId} ${b.batchNumber} ${b.category} ${b.facilityName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'quantity') cmp = a.quantity - b.quantity;
      else if (sortBy === 'expiryDate') cmp = a.daysUntilExpiry - b.daysUntilExpiry;
      else if (sortBy === 'medicineName') cmp = a.medicineName.localeCompare(b.medicineName);
      else if (sortBy === 'facilityCode') cmp = a.facilityCode.localeCompare(b.facilityCode);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [analytics.enrichedBatches, facilityFilter, searchTerm, sortBy, sortDir, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedBatches = filteredBatches.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleOpenAdd = () => {
    setEditingBatch(null);
    setForm(buildEmptyBatch(state.facilities[0]?.id));
    setFormError('');
    setBatchModalOpen(true);
  };

  const handleOpenEdit = (batch) => {
    setEditingBatch(batch);
    setForm({
      medicineId: batch.medicineId,
      medicineName: batch.medicineName,
      category: batch.category,
      manufacturer: batch.manufacturer,
      batchNumber: batch.batchNumber,
      quantity: batch.quantity,
      minThreshold: batch.minThreshold,
      unit: batch.unit,
      manufacturingDate: batch.manufacturingDate,
      expiryDate: batch.expiryDate,
      facilityId: batch.facilityId,
      supplier: batch.supplier,
      avgDailyConsumption: batch.avgDailyConsumption,
      leadTimeDays: batch.leadTimeDays,
      unitCost: batch.unitCost || 15,
      coldChainRequired: Boolean(batch.coldChainRequired),
    });
    setFormError('');
    setBatchModalOpen(true);
  };

  const handleSaveBatch = (e) => {
    e.preventDefault();
    if (!form.medicineName.trim() || !form.batchNumber.trim()) {
      setFormError('Medicine name and batch number are required.');
      return;
    }
    if (Number(form.quantity) < 0) {
      setFormError('Quantity cannot be negative.');
      return;
    }
    if (!form.expiryDate) {
      setFormError('Expiry date is required.');
      return;
    }

    const normalizedForm = {
      ...form,
      manufacturingDate:
        form.manufacturingDate && form.manufacturingDate <= form.expiryDate
          ? form.manufacturingDate
          : addDaysISO(form.expiryDate, -180),
    };

    if (editingBatch) updateInventoryBatch(editingBatch.id, normalizedForm);
    else addInventoryBatch(normalizedForm);
    setBatchModalOpen(false);
  };

  const handleApplyAdjust = (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const raw = Math.abs(Number(adjustDelta));
    if (!Number.isFinite(raw) || raw <= 0) {
      setAdjustError('Enter a valid positive quantity.');
      return;
    }
    const delta = adjustMode === 'add' ? raw : -raw;
    const res = adjustStock(adjustTarget.id, delta, adjustReason.trim() || 'Stock adjustment');
    if (!res.ok) {
      setAdjustError(res.error);
      return;
    }
    setAdjustTarget(null);
  };

  const handleExportCSV = () => {
    const csv = objectsToCSV(filteredBatches, [
      { label: 'medicineId', key: 'medicineId' },
      { label: 'medicineName', key: 'medicineName' },
      { label: 'category', key: 'category' },
      { label: 'batchNumber', key: 'batchNumber' },
      { label: 'facilityId', key: 'facilityId' },
      { label: 'quantity', key: 'quantity' },
      { label: 'minThreshold', key: 'minThreshold' },
      { label: 'unit', key: 'unit' },
      { label: 'expiryDate', key: 'expiryDate' },
      { label: 'avgDailyConsumption', key: 'avgDailyConsumption' },
      { label: 'status', key: 'stockStatus' },
    ]);
    downloadCSV(`medmesh-inventory-${getTodayISO()}.csv`, csv);
    addToast(`Exported ${filteredBatches.length} batch record(s) to CSV.`, 'success', 'CSV Exported');
  };

  const handleParseCSVText = (text) => {
    setCsvText(text);
    const { records } = parseCSV(text);
    setParsedPreview(records.filter((r) => r.medicineName || r.batchNumber));
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          {analytics.enrichedBatches.length} tracked batches · {formatNumber(analytics.kpis.totalAvailableInventory)} usable units
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 transition hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Batch</span>
          </button>
        </div>
      </div>

      {/* Main Inventory Table Card */}
      <div className="mm-card overflow-hidden">
        {/* Flat Single-Line Filter Rail */}
        <search className="border-b border-slate-100 bg-[#F7F9FB]/80 p-3.5">
          <div className="grid gap-2.5 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search medicine inventory"
                placeholder="Search medicine, batch number, or category..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by facility"
                value={facilityFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setFacilityFilter(val);
                  setPage(1);
                  if (val === 'ALL') {
                    searchParams.delete('facility');
                    setSearchParams(searchParams, { replace: true });
                  } else {
                    setSearchParams({ facility: val }, { replace: true });
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                <option value="ALL">All Facilities</option>
                {state.facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="Healthy">Healthy</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Critical">Critical</option>
                <option value="Expired">Expired</option>
                <option value="Depleted">Depleted</option>
              </select>
            </div>
          </div>
        </search>

        {paginatedBatches.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No matching batches"
              description="Try adjusting your search query or clearing filters."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setFacilityFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                  className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Clear Filters
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Medicine inventory table" className="mm-table-region">
              <table className="text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">
                      <button type="button" onClick={() => toggleSort('medicineName')} className="inline-flex items-center gap-1 hover:text-navy-900">
                        Medicine <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3.5">Batch</th>
                    <th scope="col" className="px-4 py-3.5">
                      <button type="button" onClick={() => toggleSort('facilityCode')} className="inline-flex items-center gap-1 hover:text-navy-900">
                        Facility <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      <button type="button" onClick={() => toggleSort('quantity')} className="inline-flex items-center gap-1 hover:text-navy-900">
                        Available <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      <button type="button" onClick={() => toggleSort('expiryDate')} className="inline-flex items-center gap-1 hover:text-navy-900">
                        Expiry <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedBatches.map((b) => (
                    <tr key={b.id} className="transition hover:bg-[#F7F9FB]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">{b.medicineName}</p>
                        <p className="text-[11px] text-slate-400">{b.category}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600">{b.batchNumber}</td>
                      <td className="px-4 py-3.5 text-slate-700">{b.facilityCode}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span className="font-semibold text-navy-900">{formatNumber(b.quantity)}</span>{' '}
                        <span className="text-slate-500">{b.unit}</span>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <p className={b.isExpired ? 'font-medium text-rose-700' : b.daysUntilExpiry <= 30 ? 'font-medium text-amber-700' : 'text-slate-700'}>
                          {formatDate(b.expiryDate)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {b.isExpired ? `${Math.abs(b.daysUntilExpiry)}d ago` : `${b.daysUntilExpiry}d left`}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={b.stockStatus} variant="dot" />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustTarget(b);
                              setAdjustMode('add');
                              setAdjustDelta('');
                              setAdjustReason('');
                              setAdjustError('');
                            }}
                            title="Adjust stock"
                            aria-label={`Adjust stock for ${b.batchNumber}`}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(b)}
                            title="Edit batch"
                            aria-label={`Edit ${b.batchNumber}`}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy-900"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(b)}
                            title="Delete batch"
                            aria-label={`Delete ${b.batchNumber}`}
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Clean Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              <span>
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredBatches.length)} of{' '}
                {filteredBatches.length} batches
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-navy-900 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-navy-900 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Batch Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? `Edit Batch ${editingBatch.batchNumber}` : 'Add Medicine Batch'}
        subtitle="Track batch quantity, threshold, daily burn rate, and expiry date."
        size="lg"
      >
        <form onSubmit={handleSaveBatch} className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="inv-name" className="block text-xs font-medium text-slate-700">
                Medicine Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-name"
                type="text"
                list="medmesh-known-meds"
                required
                value={form.medicineName}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = existingMedicines.find((m) => m.medicineName.toLowerCase() === val.trim().toLowerCase());
                  setForm({
                    ...form,
                    medicineName: val,
                    medicineId: match ? match.medicineId : editingBatch ? form.medicineId : '',
                    category: match ? match.category : form.category,
                    unit: match ? match.unit : form.unit,
                    unitCost: match ? match.unitCost : form.unitCost,
                  });
                }}
                placeholder="Select existing medicine or enter a new one..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <datalist id="medmesh-known-meds">
                {existingMedicines.map((m) => (
                  <option key={m.medicineId} value={m.medicineName} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="inv-batch" className="block text-xs font-medium text-slate-700">
                Batch Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-batch"
                type="text"
                required
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder="e.g. MER-2026-A1"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="inv-fac" className="block text-xs font-medium text-slate-700">
                Facility
              </label>
              <select
                id="inv-fac"
                value={form.facilityId}
                onChange={(e) => setForm({ ...form, facilityId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {state.facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-cat" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="inv-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-unit" className="block text-xs font-medium text-slate-700">
                Unit
              </label>
              <input
                id="inv-unit"
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="inv-qty" className="block text-xs font-medium text-slate-700">
                Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-qty"
                type="number"
                min="0"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="inv-min" className="block text-xs font-medium text-slate-700">
                Min Stock
              </label>
              <input
                id="inv-min"
                type="number"
                min="1"
                value={form.minThreshold}
                onChange={(e) => setForm({ ...form, minThreshold: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="inv-daily" className="block text-xs font-medium text-slate-700">
                Daily Use
              </label>
              <input
                id="inv-daily"
                type="number"
                min="0.1"
                step="0.1"
                value={form.avgDailyConsumption}
                onChange={(e) => setForm({ ...form, avgDailyConsumption: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="inv-exp" className="block text-xs font-medium text-slate-700">
                Expiry Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-exp"
                type="date"
                required
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[#F4F7FB] px-3.5 py-2.5">
            <input
              id="inv-coldchain"
              type="checkbox"
              checked={Boolean(form.coldChainRequired)}
              onChange={(e) => setForm({ ...form, coldChainRequired: e.target.checked })}
              className="h-4 w-4 rounded accent-teal-600"
            />
            <label htmlFor="inv-coldchain" className="text-xs font-medium text-slate-700">
              Requires 2–8°C Cold-Chain Transport &amp; Storage
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {editingBatch ? 'Save Changes' : 'Add Batch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Stock Quantity"
        subtitle={adjustTarget ? `${adjustTarget.medicineName} · ${adjustTarget.batchNumber}` : ''}
        size="sm"
      >
        {adjustTarget && (
          <form onSubmit={handleApplyAdjust} className="space-y-4">
            <p className="rounded-lg bg-[#F7F9FB] px-3 py-2.5 text-xs text-slate-600">
              Current Stock:{' '}
              <strong className="text-navy-900 tabular-nums">
                {adjustTarget.quantity} {adjustTarget.unit}
              </strong>
            </p>
            {adjustError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {adjustError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustMode('add')}
                className={`rounded-lg border py-2 text-xs font-semibold transition ${
                  adjustMode === 'add' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600'
                }`}
              >
                + Add Stock
              </button>
              <button
                type="button"
                onClick={() => setAdjustMode('deduct')}
                className={`rounded-lg border py-2 text-xs font-semibold transition ${
                  adjustMode === 'deduct' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-200 text-slate-600'
                }`}
              >
                − Deduct Stock
              </button>
            </div>
            <div>
              <label htmlFor="adj-qty" className="block text-xs font-medium text-slate-700">
                Quantity ({adjustTarget.unit})
              </label>
              <input
                id="adj-qty"
                type="number"
                min="1"
                required
                value={adjustDelta}
                onChange={(e) => {
                  setAdjustDelta(e.target.value);
                  setAdjustError('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="adj-reason" className="block text-xs font-medium text-slate-700">
                Note
              </label>
              <input
                id="adj-reason"
                type="text"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Ward dispensing or cycle count"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Apply
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Inventory CSV"
        subtitle="Upload or paste CSV rows with columns: medicineName, batchNumber, facilityId, quantity, expiryDate."
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload CSV file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 1024 * 1024) {
                addToast('CSV file is too large (max 1 MB).', 'error', 'Import Rejected');
                e.target.value = '';
                return;
              }
              const reader = new FileReader();
              reader.onload = () => handleParseCSVText(String(reader.result || ''));
              reader.readAsText(file);
            }}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-xs font-medium file:text-white"
          />
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => handleParseCSVText(e.target.value)}
            placeholder="medicineName,batchNumber,facilityId,quantity,unit,expiryDate"
            className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs"
          />
          {parsedPreview.length > 0 && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              Ready to import <strong>{parsedPreview.length}</strong> batch record(s).
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={parsedPreview.length === 0}
              onClick={() => {
                importInventoryBatches(parsedPreview);
                setImportModalOpen(false);
                setCsvText('');
                setParsedPreview([]);
              }}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Import Records
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteInventoryBatch(deleteTarget.id, 'Removed from inventory');
          setDeleteTarget(null);
        }}
        title={`Delete batch ${deleteTarget?.batchNumber}?`}
        message={`Removes ${deleteTarget?.quantity} ${deleteTarget?.unit} of ${deleteTarget?.medicineName} from ${deleteTarget?.facilityCode}.`}
        confirmLabel="Delete Batch"
        variant="danger"
      />
    </div>
  );
}
