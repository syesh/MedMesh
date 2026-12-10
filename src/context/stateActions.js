import { addDaysISO, daysBetween, generateId, getTodayISO } from '../utils/format.js';

/**
 * Pure, deterministic domain state transitions for MedMesh.
 * Decoupled from React so every workflow is directly unit-testable and atomic.
 */

function appendAudit(prevLogs, { actor, role, category, action, details }, timestamp) {
  return [
    {
      id: generateId('AUD'),
      timestamp,
      actor,
      role,
      category,
      action,
      details,
    },
    ...(prevLogs || []),
  ];
}

/**
 * Compute unreserved free quantity for a source batch, subtracting Pending Dispatch / In Transit transfers.
 */
export function getFreeBatchQuantity(state, batchId, excludeTransferId = null) {
  const batch = state.inventory.find((b) => b.id === batchId);
  if (!batch) return 0;
  const reserved = (state.transfers || [])
    .filter(
      (t) =>
        t.id !== excludeTransferId &&
        (t.status === 'Pending Dispatch' || t.status === 'In Transit') &&
        t.batchId === batchId
    )
    .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);
  return Math.max(0, batch.quantity - reserved);
}

/**
 * Atomically move `quantity` units from a source batch to a destination facility.
 * Enforces non-expired and sufficient-quantity guards. Shared by both staged completion
 * and 1-click immediate execution so inventory conservation is guaranteed in one place.
 */
