import { addDaysISO, daysBetween, getTodayISO } from '../utils/format.js';

/**
 * MedMesh Local Explainable Supply-Chain Intelligence Engine
 * ----------------------------------------------------------
 * Pure, deterministic statistical & rule-based calculations over live application state.
 * Note: Uses transparent moving-average demand forecasting, FEFO expiry scoring, and
 * constraint-checked redistribution optimization (no external APIs or opaque ML models).
 */

export function getRouteInfo(transportMatrix, facA, facB) {
  if (!facA || !facB || facA === facB) {
    return { hours: 0, distanceKm: 0, coldChain: true, cost: 0 };
  }
  const key1 = `${facA}:${facB}`;
  const key2 = `${facB}:${facA}`;
  if (transportMatrix[key1]) return transportMatrix[key1];
  if (transportMatrix[key2]) return transportMatrix[key2];
  // Default fallback for newly added user facilities
  return { hours: 6.0, distanceKm: 50, coldChain: true, cost: 2800 };
}

export function getBatchExpiryStatus(batch, today = getTodayISO()) {
  const daysUntilExpiry = daysBetween(today, batch.expiryDate);
  if (daysUntilExpiry < 0) {
    return { status: 'Expired', bucket: 'expired', daysUntilExpiry, severity: 'critical' };
  }
  if (daysUntilExpiry <= 7) {
    return { status: 'Expiring ≤7d', bucket: '7d', daysUntilExpiry, severity: 'critical' };
  }
  if (daysUntilExpiry <= 15) {
    return { status: 'Expiring ≤15d', bucket: '15d', daysUntilExpiry, severity: 'high' };
  }
  if (daysUntilExpiry <= 30) {
    return { status: 'Expiring ≤30d', bucket: '30d', daysUntilExpiry, severity: 'warning' };
  }
  if (daysUntilExpiry <= 60) {
    return { status: 'Expiring ≤60d', bucket: '60d', daysUntilExpiry, severity: 'info' };
  }
  return { status: 'Valid', bucket: 'healthy', daysUntilExpiry, severity: 'healthy' };
}

export function getBatchStockStatus(batch, today = getTodayISO(), facilityUsableTotal = null) {
  const exp = getBatchExpiryStatus(batch, today);
  if (exp.status === 'Expired') return 'Expired';
  if (batch.quantity <= 0) return 'Depleted';
  const effectiveQty = facilityUsableTotal !== null ? facilityUsableTotal : batch.quantity;
  const daysRemaining = batch.avgDailyConsumption > 0 ? effectiveQty / batch.avgDailyConsumption : 999;
  if (effectiveQty <= batch.minThreshold * 0.45 || daysRemaining <= 3) return 'Critical';
  if (effectiveQty < batch.minThreshold || daysRemaining <= 7) return 'Low Stock';
  return 'Healthy';
}

export const DEFAULT_SIMULATION = {
  name: 'Baseline (Live)',
  demandMultiplier: 1.0,
  supplierDelayDays: 0,
  targetFacilityId: 'all',
  categoryFilter: 'all',
};

/**
 * Compute comprehensive analytics across the entire platform from a single source of truth.
 * Supports optional What-If stress simulation (demand multiplier + supplier lead-time delay).
 */
