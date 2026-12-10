import { formatCurrency, formatDate, formatNumber } from '../utils/format.js';

/**
 * MedMesh Local AI Decision Intelligence Assistant
 * ------------------------------------------------
 * Deterministic, zero-API natural language query interpreter grounded directly in
 * live application state and intelligence engine outputs.
 */

export const SUGGESTED_PROMPTS = [
  'What should I prioritize for my role?',
  'Which medicines are most likely to run out?',
  'Why is Medicine X at risk?',
  'What medicines should be redistributed right now?',
  'How is our 2–8°C cold-chain inventory?',
  'Which batches are approaching expiry?',
  'Can the Norepinephrine shortage be resolved through redistribution?',
  'Compare inventory between Facility A and Facility B',
];

function findMentionedMedicine(text, stockoutPositions) {
  const lower = text.toLowerCase();
  // Explicit Medicine X / Y / Z shortcuts
  if (/\bmedicine\s*x\b|\bmed-x\b|\bceftriaxone\b/.test(lower)) {
    return stockoutPositions.find((p) => p.medicineId === 'MED-X');
  }
  if (/\bmedicine\s*y\b|\bmed-y\b|\binsulin\b/.test(lower)) {
    return stockoutPositions.find((p) => p.medicineId === 'MED-Y');
  }
  if (/\bmedicine\s*z\b|\bmed-z\b|\bepinephrine\b/.test(lower)) {
    return stockoutPositions.find((p) => p.medicineId === 'MED-Z');
  }

  // Fuzzy match against all medicines in live state
  const seen = new Map();
  stockoutPositions.forEach((p) => {
    if (!seen.has(p.medicineId)) seen.set(p.medicineId, p);
  });

  for (const pos of seen.values()) {
    const tokens = pos.medicineName
      .toLowerCase()
      .split(/[\s—\-/(),]+/)
      .filter((t) => t.length >= 4 && !['medicine', 'tablets', 'vials', 'injection', 'concentrate'].includes(t));
    if (lower.includes(pos.medicineId.toLowerCase()) || tokens.some((tok) => lower.includes(tok))) {
      return pos;
    }
  }
  return null;
}

function findMentionedFacilities(text, facilities) {
  const lower = text.toLowerCase();
  const matched = [];
  facilities.forEach((f) => {
    const codeLower = f.code.toLowerCase(); // "facility a"
    const letter = codeLower.replace('facility ', '').trim();
    const shortWords = f.name
      .toLowerCase()
      .split(/[\s—\-&]+/)
      .filter((w) => w.length >= 4 && !['facility', 'medical', 'center', 'hospital', 'clinic', 'care', 'health'].includes(w));

    const matchCode =
      lower.includes(codeLower) ||
      lower.includes(f.id.toLowerCase()) ||
      new RegExp(`\\bfac\\s*${letter}\\b`).test(lower) ||
      new RegExp(`\\b(vs|versus|and|&)\\s+${letter}\\b`).test(lower) ||
      new RegExp(`\\bcompare\\s+${letter}\\b`).test(lower) ||
      shortWords.some((w) => lower.includes(w));

    if (matchCode) matched.push(f);
  });
  return matched;
}