export function applyAtomicInventoryTransfer(state, { batchId, destinationFacilityId, medicineId, quantity }) {
  const sourceBatch = state.inventory.find((b) => b.id === batchId);
  if (!sourceBatch) return { ok: false, error: 'Source batch no longer exists.' };

  const today = getTodayISO();
  if (sourceBatch.expiryDate < today) {
    return { ok: false, error: 'Expired medicines can never be redistributed.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: 'Transfer quantity must be greater than zero.' };
  }
  if (sourceBatch.quantity < quantity) {
    return {
      ok: false,
      error: `Source batch only has ${sourceBatch.quantity} ${sourceBatch.unit} left.`,
    };
  }

  const newSourceQty = sourceBatch.quantity - quantity;
  const destRef = state.inventory.find(
    (b) => b.facilityId === destinationFacilityId && b.medicineId === medicineId
  );
  const existingDestSameBatch = state.inventory.find(
    (b) =>
      b.facilityId === destinationFacilityId &&
      b.medicineId === medicineId &&
      b.batchNumber === sourceBatch.batchNumber
  );

  let updatedInventory;
  let resultingDestBatchQty;

  if (existingDestSameBatch) {
    resultingDestBatchQty = existingDestSameBatch.quantity + quantity;
    updatedInventory = state.inventory.map((b) => {
      if (b.id === sourceBatch.id) return { ...b, quantity: newSourceQty };
      if (b.id === existingDestSameBatch.id) return { ...b, quantity: resultingDestBatchQty };
      return b;
    });
  } else {
    resultingDestBatchQty = quantity;
    const transferredBatch = {
      ...sourceBatch,
      id: generateId('INV'),
      facilityId: destinationFacilityId,
      quantity,
      minThreshold: destRef ? destRef.minThreshold : sourceBatch.minThreshold,
      avgDailyConsumption: destRef ? destRef.avgDailyConsumption : sourceBatch.avgDailyConsumption,
      trendFactor: destRef ? destRef.trendFactor : 1.0,
    };
    updatedInventory = [
      transferredBatch,
      ...state.inventory.map((b) => (b.id === sourceBatch.id ? { ...b, quantity: newSourceQty } : b)),
    ];
  }

  const daysToExp = daysBetween(today, sourceBatch.expiryDate);
  const rescuedExpiryUnits = daysToExp <= 45 ? quantity : 0;
  const rescuedExpiryValue = Number((rescuedExpiryUnits * (sourceBatch.unitCost || 10)).toFixed(0));

  return {
    ok: true,
    sourceBatch,
    updatedInventory,
    newSourceQty,
    resultingDestBatchQty,
    rescuedExpiryUnits,
    rescuedExpiryValue,
  };
}

/**
 * Adjust a batch's quantity while preventing negative inventory.
 */
export function applyStockAdjustment(state, { batchId, deltaQty, reason = 'Manual Stock Adjustment', actor, role }) {
  const existing = state.inventory.find((b) => b.id === batchId);
  if (!existing) return { ok: false, error: 'Batch not found.' };
  const delta = Number(deltaQty);
  if (!Number.isFinite(delta) || delta === 0) return { ok: false, error: 'Enter a non-zero quantity.' };

  const nextQty = existing.quantity + delta;
  if (nextQty < 0) {
    return {
      ok: false,
      error: `Cannot deduct ${Math.abs(delta)} ${existing.unit}; only ${existing.quantity} available.`,
    };
  }

  const now = new Date().toISOString();
  const nextState = {
    ...state,
    inventory: state.inventory.map((b) => (b.id === batchId ? { ...b, quantity: nextQty } : b)),
    transactions: [
      {
        id: generateId('TXN'),
        timestamp: now,
        type: delta > 0 ? 'Stock Added' : 'Dispensed / Deducted',
        facilityId: existing.facilityId,
        medicineId: existing.medicineId,
        medicineName: existing.medicineName,
        batchNumber: existing.batchNumber,
        delta,
        resultingQty: nextQty,
        unit: existing.unit,
        actor,
        note: reason,
      },
      ...(state.transactions || []),
    ],
    auditLogs: appendAudit(
      state.auditLogs,
      {
        actor,
        role,
        category: 'Inventory',
        action: 'Stock Adjustment',
        details: `Adjusted ${existing.medicineName} (${existing.batchNumber}) by ${delta > 0 ? '+' : ''}${delta} ${existing.unit} (${reason}). New qty: ${nextQty}.`,
      },
      now
    ),
  };

  return { ok: true, state: nextState, batch: existing, delta, nextQty };
}

/**
 * Approve a redistribution proposal (status: Pending Dispatch) and reserve source stock.
 */
export function applyApproveProposal(state, { proposal, customQuantity = null, actor, role }) {
  const qty = Math.round(Number(customQuantity ?? proposal.recommendedQty));
  const sourceBatch = state.inventory.find((b) => b.id === proposal.batchId);
  if (!sourceBatch) return { ok: false, error: 'Source batch no longer exists.' };
  if (sourceBatch.expiryDate < getTodayISO()) {
    return { ok: false, error: 'Expired medicines can never be redistributed.' };
  }

  const freeQty = getFreeBatchQuantity(state, sourceBatch.id);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'Transfer quantity must be greater than zero.' };
  }
  if (qty > freeQty) {
    return {
      ok: false,
      error: `Requested ${qty} ${sourceBatch.unit} exceeds available unreserved batch quantity (${freeQty}).`,
    };
  }

  const now = new Date().toISOString();
  const transfer = {
    id: generateId('TRF'),
    proposalKey: proposal.proposalKey,
    medicineId: proposal.medicineId,
    medicineName: proposal.medicineName,
    batchId: proposal.batchId,
    batchNumber: proposal.batchNumber,
    batchExpiryDate: proposal.batchExpiryDate,
    sourceFacilityId: proposal.sourceFacilityId,
    destinationFacilityId: proposal.destinationFacilityId,
    quantity: qty,
    unit: proposal.unit,
    estimatedDeliveryHours: proposal.estimatedDeliveryHours,
    status: 'Pending Dispatch',
    priority: proposal.priority,
    rationale: proposal.rationale,
    expectedImpact: proposal.expectedImpact,
    approvedBy: actor,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };

  const nextState = {
    ...state,
    transfers: [transfer, ...(state.transfers || [])],
    auditLogs: appendAudit(
      state.auditLogs,
      {
        actor,
        role,
        category: 'Redistribution',
        action: 'Proposal Approved',
        details: `Approved transfer ${transfer.id}: ${qty} ${proposal.unit} of ${proposal.medicineName} (Batch ${proposal.batchNumber}) from ${proposal.sourceFacilityCode} to ${proposal.destinationFacilityCode}.`,
      },
      now
    ),
  };

  return { ok: true, state: nextState, transfer };
}

/**
 * Approve and immediately complete a redistribution proposal in one atomic step.
 */
