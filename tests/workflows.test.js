import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../src/data/seedData.js';
import { computeIntelligence } from '../src/intelligence/engine.js';
import { runAssistantQuery } from '../src/intelligence/assistant.js';
import {
  applyApproveProposal,
  applyImmediateRedistribution,
  applyProcurementStatusChange,
  applyStockAdjustment,
  applyTransferStatusChange,
  getFreeBatchQuantity,
} from '../src/context/stateActions.js';
import {
  addDaysISO,
  daysBetween,
  formatDaysRemaining,
  formatTransitTime,
} from '../src/utils/format.js';

describe('MedMesh End-to-End Operational Workflows', () => {
  it('reserves stock on approval, prevents double-allocation, and conserves total units on completion', () => {
    const initial = createSeedData();
    const initialAnalytics = computeIntelligence(initial);
    const medXProp = initialAnalytics.redistributionProposals.find(
      (p) => p.medicineId === 'MED-X' && p.destinationFacilityId === 'FAC-A'
    );
    assert.ok(medXProp, 'Medicine X proposal should exist');

    const totalBefore = initial.inventory
      .filter((b) => b.medicineId === 'MED-X')
      .reduce((s, b) => s + b.quantity, 0);

    // Step 1: Approve proposal (Pending Dispatch) — reserves stock
    const approved = applyApproveProposal(initial, {
      proposal: medXProp,
      customQuantity: 25,
      actor: 'Dr. Ananya Rao',
      role: 'System Administrator',
    });
    assert.equal(approved.ok, true);
    assert.equal(approved.transfer.status, 'Pending Dispatch');

    const freeAfterApprove = getFreeBatchQuantity(approved.state, medXProp.batchId);
    assert.equal(freeAfterApprove, medXProp.batchAvailableQty - 25);

    // Attempting to over-allocate beyond remaining free stock must fail
    const overAlloc = applyApproveProposal(approved.state, {
      proposal: medXProp,
      customQuantity: freeAfterApprove + 10,
      actor: 'Dr. Ananya Rao',
      role: 'System Administrator',
    });
    assert.equal(overAlloc.ok, false);

    // Step 2: Complete transfer — atomically updates both facilities & tracks FEFO wastage rescued
    const completed = applyTransferStatusChange(approved.state, {
      transferId: approved.transfer.id,
      nextStatus: 'Completed',
      actor: 'Dr. Ananya Rao',
      role: 'System Administrator',
    });
    assert.equal(completed.ok, true);

    const totalAfter = completed.state.inventory
      .filter((b) => b.medicineId === 'MED-X')
      .reduce((s, b) => s + b.quantity, 0);
    assert.equal(totalAfter, totalBefore, 'Total network units must be conserved across transfer');

    const postAnalytics = computeIntelligence(completed.state);
    assert.equal(postAnalytics.kpis.rescuedExpiryUnits, 25);
    assert.ok(postAnalytics.kpis.rescuedExpiryValue > 0);
  });

  it('executes 1-click immediate redistribution and strictly blocks expired batches', () => {
    const initial = createSeedData();
    const analytics = computeIntelligence(initial);
    const prop = analytics.redistributionProposals[0];

    const exec = applyImmediateRedistribution(initial, {
      proposal: prop,
      actor: 'Dr. Ananya Rao',
      role: 'System Administrator',
    });
    assert.equal(exec.ok, true);
    assert.equal(exec.transfer.status, 'Completed');

    // Attempt to transfer an expired batch directly must be rejected
    const expiredBatch = analytics.expiryBuckets.expired[0];
    const blocked = applyImmediateRedistribution(initial, {
      proposal: {
        ...prop,
        batchId: expiredBatch.id,
        batchNumber: expiredBatch.batchNumber,
        batchExpiryDate: expiredBatch.expiryDate,
        recommendedQty: 1,
      },
      actor: 'Dr. Ananya Rao',
      role: 'System Administrator',
    });
    assert.equal(blocked.ok, false);
    assert.ok(blocked.error.toLowerCase().includes('expired'));
  });

  it('enforces non-negative stock guards on manual adjustments and adds batches on PO receipt', () => {
    const initial = createSeedData();
    const batch = initial.inventory[0];

    const invalidDeduct = applyStockAdjustment(initial, {
      batchId: batch.id,
      deltaQty: -(batch.quantity + 5),
      actor: 'Priya Nair',
      role: 'Inventory Manager',
    });
    assert.equal(invalidDeduct.ok, false);

    const validAdd = applyStockAdjustment(initial, {
      batchId: batch.id,
      deltaQty: 15,
      reason: 'Cycle count reconciliation',
      actor: 'Priya Nair',
      role: 'Inventory Manager',
    });
    assert.equal(validAdd.ok, true);
    assert.equal(validAdd.nextQty, batch.quantity + 15);

    const existingPO = initial.procurementOrders[0];
    const received = applyProcurementStatusChange(validAdd.state, {
      orderId: existingPO.id,
      nextStatus: 'Received',
      actor: 'Vikram Menon',
      role: 'Facility Manager',
    });
    assert.equal(received.ok, true);
    assert.equal(received.state.inventory.length, validAdd.state.inventory.length + 1);
    assert.equal(received.receivedBatch.quantity, existingPO.quantity);
  });

  it('supports multi-turn conversational follow-ups and audit log queries in AI Assistant', () => {
    const state = createSeedData();
    const analytics = computeIntelligence(state);

    const turn1 = runAssistantQuery('Why is Medicine X at risk?', state, analytics);
    assert.equal(turn1.topic?.medicineId, 'MED-X');

    const turn2 = runAssistantQuery('Can it be redistributed?', state, analytics, {
      lastTopic: turn1.topic,
    });
    assert.ok(turn2.headline.startsWith('Yes'));
    assert.ok(turn2.headline.includes('Ceftriaxone') || turn2.headline.includes('Medicine X'));
    assert.ok(turn2.actions.some((a) => a.path.includes('?proposal=')));

    const auditReply = runAssistantQuery('Show recent audit activity', state, analytics);
    assert.ok(auditReply.headline.includes('Audit Trail'));
    assert.ok(auditReply.table && auditReply.table.rows.length > 0);
  });

  it('formats dates, transit times, and runway edge cases accurately', () => {
    assert.equal(addDaysISO('2026-12-01', 10), '2026-12-11');
    assert.equal(daysBetween('2026-12-01', '2026-12-11'), 10);
    assert.equal(formatDaysRemaining(0), 'Out of stock');
    assert.equal(formatDaysRemaining(0.4), '< 1 day');
    assert.equal(formatDaysRemaining(4.25), '4.3 days');
    assert.equal(formatTransitTime(3.5), '3.5 hrs');
    assert.equal(formatTransitTime(24), '1 day (24h)');
  });
});