export function computeIntelligence(state, simulationInput = null) {
  const simulation = { ...DEFAULT_SIMULATION, ...(simulationInput || {}) };
  const demandMultiplierRaw = Math.max(0.5, Math.min(5.0, Number(simulation.demandMultiplier) || 1.0));
  const supplierDelayDays = Math.max(0, Math.min(30, Math.round(Number(simulation.supplierDelayDays) || 0)));
  const isSimulated = demandMultiplierRaw !== 1.0 || supplierDelayDays !== 0;

  const today = getTodayISO();
  const settings = state.settings || {};
  const safetyDays = Number(settings.safetyStockDays) || 10;
  const criticalDays = Number(settings.criticalStockoutDays) || 3;
  const highDays = Number(settings.highStockoutDays) || 7;
  const elevatedDays = Number(settings.elevatedStockoutDays) || 14;
  const minPostTransitShelfDays = Number(settings.minPostTransitShelfLifeDays) || 10;

  const activeFacilities = state.facilities.filter((f) => f.status === 'Active');
  const facilityMap = new Map(state.facilities.map((f) => [f.id, f]));
  const activeFacilityIds = new Set(activeFacilities.map((f) => f.id));

  // Pre-index historical consumption by facilityId::medicineId
  const historyByPair = new Map();
  (state.consumptionHistory || []).forEach((row) => {
    const key = `${row.facilityId}::${row.medicineId}`;
    if (!historyByPair.has(key)) historyByPair.set(key, []);
    historyByPair.get(key).push(row);
  });

  // Pre-index incoming stock (approved/ordered POs + active/in-transit incoming transfers)
  const incomingByPair = new Map();
  const addIncoming = (facilityId, medicineId, qty, sourceLabel) => {
    const key = `${facilityId}::${medicineId}`;
    const existing = incomingByPair.get(key) || { total: 0, poQty: 0, transferQty: 0, details: [] };
    existing.total += qty;
    if (sourceLabel === 'PO') existing.poQty += qty;
    else existing.transferQty += qty;
    existing.details.push({ source: sourceLabel, qty });
    incomingByPair.set(key, existing);
  };

  (state.procurementOrders || []).forEach((po) => {
    if (po.status === 'Approved' || po.status === 'Ordered') {
      addIncoming(po.facilityId, po.medicineId, Number(po.quantity) || 0, 'PO');
    }
  });

  // Track reserved outgoing transfer quantities (Pending Dispatch / In Transit) so we don't double-promise stock
  const reservedByBatch = new Map();
  (state.transfers || []).forEach((trf) => {
    if (trf.status === 'Pending Dispatch' || trf.status === 'In Transit') {
      addIncoming(trf.destinationFacilityId, trf.medicineId, Number(trf.quantity) || 0, 'Transfer');
      if (trf.batchId) {
        reservedByBatch.set(trf.batchId, (reservedByBatch.get(trf.batchId) || 0) + (Number(trf.quantity) || 0));
      }
    }
  });

  // Pre-compute facility-medicine total usable stock so multi-batch facilities show accurate stock status
  const facilityMedicineUsable = new Map();
  state.inventory.forEach((batch) => {
    const exp = getBatchExpiryStatus(batch, today);
    if (exp.status !== 'Expired' && batch.quantity > 0) {
      const k = `${batch.facilityId}::${batch.medicineId}`;
      facilityMedicineUsable.set(k, (facilityMedicineUsable.get(k) || 0) + batch.quantity);
    }
  });

  // Enrich every batch
  const enrichedBatches = state.inventory.map((batch) => {
    const exp = getBatchExpiryStatus(batch, today);
    const reservedQty = reservedByBatch.get(batch.id) || 0;
    const freeQty = Math.max(0, batch.quantity - reservedQty);
    const facility = facilityMap.get(batch.facilityId);
    const pairUsable = facilityMedicineUsable.get(`${batch.facilityId}::${batch.medicineId}`) || 0;
    const stockStatus = getBatchStockStatus(batch, today, pairUsable);
    return {
      ...batch,
      facilityName: facility ? facility.shortName : batch.facilityId,
      facilityCode: facility ? facility.code : batch.facilityId,
      facilityActive: activeFacilityIds.has(batch.facilityId),
      daysUntilExpiry: exp.daysUntilExpiry,
      expiryStatus: exp.status,
      expiryBucket: exp.bucket,
      expirySeverity: exp.severity,
      isExpired: exp.status === 'Expired',
      stockStatus,
      reservedQty,
      freeQty,
      inventoryValue: Number((batch.quantity * (batch.unitCost || 10)).toFixed(2)),
    };
  });

  // =========================================================================
  // 1. AGGREGATE FACILITY-MEDICINE POSITIONS & STOCKOUT FORECASTING
  // =========================================================================
  const pairGroups = new Map();
  enrichedBatches.forEach((b) => {
    if (!b.facilityActive) return;
    const key = `${b.facilityId}::${b.medicineId}`;
    if (!pairGroups.has(key)) {
      pairGroups.set(key, {
        key,
        facilityId: b.facilityId,
        facilityName: b.facilityName,
        facilityCode: b.facilityCode,
        medicineId: b.medicineId,
        medicineName: b.medicineName,
        category: b.category,
        manufacturer: b.manufacturer,
        supplier: b.supplier,
        unit: b.unit,
        unitCost: b.unitCost || 10,
        coldChainRequired: Boolean(b.coldChainRequired),
        minThreshold: b.minThreshold,
        leadTimeDays: b.leadTimeDays || 5,
        baseAvgDailyConsumption: b.avgDailyConsumption || 0,
        batches: [],
        usableQuantity: 0,
        expiredQuantity: 0,
        totalQuantity: 0,
        freeUsableQuantity: 0,
      });
    }
    const g = pairGroups.get(key);
    g.batches.push(b);
    g.totalQuantity += b.quantity;
    if (b.isExpired) {
      g.expiredQuantity += b.quantity;
    } else {
      g.usableQuantity += b.quantity;
      g.freeUsableQuantity += b.freeQty;
    }
    g.minThreshold = Math.max(g.minThreshold, b.minThreshold);
    g.baseAvgDailyConsumption = Math.max(g.baseAvgDailyConsumption, b.avgDailyConsumption || 0);
  });

  const stockoutPositions = Array.from(pairGroups.values()).map((pos) => {
    const hist = (historyByPair.get(pos.key) || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    let avg30 = pos.baseAvgDailyConsumption;
    let avg7 = pos.baseAvgDailyConsumption;
    let demandTrendPct = 0;

    if (hist.length >= 7) {
      const sumAll = hist.reduce((s, r) => s + r.units, 0);
      avg30 = sumAll / hist.length;
      const last7 = hist.slice(-7);
      avg7 = last7.reduce((s, r) => s + r.units, 0) / last7.length;
      demandTrendPct = avg30 > 0 ? ((avg7 - avg30) / avg30) * 100 : 0;
    }

    // Apply What-If simulation demand multiplier selectively by facility & category
    const simAppliesFacility =
      simulation.targetFacilityId === 'all' || simulation.targetFacilityId === pos.facilityId;
    const simAppliesCategory =
      simulation.categoryFilter === 'all' || simulation.categoryFilter === pos.category;
    const activeMultiplier = simAppliesFacility && simAppliesCategory ? demandMultiplierRaw : 1.0;

    const effectiveLeadTimeDays = pos.leadTimeDays + supplierDelayDays;

    // Forecast daily burn rate: weighted blend (60% recent 7d + 40% 30d/base) to capture accelerating demand
    const baseEffectiveDaily =
      hist.length >= 7 ? avg7 * 0.6 + avg30 * 0.4 : pos.baseAvgDailyConsumption;
    const effectiveDailyConsumption = Number((baseEffectiveDaily * activeMultiplier).toFixed(2));
    const simAvg7 = Number((avg7 * activeMultiplier).toFixed(2));
    const simAvg30 = Number((avg30 * activeMultiplier).toFixed(2));

    const incoming = incomingByPair.get(pos.key) || { total: 0, poQty: 0, transferQty: 0, details: [] };
    const daysRemaining =
      effectiveDailyConsumption > 0 ? pos.usableQuantity / effectiveDailyConsumption : 999;
    const effectiveDaysWithIncoming =
      effectiveDailyConsumption > 0
        ? (pos.usableQuantity + incoming.total) / effectiveDailyConsumption
        : 999;

    const estimatedStockoutDate =
      daysRemaining < 365 ? addDaysISO(today, Math.floor(daysRemaining)) : null;

    // Classification
    let riskLevel = 'Healthy';
    let urgencyScore = 10;
    if (pos.usableQuantity <= 0 || daysRemaining <= criticalDays) {
      riskLevel = 'Critical';
      urgencyScore = 95;
    } else if (daysRemaining <= highDays || pos.usableQuantity < pos.minThreshold * 0.65) {
      riskLevel = 'High';
      urgencyScore = 76;
    } else if (
      daysRemaining <= elevatedDays ||
      daysRemaining <= effectiveLeadTimeDays + 3 ||
      pos.usableQuantity < pos.minThreshold
    ) {
      riskLevel = 'Elevated';
      urgencyScore = 52;
    }

    // Target stock = (effectiveLeadTime + safetyDays + 7-day cycle) * daily consumption, at least 1.6x minThreshold
    const targetStock = Math.ceil(
      Math.max(pos.minThreshold * 1.6, effectiveDailyConsumption * (effectiveLeadTimeDays + safetyDays + 7))
    );
    const shortfall = Math.max(0, targetStock - (pos.usableQuantity + incoming.total));
    const suggestedReorderQty = riskLevel === 'Healthy' && shortfall < pos.minThreshold * 0.3 ? 0 : shortfall;

    // Safety stock floor & 21-day depletion projection curve for Recharts forecast charts
    const safetyStockUnits = Math.ceil(Math.max(pos.minThreshold, effectiveDailyConsumption * safetyDays));
    const depletionSeries = Array.from({ length: 22 }, (_, dayIndex) => ({
      day: dayIndex === 0 ? 'Today' : `D+${dayIndex}`,
      dayIndex,
      projectedStock: Math.max(0, Number((pos.usableQuantity - effectiveDailyConsumption * dayIndex).toFixed(1))),
      safetyThreshold: safetyStockUnits,
    }));

    // Surplus determination (usable stock comfortably above threshold + 16-day reserve)
    const reserveRequired = Math.ceil(Math.max(pos.minThreshold, effectiveDailyConsumption * (safetyDays + 6)));
    const surplusQuantity = Math.max(0, pos.freeUsableQuantity - reserveRequired);

    const trendLabel =
      demandTrendPct > 6
        ? `Rising (+${demandTrendPct.toFixed(1)}% vs 30d avg)`
        : demandTrendPct < -6
          ? `Declining (${demandTrendPct.toFixed(1)}% vs 30d avg)`
          : 'Stable';

    const explanationParts = [
      `Usable on-hand stock is ${pos.usableQuantity} ${pos.unit} (min threshold: ${pos.minThreshold} ${pos.unit}).`,
      `Weighted daily burn rate is ${effectiveDailyConsumption} ${pos.unit}/day (7-day avg ${simAvg7.toFixed(1)}, 30-day avg ${simAvg30.toFixed(1)}; demand ${trendLabel.toLowerCase()}${activeMultiplier > 1 ? `, stressed ${activeMultiplier.toFixed(1)}x by active simulation` : ''}).`,
      daysRemaining < 365
        ? `At current velocity, stock will deplete in ${daysRemaining.toFixed(1)} days (est. ${estimatedStockoutDate}).`
        : 'Current stock covers long-term demand.',
      `Supplier lead time is ${effectiveLeadTimeDays} days${supplierDelayDays > 0 ? ` (base ${pos.leadTimeDays}d + ${supplierDelayDays}d simulated delay)` : ''}${incoming.total > 0 ? ` with ${incoming.total} ${pos.unit} already incoming` : ' with no incoming replenishment orders'}.`,
    ];
    if (pos.expiredQuantity > 0) {
      explanationParts.push(
        `${pos.expiredQuantity} ${pos.unit} are excluded from usable inventory because they are already expired.`
      );
    }

    const aiExplanation = {
      rootCause:
        riskLevel === 'Critical' || riskLevel === 'High'
          ? `${pos.facilityCode} holds ${pos.usableQuantity} ${pos.unit} depleting at ${effectiveDailyConsumption} ${pos.unit}/day${activeMultiplier > 1 ? ` (${activeMultiplier.toFixed(1)}x simulated surge)` : ''}, leaving ${Number(daysRemaining.toFixed(1))} days vs. ${effectiveLeadTimeDays}-day supplier lead time.`
          : `Usable stock (${pos.usableQuantity} ${pos.unit}) covers ${daysRemaining < 365 ? `${daysRemaining.toFixed(1)} days` : 'long-term demand'} against a ${safetyDays}-day safety buffer (${safetyStockUnits} ${pos.unit}).`,
      affectedFacilities: [pos.facilityName],
      riskImpact:
        riskLevel === 'Critical'
          ? `Imminent stockout in ${daysRemaining.toFixed(1)} days (est. ${estimatedStockoutDate}) — critical risk to ${pos.category.toLowerCase()} patient care.`
          : riskLevel === 'High'
            ? `Stock drops below safety floor within ${daysRemaining.toFixed(1)} days without proactive rebalancing.`
            : riskLevel === 'Elevated'
              ? `Approaching ${effectiveLeadTimeDays}-day supplier reorder window; schedule replenishment soon.`
              : 'No immediate clinical disruption risk detected.',
      recommendedAction:
        riskLevel === 'Critical' || riskLevel === 'High'
          ? `Check Smart Redistribution for surplus transfers first; if no network surplus exists, issue a purchase order for ${suggestedReorderQty} ${pos.unit} (${effectiveLeadTimeDays}d lead time).`
          : 'Maintain standard monitoring and automated FEFO batch rotation.',
    };

    return {
      ...pos,
      leadTimeDays: effectiveLeadTimeDays,
      baseLeadTimeDays: pos.leadTimeDays,
      avg7: simAvg7,
      avg30: simAvg30,
      demandTrendPct: Number(demandTrendPct.toFixed(1)),
      trendLabel,
      effectiveDailyConsumption,
      activeMultiplier,
      incomingQty: incoming.total,
      incomingPoQty: incoming.poQty,
      incomingTransferQty: incoming.transferQty,
      daysRemaining: Number(daysRemaining.toFixed(1)),
      effectiveDaysWithIncoming: Number(effectiveDaysWithIncoming.toFixed(1)),
      estimatedStockoutDate,
      riskLevel,
      urgencyScore,
      targetStock,
      safetyStockUnits,
      depletionSeries,
      suggestedReorderQty,
      reserveRequired,
      surplusQuantity,
      isShortageRisk: riskLevel === 'Critical' || riskLevel === 'High' || riskLevel === 'Elevated',
      explanation: explanationParts.join(' '),
      aiExplanation,
      history: hist,
    };
  });

  stockoutPositions.sort((a, b) => a.daysRemaining - b.daysRemaining);

  // =========================================================================
  // 2. EXPIRY INTELLIGENCE
  // =========================================================================
  const expiryBuckets = {
    expired: [],
    within7: [],
    within15: [],
    within30: [],
    within60: [],
  };

  enrichedBatches.forEach((b) => {
    if (!b.facilityActive || b.quantity <= 0) return;
    if (b.daysUntilExpiry < 0) expiryBuckets.expired.push(b);
    else if (b.daysUntilExpiry <= 7) expiryBuckets.within7.push(b);
    else if (b.daysUntilExpiry <= 15) expiryBuckets.within15.push(b);
    else if (b.daysUntilExpiry <= 30) expiryBuckets.within30.push(b);
    else if (b.daysUntilExpiry <= 60) expiryBuckets.within60.push(b);
  });

  // Estimate avoidable wastage per expiring batch (qty exceeding what local facility can consume before expiry)
  const atRiskExpiryBatches = [
    ...expiryBuckets.expired,
    ...expiryBuckets.within7,
    ...expiryBuckets.within15,
    ...expiryBuckets.within30,
    ...expiryBuckets.within60,
  ].map((b) => {
    const pos = stockoutPositions.find((p) => p.facilityId === b.facilityId && p.medicineId === b.medicineId);
    const localDaily = pos ? pos.effectiveDailyConsumption : b.avgDailyConsumption || 1;
    const consumableBeforeExpiry = b.isExpired ? 0 : Math.floor(Math.max(0, b.daysUntilExpiry) * localDaily);
    const projectedWastageUnits = b.isExpired ? b.quantity : Math.max(0, b.quantity - consumableBeforeExpiry);
    const projectedWastageCost = Number((projectedWastageUnits * (b.unitCost || 10)).toFixed(2));
    return {
      ...b,
      localDailyConsumption: localDaily,
      consumableBeforeExpiry,
      projectedWastageUnits,
      projectedWastageCost,
      transferEligible: !b.isExpired && b.daysUntilExpiry >= minPostTransitShelfDays + 2 && b.freeQty > 0,
    };
  });

  const totalExpiryRiskUnits = atRiskExpiryBatches
    .filter((b) => !b.isExpired && b.daysUntilExpiry <= 30)
    .reduce((sum, b) => sum + b.quantity, 0);
  const totalExpiredUnits = expiryBuckets.expired.reduce((sum, b) => sum + b.quantity, 0);
  const totalProjectedWastageCost = atRiskExpiryBatches.reduce((sum, b) => sum + b.projectedWastageCost, 0);

  // =========================================================================
  // 3. SMART RESOURCE REDISTRIBUTION ENGINE
  // =========================================================================
  const rejectedKeys = new Set((state.rejectedProposals || []).map((r) => r.proposalKey));
  const activeTransferKeys = new Set(
    (state.transfers || [])
      .filter((t) => t.status === 'Pending Dispatch' || t.status === 'In Transit')
      .map((t) => `${t.sourceFacilityId}->${t.destinationFacilityId}::${t.medicineId}`)
  );

  // Group positions by medicineId
  const positionsByMedicine = new Map();
  stockoutPositions.forEach((p) => {
    if (!positionsByMedicine.has(p.medicineId)) positionsByMedicine.set(p.medicineId, []);
    positionsByMedicine.get(p.medicineId).push(p);
  });

  const redistributionProposals = [];
  const blockedRedistributions = [];

  positionsByMedicine.forEach((positions) => {
    // Recipients: facilities at shortage risk (accounting for already-incoming transfers)
    const recipients = positions
      .filter((p) => p.effectiveDaysWithIncoming <= elevatedDays || p.usableQuantity + p.incomingQty < p.minThreshold)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    // Potential donors: facilities with transferable surplus
    const donors = positions
      .filter((p) => p.surplusQuantity >= 5)
      .sort((a, b) => b.surplusQuantity - a.surplusQuantity);

    if (recipients.length === 0 || donors.length === 0) return;

    // Clone remaining donor surplus so multiple recipients don't over-allocate one donor
    const donorSurplusRemaining = new Map(donors.map((d) => [d.facilityId, d.surplusQuantity]));
    const batchFreeRemaining = new Map();
    donors.forEach((d) => {
      d.batches.forEach((b) => {
        if (!b.isExpired && b.freeQty > 0) batchFreeRemaining.set(b.id, b.freeQty);
      });
    });

    recipients.forEach((recipient) => {
      const recipientNeed = Math.max(
        Math.ceil(recipient.minThreshold - (recipient.usableQuantity + recipient.incomingQty)),
        Math.ceil(recipient.effectiveDailyConsumption * (safetyDays + 4) - (recipient.usableQuantity + recipient.incomingQty))
      );
      if (recipientNeed <= 0) return;

      // Rank donors by: (1) FEFO near-expiry rescue priority, (2) transit time, (3) surplus size
      const candidateDonors = donors
        .filter((d) => d.facilityId !== recipient.facilityId && (donorSurplusRemaining.get(d.facilityId) || 0) >= 5)
        .map((donor) => {
          const route = getRouteInfo(state.transportMatrix, donor.facilityId, recipient.facilityId);
          const transitDays = Math.max(0.25, route.hours / 24);

          // Cold chain constraint check
          const destFacility = facilityMap.get(recipient.facilityId);
          const coldChainBlocked =
            recipient.coldChainRequired && (!route.coldChain || (destFacility && !destFacility.coldChainCapable));

          // Select best eligible non-expired batch (FEFO: earliest valid expiry that still survives transit + buffer)
          const validBatches = donor.batches
            .filter((b) => {
              if (b.isExpired) return false; // NEVER distribute expired medicine
              const free = batchFreeRemaining.get(b.id) || 0;
              if (free <= 0) return false;
              const postTransitShelfLife = b.daysUntilExpiry - transitDays;
              return postTransitShelfLife >= minPostTransitShelfDays;
            })
            .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

          // Track batches skipped purely for expiry/transit reasons for transparency
          const skippedShortShelf = donor.batches.filter(
            (b) => !b.isExpired && (batchFreeRemaining.get(b.id) || 0) > 0 && b.daysUntilExpiry - transitDays < minPostTransitShelfDays
          );

          return {
            donor,
            route,
            transitDays,
            coldChainBlocked,
            bestBatch: validBatches[0] || null,
            skippedShortShelf,
          };
        })
        .sort((a, b) => {
          // Prioritize rescuing near-expiry batches (<= 45d) first, then shortest transit time
          const aNearExp = a.bestBatch && a.bestBatch.daysUntilExpiry <= 45 ? 1 : 0;
          const bNearExp = b.bestBatch && b.bestBatch.daysUntilExpiry <= 45 ? 1 : 0;
          if (aNearExp !== bNearExp) return bNearExp - aNearExp;
          return a.route.hours - b.route.hours;
        });

      let remainingNeed = recipientNeed;

      candidateDonors.forEach((cand) => {
        if (remainingNeed <= 0) return;

        if (cand.coldChainBlocked) {
          blockedRedistributions.push({
            medicineName: recipient.medicineName,
            sourceFacilityName: cand.donor.facilityName,
            destinationFacilityName: recipient.facilityName,
            reason: 'Cold-chain transport or destination refrigeration unavailable on this route.',
          });
          return;
        }

        if (!cand.bestBatch) {
          if (cand.skippedShortShelf.length > 0) {
            blockedRedistributions.push({
              medicineName: recipient.medicineName,
              sourceFacilityName: cand.donor.facilityName,
              destinationFacilityName: recipient.facilityName,
              reason: `Batch ${cand.skippedShortShelf[0].batchNumber} expires in ${cand.skippedShortShelf[0].daysUntilExpiry}d, below minimum ${minPostTransitShelfDays}d post-transit usable shelf life.`,
            });
          }
          return;
        }

        const routePairKey = `${cand.donor.facilityId}->${recipient.facilityId}::${recipient.medicineId}`;
        if (activeTransferKeys.has(routePairKey)) return;

        const batch = cand.bestBatch;
        const donorAvailSurplus = donorSurplusRemaining.get(cand.donor.facilityId) || 0;
        const batchAvail = batchFreeRemaining.get(batch.id) || 0;

        // Also cap transfer quantity so the recipient can realistically consume the batch before it expires!
        const usableWindowAtDest = Math.max(1, batch.daysUntilExpiry - Math.ceil(cand.transitDays) - 2);
        const maxConsumableAtDest = Math.max(
          5,
          Math.floor(usableWindowAtDest * Math.max(1, recipient.effectiveDailyConsumption))
        );

        const recommendedQty = Math.min(remainingNeed, donorAvailSurplus, batchAvail, maxConsumableAtDest);
        if (recommendedQty < 3) return;

        const proposalKey = `${cand.donor.facilityId}->${recipient.facilityId}::${recipient.medicineId}::${batch.batchNumber}`;
        const isRejected = rejectedKeys.has(proposalKey);

        const postTransferDestQty = recipient.usableQuantity + recipient.incomingQty + recommendedQty;
        const runwayAddedDays =
          recipient.effectiveDailyConsumption > 0
            ? Number((recommendedQty / recipient.effectiveDailyConsumption).toFixed(1))
            : 0;
        const newDestDaysRemaining =
          recipient.effectiveDailyConsumption > 0
            ? Number((postTransferDestQty / recipient.effectiveDailyConsumption).toFixed(1))
            : 999;

        const preventsExpiryWastage = batch.daysUntilExpiry <= 45;
        const estimatedWastageSaved = preventsExpiryWastage
          ? Number((recommendedQty * (batch.unitCost || 10)).toFixed(0))
          : 0;

        const priority =
          recipient.riskLevel === 'Critical'
            ? 'Critical'
            : recipient.riskLevel === 'High' || preventsExpiryWastage
              ? 'High'
              : 'Medium';

        const rationale = [
          `${recipient.facilityCode} has only ${recipient.usableQuantity} ${recipient.unit} remaining (${recipient.daysRemaining} days at ${recipient.effectiveDailyConsumption}/day), triggering a ${recipient.riskLevel.toLowerCase()} stockout risk.`,
          `${cand.donor.facilityCode} holds ${cand.donor.usableQuantity} ${recipient.unit} (${donorAvailSurplus} surplus above its ${cand.donor.reserveRequired}-unit safety reserve).`,
          preventsExpiryWastage
            ? `FEFO engine selected Batch ${batch.batchNumber} expiring in ${batch.daysUntilExpiry} days — transferring ${recommendedQty} ${recipient.unit} (${cand.route.hours}h transit) ensures full consumption before expiry and avoids ~₹${estimatedWastageSaved.toLocaleString('en-IN')} in wastage.`
            : `Selected Batch ${batch.batchNumber} (${batch.daysUntilExpiry}d shelf life, ${cand.route.hours}h transit) safely exceeds the ${minPostTransitShelfDays}-day post-transit shelf-life threshold.`,
        ].join(' ');

        const expectedImpact = `Eliminates immediate ${recipient.facilityCode} shortage (+${runwayAddedDays} days runway → ${newDestDaysRemaining} days total)${
          preventsExpiryWastage ? ` & rescues ${recommendedQty} near-expiry ${recipient.unit} (~₹${estimatedWastageSaved.toLocaleString('en-IN')} saved)` : ''
        }.`;

        const donorDaysAfter =
          cand.donor.effectiveDailyConsumption > 0
            ? Number(
                (Math.max(0, cand.donor.usableQuantity - recommendedQty) / cand.donor.effectiveDailyConsumption).toFixed(1)
              )
            : 999;

        const aiExplanation = {
          rootCause: `${recipient.facilityCode} holds ${recipient.usableQuantity} ${recipient.unit} (${recipient.daysRemaining}d left at ${recipient.effectiveDailyConsumption}/day) while ${cand.donor.facilityCode} holds ${cand.donor.usableQuantity} ${recipient.unit} (+${donorAvailSurplus} transferable surplus above safety reserve).`,
          affectedFacilities: [cand.donor.facilityName, recipient.facilityName],
          riskImpact: expectedImpact,
          recommendedAction: `Dispatch ${recommendedQty} ${recipient.unit} of Batch ${batch.batchNumber} (${batch.daysUntilExpiry}d shelf life) from ${cand.donor.facilityCode} → ${recipient.facilityCode} (${cand.route.hours}h transit, ${cand.route.distanceKm} km${recipient.coldChainRequired ? ', validated 2–8°C cold-chain' : ''}).`,
        };

        if (!isRejected) {
          redistributionProposals.push({
            id: `PROP-${cand.donor.facilityId}-${recipient.facilityId}-${recipient.medicineId}-${batch.id}`,
            proposalKey,
            medicineId: recipient.medicineId,
            medicineName: recipient.medicineName,
            category: recipient.category,
            unit: recipient.unit,
            unitCost: batch.unitCost || 10,
            sourceFacilityId: cand.donor.facilityId,
            sourceFacilityName: cand.donor.facilityName,
            sourceFacilityCode: cand.donor.code || cand.donor.facilityCode,
            sourceAvailableStock: cand.donor.usableQuantity,
            sourceDailyConsumption: cand.donor.effectiveDailyConsumption,
            sourceReserveRequired: cand.donor.reserveRequired,
            sourceSurplusStock: donorAvailSurplus,
            donorDaysAfter,
            destinationFacilityId: recipient.facilityId,
            destinationFacilityName: recipient.facilityName,
            destinationFacilityCode: recipient.code || recipient.facilityCode,
            destinationCurrentStock: recipient.usableQuantity,
            destinationDaysRemaining: recipient.daysRemaining,
            destinationDailyConsumption: recipient.effectiveDailyConsumption,
            batchId: batch.id,
            batchNumber: batch.batchNumber,
            batchAvailableQty: batchAvail,
            batchExpiryDate: batch.expiryDate,
            batchDaysUntilExpiry: batch.daysUntilExpiry,
            recommendedQty,
            maxTransferableQty: Math.min(batchAvail, donorAvailSurplus),
            estimatedDeliveryHours: cand.route.hours,
            distanceKm: cand.route.distanceKm,
            estimatedTransportCost: cand.route.cost,
            shortageRiskAddressed: recipient.riskLevel,
            preventsExpiryWastage,
            estimatedWastageSaved,
            runwayAddedDays,
            newDestDaysRemaining,
            priority,
            rationale,
            expectedImpact,
            aiExplanation,
            coldChainRequired: recipient.coldChainRequired,
          });

          donorSurplusRemaining.set(cand.donor.facilityId, donorAvailSurplus - recommendedQty);
          batchFreeRemaining.set(batch.id, batchAvail - recommendedQty);
          remainingNeed -= recommendedQty;
        }
      });
    });
  });

  // Sort proposals: Critical first, then prevents expiry wastage, then lowest recipient days remaining
  const priorityWeight = { Critical: 3, High: 2, Medium: 1 };
  redistributionProposals.sort((a, b) => {
    if (priorityWeight[b.priority] !== priorityWeight[a.priority]) {
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    }
    if (a.preventsExpiryWastage !== b.preventsExpiryWastage) {
      return b.preventsExpiryWastage ? 1 : -1;
    }
    return a.destinationDaysRemaining - b.destinationDaysRemaining;
  });

  // =========================================================================
  // 4. INTELLIGENT PROCUREMENT PLANNING (Prioritizes Redistribution First!)
  // =========================================================================
  const proposedTransferQtyByDest = new Map();
  redistributionProposals.forEach((prop) => {
    const key = `${prop.destinationFacilityId}::${prop.medicineId}`;
    proposedTransferQtyByDest.set(key, (proposedTransferQtyByDest.get(key) || 0) + prop.recommendedQty);
  });

  const procurementRecommendations = stockoutPositions
    .filter((pos) => pos.isShortageRisk || pos.suggestedReorderQty > 0)
    .map((pos) => {
      const coveredByRedistribution = proposedTransferQtyByDest.get(pos.key) || 0;
      const netQtyAfterRedistribution = Math.max(0, pos.suggestedReorderQty - coveredByRedistribution);

      // Days remaining if proposed redistribution is executed
      const projectedRunwayWithRedist =
        pos.effectiveDailyConsumption > 0
          ? Number(
              ((pos.usableQuantity + pos.incomingQty + coveredByRedistribution) / pos.effectiveDailyConsumption).toFixed(1)
            )
          : 999;

      const fullyResolvedByRedistribution =
        coveredByRedistribution > 0 && projectedRunwayWithRedist >= Math.max(pos.leadTimeDays + 2, 8);

      const recommendedOrderQty = fullyResolvedByRedistribution ? 0 : netQtyAfterRedistribution;
      const daysUntilReorder = Math.max(0, Math.floor(pos.daysRemaining - pos.leadTimeDays));
      const recommendedReorderDate = addDaysISO(today, daysUntilReorder);

      let actionType = 'Purchase Required';
      let priority = 'Medium';
      let urgencyLevel = 'Standard';

      if (fullyResolvedByRedistribution) {
        actionType = 'Resolved by Redistribution';
        priority = 'Deferred';
        urgencyLevel = 'Low — Transfer Preferred';
      } else if (pos.riskLevel === 'Critical' || daysUntilReorder <= 0) {
        actionType = 'Urgent Purchase Required';
        priority = 'Critical';
        urgencyLevel = 'Immediate';
      } else if (pos.riskLevel === 'High' || daysUntilReorder <= 3) {
        actionType = 'Purchase Required';
        priority = 'High';
        urgencyLevel = 'This Week';
      }

      const estimatedCost = Number((recommendedOrderQty * pos.unitCost).toFixed(2));
      const avoidedSpend = Number((coveredByRedistribution * pos.unitCost).toFixed(2));

      const explanation = fullyResolvedByRedistribution
        ? `Do not issue a new purchase order yet: ${coveredByRedistribution} ${pos.unit} can be redistributed internally from a surplus facility, extending runway to ${projectedRunwayWithRedist} days and avoiding ~₹${avoidedSpend.toLocaleString('en-IN')} in procurement spend.`
        : coveredByRedistribution > 0
          ? `Internal redistribution covers ${coveredByRedistribution} ${pos.unit}, leaving a net gap of ${recommendedOrderQty} ${pos.unit}. Order by ${recommendedReorderDate} (${pos.leadTimeDays}d supplier lead time).`
          : `No network facility holds transferable surplus for ${pos.medicineName}. Immediate external procurement of ${recommendedOrderQty} ${pos.unit} from ${pos.supplier} (${pos.leadTimeDays}d lead time) is required to prevent stockout on ${pos.estimatedStockoutDate || 'near term'}.`;

      const aiExplanation = {
        rootCause: `${pos.facilityCode} has ${pos.usableQuantity} ${pos.unit} (${pos.daysRemaining}d runway at ${pos.effectiveDailyConsumption}/day) with a ${pos.leadTimeDays}-day lead time from ${pos.supplier}.`,
        affectedFacilities: [pos.facilityName],
        riskImpact: fullyResolvedByRedistribution
          ? `Internal transfer avoids ~₹${avoidedSpend.toLocaleString('en-IN')} in external spend and restores runway to ${projectedRunwayWithRedist} days.`
          : `Unmet gap of ${recommendedOrderQty} ${pos.unit} risks stockout around ${pos.estimatedStockoutDate || 'near term'} if not ordered by ${recommendedReorderDate}.`,
        recommendedAction: fullyResolvedByRedistribution
          ? `Approve internal redistribution (${coveredByRedistribution} ${pos.unit}) instead of issuing a new external PO.`
          : `Issue ${urgencyLevel} purchase order for ${recommendedOrderQty} ${pos.unit} (₹${estimatedCost.toLocaleString('en-IN')}) to ${pos.supplier} by ${recommendedReorderDate}.`,
      };

      return {
        id: `PROC-${pos.facilityId}-${pos.medicineId}`,
        facilityId: pos.facilityId,
        facilityName: pos.facilityName,
        facilityCode: pos.facilityCode,
        medicineId: pos.medicineId,
        medicineName: pos.medicineName,
        category: pos.category,
        supplier: pos.supplier,
        unit: pos.unit,
        unitCost: pos.unitCost,
        currentUsableQty: pos.usableQuantity,
        incomingQty: pos.incomingQty,
        dailyConsumption: pos.effectiveDailyConsumption,
        daysRemaining: pos.daysRemaining,
        leadTimeDays: pos.leadTimeDays,
        grossReorderQty: pos.suggestedReorderQty,
        coveredByRedistribution,
        recommendedOrderQty,
        recommendedReorderDate,
        estimatedCost,
        avoidedSpend,
        actionType,
        priority,
        urgencyLevel,
        fullyResolvedByRedistribution,
        explanation,
        aiExplanation,
      };
    })
    .filter((rec) => rec.recommendedOrderQty > 0 || rec.fullyResolvedByRedistribution)
    .sort((a, b) => {
      const order = { Critical: 4, High: 3, Medium: 2, Deferred: 1 };
      return (order[b.priority] || 0) - (order[a.priority] || 0) || a.daysRemaining - b.daysRemaining;
    });

  // =========================================================================
  // 5. FACILITY-WISE AGGREGATES & NETWORK SUMMARY METRICS
  // =========================================================================
  const facilitySummaries = state.facilities.map((fac) => {
    const facBatches = enrichedBatches.filter((b) => b.facilityId === fac.id);
    const facPositions = stockoutPositions.filter((p) => p.facilityId === fac.id);
    const usableUnits = facBatches.filter((b) => !b.isExpired).reduce((s, b) => s + b.quantity, 0);
    const expiredUnits = facBatches.filter((b) => b.isExpired).reduce((s, b) => s + b.quantity, 0);
    const criticalCount = facPositions.filter((p) => p.riskLevel === 'Critical').length;
    const highRiskCount = facPositions.filter((p) => p.riskLevel === 'High').length;
    const surplusCount = facPositions.filter((p) => p.surplusQuantity >= 5).length;
    const expiringSoonCount = facBatches.filter((b) => !b.isExpired && b.daysUntilExpiry <= 30 && b.quantity > 0).length;
    const totalValue = facBatches.filter((b) => !b.isExpired).reduce((s, b) => s + b.inventoryValue, 0);
    const avgDailyBurn = facPositions.reduce((s, p) => s + p.effectiveDailyConsumption, 0);

    return {
      ...fac,
      batchCount: facBatches.length,
      medicineCount: facPositions.length,
      usableUnits,
      expiredUnits,
      criticalCount,
      highRiskCount,
      shortageCount: criticalCount + highRiskCount,
      surplusCount,
      expiringSoonCount,
      totalValue: Number(totalValue.toFixed(0)),
      avgDailyBurn: Number(avgDailyBurn.toFixed(1)),
      healthScore: Math.max(
        35,
        Math.min(100, Math.round(100 - criticalCount * 16 - highRiskCount * 9 - expiringSoonCount * 5 - (expiredUnits > 0 ? 8 : 0)))
      ),
    };
  });

  // 30-day aggregate network consumption trend for dashboard charts
  const dailyTotalsMap = new Map();
  (state.consumptionHistory || []).forEach((row) => {
    if (!activeFacilityIds.has(row.facilityId)) return;
    dailyTotalsMap.set(row.date, (dailyTotalsMap.get(row.date) || 0) + row.units);
  });
  const networkConsumptionTrend = Array.from(dailyTotalsMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, totalUnits]) => ({
      date,
      totalUnits: Number(totalUnits.toFixed(1)),
    }));

  // Distinct tracked medicines
  const distinctMedicineIds = new Set(enrichedBatches.filter((b) => b.facilityActive).map((b) => b.medicineId));
  const totalAvailableInventory = enrichedBatches
    .filter((b) => b.facilityActive && !b.isExpired)
    .reduce((sum, b) => sum + b.quantity, 0);

  const stockoutRiskCount = stockoutPositions.filter((p) => p.riskLevel === 'Critical' || p.riskLevel === 'High').length;
  const criticalShortageCount = stockoutPositions.filter((p) => p.riskLevel === 'Critical').length;
  const approachingExpiryCount = enrichedBatches.filter(
    (b) => b.facilityActive && !b.isExpired && b.daysUntilExpiry <= 30 && b.quantity > 0
  ).length;
  const procurementRequiredList = procurementRecommendations.filter((r) => !r.fullyResolvedByRedistribution);

  // =========================================================================
  // 6. NOTIFICATIONS & ALERTS ENGINE
  // =========================================================================
  const readSet = new Set(state.readNotificationIds || []);
  const notifications = [];

  stockoutPositions
    .filter((p) => p.riskLevel === 'Critical')
    .forEach((p) => {
      const id = `NOTIF-CRIT-${p.facilityId}-${p.medicineId}`;
      notifications.push({
        id,
        severity: 'Critical',
        category: 'Shortage',
        title: `Critical Stockout Risk: ${p.medicineName}`,
        message: `${p.facilityCode} has ${p.usableQuantity} ${p.unit} remaining (~${p.daysRemaining} days until stockout).`,
        actionPath: '/app/stockouts',
        actionLabel: 'Inspect Forecast',
        timestamp: `${today}T08:00:00.000Z`,
        read: readSet.has(id),
      });
    });

  stockoutPositions
    .filter((p) => p.riskLevel === 'High')
    .forEach((p) => {
      const id = `NOTIF-HIGH-${p.facilityId}-${p.medicineId}`;
      notifications.push({
        id,
        severity: 'Warning',
        category: 'Stockout Warning',
        title: `Upcoming Stockout: ${p.medicineName}`,
        message: `${p.facilityCode} projected to run out in ${p.daysRemaining} days (${p.usableQuantity} ${p.unit} on hand).`,
        actionPath: '/app/stockouts',
        actionLabel: 'View Risk',
        timestamp: `${today}T07:50:00.000Z`,
        read: readSet.has(id),
      });
    });

  expiryBuckets.expired.forEach((b) => {
    const id = `NOTIF-EXP-${b.id}`;
    notifications.push({
      id,
      severity: 'Critical',
      category: 'Expired Inventory',
      title: `Expired Batch Quarantine Required: ${b.batchNumber}`,
      message: `${b.quantity} ${b.unit} of ${b.medicineName} at ${b.facilityCode} expired ${Math.abs(b.daysUntilExpiry)} days ago. Blocked from redistribution.`,
      actionPath: '/app/expiry',
      actionLabel: 'Quarantine Batch',
      timestamp: `${today}T07:45:00.000Z`,
      read: readSet.has(id),
    });
  });

  [...expiryBuckets.within7, ...expiryBuckets.within15, ...expiryBuckets.within30].forEach((b) => {
    const id = `NOTIF-EXPWARN-${b.id}`;
    notifications.push({
      id,
      severity: b.daysUntilExpiry <= 15 ? 'Warning' : 'Info',
      category: 'Expiry Warning',
      title: `Approaching Expiry (${b.daysUntilExpiry}d): ${b.medicineName}`,
      message: `Batch ${b.batchNumber} (${b.quantity} ${b.unit}) at ${b.facilityCode} expires on ${b.expiryDate}.`,
      actionPath: '/app/expiry',
      actionLabel: 'Review Expiry',
      timestamp: `${today}T07:40:00.000Z`,
      read: readSet.has(id),
    });
  });

  redistributionProposals.slice(0, 5).forEach((prop) => {
    const id = `NOTIF-REDIST-${prop.proposalKey}`;
    notifications.push({
      id,
      severity: prop.priority === 'Critical' ? 'Warning' : 'Info',
      category: 'Redistribution',
      title: `Redistribution Match: ${prop.sourceFacilityCode} → ${prop.destinationFacilityCode}`,
      message: `Transfer ${prop.recommendedQty} ${prop.unit} of ${prop.medicineName} (${prop.estimatedDeliveryHours}h transit). ${prop.preventsExpiryWastage ? `Rescues near-expiry batch ${prop.batchNumber}.` : ''}`,
      actionPath: '/app/redistribution',
      actionLabel: 'Review Proposal',
      timestamp: `${today}T07:35:00.000Z`,
      read: readSet.has(id),
    });
  });

  procurementRequiredList
    .filter((r) => r.priority === 'Critical')
    .forEach((rec) => {
      const id = `NOTIF-PROC-${rec.id}`;
      notifications.push({
        id,
        severity: 'Critical',
        category: 'Procurement',
        title: `Urgent Procurement Needed: ${rec.medicineName}`,
        message: `${rec.facilityCode} needs ${rec.recommendedOrderQty} ${rec.unit} — no internal redistribution surplus available.`,
        actionPath: '/app/procurement',
        actionLabel: 'Plan Procurement',
        timestamp: `${today}T07:32:00.000Z`,
        read: readSet.has(id),
      });
    });

  (state.transfers || [])
    .filter((t) => t.status === 'Pending Dispatch' || t.status === 'In Transit')
    .forEach((trf) => {
      const id = `NOTIF-TRF-${trf.id}-${trf.status}`;
      notifications.push({
        id,
        severity: 'Info',
        category: 'Pending Approval',
        title: `Active Transfer ${trf.id}: ${trf.status}`,
        message: `${trf.quantity} ${trf.unit} of ${trf.medicineName} moving from ${facilityMap.get(trf.sourceFacilityId)?.code || trf.sourceFacilityId} to ${facilityMap.get(trf.destinationFacilityId)?.code || trf.destinationFacilityId}.`,
        actionPath: '/app/redistribution',
        actionLabel: 'Track Transfer',
        timestamp: trf.updatedAt || trf.createdAt,
        read: readSet.has(id),
      });
    });

  // Sort notifications: Critical -> Warning -> Info
  const sevOrder = { Critical: 3, Warning: 2, Info: 1 };
  notifications.sort((a, b) => (sevOrder[b.severity] || 0) - (sevOrder[a.severity] || 0));

  // Executive AI Insights derived directly from live analytics
  const aiInsights = [];
  if (redistributionProposals.length > 0) {
    const top = redistributionProposals[0];
    aiInsights.push({
      id: 'INS-REDIST-TOP',
      type: 'redistribution',
      severity: 'high',
      title: `Priority Redistribution Saves Stockout & Expiry`,
      summary: `Moving ${top.recommendedQty} ${top.unit} of ${top.medicineName} (Batch ${top.batchNumber}) from ${top.sourceFacilityCode} to ${top.destinationFacilityCode} adds +${top.runwayAddedDays} days of runway in ${top.estimatedDeliveryHours}h${top.preventsExpiryWastage ? ` and rescues ~₹${top.estimatedWastageSaved.toLocaleString('en-IN')} in near-expiry stock` : ''}.`,
      actionPath: '/app/redistribution',
      actionLabel: 'Review & Approve',
    });
  }
  const urgentProc = procurementRequiredList.find((r) => r.priority === 'Critical');
  if (urgentProc) {
    aiInsights.push({
      id: 'INS-PROC-URGENT',
      type: 'procurement',
      severity: 'critical',
      title: `Network-Wide Deficit Requires Direct Purchase`,
      summary: `${urgentProc.medicineName} has no transferable surplus anywhere in the network. Order ${urgentProc.recommendedOrderQty} ${urgentProc.unit} for ${urgentProc.facilityCode} immediately (${urgentProc.leadTimeDays}d lead time).`,
      actionPath: '/app/procurement',
      actionLabel: 'Create Purchase Order',
    });
  }
  if (expiryBuckets.expired.length > 0) {
    aiInsights.push({
      id: 'INS-EXPIRED',
      type: 'expiry',
      severity: 'critical',
      title: `${expiryBuckets.expired.length} Expired Batches Locked Out of Transfers`,
      summary: `${totalExpiredUnits} expired units across ${expiryBuckets.expired.length} batches are automatically quarantined from redistribution eligibility and awaiting disposal sign-off.`,
      actionPath: '/app/expiry',
      actionLabel: 'Open Expiry Monitor',
    });
  }
  const avoidedProcTotal = procurementRecommendations.reduce((s, r) => s + r.avoidedSpend, 0);

  // Live Network Resilience Index (0-100) + Rescued Expiry Wastage Metrics
  const healthyPositionCount = stockoutPositions.filter((p) => p.riskLevel === 'Healthy').length;
  const avgFacilityHealth =
    facilitySummaries.filter((f) => f.status === 'Active').length > 0
      ? facilitySummaries
          .filter((f) => f.status === 'Active')
          .reduce((sum, f) => sum + f.healthScore, 0) /
        facilitySummaries.filter((f) => f.status === 'Active').length
      : 100;
  const healthyRatioScore =
    stockoutPositions.length > 0 ? (healthyPositionCount / stockoutPositions.length) * 100 : 100;
  const networkResilienceIndex = Math.round(
    Math.max(
      25,
      Math.min(
        100,
        avgFacilityHealth * 0.65 + healthyRatioScore * 0.35 + (criticalShortageCount === 0 ? 8 : 0)
      )
    )
  );

  const completedTransferList = (state.transfers || []).filter((t) => t.status === 'Completed');
  const rescuedExpiryUnits = completedTransferList.reduce(
    (sum, t) => sum + (Number(t.rescuedExpiryUnits) || 0),
    0
  );
  const rescuedExpiryValue = completedTransferList.reduce(
    (sum, t) => sum + (Number(t.rescuedExpiryValue) || 0),
    0
  );
  const potentialRescuableUnits = redistributionProposals
    .filter((p) => p.preventsExpiryWastage)
    .reduce((sum, p) => sum + p.recommendedQty, 0);

  if (avoidedProcTotal > 0) {
    aiInsights.push({
      id: 'INS-SAVINGS',
      type: 'savings',
      severity: 'positive',
      title: `Redistribution-First Strategy Cuts Spend by ₹${avoidedProcTotal.toLocaleString('en-IN')}`,
      summary: `${redistributionProposals.length} active redistribution matches cover immediate clinical gaps before triggering external supplier purchase orders.`,
      actionPath: '/app/procurement',
      actionLabel: 'View Procurement Impact',
    });
  }

  return {
    today,
    simulation,
    isSimulated,
    enrichedBatches,
    stockoutPositions,
    expiryBuckets,
    atRiskExpiryBatches,
    redistributionProposals,
    blockedRedistributions,
    procurementRecommendations,
    procurementRequiredList,
    facilitySummaries,
    networkConsumptionTrend,
    notifications,
    aiInsights,
    kpis: {
      totalFacilities: activeFacilities.length,
      totalAllFacilities: state.facilities.length,
      totalMedicinesTracked: distinctMedicineIds.size,
      totalBatches: enrichedBatches.filter((b) => b.facilityActive).length,
      totalAvailableInventory,
      stockoutRiskCount,
      criticalShortageCount,
      approachingExpiryCount,
      expiredBatchCount: expiryBuckets.expired.length,
      totalExpiryRiskUnits,
      totalExpiredUnits,
      totalProjectedWastageCost,
      pendingRedistributions: redistributionProposals.length,
      activeTransfers: (state.transfers || []).filter((t) => t.status === 'Pending Dispatch' || t.status === 'In Transit').length,
      completedTransfers: completedTransferList.length,
      procurementRequirements: procurementRequiredList.length,
      criticalAlertsCount: notifications.filter((n) => n.severity === 'Critical').length,
      unreadNotificationsCount: notifications.filter((n) => !n.read).length,
      avoidedProcurementSpend: avoidedProcTotal,
      networkResilienceIndex,
      rescuedExpiryUnits,
      rescuedExpiryValue,
      potentialRescuableUnits,
    },
  };
}