export function applyImmediateRedistribution(state, { proposal, customQuantity = null, actor, role }) {
  const qty = Math.round(Number(customQuantity ?? proposal.recommendedQty));
  const freeQty = getFreeBatchQuantity(state, proposal.batchId);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'Transfer quantity must be greater than zero.' };
  }
  if (qty > freeQty) {
    return {
      ok: false,
      error: `Requested ${qty} ${proposal.unit} exceeds available unreserved batch quantity (${freeQty}).`,
    };
  }

  const moved = applyAtomicInventoryTransfer(state, {
    batchId: proposal.batchId,
    destinationFacilityId: proposal.destinationFacilityId,
    medicineId: proposal.medicineId,
    quantity: qty,
  });
  if (!moved.ok) return moved;

  const now = new Date().toISOString();
  const transferId = generateId('TRF');
  const transfer = {
    id: transferId,
    proposalKey: proposal.proposalKey,
    medicineId: proposal.medicineId,
    medicineName: proposal.medicineName,
    batchId: proposal.batchId,
    batchNumber: proposal.batchNumber,
    batchExpiryDate: proposal.batchExpiryDate,
    sourceFacilityId: proposal.sourceFacilityId,
    destinationFacilityId: proposal.destinationFacilityId,
    quantity: qty,
    unit: proposal.unit,
    estimatedDeliveryHours: proposal.estimatedDeliveryHours,
    status: 'Completed',
    priority: proposal.priority,
    rationale: proposal.rationale,
    expectedImpact: proposal.expectedImpact,
    approvedBy: actor,
    createdAt: now,
    updatedAt: now,
    completedAt: now,
    rescuedExpiryUnits: moved.rescuedExpiryUnits,
    rescuedExpiryValue: moved.rescuedExpiryValue,
  };

  const nextState = {
    ...state,
    inventory: moved.updatedInventory,
    transfers: [transfer, ...(state.transfers || [])],
    transactions: [
      {
        id: generateId('TXN'),
        timestamp: now,
        type: 'Transfer In',
        facilityId: proposal.destinationFacilityId,
        medicineId: proposal.medicineId,
        medicineName: proposal.medicineName,
        batchNumber: proposal.batchNumber,
        delta: qty,
        resultingQty: moved.resultingDestBatchQty,
        unit: proposal.unit,
        actor,
        note: `Completed redistribution ${transferId} received from ${proposal.sourceFacilityCode}`,
      },
      {
        id: generateId('TXN'),
        timestamp: now,
        type: 'Transfer Out',
        facilityId: proposal.sourceFacilityId,
        medicineId: proposal.medicineId,
        medicineName: proposal.medicineName,
        batchNumber: proposal.batchNumber,
        delta: -qty,
        resultingQty: moved.newSourceQty,
        unit: proposal.unit,
        actor,
        note: `Completed redistribution ${transferId} dispatched to ${proposal.destinationFacilityCode}`,
      },
      ...(state.transactions || []),
    ],
    auditLogs: appendAudit(
      state.auditLogs,
      {
        actor,
        role,
        category: 'Redistribution',
        action: 'Transfer Executed',
        details: `Executed ${transferId}: transferred ${qty} ${proposal.unit} of ${proposal.medicineName} (${proposal.batchNumber}) from ${proposal.sourceFacilityCode} to ${proposal.destinationFacilityCode}.`,
      },
      now
    ),
  };

  return { ok: true, state: nextState, transfer };
}

/**
 * Advance a tracked transfer to In Transit, Completed (atomically updating both facilities), or Cancelled.
 */
export function applyTransferStatusChange(state, { transferId, nextStatus, actor, role }) {
  const transfer = (state.transfers || []).find((t) => t.id === transferId);
  if (!transfer) return { ok: false, error: 'Transfer not found.' };
  if (transfer.status === 'Completed' || transfer.status === 'Cancelled') {
    return { ok: false, error: `Transfer ${transferId} is already ${transfer.status}.` };
  }

  const now = new Date().toISOString();

  if (nextStatus === 'Completed') {
    const moved = applyAtomicInventoryTransfer(state, {
      batchId: transfer.batchId,
      destinationFacilityId: transfer.destinationFacilityId,
      medicineId: transfer.medicineId,
      quantity: transfer.quantity,
    });
    if (!moved.ok) return moved;

    const facMap = new Map(state.facilities.map((f) => [f.id, f.code]));
    const srcCode = facMap.get(transfer.sourceFacilityId) || transfer.sourceFacilityId;
    const dstCode = facMap.get(transfer.destinationFacilityId) || transfer.destinationFacilityId;

    const nextState = {
      ...state,
      inventory: moved.updatedInventory,
      transfers: state.transfers.map((t) =>
        t.id === transferId
          ? {
              ...t,
              status: 'Completed',
              updatedAt: now,
              completedAt: now,
              rescuedExpiryUnits: moved.rescuedExpiryUnits,
              rescuedExpiryValue: moved.rescuedExpiryValue,
            }
          : t
      ),
      transactions: [
        {
          id: generateId('TXN'),
          timestamp: now,
          type: 'Transfer In',
          facilityId: transfer.destinationFacilityId,
          medicineId: transfer.medicineId,
          medicineName: transfer.medicineName,
          batchNumber: transfer.batchNumber,
          delta: transfer.quantity,
          resultingQty: moved.resultingDestBatchQty,
          unit: transfer.unit,
          actor,
          note: `Completed redistribution ${transfer.id} received from ${srcCode}`,
        },
        {
          id: generateId('TXN'),
          timestamp: now,
          type: 'Transfer Out',
          facilityId: transfer.sourceFacilityId,
          medicineId: transfer.medicineId,
          medicineName: transfer.medicineName,
          batchNumber: transfer.batchNumber,
          delta: -transfer.quantity,
          resultingQty: moved.newSourceQty,
          unit: transfer.unit,
          actor,
          note: `Completed redistribution ${transfer.id} dispatched to ${dstCode}`,
        },
        ...(state.transactions || []),
      ],
      auditLogs: appendAudit(
        state.auditLogs,
        {
          actor,
          role,
          category: 'Redistribution',
          action: 'Transfer Completed',
          details: `Completed ${transfer.id}: transferred ${transfer.quantity} ${transfer.unit} of ${transfer.medicineName} (${transfer.batchNumber}) from ${srcCode} to ${dstCode}.`,
        },
        now
      ),
    };

    return { ok: true, state: nextState, srcCode, dstCode };
  }

  const nextState = {
    ...state,
    transfers: state.transfers.map((t) =>
      t.id === transferId ? { ...t, status: nextStatus, updatedAt: now } : t
    ),
    auditLogs: appendAudit(
      state.auditLogs,
      {
        actor,
        role,
        category: 'Redistribution',
        action: `Transfer ${nextStatus}`,
        details: `Updated transfer ${transferId} (${transfer.medicineName}, ${transfer.quantity} ${transfer.unit}) to ${nextStatus}.`,
      },
      now
    ),
  };

  return { ok: true, state: nextState };
}

