import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../src/data/seedData.js';
import { computeIntelligence, DEFAULT_SIMULATION } from '../src/intelligence/engine.js';
import { addDaysISO, formatCurrency, getTodayISO } from '../src/utils/format.js';

describe('MedMesh Intelligence Engine', () => {
  it('loads the deterministic 6-facility seed scenario with benchmark Medicine X/Y/Z', () => {
    const state = createSeedData();
    const analytics = computeIntelligence(state);

    assert.equal(analytics.kpis.totalFacilities, 6);
    assert.ok(analytics.kpis.totalMedicinesTracked >= 12);
    assert.ok(analytics.kpis.networkResilienceIndex >= 25 && analytics.kpis.networkResilienceIndex <= 100);

    // Benchmark Medicine X (Ceftriaxone) at Facility A is Critical
    const medXFacA = analytics.stockoutPositions.find(
      (p) => p.medicineId === 'MED-X' && p.facilityId === 'FAC-A'
    );
    assert.ok(medXFacA, 'Medicine X position at Facility A should exist');
    assert.equal(medXFacA.usableQuantity, 5);
    assert.equal(medXFacA.riskLevel, 'Critical');
    assert.equal(medXFacA.depletionSeries.length, 22, 'Should generate 21-day depletion series (Today..D+21)');
    assert.ok(medXFacA.aiExplanation?.rootCause, 'Should provide structured AI explanation');
  });

  it('strictly excludes expired batches from usable stock and redistribution proposals', () => {
    const state = createSeedData();
    const analytics = computeIntelligence(state);

    assert.ok(analytics.expiryBuckets.expired.length >= 2, 'Seed data should contain expired batches for guard verification');

    const expiredIds = new Set(analytics.expiryBuckets.expired.map((b) => b.id));
    for (const prop of analytics.redistributionProposals) {
      assert.ok(!expiredIds.has(prop.batchId), `Expired batch ${prop.batchNumber} must never be proposed for transfer`);
      assert.ok(prop.batchDaysUntilExpiry >= 10, 'Proposed batch must satisfy post-transit shelf-life floor');
    }
  });

  it('prioritizes FEFO near-expiry rescue for Medicine X (Facility B -> Facility A)', () => {
    const state = createSeedData();
    const analytics = computeIntelligence(state);

    const medXProposal = analytics.redistributionProposals.find(
      (p) => p.medicineId === 'MED-X' && p.destinationFacilityId === 'FAC-A'
    );
    assert.ok(medXProposal, 'Should generate Medicine X redistribution proposal to Facility A');
    assert.equal(medXProposal.sourceFacilityId, 'FAC-B');
    assert.equal(medXProposal.preventsExpiryWastage, true);
    assert.ok(medXProposal.recommendedQty > 0);
    assert.ok(medXProposal.newDestDaysRemaining > medXProposal.destinationDaysRemaining);
    assert.ok(medXProposal.aiExplanation.recommendedAction.includes('Facility B'));
  });

  it('blocks cold-chain transfers to non-cold-chain facilities (Facility F)', () => {
    const state = createSeedData();
    const today = getTodayISO();

    // Add a critical cold-chain insulin shortage at non-cold-chain Facility F
    state.inventory.push({
      id: 'INV-TEST-COLD-F',
      medicineId: 'MED-Y',
      medicineName: 'Medicine Y — Insulin Glargine 100U/mL',
      category: 'Endocrinology',
      manufacturer: 'BioCare',
      batchNumber: 'TEST-INS-F',
      quantity: 2,
      minThreshold: 20,
      unit: 'pens',
      manufacturingDate: addDaysISO(today, -30),
      expiryDate: addDaysISO(today, 120),
      facilityId: 'FAC-F',
      supplier: 'BioCare Direct',
      avgDailyConsumption: 4,
      leadTimeDays: 5,
      unitCost: 42,
      coldChainRequired: true,
      trendFactor: 1.0,
    });

    const analytics = computeIntelligence(state);
    const unsafeTransfer = analytics.redistributionProposals.find(
      (p) => p.medicineId === 'MED-Y' && p.destinationFacilityId === 'FAC-F'
    );
    assert.equal(unsafeTransfer, undefined, 'Cold-chain transfer to non-refrigerated Facility F must be blocked');
    assert.ok(
      analytics.blockedRedistributions.some((b) => b.destinationFacilityName.includes('Facility F')),
      'Blocked cold-chain route should be transparently logged'
    );
  });

  it('defers external procurement when redistribution covers the shortage, and flags true network deficits', () => {
    const state = createSeedData();
    const analytics = computeIntelligence(state);

    const medXProc = analytics.procurementRecommendations.find(
      (r) => r.medicineId === 'MED-X' && r.facilityId === 'FAC-A'
    );
    assert.ok(medXProc, 'Procurement evaluation for Medicine X at Facility A should exist');
    assert.equal(medXProc.fullyResolvedByRedistribution, true);
    assert.equal(medXProc.recommendedOrderQty, 0);
    assert.ok(analytics.kpis.avoidedProcurementSpend > 0);

    // Norepinephrine has no network surplus, so external procurement is required
    const norepiProc = analytics.procurementRequiredList.find((r) =>
      r.medicineName.toLowerCase().includes('norepinephrine')
    );
    assert.ok(norepiProc, 'Norepinephrine should require external procurement');
    assert.ok(norepiProc.recommendedOrderQty > 0);
  });

  it('recalculates burn rates, runways, and lead times accurately under What-If stress simulation', () => {
    const state = createSeedData();
    const baseline = computeIntelligence(state, DEFAULT_SIMULATION);
    const stressed = computeIntelligence(state, {
      name: '2x Demand Spike + 5d Delay',
      demandMultiplier: 2.0,
      supplierDelayDays: 5,
      targetFacilityId: 'all',
      categoryFilter: 'all',
    });

    assert.equal(baseline.isSimulated, false);
    assert.equal(stressed.isSimulated, true);
    assert.ok(
      stressed.kpis.criticalShortageCount >= baseline.kpis.criticalShortageCount,
      '2x demand spike should maintain or increase critical shortages'
    );

    const baseMedX = baseline.stockoutPositions.find((p) => p.medicineId === 'MED-X' && p.facilityId === 'FAC-A');
    const simMedX = stressed.stockoutPositions.find((p) => p.medicineId === 'MED-X' && p.facilityId === 'FAC-A');
    assert.ok(simMedX.effectiveDailyConsumption > baseMedX.effectiveDailyConsumption * 1.9);
    assert.equal(simMedX.leadTimeDays, baseMedX.leadTimeDays + 5);
  });

  it('tracks live Wastage Prevented when a near-expiry transfer is completed', () => {
    const state = createSeedData();
    state.transfers.push({
      id: 'TRF-TEST-1',
      status: 'Completed',
      medicineId: 'MED-X',
      medicineName: 'Medicine X — Ceftriaxone 1g IV',
      sourceFacilityId: 'FAC-B',
      destinationFacilityId: 'FAC-A',
      quantity: 35,
      unit: 'vials',
      rescuedExpiryUnits: 35,
      rescuedExpiryValue: 875,
    });

    const analytics = computeIntelligence(state);
    assert.equal(analytics.kpis.rescuedExpiryUnits, 35);
    assert.equal(analytics.kpis.rescuedExpiryValue, 875);
  });

  it('formats all currency values in Indian Rupees (INR / en-IN)', () => {
    assert.equal(formatCurrency(125000), '₹1,25,000');
    assert.equal(formatCurrency(0), '₹0');
    const state = createSeedData();
    const analytics = computeIntelligence(state);
    const medXProp = analytics.redistributionProposals.find((p) => p.medicineId === 'MED-X');
    assert.ok(medXProp.expectedImpact.includes('₹'), 'Proposal impact text should use INR (₹)');
  });
});
