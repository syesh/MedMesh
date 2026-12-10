import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, MapPin, Plus, Power, Snowflake } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatNumber } from '../utils/format';

const EMPTY_FACILITY = {
  code: '',
  name: '',
  shortName: '',
  type: 'Community Acute Clinic',
  region: '',
  city: '',
  address: '',
  beds: 120,
  coldChainCapable: true,
  manager: '',
  contactPhone: '',
};

export function FacilitiesPage() {
  const { state, analytics, addFacility, updateFacility, toggleFacilityStatus } = useApp();
  const [selectedId, setSelectedId] = useState(state.facilities[0]?.id || 'FAC-A');
  const [viewMode, setViewMode] = useState('directory'); // 'directory' | 'compare'
  const [compareA, setCompareA] = useState(state.facilities[0]?.id || 'FAC-A');
  const [compareB, setCompareB] = useState(state.facilities[1]?.id || 'FAC-B');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFac, setEditingFac] = useState(null);
  const [form, setForm] = useState(EMPTY_FACILITY);
  const [formError, setFormError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);

  const selectedSummary = useMemo(
    () => analytics.facilitySummaries.find((f) => f.id === selectedId) || analytics.facilitySummaries[0],
    [analytics.facilitySummaries, selectedId]
  );

  const selectedPositions = useMemo(
    () =>
      analytics.stockoutPositions
        .filter((p) => p.facilityId === selectedSummary?.id)
        .sort((a, b) => a.daysRemaining - b.daysRemaining),
    [analytics.stockoutPositions, selectedSummary]
  );

  const comparison = useMemo(() => {
    const fA = analytics.facilitySummaries.find((f) => f.id === compareA) || analytics.facilitySummaries[0];
    const fB = analytics.facilitySummaries.find((f) => f.id === compareB) || analytics.facilitySummaries[1] || analytics.facilitySummaries[0];
    const idA = fA?.id;
    const idB = fB?.id;
    const posA = new Map(
      analytics.stockoutPositions.filter((p) => p.facilityId === idA).map((p) => [p.medicineId, p])
    );
    const posB = new Map(
      analytics.stockoutPositions.filter((p) => p.facilityId === idB).map((p) => [p.medicineId, p])
    );
    const allMedIds = Array.from(new Set([...posA.keys(), ...posB.keys()]));
    const rows = allMedIds.map((id) => {
      const a = posA.get(id);
      const b = posB.get(id);
      const ref = a || b;
      return {
        medicineId: id,
        medicineName: ref.medicineName,
        unit: ref.unit,
        qtyA: a ? a.usableQuantity : 0,
        qtyB: b ? b.usableQuantity : 0,
        riskA: a ? a.riskLevel : 'Not Stocked',
        riskB: b ? b.riskLevel : 'Not Stocked',
        surplusA: a ? a.surplusQuantity : 0,
        surplusB: b ? b.surplusQuantity : 0,
      };
    });
    const chartData = rows.slice(0, 7).map((r) => ({
      name: r.medicineName.split('—')[0].trim().slice(0, 14),
      qtyA: r.qtyA,
      qtyB: r.qtyB,
    }));
    return { fA, fB, rows, chartData };
  }, [analytics.facilitySummaries, analytics.stockoutPositions, compareA, compareB]);

  const openAddModal = () => {
    setEditingFac(null);
    setForm(EMPTY_FACILITY);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (fac) => {
    setEditingFac(fac);
    setForm({
      code: fac.code,
      name: fac.name,
      shortName: fac.shortName,
      type: fac.type,
      region: fac.region,
      city: fac.city,
      address: fac.address,
      beds: fac.beds,
      coldChainCapable: fac.coldChainCapable,
      manager: fac.manager,
      contactPhone: fac.contactPhone,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.city.trim()) {
      setFormError('Facility name and city are required.');
      return;
    }
    if (editingFac) {
      updateFacility(editingFac.id, { ...form, beds: Number(form.beds) || 50 });
    } else {
      const created = addFacility(form);
      setSelectedId(created.id);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs text-slate-500">
            {analytics.kpis.totalFacilities} active facilities connected · inspect surplus vs. shortage positions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200/80 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('directory')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'directory' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Directory
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'compare' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Compare
            </button>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Facility</span>
          </button>
        </div>
      </div>

      {viewMode === 'directory' ? (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Clean Facility List */}
          <div className="space-y-2.5 xl:col-span-4">
            {analytics.facilitySummaries.map((fac) => {
              const isSelected = fac.id === selectedSummary?.id;
              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => setSelectedId(fac.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-teal-500/70 bg-white shadow-card ring-2 ring-teal-500/15'
                      : 'border-slate-200/75 bg-white hover:border-slate-300'
                  } ${fac.status !== 'Active' ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-teal-700">{fac.code}</span>
                        <StatusBadge status={fac.status} variant="dot" />
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-navy-900">
                        {fac.name.replace(/^Facility [A-Z]\s*—\s*/, '')}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{fac.city} · {fac.beds} beds</span>
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        fac.healthScore >= 80 ? 'text-emerald-600' : fac.healthScore >= 60 ? 'text-amber-600' : 'text-rose-600'
                      }`}
                    >
                      {fac.healthScore}%
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 tabular-nums">
                    <span>
                      <strong className="text-navy-900">{formatNumber(fac.usableUnits)}</strong> units
                    </span>
                    <span className={fac.shortageCount > 0 ? 'font-medium text-rose-600' : ''}>
                      {fac.shortageCount} shortage{fac.shortageCount === 1 ? '' : 's'}
                    </span>
                    <span className="font-medium text-teal-700">{fac.surplusCount} surplus</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Facility Inspector */}
          {selectedSummary && (
            <div className="mm-card overflow-hidden xl:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-navy-900">{selectedSummary.name}</h2>
                    <StatusBadge status={selectedSummary.status} />
                    {selectedSummary.coldChainCapable && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                        <Snowflake className="h-3 w-3" aria-hidden="true" />
                        Cold-Chain
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedSummary.type} · {selectedSummary.city}, {selectedSummary.region} · Manager: {selectedSummary.manager}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedSummary)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setToggleTarget(selectedSummary)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selectedSummary.status === 'Active'
                        ? 'border-slate-200 text-rose-600 hover:bg-rose-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{selectedSummary.status === 'Active' ? 'Deactivate' : 'Reactivate'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F7F9FB] px-6 py-3.5 text-sm">
                <span className="font-semibold text-navy-900">
                  Medicine Inventory ({selectedPositions.length})
                </span>
                <div className="flex items-center gap-4 text-xs">
                  <Link
                    to={`/app/stockouts?facility=${encodeURIComponent(selectedSummary.id)}`}
                    className="font-semibold text-navy-700 hover:text-navy-900 hover:underline"
                  >
                    Forecasts →
                  </Link>
                  <Link
                    to={`/app/inventory?facility=${encodeURIComponent(selectedSummary.id)}`}
                    className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                  >
                    Manage batches →
                  </Link>
                </div>
              </div>

              <div tabIndex={0} role="region" aria-label="Selected facility medicine table" className="mm-table-region">
                <table className="text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th scope="col" className="px-6 py-3.5">Medicine</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Stock</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Daily Use</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Runway</th>
                      <th scope="col" className="px-6 py-3.5">Position</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPositions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                          No active medicine batches at this facility.
                        </td>
                      </tr>
                    ) : (
                      selectedPositions.map((pos) => (
                        <tr key={pos.key} className="hover:bg-[#F7F9FB]">
                          <td className="px-5 py-3.5 font-medium text-navy-900">{pos.medicineName}</td>
                          <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-navy-900">
                            {pos.usableQuantity} {pos.unit}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-slate-500">
                            {pos.effectiveDailyConsumption}/d
                          </td>
                          <td className="px-4 py-3.5 text-right font-medium tabular-nums text-slate-700">
                            {pos.daysRemaining}d
                          </td>
                          <td className="px-5 py-3.5">
                            {pos.surplusQuantity >= 5 ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                                Surplus (+{pos.surplusQuantity})
                              </span>
                            ) : (
                              <StatusBadge status={pos.riskLevel} variant="dot" />
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Side-by-Side Facility Comparison */
        <div className="space-y-6">
          <div className="mm-card p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cmp-fac-a" className="block text-xs font-medium text-slate-600">
                  First Facility
                </label>
                <select
                  id="cmp-fac-a"
                  value={compareA}
                  onChange={(e) => setCompareA(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900"
                >
                  {state.facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cmp-fac-b" className="block text-xs font-medium text-slate-600">
                  Second Facility
                </label>
                <select
                  id="cmp-fac-b"
                  value={compareB}
                  onChange={(e) => setCompareB(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy-900"
                >
                  {state.facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparison.chartData} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="qtyA" name={comparison.fA?.code || 'Facility A'} fill="#0B192C" radius={[5, 5, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="qtyB" name={comparison.fB?.code || 'Facility B'} fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mm-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-navy-900">
                Inventory Comparison ({comparison.fA?.code} vs {comparison.fB?.code})
              </h2>
              <Link to="/app/redistribution" className="text-xs font-medium text-teal-700 hover:underline">
                Rebalance surplus →
              </Link>
            </div>
            <div tabIndex={0} role="region" aria-label="Facility comparison table" className="mm-table-region">
              <table className="text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F7F9FB] text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">Medicine</th>
                    <th scope="col" className="px-4 py-3.5 text-right">{comparison.fA?.code}</th>
                    <th scope="col" className="px-4 py-3.5">{comparison.fA?.code} Status</th>
                    <th scope="col" className="px-4 py-3.5 text-right">{comparison.fB?.code}</th>
                    <th scope="col" className="px-6 py-3.5">{comparison.fB?.code} Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparison.rows.map((r) => (
                    <tr key={r.medicineId} className="hover:bg-[#F7F9FB]">
                      <td className="px-5 py-3.5 font-medium text-navy-900">{r.medicineName}</td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {r.qtyA} {r.unit}
                      </td>
                      <td className="px-4 py-3.5">
                        {r.surplusA >= 5 ? (
                          <span className="text-xs font-medium text-teal-700">Surplus (+{r.surplusA})</span>
                        ) : (
                          <StatusBadge status={r.riskA} variant="dot" />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {r.qtyB} {r.unit}
                      </td>
                      <td className="px-5 py-3.5">
                        {r.surplusB >= 5 ? (
                          <span className="text-xs font-medium text-teal-700">Surplus (+{r.surplusB})</span>
                        ) : (
                          <StatusBadge status={r.riskB} variant="dot" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Facility Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFac ? `Edit ${editingFac.code}` : 'Add Healthcare Facility'}
        subtitle="Set facility location, capacity, and cold-chain capability."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fac-code" className="block text-xs font-medium text-slate-700">
                Facility Code
              </label>
              <input
                id="fac-code"
                type="text"
                placeholder="e.g. Facility G"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fac-type" className="block text-xs font-medium text-slate-700">
                Type
              </label>
              <select
                id="fac-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option>Tertiary Trauma Hospital</option>
                <option>Regional Medical Center</option>
                <option>Community Acute Clinic</option>
                <option>Specialty Surgical Center</option>
                <option>Pediatric & Maternity Hospital</option>
                <option>Rural Outreach Hospital</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="fac-name" className="block text-xs font-medium text-slate-700">
              Facility Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="fac-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Facility G — Lakeside Memorial Hospital"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="fac-city" className="block text-xs font-medium text-slate-700">
                City <span className="text-rose-500">*</span>
              </label>
              <input
                id="fac-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fac-region" className="block text-xs font-medium text-slate-700">
                Region
              </label>
              <input
                id="fac-region"
                type="text"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fac-beds" className="block text-xs font-medium text-slate-700">
                Beds
              </label>
              <input
                id="fac-beds"
                type="number"
                min="10"
                max="2000"
                value={form.beds}
                onChange={(e) => setForm({ ...form, beds: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg bg-[#F7F9FB] p-3">
            <input
              id="fac-coldchain"
              type="checkbox"
              checked={form.coldChainCapable}
              onChange={(e) => setForm({ ...form, coldChainCapable: e.target.checked })}
              className="h-4 w-4 rounded accent-teal-600"
            />
            <label htmlFor="fac-coldchain" className="text-xs font-medium text-slate-700">
              Certified 2–8°C Cold-Chain Storage
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {editingFac ? 'Save Changes' : 'Add Facility'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onCancel={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) toggleFacilityStatus(toggleTarget.id);
          setToggleTarget(null);
        }}
        title={toggleTarget?.status === 'Active' ? `Deactivate ${toggleTarget?.code}?` : `Reactivate ${toggleTarget?.code}?`}
        message={
          toggleTarget?.status === 'Active'
            ? 'Deactivated facilities are excluded from active forecasting and redistribution matching.'
            : 'Reactivating includes this facility in live forecasting and redistribution again.'
        }
        confirmLabel={toggleTarget?.status === 'Active' ? 'Deactivate' : 'Reactivate'}
        variant={toggleTarget?.status === 'Active' ? 'danger' : 'success'}
      />
    </div>
  );
}