/**
 * Advance a purchase order; marking Received automatically creates a fresh non-expired batch in inventory.
 */
export function applyProcurementStatusChange(state, { orderId, nextStatus, actor, role }) {
  const order = (state.procurementOrders || []).find((o) => o.id === orderId);
  if (!order) return { ok: false, error: 'Purchase order not found.' };
  const now = new Date().toISOString();

  if (nextStatus === 'Received') {
    const refBatch =
      state.inventory.find((b) => b.facilityId === order.facilityId && b.medicineId === order.medicineId) ||
      state.inventory.find((b) => b.medicineId === order.medicineId);

    const newBatchNumber = `${order.medicineId.replace(/[^A-Z0-9]/g, '')}-PO${order.id.slice(-4)}`;
    const receivedBatch = {
      id: generateId('INV'),
      medicineId: order.medicineId,
      medicineName: order.medicineName,
      category: refBatch?.category || 'Emergency & Critical Care',
      manufacturer: refBatch?.manufacturer || 'Certified Supplier',
      batchNumber: newBatchNumber,
      quantity: order.quantity,
      minThreshold: refBatch?.minThreshold || 20,
      unit: order.unit,
      manufacturingDate: addDaysISO(getTodayISO(), -14),
      expiryDate: addDaysISO(getTodayISO(), 300),
      facilityId: order.facilityId,
      supplier: order.supplier,
      avgDailyConsumption: refBatch?.avgDailyConsumption || 2.5,
      leadTimeDays: refBatch?.leadTimeDays || 5,
      unitCost: order.unitCost,
      coldChainRequired: Boolean(refBatch?.coldChainRequired),
      trendFactor: 1.0,
    };

    const nextState = {
      ...state,
      inventory: [receivedBatch, ...state.inventory],
      procurementOrders: state.procurementOrders.map((o) =>
        o.id === orderId ? { ...o, status: 'Received', updatedAt: now } : o
      ),
      transactions: [
        {
          id: generateId('TXN'),
          timestamp: now,
          type: 'Procurement Received',
          facilityId: order.facilityId,
          medicineId: order.medicineId,
          medicineName: order.medicineName,
          batchNumber: newBatchNumber,
          delta: order.quantity,
          resultingQty: order.quantity,
          unit: order.unit,
          actor,
          note: `Received supplier order ${order.id} from ${order.supplier}`,
        },
        ...(state.transactions || []),
      ],
      auditLogs: appendAudit(
        state.auditLogs,
        {
          actor,
          role,
          category: 'Procurement',
          action: 'PO Received',
          details: `Received ${order.id}: added ${order.quantity} ${order.unit} of ${order.medicineName} (Batch ${newBatchNumber}) to inventory.`,
        },
        now
      ),
    };

    return { ok: true, state: nextState, order, receivedBatch };
  }

  const nextState = {
    ...state,
    procurementOrders: state.procurementOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: nextStatus,
            approvedBy: nextStatus === 'Approved' ? actor : o.approvedBy,
            updatedAt: now,
          }
        : o
    ),
    auditLogs: appendAudit(
      state.auditLogs,
      {
        actor,
        role,
        category: 'Procurement',
        action: `PO ${nextStatus}`,
        details: `Updated purchase order ${orderId} (${order.medicineName}) status to ${nextStatus}.`,
      },
      now
    ),
  };

  return { ok: true, state: nextState, order };
}