export function runAssistantQuery(rawQuestion, state, analytics, context = {}) {
  const question = (rawQuestion || '').trim();
  const lower = question.toLowerCase();
  const user = context?.user || null;
  const simulation = context?.simulation || analytics?.simulation || null;
  const lastTopic = context?.lastTopic || null;
  const isSimActive = Boolean(
    simulation && (simulation.demandMultiplier !== 1.0 || simulation.supplierDelayDays > 0)
  );

  let mentionedFacilities = findMentionedFacilities(question, state.facilities);
  let mentionedMed = findMentionedMedicine(question, analytics.stockoutPositions);

  // Multi-turn pronoun resolution ("it", "that", "this medicine", "there") using lastTopic
  const referencesPrevMed = /\b(it|that|this medicine|this drug|same one)\b/.test(lower);
  const referencesPrevFac = /\b(there|that facility|this hospital|same site)\b/.test(lower);
  if (!mentionedMed && referencesPrevMed && lastTopic?.medicineId) {
    mentionedMed = analytics.stockoutPositions.find((p) => p.medicineId === lastTopic.medicineId) || null;
  }
  if (mentionedFacilities.length === 0 && referencesPrevFac && lastTopic?.facilityId) {
    const prevFac = state.facilities.find((f) => f.id === lastTopic.facilityId);
    if (prevFac) mentionedFacilities = [prevFac];
  }

  const resolvedTopic = {
    medicineId: mentionedMed?.medicineId || lastTopic?.medicineId || null,
    facilityId: mentionedFacilities[0]?.id || user?.facilityId || lastTopic?.facilityId || null,
  };

  // Helper to attach resolved multi-turn topic metadata to every response
  const withTopic = (payload) => ({ ...payload, topic: resolvedTopic });

  // 0. RECENT ACTIVITY / AUDIT LOG QUERIES
  if (lower.includes('audit') || lower.includes('recent activity') || lower.includes('what happened') || lower.includes('log')) {
    const logs = (state.auditLogs || []).slice(0, 6);
    return withTopic({
      headline: `Recent Operations Audit Trail (${(state.auditLogs || []).length} Events Logged)`,
      answer:
        logs.length > 0
          ? `Latest recorded action: ${logs[0].action} by ${logs[0].actor} (${logs[0].role}) — ${logs[0].details}`
          : 'No operational audit events have been recorded yet.',
      metrics: [
        { label: 'Total Audit Events', value: String((state.auditLogs || []).length), tone: 'info' },
        { label: 'Completed Transfers', value: String(analytics.kpis.completedTransfers), tone: 'positive' },
        { label: 'Active Transfers', value: String(analytics.kpis.activeTransfers), tone: 'info' },
        { label: 'Purchase Orders', value: String((state.procurementOrders || []).length), tone: 'neutral' },
      ],
      table:
        logs.length > 0
          ? {
              headers: ['Action', 'Actor', 'Category', 'Details'],
              rows: logs.map((l) => [l.action, l.actor, l.category, l.details.slice(0, 72)]),
            }
          : null,
      calculations: ['Every stock adjustment, redistribution approval, transfer completion, and PO is logged immutably in the workspace audit trail.'],
      actions: [
        { label: 'Open Overview Dashboard', path: '/app/dashboard' },
        { label: 'View Redistribution Transfers', path: '/app/redistribution' },
      ],
    });
  }

  // 0A. ROLE & USER-CONTEXT PERSONALIZED PRIORITIES
  if (
    lower.includes('my role') ||
    lower.includes('my facility') ||
    lower.includes('priorit') ||
    lower.includes('focus on') ||
    lower.includes('what should i do')
  ) {
    const assignedFac = user?.facilityId
      ? analytics.facilitySummaries.find((f) => f.id === user.facilityId)
      : null;

    if (assignedFac) {
      const facShortages = analytics.stockoutPositions
        .filter((p) => p.facilityId === assignedFac.id && p.isShortageRisk)
        .sort((a, b) => a.daysRemaining - b.daysRemaining);
      const facInbound = analytics.redistributionProposals.filter(
        (p) => p.destinationFacilityId === assignedFac.id
      );
      const facOutbound = analytics.redistributionProposals.filter(
        (p) => p.sourceFacilityId === assignedFac.id
      );
      const facExpiring = analytics.atRiskExpiryBatches.filter(
        (b) => b.facilityId === assignedFac.id && (b.isExpired || b.daysUntilExpiry <= 30)
      );

      return {
        headline: `Personalized Action Plan for ${user.name} (${user.role} · ${assignedFac.code})`,
        answer: `Scoped to your assigned site, ${assignedFac.shortName} (Health Score ${assignedFac.healthScore}/100): there are ${facShortages.length} shortage risk(s), ${facInbound.length} inbound transfer match(es), ${facOutbound.length} outbound surplus transfer(s), and ${facExpiring.length} expired/near-expiry batch(es).${isSimActive ? ` Active simulation (${simulation.name}) is factored into these numbers.` : ''}`,
        metrics: [
          { label: `${assignedFac.code} Health`, value: `${assignedFac.healthScore}/100`, tone: assignedFac.healthScore < 70 ? 'critical' : 'positive' },
          { label: 'Site Shortages', value: String(facShortages.length), tone: facShortages.length > 0 ? 'critical' : 'positive' },
          { label: 'Transfer Matches', value: String(facInbound.length + facOutbound.length), tone: 'info' },
          { label: 'Expiry Alerts', value: String(facExpiring.length), tone: facExpiring.length > 0 ? 'warning' : 'neutral' },
        ],
        table:
          facShortages.length > 0
            ? {
                headers: ['Medicine', 'Stock', 'Runway', 'Risk', 'Next Step'],
                rows: facShortages.slice(0, 5).map((p) => {
                  const match = facInbound.find((m) => m.medicineId === p.medicineId);
                  return [
                    p.medicineName,
                    `${p.usableQuantity} ${p.unit}`,
                    `${p.daysRemaining}d`,
                    p.riskLevel,
                    match ? `Receive ${match.recommendedQty} from ${match.sourceFacilityCode}` : `Order ${p.suggestedReorderQty} ${p.unit}`,
                  ];
                }),
              }
            : null,
        calculations: [
          `Context Applied: ${user.role} (${user.title || assignedFac.shortName}).`,
          ...(isSimActive ? [`What-If Stress Active: ${simulation.demandMultiplier.toFixed(1)}x demand, +${simulation.supplierDelayDays}d supplier delay.`] : []),
        ],
        actions: [
          { label: 'Review Redistributions', path: '/app/redistribution' },
          { label: 'Inspect Site Stockouts', path: '/app/stockouts' },
          { label: 'Open Expiry Monitor', path: '/app/expiry' },
        ],
      };
    }

    // System Admin / Network-Wide Executive Priorities
    const topProp = analytics.redistributionProposals[0];
    const urgentProc = analytics.procurementRequiredList[0];
    return {
      headline: `Executive Network Priorities (${user?.role || 'System Administrator'})`,
      answer: `Network Resilience Index is ${analytics.kpis.networkResilienceIndex}/100 across ${analytics.kpis.totalFacilities} active facilities. Priority #1: ${topProp ? `Approve ${topProp.recommendedQty} ${topProp.unit} ${topProp.medicineName} transfer (${topProp.sourceFacilityCode} → ${topProp.destinationFacilityCode})` : 'All redistribution matches handled'}. Priority #2: ${urgentProc ? `Order ${urgentProc.recommendedOrderQty} ${urgentProc.unit} ${urgentProc.medicineName} for ${urgentProc.facilityCode}` : 'No urgent external POs'}. Priority #3: Quarantine ${analytics.kpis.expiredBatchCount} expired batch(es).${isSimActive ? ` Note: What-If simulation "${simulation.name}" is active.` : ''}`,
      metrics: [
        { label: 'Resilience Index', value: `${analytics.kpis.networkResilienceIndex}/100`, tone: analytics.kpis.networkResilienceIndex >= 80 ? 'positive' : 'warning' },
        { label: 'Critical Shortages', value: String(analytics.kpis.criticalShortageCount), tone: analytics.kpis.criticalShortageCount > 0 ? 'critical' : 'positive' },
        { label: 'Ready Transfers', value: String(analytics.kpis.pendingRedistributions), tone: 'positive' },
        { label: 'Avoided Spend', value: formatCurrency(analytics.kpis.avoidedProcurementSpend), tone: 'positive' },
      ],
      table:
        analytics.redistributionProposals.length > 0
          ? {
              headers: ['Top Transfer', 'Route', 'Qty', 'Impact'],
              rows: analytics.redistributionProposals.slice(0, 4).map((p) => [
                p.medicineName,
                `${p.sourceFacilityCode} → ${p.destinationFacilityCode}`,
                `${p.recommendedQty} ${p.unit}`,
                `+${p.runwayAddedDays}d runway`,
              ]),
            }
          : null,
      calculations: [
        `Context Applied: ${user?.role || 'System Administrator'} (network-wide oversight).`,
        'Decision Rule: Resolve localized stockouts via FEFO redistribution first, procure externally only for network-wide deficits, and quarantine expired stock immediately.',
      ],
      actions: [
        { label: 'Open Redistribution Hub', path: '/app/redistribution' },
        { label: 'Run What-If Simulator', path: '/app/simulator' },
        { label: 'Open Procurement Plan', path: '/app/procurement' },
      ],
    };
  }

  // 0B. WHAT-IF SIMULATION / STRESS TEST DIAGNOSTICS
  if (lower.includes('simulat') || lower.includes('what-if') || lower.includes('what if') || lower.includes('stress') || lower.includes('spike') || lower.includes('delay')) {
    const topRisks = analytics.stockoutPositions.filter((p) => p.riskLevel === 'Critical' || p.riskLevel === 'High').slice(0, 5);
    return {
      headline: isSimActive
        ? `Active Simulation Impact: ${simulation.name}`
        : 'What-If Stress Simulator (Currently at 1.0x Baseline)',
      answer: isSimActive
        ? `Under "${simulation.name}" (${simulation.demandMultiplier.toFixed(1)}x demand multiplier, +${simulation.supplierDelayDays}d supplier delay), the network shows ${analytics.kpis.criticalShortageCount} critical stockouts, ${analytics.kpis.pendingRedistributions} transfer matches, and ${analytics.kpis.procurementRequirements} external purchase requirements (Resilience Index: ${analytics.kpis.networkResilienceIndex}/100).`
        : `No stress scenario is currently active (running at live 1.0x demand and 0d supplier delay). Open the What-If Simulator to test a 2x Flu Spike at Facility A, a 5-Day Supplier Delay, or a Cold-Chain Biologic Surge in real time.`,
      metrics: [
        { label: 'Demand Multiplier', value: `${(simulation?.demandMultiplier ?? 1).toFixed(1)}x`, tone: isSimActive ? 'warning' : 'neutral' },
        { label: 'Supplier Delay', value: `+${simulation?.supplierDelayDays ?? 0}d`, tone: (simulation?.supplierDelayDays ?? 0) > 0 ? 'warning' : 'neutral' },
        { label: 'Critical Stockouts', value: String(analytics.kpis.criticalShortageCount), tone: analytics.kpis.criticalShortageCount > 0 ? 'critical' : 'positive' },
        { label: 'Resilience Index', value: `${analytics.kpis.networkResilienceIndex}/100`, tone: 'info' },
      ],
      table:
        topRisks.length > 0
          ? {
              headers: ['Medicine', 'Facility', 'Sim Burn', 'Runway', 'Risk'],
              rows: topRisks.map((p) => [
                p.medicineName,
                p.facilityCode,
                `${p.effectiveDailyConsumption}/d`,
                `${p.daysRemaining}d`,
                p.riskLevel,
              ]),
            }
          : null,
      calculations: [
        'Simulated Daily Burn = (60% 7-day avg + 40% 30-day avg) × Demand Multiplier.',
        'Effective Supplier Lead Time = Base Lead Time + Simulated Supplier Delay.',
      ],
      actions: [
        { label: 'Open What-If Simulator', path: '/app/simulator' },
        { label: 'Review Mitigation Transfers', path: '/app/redistribution' },
      ],
    };
  }

  // 0C. COLD-CHAIN (2-8°C) DIAGNOSTICS
  if (lower.includes('cold') || lower.includes('2–8') || lower.includes('2-8') || lower.includes('refrigerat')) {
    const coldPositions = analytics.stockoutPositions
      .filter((p) => p.coldChainRequired)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
    const coldCritical = coldPositions.filter((p) => p.riskLevel === 'Critical' || p.riskLevel === 'High');
    const nonColdFacilities = state.facilities.filter((f) => f.status === 'Active' && !f.coldChainCapable);
    const coldProposals = analytics.redistributionProposals.filter((p) => p.coldChainRequired);

    return {
      headline: `Cold-Chain (2–8°C) Supply Status: ${coldCritical.length} High/Critical Alert(s)`,
      answer: `MedMesh monitors ${coldPositions.length} cold-chain medicine positions across the network. ${coldCritical.length} require attention, with ${coldProposals.length} temperature-verified transfer match(es). ${
        nonColdFacilities.length > 0
          ? `${nonColdFacilities.map((f) => f.code).join(', ')} lacks cold-chain refrigeration and is automatically excluded from cold-chain transfer routes.`
          : 'All active facilities are cold-chain certified.'
      }`,
      metrics: [
        { label: 'Cold-Chain Positions', value: String(coldPositions.length), tone: 'info' },
        { label: 'High/Critical Risk', value: String(coldCritical.length), tone: coldCritical.length > 0 ? 'critical' : 'positive' },
        { label: 'Verified Transfers', value: String(coldProposals.length), tone: 'positive' },
        { label: 'Blocked Routes', value: String(analytics.blockedRedistributions.length), tone: 'warning' },
      ],
      table:
        coldPositions.length > 0
          ? {
              headers: ['Medicine', 'Facility', 'Stock', 'Runway', 'Status'],
              rows: coldPositions.slice(0, 6).map((p) => [
                p.medicineName,
                p.facilityCode,
                `${p.usableQuantity} ${p.unit}`,
                `${p.daysRemaining}d`,
                p.riskLevel,
              ]),
            }
          : null,
      calculations: [
        'Cold-Chain Guard: Transfers of temperature-sensitive medicines require both a cold-chain courier route and a cold-chain-capable destination facility.',
      ],
      actions: [
        { label: 'Filter Cold-Chain Transfers', path: '/app/redistribution' },
        { label: 'Inspect Facilities', path: '/app/facilities' },
      ],
    };
  }

  // 1. COMPARE TWO FACILITIES
  if (
    (lower.includes('compare') || lower.includes('vs') || lower.includes('versus') || lower.includes('between')) &&
    mentionedFacilities.length >= 2
  ) {
    const [f1, f2] = mentionedFacilities;
    const s1 = analytics.facilitySummaries.find((s) => s.id === f1.id);
    const s2 = analytics.facilitySummaries.find((s) => s.id === f2.id);

    // Find shared medicines
    const m1 = new Map(
      analytics.stockoutPositions.filter((p) => p.facilityId === f1.id).map((p) => [p.medicineId, p])
    );
    const m2 = new Map(
      analytics.stockoutPositions.filter((p) => p.facilityId === f2.id).map((p) => [p.medicineId, p])
    );
    const sharedIds = Array.from(new Set([...m1.keys(), ...m2.keys()])).filter((id) => m1.has(id) && m2.has(id));

    const rows = sharedIds.map((id) => {
      const a = m1.get(id);
      const b = m2.get(id);
      return [
        a.medicineName,
        `${a.usableQuantity} ${a.unit} (${a.daysRemaining}d · ${a.riskLevel})`,
        `${b.usableQuantity} ${b.unit} (${b.daysRemaining}d · ${b.riskLevel})`,
      ];
    });

    const directProposals = analytics.redistributionProposals.filter(
      (p) =>
        (p.sourceFacilityId === f1.id && p.destinationFacilityId === f2.id) ||
        (p.sourceFacilityId === f2.id && p.destinationFacilityId === f1.id)
    );

    return {
      headline: `Facility Comparison: ${f1.code} vs ${f2.code}`,
      answer: `${f1.shortName} currently holds ${formatNumber(s1.usableUnits)} usable units (Health Score ${s1.healthScore}/100, ${s1.criticalCount} critical shortages), while ${f2.shortName} holds ${formatNumber(s2.usableUnits)} usable units (Health Score ${s2.healthScore}/100, ${s2.criticalCount} critical shortages). ${
        directProposals.length > 0
          ? `There ${directProposals.length === 1 ? 'is' : 'are'} ${directProposals.length} direct redistribution match${directProposals.length === 1 ? '' : 'es'} between these two facilities.`
          : 'No direct redistribution transfers are currently pending between these two facilities.'
      }`,
      metrics: [
        { label: `${f1.code} Usable Stock`, value: `${formatNumber(s1.usableUnits)} units`, tone: 'info' },
        { label: `${f2.code} Usable Stock`, value: `${formatNumber(s2.usableUnits)} units`, tone: 'info' },
        { label: 'Shared Medicines', value: String(sharedIds.length), tone: 'neutral' },
        { label: 'Direct Transfer Matches', value: String(directProposals.length), tone: directProposals.length > 0 ? 'positive' : 'neutral' },
      ],
      table:
        rows.length > 0
          ? {
              headers: ['Medicine', f1.code, f2.code],
              rows,
            }
          : null,
      calculations: [
        `${f1.code}: ${s1.medicineCount} tracked medicines, ${s1.surplusCount} surplus items, ${s1.expiringSoonCount} batches expiring ≤30d.`,
        `${f2.code}: ${s2.medicineCount} tracked medicines, ${s2.surplusCount} surplus items, ${s2.expiringSoonCount} batches expiring ≤30d.`,
      ],
      actions: [
        { label: 'Open Facility Comparison', path: '/app/facilities' },
        ...(directProposals.length > 0 ? [{ label: 'Review Redistribution Proposals', path: '/app/redistribution' }] : []),
      ],
    };
  }

  // 2. CAN A SHORTAGE BE RESOLVED THROUGH REDISTRIBUTION?
  if (
    (lower.includes('can') || lower.includes('resolv') || lower.includes('solve') || lower.includes('possible')) &&
    lower.includes('redistribut')
  ) {
    const targetMed = mentionedMed;
    if (targetMed) {
      const medPositions = analytics.stockoutPositions.filter((p) => p.medicineId === targetMed.medicineId);
      const shortages = medPositions.filter((p) => p.isShortageRisk);
      const matchingProps = analytics.redistributionProposals.filter((p) => p.medicineId === targetMed.medicineId);
      const matchingProcs = analytics.procurementRecommendations.filter((p) => p.medicineId === targetMed.medicineId);

      if (matchingProps.length > 0) {
        return withTopic({
          headline: `Yes — ${targetMed.medicineName} Shortage Can Be Resolved via Redistribution`,
          answer: `The intelligence engine identified ${matchingProps.length} viable internal transfer${matchingProps.length === 1 ? '' : 's'} for ${targetMed.medicineName}, avoiding immediate external procurement. Top match: transfer ${matchingProps[0].recommendedQty} ${matchingProps[0].unit} from ${matchingProps[0].sourceFacilityCode} to ${matchingProps[0].destinationFacilityCode} (${matchingProps[0].estimatedDeliveryHours}h transit).`,
          metrics: [
            { label: 'Viable Proposals', value: String(matchingProps.length), tone: 'positive' },
            { label: 'Recommended Transfer', value: `${matchingProps[0].recommendedQty} ${matchingProps[0].unit}`, tone: 'info' },
            { label: 'Runway Added', value: `+${matchingProps[0].runwayAddedDays} days`, tone: 'positive' },
            { label: 'Est. Transit Time', value: `${matchingProps[0].estimatedDeliveryHours} hrs`, tone: 'neutral' },
          ],
          table: {
            headers: ['Route', 'Batch & Expiry', 'Transfer Qty', 'Impact'],
            rows: matchingProps.map((p) => [
              `${p.sourceFacilityCode} → ${p.destinationFacilityCode}`,
              `${p.batchNumber} (${p.batchDaysUntilExpiry}d left)`,
              `${p.recommendedQty} ${p.unit}`,
              `+${p.runwayAddedDays}d runway`,
            ]),
          },
          calculations: matchingProps.map((p) => p.rationale),
          actions: [
            { label: 'Authorize Top Transfer', path: `/app/redistribution?proposal=${encodeURIComponent(matchingProps[0].id)}` },
            { label: 'Check Stockout Forecast', path: `/app/stockouts?facility=${encodeURIComponent(matchingProps[0].destinationFacilityId)}` },
          ],
        });
      }

      const totalSurplus = medPositions.reduce((s, p) => s + p.surplusQuantity, 0);
      return {
        headline: `No — ${targetMed.medicineName} Requires External Procurement`,
        answer: `Redistribution cannot resolve the ${targetMed.medicineName} shortage because total transferable surplus across all active facilities is ${totalSurplus} ${targetMed.unit}. ${shortages.length} facilit${shortages.length === 1 ? 'y is' : 'ies are'} simultaneously below safe thresholds, so the procurement engine recommends direct supplier ordering.`,
        metrics: [
          { label: 'Facilities at Risk', value: String(shortages.length), tone: 'critical' },
          { label: 'Network Surplus', value: `${totalSurplus} ${targetMed.unit}`, tone: 'critical' },
          {
            label: 'Suggested Procurement',
            value: `${formatNumber(matchingProcs.reduce((s, r) => s + r.recommendedOrderQty, 0))} ${targetMed.unit}`,
            tone: 'warning',
          },
          { label: 'Supplier Lead Time', value: `${targetMed.leadTimeDays} days`, tone: 'info' },
        ],
        table: {
          headers: ['Facility', 'Usable Stock', 'Days Remaining', 'Surplus'],
          rows: medPositions.map((p) => [
            p.facilityCode,
            `${p.usableQuantity} ${p.unit}`,
            `${p.daysRemaining} days (${p.riskLevel})`,
            `${p.surplusQuantity} ${p.unit}`,
          ]),
        },
        calculations: matchingProcs.map((r) => r.explanation),
        actions: [
          { label: 'Open Procurement Planning', path: '/app/procurement' },
          { label: 'Inspect Stockouts', path: '/app/stockouts' },
        ],
      };
    }

    // General answer across all shortages
    const resolved = analytics.procurementRecommendations.filter((r) => r.fullyResolvedByRedistribution);
    const needProc = analytics.procurementRequiredList;
    return {
      headline: 'Redistribution Feasibility Across Active Shortages',
      answer: `${resolved.length} facility-medicine shortage(s) can be completely resolved through internal redistribution right now (saving ${formatCurrency(analytics.kpis.avoidedProcurementSpend)}), while ${needProc.length} shortage(s) require external supplier procurement because no facility holds excess usable stock.`,
      metrics: [
        { label: 'Solvable by Transfer', value: String(resolved.length), tone: 'positive' },
        { label: 'Requires Procurement', value: String(needProc.length), tone: 'critical' },
        { label: 'Active Proposals', value: String(analytics.redistributionProposals.length), tone: 'info' },
        { label: 'Avoided Spend', value: formatCurrency(analytics.kpis.avoidedProcurementSpend), tone: 'positive' },
      ],
      table: {
        headers: ['Medicine', 'Facility', 'Status', 'Recommended Path'],
        rows: analytics.procurementRecommendations.slice(0, 6).map((r) => [
          r.medicineName,
          r.facilityCode,
          `${r.daysRemaining}d left`,
          r.fullyResolvedByRedistribution
            ? `Transfer ${r.coveredByRedistribution} ${r.unit}`
            : `Procure ${r.recommendedOrderQty} ${r.unit}`,
        ]),
      },
      calculations: [
        'Rule: Redistribution is always evaluated before external procurement if a surplus facility has non-expired stock with >= 10d shelf life remaining after transit.',
      ],
      actions: [
        { label: 'Review Redistribution Proposals', path: '/app/redistribution' },
        { label: 'View Procurement Plan', path: '/app/procurement' },
      ],
    };
  }

  // 3. WHY IS [MEDICINE X] AT RISK?
  if (mentionedMed && (lower.includes('why') || lower.includes('risk') || lower.includes('status') || lower.includes('about'))) {
    const positions = analytics.stockoutPositions
      .filter((p) => p.medicineId === mentionedMed.medicineId)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
    const worst = positions[0];
    const proposals = analytics.redistributionProposals.filter((p) => p.medicineId === mentionedMed.medicineId);

    return withTopic({
      headline: `Risk Diagnostics: ${mentionedMed.medicineName}`,
      answer: `${worst.facilityCode} is the highest-risk site for ${mentionedMed.medicineName} with only ${worst.usableQuantity} ${worst.unit} usable stock and a weighted burn rate of ${worst.effectiveDailyConsumption} ${worst.unit}/day (${worst.daysRemaining} days remaining, est. stockout ${formatDate(worst.estimatedStockoutDate)}). ${
        proposals.length > 0
          ? `Recommended resolution: transfer ${proposals[0].recommendedQty} ${worst.unit} from ${proposals[0].sourceFacilityCode} (Batch ${proposals[0].batchNumber}, expiring in ${proposals[0].batchDaysUntilExpiry} days).`
          : 'No surplus exists in the network — direct supplier procurement is recommended.'
      }`,
      metrics: [
        { label: `${worst.facilityCode} On Hand`, value: `${worst.usableQuantity} ${worst.unit}`, tone: worst.riskLevel === 'Critical' ? 'critical' : 'warning' },
        { label: 'Daily Consumption', value: `${worst.effectiveDailyConsumption}/day`, tone: 'info' },
        { label: 'Days Remaining', value: `${worst.daysRemaining} days`, tone: worst.daysRemaining <= 3 ? 'critical' : 'warning' },
        { label: 'Demand Trend', value: worst.trendLabel.split(' ')[0], tone: worst.demandTrendPct > 5 ? 'warning' : 'neutral' },
      ],
      table: {
        headers: ['Facility', 'Usable Stock', 'Burn Rate', 'Days Left', 'Surplus / Risk'],
        rows: positions.map((p) => [
          p.facilityCode,
          `${p.usableQuantity} ${p.unit}`,
          `${p.effectiveDailyConsumption}/day`,
          `${p.daysRemaining}d`,
          p.surplusQuantity > 0 ? `Surplus (+${p.surplusQuantity})` : p.riskLevel,
        ]),
      },
      calculations: [
        worst.explanation,
        ...(proposals.length > 0 ? [`Redistribution Match: ${proposals[0].rationale}`] : []),
      ],
      actions: [
        ...(proposals.length > 0
          ? [{ label: 'Authorize Transfer Proposal', path: `/app/redistribution?proposal=${encodeURIComponent(proposals[0].id)}` }]
          : []),
        { label: 'View Stockout Forecast', path: `/app/stockouts?facility=${encodeURIComponent(worst.facilityId)}` },
        { label: 'Open Procurement Plan', path: '/app/procurement' },
      ],
    });
  }

  // 4. WHICH MEDICINES ARE MOST LIKELY TO RUN OUT?
  if (lower.includes('run out') || lower.includes('stockout') || lower.includes('shortage') || lower.includes('critical')) {
    const atRisk = analytics.stockoutPositions.filter((p) => p.daysRemaining <= 14).slice(0, 7);
    const crit3 = analytics.stockoutPositions.filter((p) => p.daysRemaining <= 3).length;
    const high7 = analytics.stockoutPositions.filter((p) => p.daysRemaining > 3 && p.daysRemaining <= 7).length;

    return {
      headline: `Top Predicted Stockout Risks (${atRisk.length} Items ≤14 Days)`,
      answer: `${crit3} facility-medicine pair(s) are projected to run out within 3 days, and ${high7} more within 4–7 days. The most urgent shortage is ${atRisk[0]?.medicineName || 'None'} at ${atRisk[0]?.facilityCode || '—'} (${atRisk[0]?.daysRemaining ?? 0} days remaining).`,
      metrics: [
        { label: 'Critical (≤3d)', value: String(crit3), tone: 'critical' },
        { label: 'High Risk (4–7d)', value: String(high7), tone: 'warning' },
        { label: 'Total ≤14d Risks', value: String(atRisk.length), tone: 'info' },
        { label: 'Transfer Matches', value: String(analytics.redistributionProposals.length), tone: 'positive' },
      ],
      table: {
        headers: ['Medicine', 'Facility', 'Usable Qty', 'Daily Burn', 'Est. Stockout'],
        rows: atRisk.map((p) => [
          p.medicineName,
          p.facilityCode,
          `${p.usableQuantity} ${p.unit}`,
          `${p.effectiveDailyConsumption}/d`,
          `${p.daysRemaining}d (${formatDate(p.estimatedStockoutDate)})`,
        ]),
      },
      calculations: [
        'Days Remaining = Usable Non-Expired Stock ÷ Weighted Daily Consumption (60% 7-day moving avg + 40% 30-day moving avg).',
        'Expired batches are strictly excluded from usable inventory.',
      ],
      actions: [
        { label: 'Open Predictive Stockouts', path: '/app/stockouts' },
        { label: 'Review Redistribution Matches', path: '/app/redistribution' },
      ],
    };
  }

  // 5. SURPLUS INVENTORY
  if (lower.includes('surplus') || lower.includes('excess') || lower.includes('overstock')) {
    const surplusItems = analytics.stockoutPositions
      .filter((p) => p.surplusQuantity >= 5)
      .sort((a, b) => b.surplusQuantity - a.surplusQuantity);

    return {
      headline: `Facilities Holding Transferable Surplus (${surplusItems.length} Positions)`,
      answer: `Across the network, ${surplusItems.length} medicine positions exceed their safety reserve (minimum threshold + 16 days of local demand). Top surplus holders include ${surplusItems
        .slice(0, 3)
        .map((s) => `${s.facilityCode} (${s.medicineName}: +${s.surplusQuantity} ${s.unit})`)
        .join(', ')}.`,
      metrics: [
        { label: 'Surplus Positions', value: String(surplusItems.length), tone: 'positive' },
        {
          label: 'Total Surplus Units',
          value: formatNumber(surplusItems.reduce((s, p) => s + p.surplusQuantity, 0)),
          tone: 'info',
        },
        { label: 'Active Transfer Matches', value: String(analytics.redistributionProposals.length), tone: 'positive' },
      ],
      table: {
        headers: ['Facility', 'Medicine', 'Usable Stock', 'Safety Reserve', 'Transferable Surplus'],
        rows: surplusItems.slice(0, 7).map((p) => [
          p.facilityCode,
          p.medicineName,
          `${p.usableQuantity} ${p.unit}`,
          `${p.reserveRequired} ${p.unit}`,
          `+${p.surplusQuantity} ${p.unit}`,
        ]),
      },
      calculations: [
        'Transferable Surplus = Free Non-Expired Stock − max(Min Threshold, Daily Consumption × (Safety Stock Days + 6)).',
      ],
      actions: [
        { label: 'Explore Facilities', path: '/app/facilities' },
        { label: 'Use Surplus in Redistribution', path: '/app/redistribution' },
      ],
    };
  }

  // 6. REDISTRIBUTION RECOMMENDATIONS
  if (lower.includes('redistribut') || lower.includes('transfer') || lower.includes('move') || lower.includes('rebalance')) {
    const props = analytics.redistributionProposals;
    const wastageSaved = props.reduce((s, p) => s + p.estimatedWastageSaved, 0);

    return {
      headline: `Smart Redistribution Recommendations (${props.length} Actionable Proposals)`,
      answer:
        props.length > 0
          ? `The engine recommends ${props.length} validated inter-facility transfer(s) covering ${formatNumber(
              props.reduce((s, p) => s + p.recommendedQty, 0)
            )} total units and rescuing an estimated ${formatCurrency(wastageSaved)} in near-expiry inventory. Top priority: move ${props[0].recommendedQty} ${props[0].unit} of ${props[0].medicineName} from ${props[0].sourceFacilityCode} to ${props[0].destinationFacilityCode}.`
          : 'All current redistribution proposals have been actioned or there are no surplus-to-shortage matches remaining.',
      metrics: [
        { label: 'Actionable Proposals', value: String(props.length), tone: 'positive' },
        { label: 'Active Transfers', value: String(analytics.kpis.activeTransfers), tone: 'info' },
        { label: 'Expiry Wastage Rescued', value: formatCurrency(wastageSaved), tone: 'positive' },
        { label: 'Avoided Procurement', value: formatCurrency(analytics.kpis.avoidedProcurementSpend), tone: 'positive' },
      ],
      table:
        props.length > 0
          ? {
              headers: ['Medicine', 'Route', 'Qty', 'Batch Expiry', 'Transit'],
              rows: props.slice(0, 6).map((p) => [
                p.medicineName,
                `${p.sourceFacilityCode} → ${p.destinationFacilityCode}`,
                `${p.recommendedQty} ${p.unit}`,
                `${p.batchNumber} (${p.batchDaysUntilExpiry}d)`,
                `${p.estimatedDeliveryHours}h`,
              ]),
            }
          : null,
      calculations: [
        'Validation checks enforced on every proposal: (1) Non-expired batches only, (2) Post-transit shelf life >= 10 days, (3) Cold-chain compatibility, (4) Source safety reserve preserved, (5) FEFO prioritization.',
      ],
      actions: [{ label: 'Open Smart Redistribution Hub', path: '/app/redistribution' }],
    };
  }

  // 7. EXPIRY & WASTAGE
  if (lower.includes('expir') || lower.includes('wast') || lower.includes('shelf')) {
    const soon = analytics.atRiskExpiryBatches.filter((b) => !b.isExpired && b.daysUntilExpiry <= 30);
    const expired = analytics.expiryBuckets.expired;

    return {
      headline: `Expiry Intelligence: ${expired.length} Expired & ${soon.length} Expiring ≤30 Days`,
      answer: `${expired.length} batch(es) (${analytics.kpis.totalExpiredUnits} units) have already expired and are locked from transfer. Another ${soon.length} batch(es) (${analytics.kpis.totalExpiryRiskUnits} units) expire within 30 days, representing ${formatCurrency(analytics.kpis.totalProjectedWastageCost)} in estimated avoidable wastage across the 60-day horizon.`,
      metrics: [
        { label: 'Already Expired', value: `${expired.length} batches`, tone: 'critical' },
        { label: 'Expiring ≤30d', value: `${soon.length} batches`, tone: 'warning' },
        { label: 'At-Risk Units (≤30d)', value: formatNumber(analytics.kpis.totalExpiryRiskUnits), tone: 'warning' },
        { label: 'Est. Wastage Exposure', value: formatCurrency(analytics.kpis.totalProjectedWastageCost), tone: 'critical' },
      ],
      table: {
        headers: ['Batch', 'Medicine', 'Facility', 'Qty', 'Expiry Status'],
        rows: [...expired, ...soon].slice(0, 7).map((b) => [
          b.batchNumber,
          b.medicineName,
          b.facilityCode,
          `${b.quantity} ${b.unit}`,
          b.isExpired ? `Expired (${Math.abs(b.daysUntilExpiry)}d ago)` : `${b.daysUntilExpiry}d (${formatDate(b.expiryDate)})`,
        ]),
      },
      calculations: [
        'Projected Wastage Units = max(0, Batch Quantity − (Days Until Expiry × Local Daily Consumption)).',
        'Expired batches are strictly blocked from redistribution proposals.',
      ],
      actions: [
        { label: 'Open Expiry Intelligence', path: '/app/expiry' },
        { label: 'Redistribute Near-Expiry Stock', path: '/app/redistribution' },
      ],
    };
  }

  // 8. PROCUREMENT PLANNING
  if (lower.includes('procur') || lower.includes('order') || lower.includes('buy') || lower.includes('purchase') || lower.includes('week')) {
    const required = analytics.procurementRequiredList;
    const deferred = analytics.procurementRecommendations.filter((r) => r.fullyResolvedByRedistribution);
    const totalCost = required.reduce((s, r) => s + r.estimatedCost, 0);

    return {
      headline: `Procurement Plan: ${required.length} Purchase Order(s) Recommended`,
      answer: `${required.length} medicine-facility gap(s) require external supplier procurement this week (estimated total ${formatCurrency(totalCost)}). Notably, ${deferred.length} additional shortage(s) were automatically deferred from purchasing because internal redistribution resolves them faster and saves ${formatCurrency(analytics.kpis.avoidedProcurementSpend)}.`,
      metrics: [
        { label: 'Orders Required', value: String(required.length), tone: 'critical' },
        { label: 'Est. Purchase Spend', value: formatCurrency(totalCost), tone: 'info' },
        { label: 'Deferred via Transfer', value: String(deferred.length), tone: 'positive' },
        { label: 'Spend Avoided', value: formatCurrency(analytics.kpis.avoidedProcurementSpend), tone: 'positive' },
      ],
      table: {
        headers: ['Medicine', 'Facility', 'Order Qty', 'Reorder By', 'Priority'],
        rows: required.slice(0, 6).map((r) => [
          r.medicineName,
          r.facilityCode,
          `${r.recommendedOrderQty} ${r.unit}`,
          formatDate(r.recommendedReorderDate),
          r.priority,
        ]),
      },
      calculations: [
        'Net Order Qty = max(0, Target Stock − Usable Stock − Incoming POs − Viable Redistribution Transfers).',
        'Recommended Reorder Date = Today + max(0, Days Remaining − Supplier Lead Time).',
      ],
      actions: [{ label: 'Open Procurement Planning', path: '/app/procurement' }],
    };
  }

  // 9. DEFAULT EXECUTIVE NETWORK BRIEFING
  return {
    headline: isSimActive
      ? `MedMesh Simulated Network Summary (${simulation.name})`
      : 'MedMesh Live Network Supply Summary',
    answer: `Across ${analytics.kpis.totalFacilities} active healthcare facilities (Resilience Index ${analytics.kpis.networkResilienceIndex}/100) tracking ${analytics.kpis.totalMedicinesTracked} medicines (${formatNumber(analytics.kpis.totalAvailableInventory)} usable units), there are currently ${analytics.kpis.criticalShortageCount} critical stockout risks, ${analytics.kpis.approachingExpiryCount} batches expiring within 30 days, ${analytics.kpis.pendingRedistributions} actionable redistribution matches, and ${analytics.kpis.procurementRequirements} external procurement requirements.${user ? ` Signed in as ${user.name} (${user.role}).` : ''} Ask about your role priorities, Medicine X, cold-chain stock, expiry risks, or facility comparisons.`,
    metrics: [
      { label: 'Resilience Index', value: `${analytics.kpis.networkResilienceIndex}/100`, tone: analytics.kpis.networkResilienceIndex >= 80 ? 'positive' : 'warning' },
      { label: 'Critical Shortages', value: String(analytics.kpis.criticalShortageCount), tone: 'critical' },
      { label: 'Redistribution Matches', value: String(analytics.kpis.pendingRedistributions), tone: 'positive' },
      { label: 'Procurement Needs', value: String(analytics.kpis.procurementRequirements), tone: 'warning' },
    ],
    table: null,
    calculations: [
      'All metrics are computed live from your local persistent MedMesh inventory store.',
      ...(isSimActive ? [`Simulation Active: ${simulation.demandMultiplier.toFixed(1)}x demand · +${simulation.supplierDelayDays}d lead-time delay.`] : []),
    ],
    actions: [
      { label: 'Go to Dashboard', path: '/app/dashboard' },
      { label: 'Review Redistributions', path: '/app/redistribution' },
      { label: 'Open What-If Simulator', path: '/app/simulator' },
    ],
  };
}
