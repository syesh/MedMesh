import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData, DEMO_USERS } from '../src/data/seedData.js';
import { computeIntelligence } from '../src/intelligence/engine.js';
import { runAssistantQuery } from '../src/intelligence/assistant.js';

describe('MedMesh Context-Aware AI Decision Assistant', () => {
  const state = createSeedData();
  const analytics = computeIntelligence(state);

  it('personalizes priorities based on the signed-in user role and assigned facility', () => {
    const facManager = DEMO_USERS.find((u) => u.id === 'USR-FAC'); // Assigned to FAC-A
    const adminUser = DEMO_USERS.find((u) => u.id === 'USR-ADMIN');

    const facReply = runAssistantQuery('What should I prioritize for my role?', state, analytics, {
      user: facManager,
    });
    assert.ok(facReply.headline.includes('Facility A'), 'Facility Manager reply should scope to Facility A');
    assert.ok(facReply.metrics.length >= 3);

    const adminReply = runAssistantQuery('What should I prioritize for my role?', state, analytics, {
      user: adminUser,
    });
    assert.ok(adminReply.headline.includes('System Administrator'), 'Admin reply should address network priorities');
  });

  it('explains Medicine X risk with live facility data and redistribution action', () => {
    const reply = runAssistantQuery('Why is Medicine X at risk?', state, analytics);
    assert.ok(reply.headline.includes('Ceftriaxone') || reply.headline.includes('Medicine X'));
    assert.ok(reply.answer.includes('Facility A'));
    assert.ok(reply.table && reply.table.rows.length >= 3);
    assert.ok(reply.actions.some((a) => a.path.startsWith('/app/redistribution')));
  });

  it('correctly distinguishes redistributable shortages vs procurement-only deficits', () => {
    const canMedX = runAssistantQuery('Can Medicine X be resolved through redistribution?', state, analytics);
    assert.ok(canMedX.headline.startsWith('Yes'));

    const canNorepi = runAssistantQuery(
      'Can Norepinephrine be resolved through redistribution?',
      state,
      analytics
    );
    assert.ok(canNorepi.headline.startsWith('No'));
    assert.ok(canNorepi.actions.some((a) => a.path === '/app/procurement'));
  });

  it('compares two facilities side by side', () => {
    const reply = runAssistantQuery('Compare Facility A and Facility B', state, analytics);
    assert.ok(reply.headline.includes('Facility A') && reply.headline.includes('Facility B'));
    assert.ok(reply.table && reply.table.headers.includes('Facility A') && reply.table.headers.includes('Facility B'));
  });

  it('reports active What-If simulation state and cold-chain constraints', () => {
    const simConfig = {
      name: '2x Flu Spike',
      demandMultiplier: 2.0,
      supplierDelayDays: 4,
      targetFacilityId: 'FAC-A',
      categoryFilter: 'all',
    };
    const simAnalytics = computeIntelligence(state, simConfig);

    const simReply = runAssistantQuery('How does the current simulation affect stockouts?', state, simAnalytics, {
      simulation: simConfig,
    });
    assert.ok(simReply.headline.includes('2x Flu Spike'));
    assert.ok(simReply.metrics.some((m) => m.value === '2.0x'));

    const coldReply = runAssistantQuery('How is our 2–8°C cold-chain inventory?', state, analytics);
    assert.ok(coldReply.headline.toLowerCase().includes('cold-chain'));
    assert.ok(coldReply.answer.includes('Facility F'));
  });
});
