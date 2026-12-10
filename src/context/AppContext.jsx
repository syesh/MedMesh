import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedData, DEMO_USERS } from '../data/seedData';
import { computeIntelligence, DEFAULT_SIMULATION } from '../intelligence/engine';
import { isSupabaseConfigured, ROLE_PREVIEW_ENABLED, supabase } from '../lib/supabase';
import { addDaysISO, generateId, getTodayISO } from '../utils/format';
import {
  applyApproveProposal,
  applyImmediateRedistribution,
  applyProcurementStatusChange,
  applyStockAdjustment,
  applyTransferStatusChange,
} from './stateActions';

const STORAGE_KEY = 'medmesh_state_v2_in';
const AUTH_STORAGE_KEY = 'medmesh_auth_v2_in';

const AppContext = createContext(null);

function makeInitials(name, email) {
  const src = (name || email || 'MM').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function mapSupabaseUser(authUser, profile = null) {
  const name =
    profile?.full_name ||
    authUser.user_metadata?.full_name ||
    authUser.email?.split('@')[0] ||
    'Hospital Operator';
  // Least privilege: role comes only from the server-managed profile row, never from editable metadata
  const role = profile?.role || 'Inventory Manager';
  const facilityId = profile?.facility_id ?? null;
  return {
    id: authUser.id,
    email: authUser.email,
    name,
    role,
    facilityId,
    title: role,
    avatarInitials: makeInitials(name, authUser.email),
    authProvider: 'supabase',
  };
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.facilities) && Array.isArray(parsed.inventory)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('MedMesh: failed to read stored state, loading seed data.', err);
  }
  return createSeedData();
}

function loadInitialUser() {
  // With Supabase configured, identity comes exclusively from the verified Supabase session.
  // Without it, a stored local session is only honoured in role-preview mode.
  if (isSupabaseConfigured || !ROLE_PREVIEW_ENABLED) return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.role && parsed.authProvider === 'local') return parsed;
    }
  } catch (err) {
    console.warn('MedMesh: failed to read stored session.', err);
  }
  return null;
}

export function AppProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const [user, setUser] = useState(loadInitialUser);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [simulation, setSimulationState] = useState(DEFAULT_SIMULATION);
  const [resetCounter, setResetCounter] = useState(0);
  const [toasts, setToasts] = useState([]);

  const hydratedRemoteRef = useRef(false);
  const saveTimerRef = useRef(null);
  const storageMode = isSupabaseConfigured && user?.authProvider === 'supabase' ? 'supabase' : 'local';

  // Hydrate Supabase Auth session & workspace state when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let cancelled = false;

    const hydrateUserAndWorkspace = async (authUser) => {
      if (!authUser) {
        if (!cancelled) {
          hydratedRemoteRef.current = false;
          setUser((prev) => (prev?.authProvider === 'supabase' ? null : prev));
          setAuthLoading(false);
        }
        return;
      }

      try {
        const [{ data: profile }, { data: workspace }] = await Promise.all([
          supabase.from('profiles').select('full_name, role, facility_id').eq('id', authUser.id).maybeSingle(),
          supabase.from('medmesh_workspaces').select('state_json').eq('user_id', authUser.id).maybeSingle(),
        ]);

        if (cancelled) return;
        setUser(mapSupabaseUser(authUser, profile));

        if (
          workspace?.state_json &&
          Array.isArray(workspace.state_json.facilities) &&
          Array.isArray(workspace.state_json.inventory)
        ) {
          setState(workspace.state_json);
        } else {
          const initialWorkspace = createSeedData();
          setState(initialWorkspace);
          await supabase.from('medmesh_workspaces').upsert(
            {
              user_id: authUser.id,
              workspace_key: 'default',
              state_json: initialWorkspace,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        }
        hydratedRemoteRef.current = true;
      } catch (err) {
        console.warn('MedMesh: Supabase sync fallback to local cache.', err);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      hydrateUserAndWorkspace(data?.session?.user || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        hydrateUserAndWorkspace(session.user);
      } else {
        hydratedRemoteRef.current = false;
        setUser((prev) => (prev?.authProvider === 'supabase' ? null : prev));
      }
    });

    return () => {
      cancelled = true;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Persist application state locally AND sync debounced snapshots to Supabase when authenticated
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('MedMesh: unable to persist state to localStorage.', err);
    }

    if (isSupabaseConfigured && supabase && user?.authProvider === 'supabase' && hydratedRemoteRef.current) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        supabase
          .from('medmesh_workspaces')
          .upsert(
            {
              user_id: user.id,
              workspace_key: 'default',
              state_json: state,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          )
          .then(({ error }) => {
            if (error) console.warn('MedMesh: Supabase workspace sync warning:', error.message);
          });
      }, 700);
    }

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, user]);

  // Persist local preview session only (Supabase sessions are managed by the Supabase client)
  useEffect(() => {
    try {
      if (user && user.authProvider === 'local') localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      else localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (err) {
      console.warn('MedMesh: unable to persist session.', err);
    }
  }, [user]);

  // Live intelligence calculations: baseline (1.0x) and active simulated state
  const baselineAnalytics = useMemo(
    () => computeIntelligence(state, DEFAULT_SIMULATION),
    [state]
  );
  const analytics = useMemo(
    () => computeIntelligence(state, simulation),
    [state, simulation]
  );
  const isSimulationActive =
    simulation.demandMultiplier !== 1.0 || simulation.supplierDelayDays !== 0;

  const setSimulation = useCallback((nextSim) => {
    setSimulationState((prev) => ({
      ...DEFAULT_SIMULATION,
      ...(typeof nextSim === 'function' ? nextSim(prev) : nextSim),
    }));
  }, []);

  const resetSimulation = useCallback(() => {
    setSimulationState(DEFAULT_SIMULATION);
  }, []);

  // Toast notifications helper
  const addToast = useCallback((message, type = 'info', title = '') => {
    const id = generateId('TST');
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const actorInfo = useCallback(
    () => ({
      actor: user ? user.name : 'Operations Lead',
      role: user ? user.role : 'System Administrator',
    }),
    [user]
  );

  // =========================================================================
  // AUTHENTICATION (Supabase Auth with Seamless Local Fallback)
  // =========================================================================
  const loginWithCredentials = useCallback(
    async (email, password) => {
      const cleanEmail = (email || '').trim().toLowerCase();

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error || !data?.user) {
          return { ok: false, error: error?.message || 'Invalid email or password.' };
        }
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, role, facility_id')
          .eq('id', data.user.id)
          .maybeSingle();
        const mapped = mapSupabaseUser(data.user, profile);
        setUser(mapped);
        addToast(`Welcome back, ${mapped.name}`, 'success', 'Signed In');
        return { ok: true, user: mapped };
      }

      return { ok: false, error: 'Authentication service is not configured. Please contact your administrator.' };
    },
    [addToast]
  );

  const signUpWithEmail = useCallback(
    async ({ email, password, fullName, role = 'System Administrator', facilityId = null }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          error: 'Account registration is currently unavailable. Please contact your administrator.',
        };
      }
      const { data, error } = await supabase.auth.signUp({
        email: (email || '').trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName?.trim() || 'Hospital Operator', role, facility_id: facilityId },
        },
      });
      if (error) return { ok: false, error: error.message };
      if (data?.user && data?.session) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, role, facility_id')
          .eq('id', data.user.id)
          .maybeSingle();
        const mapped = mapSupabaseUser(data.user, profile);
        setUser(mapped);
        addToast(`Account created for ${mapped.name}.`, 'success', 'Workspace Ready');
        return { ok: true, user: mapped, needsConfirmation: false };
      }
      addToast('Verification email sent. Please confirm your inbox to sign in.', 'info', 'Check Your Email');
      return { ok: true, needsConfirmation: true };
    },
    [addToast]
  );

  const loginAsRole = useCallback(
    (userId) => {
      if (!ROLE_PREVIEW_ENABLED) return null;
      const match = DEMO_USERS.find((u) => u.id === userId) || DEMO_USERS[0];
      const { password: _pw, ...safeUser } = match;
      // Never mutate the role of a verified Supabase session
      setUser((prev) => (prev?.authProvider === 'supabase' ? prev : { ...safeUser, authProvider: 'local' }));
      addToast(`Role preview: ${safeUser.role}`, 'info', 'Preview Session');
      return safeUser;
    },
    [addToast]
  );

  const logout = useCallback(async () => {
    if (isSupabaseConfigured && supabase && user?.authProvider === 'supabase') {
      await supabase.auth.signOut();
    }
    hydratedRemoteRef.current = false;
    setUser(null);
    // Clear cached workspace so the next operator on a shared device never sees this data
    const fresh = createSeedData();
    setState(fresh);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    addToast('You have been signed out.', 'info', 'Signed Out');
  }, [addToast, user]);

  const updateProfile = useCallback(
    (updates) => {
      // Role and facility are server-managed and can never be edited client-side
      const { role: _r, facilityId: _f, ...safeUpdates } = updates || {};
      setUser((prev) => (prev ? { ...prev, ...safeUpdates } : prev));
      addToast('Profile details updated.', 'success', 'Profile Saved');
    },
    [addToast]
  );

  // =========================================================================
  // FACILITY MANAGEMENT
  // =========================================================================
  const addFacility = useCallback(
    (facilityInput) => {
      const { actor, role } = actorInfo();
      const id = generateId('FAC');
      const nextLetter = String.fromCharCode(65 + state.facilities.length);
      const code = facilityInput.code?.trim() || `Facility ${nextLetter}`;
      const newFacility = {
        id,
        code,
        name: facilityInput.name.trim(),
        shortName: facilityInput.shortName?.trim() || `${code} (${facilityInput.name.trim().slice(0, 20)})`,
        type: facilityInput.type || 'Community Acute Clinic',
        region: facilityInput.region?.trim() || 'Bengaluru Region',
        city: facilityInput.city?.trim() || 'Bengaluru',
        address: facilityInput.address?.trim() || '',
        beds: Number(facilityInput.beds) || 100,
        coldChainCapable: Boolean(facilityInput.coldChainCapable),
        manager: facilityInput.manager?.trim() || actor,
        contactPhone: facilityInput.contactPhone?.trim() || '+91 80 2670 0000',
        status: 'Active',
        coordinates: { lat: 12.97, lng: 77.59 },
      };

      setState((prev) => ({
        ...prev,
        facilities: [...prev.facilities, newFacility],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: new Date().toISOString(),
            actor,
            role,
            category: 'Facility',
            action: 'Facility Added',
            details: `Added healthcare facility ${newFacility.name} (${newFacility.city}, ${newFacility.beds} beds).`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`${newFacility.name} added to network.`, 'success', 'Facility Created');
      return newFacility;
    },
    [actorInfo, addToast, state.facilities.length]
  );

  const updateFacility = useCallback(
    (facilityId, updates) => {
      const { actor, role } = actorInfo();
      setState((prev) => ({
        ...prev,
        facilities: prev.facilities.map((f) => (f.id === facilityId ? { ...f, ...updates } : f)),
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: new Date().toISOString(),
            actor,
            role,
            category: 'Facility',
            action: 'Facility Updated',
            details: `Updated details for facility ${updates.name || facilityId}.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast('Facility details saved.', 'success', 'Facility Updated');
    },
    [actorInfo, addToast]
  );

  const toggleFacilityStatus = useCallback(
    (facilityId) => {
      const { actor, role } = actorInfo();
      const target = state.facilities.find((f) => f.id === facilityId);
      if (!target) return;
      const nextStatus = target.status === 'Active' ? 'Inactive' : 'Active';
      setState((prev) => ({
        ...prev,
        facilities: prev.facilities.map((f) => (f.id === facilityId ? { ...f, status: nextStatus } : f)),
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: new Date().toISOString(),
            actor,
            role,
            category: 'Facility',
            action: nextStatus === 'Active' ? 'Facility Reactivated' : 'Facility Deactivated',
            details: `Changed status of ${target.name} to ${nextStatus}.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`${target.code} marked as ${nextStatus}.`, nextStatus === 'Active' ? 'success' : 'warning', 'Status Updated');
    },
    [actorInfo, addToast, state.facilities]
  );

  // =========================================================================
  // INVENTORY MANAGEMENT (Batch-Level CRUD, Stock Adjustments, CSV Import)
  // =========================================================================
  const addInventoryBatch = useCallback(
    (batchInput) => {
      const { actor, role } = actorInfo();
      const cleanName = batchInput.medicineName.trim();
      const matchedMed = state.inventory.find(
        (b) => b.medicineName.toLowerCase() === cleanName.toLowerCase()
      );
      const resolvedMedicineId = (
        batchInput.medicineId?.trim() ||
        matchedMed?.medicineId ||
        generateId('MED')
      ).toUpperCase();

      const newBatch = {
        id: generateId('INV'),
        medicineId: resolvedMedicineId,
        medicineName: cleanName,
        category: batchInput.category || matchedMed?.category || 'Antibiotics',
        manufacturer: batchInput.manufacturer?.trim() || matchedMed?.manufacturer || 'MedCore Pharma',
        batchNumber: batchInput.batchNumber.trim().toUpperCase(),
        quantity: Math.max(0, Number(batchInput.quantity) || 0),
        minThreshold: Math.max(1, Number(batchInput.minThreshold) || 15),
        unit: batchInput.unit?.trim() || matchedMed?.unit || 'units',
        manufacturingDate: batchInput.manufacturingDate || getTodayISO(),
        expiryDate: batchInput.expiryDate || addDaysISO(getTodayISO(), 180),
        facilityId: batchInput.facilityId,
        supplier: batchInput.supplier?.trim() || matchedMed?.supplier || 'Apex Clinical Supply',
        avgDailyConsumption: Math.max(0.1, Number(batchInput.avgDailyConsumption) || 2),
        leadTimeDays: Math.max(1, Number(batchInput.leadTimeDays) || 5),
        unitCost: Math.max(1, Number(batchInput.unitCost) || matchedMed?.unitCost || 15),
        coldChainRequired: Boolean(batchInput.coldChainRequired),
        trendFactor: 1.0,
      };

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        inventory: [newBatch, ...prev.inventory],
        transactions: [
          {
            id: generateId('TXN'),
            timestamp: now,
            type: 'Batch Added',
            facilityId: newBatch.facilityId,
            medicineId: newBatch.medicineId,
            medicineName: newBatch.medicineName,
            batchNumber: newBatch.batchNumber,
            delta: newBatch.quantity,
            resultingQty: newBatch.quantity,
            unit: newBatch.unit,
            actor,
            note: `New batch registered (Expiry: ${newBatch.expiryDate})`,
          },
          ...prev.transactions,
        ],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Inventory',
            action: 'Batch Created',
            details: `Added ${newBatch.quantity} ${newBatch.unit} of ${newBatch.medicineName} (Batch ${newBatch.batchNumber}).`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Added batch ${newBatch.batchNumber} (${newBatch.medicineName}).`, 'success', 'Inventory Added');
      return newBatch;
    },
    [actorInfo, addToast, state.inventory]
  );

  const updateInventoryBatch = useCallback(
    (batchId, updates) => {
      const { actor, role } = actorInfo();
      const existing = state.inventory.find((b) => b.id === batchId);
      if (!existing) return;
      const cleanQty = Math.max(0, Number(updates.quantity ?? existing.quantity));
      const delta = cleanQty - existing.quantity;
      const now = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((b) =>
          b.id === batchId
            ? {
                ...b,
                ...updates,
                quantity: cleanQty,
                minThreshold: Math.max(1, Number(updates.minThreshold ?? b.minThreshold)),
                avgDailyConsumption: Math.max(0.1, Number(updates.avgDailyConsumption ?? b.avgDailyConsumption)),
                leadTimeDays: Math.max(1, Number(updates.leadTimeDays ?? b.leadTimeDays)),
                unitCost: Math.max(1, Number(updates.unitCost ?? b.unitCost)),
              }
            : b
        ),
        transactions:
          delta !== 0
            ? [
                {
                  id: generateId('TXN'),
                  timestamp: now,
                  type: delta > 0 ? 'Adjustment (+)' : 'Adjustment (-)',
                  facilityId: updates.facilityId || existing.facilityId,
                  medicineId: updates.medicineId || existing.medicineId,
                  medicineName: updates.medicineName || existing.medicineName,
                  batchNumber: updates.batchNumber || existing.batchNumber,
                  delta,
                  resultingQty: cleanQty,
                  unit: updates.unit || existing.unit,
                  actor,
                  note: 'Batch record edited',
                },
                ...prev.transactions,
              ]
            : prev.transactions,
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Inventory',
            action: 'Batch Updated',
            details: `Edited ${existing.medicineName} (Batch ${existing.batchNumber}); quantity: ${existing.quantity} → ${cleanQty}.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Updated batch ${existing.batchNumber}.`, 'success', 'Batch Saved');
    },
    [actorInfo, addToast, state.inventory]
  );

  const adjustStock = useCallback(
    (batchId, deltaQty, reason = 'Manual Stock Adjustment') => {
      const { actor, role } = actorInfo();
      const res = applyStockAdjustment(state, { batchId, deltaQty, reason, actor, role });
      if (!res.ok) return res;
      setState(res.state);
      addToast(
        `${res.batch.batchNumber}: ${res.delta > 0 ? '+' : ''}${res.delta} ${res.batch.unit} (Now ${res.nextQty})`,
        'success',
        'Stock Adjusted'
      );
      return { ok: true };
    },
    [actorInfo, addToast, state]
  );

  const deleteInventoryBatch = useCallback(
    (batchId, reason = 'Batch Deleted / Disposed') => {
      const { actor, role } = actorInfo();
      const existing = state.inventory.find((b) => b.id === batchId);
      if (!existing) return;
      const now = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((b) => b.id !== batchId),
        transactions: [
          {
            id: generateId('TXN'),
            timestamp: now,
            type: reason.toLowerCase().includes('quarantine') ? 'Expired Disposal' : 'Batch Removed',
            facilityId: existing.facilityId,
            medicineId: existing.medicineId,
            medicineName: existing.medicineName,
            batchNumber: existing.batchNumber,
            delta: -existing.quantity,
            resultingQty: 0,
            unit: existing.unit,
            actor,
            note: reason,
          },
          ...prev.transactions,
        ],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Inventory',
            action: reason.toLowerCase().includes('quarantine') ? 'Expired Batch Disposed' : 'Batch Deleted',
            details: `Removed batch ${existing.batchNumber} (${existing.quantity} ${existing.unit} of ${existing.medicineName}) — ${reason}.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Removed batch ${existing.batchNumber}.`, 'warning', 'Batch Removed');
    },
    [actorInfo, addToast, state.inventory]
  );

  const importInventoryBatches = useCallback(
    (records) => {
      const { actor, role } = actorInfo();
      const now = new Date().toISOString();
      const validFacilities = new Set(state.facilities.map((f) => f.id));
      const fallbackFacilityId = state.facilities[0]?.id || 'FAC-A';

      const newBatches = records.map((r) => {
        const facId = validFacilities.has(r.facilityId) ? r.facilityId : fallbackFacilityId;
        return {
          id: generateId('INV'),
          medicineId: (r.medicineId || generateId('MED')).toUpperCase(),
          medicineName: r.medicineName || 'Imported Medicine',
          category: r.category || 'Antibiotics',
          manufacturer: r.manufacturer || 'MedCore Pharma',
          batchNumber: (r.batchNumber || generateId('IMP')).toUpperCase(),
          quantity: Math.max(0, Number(r.quantity) || 0),
          minThreshold: Math.max(1, Number(r.minThreshold) || 15),
          unit: r.unit || 'units',
          manufacturingDate: r.manufacturingDate || getTodayISO(),
          expiryDate: r.expiryDate || addDaysISO(getTodayISO(), 180),
          facilityId: facId,
          supplier: r.supplier || 'Imported Supplier',
          avgDailyConsumption: Math.max(0.1, Number(r.avgDailyConsumption) || 2),
          leadTimeDays: Math.max(1, Number(r.leadTimeDays) || 5),
          unitCost: Math.max(1, Number(r.unitCost) || 15),
          coldChainRequired: String(r.coldChainRequired).toLowerCase() === 'true',
          trendFactor: 1.0,
        };
      });

      setState((prev) => ({
        ...prev,
        inventory: [...newBatches, ...prev.inventory],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Inventory',
            action: 'CSV Import',
            details: `Imported ${newBatches.length} inventory batch record(s) via CSV.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Imported ${newBatches.length} batch record(s) into inventory.`, 'success', 'CSV Import Complete');
    },
    [actorInfo, addToast, state.facilities]
  );

  // =========================================================================
  // SMART REDISTRIBUTION WORKFLOW (Approve -> Pending -> In Transit -> Completed)
  // =========================================================================
  const approveRedistributionProposal = useCallback(
    (proposal, customQuantity = null) => {
      const { actor, role } = actorInfo();
      const res = applyApproveProposal(state, { proposal, customQuantity, actor, role });
      if (!res.ok) {
        addToast(res.error, 'error', 'Validation Failed');
        return res;
      }
      setState(res.state);
      addToast(
        `Transfer ${res.transfer.id} approved (${res.transfer.quantity} ${proposal.unit} → ${proposal.destinationFacilityCode}).`,
        'success',
        'Redistribution Approved'
      );
      return { ok: true, transfer: res.transfer };
    },
    [actorInfo, addToast, state]
  );

  // One-click atomic Approve & Complete Delivery (rebalances both facilities immediately)
  const executeRedistributionImmediately = useCallback(
    (proposal, customQuantity = null) => {
      const { actor, role } = actorInfo();
      const res = applyImmediateRedistribution(state, { proposal, customQuantity, actor, role });
      if (!res.ok) {
        addToast(res.error, 'error', 'Transfer Failed');
        return res;
      }
      setState(res.state);
      addToast(
        `Transferred ${res.transfer.quantity} ${proposal.unit} (${proposal.sourceFacilityCode} → ${proposal.destinationFacilityCode}). Inventories updated!`,
        'success',
        'Transfer Completed'
      );
      return { ok: true, transfer: res.transfer };
    },
    [actorInfo, addToast, state]
  );

  const rejectRedistributionProposal = useCallback(
    (proposal, reason = 'Deferred by operations reviewer') => {
      const { actor, role } = actorInfo();
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        rejectedProposals: [
          {
            id: generateId('REJ'),
            proposalKey: proposal.proposalKey,
            medicineName: proposal.medicineName,
            sourceFacilityCode: proposal.sourceFacilityCode,
            destinationFacilityCode: proposal.destinationFacilityCode,
            quantity: proposal.recommendedQty,
            unit: proposal.unit,
            reason,
            rejectedBy: actor,
            timestamp: now,
          },
          ...(prev.rejectedProposals || []),
        ],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Redistribution',
            action: 'Proposal Rejected',
            details: `Rejected proposal ${proposal.sourceFacilityCode} → ${proposal.destinationFacilityCode} (${proposal.recommendedQty} ${proposal.unit} ${proposal.medicineName}). Reason: ${reason}.`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Proposal rejected and logged.`, 'warning', 'Proposal Rejected');
    },
    [actorInfo, addToast]
  );

  const restoreRejectedProposal = useCallback(
    (proposalKey) => {
      setState((prev) => ({
        ...prev,
        rejectedProposals: (prev.rejectedProposals || []).filter((r) => r.proposalKey !== proposalKey),
      }));
      addToast('Proposal restored to active recommendations.', 'info', 'Proposal Restored');
    },
    [addToast]
  );

  const updateTransferStatus = useCallback(
    (transferId, nextStatus) => {
      const { actor, role } = actorInfo();
      const res = applyTransferStatusChange(state, { transferId, nextStatus, actor, role });
      if (!res.ok) {
        addToast(res.error, 'error', 'Transfer Failed');
        return res;
      }
      setState(res.state);
      if (nextStatus === 'Completed') {
        addToast(
          `Transfer ${transferId} completed! Both ${res.srcCode} and ${res.dstCode} inventories updated.`,
          'success',
          'Inventory Rebalanced'
        );
      } else {
        addToast(`Transfer ${transferId} marked as ${nextStatus}.`, 'info', 'Transfer Updated');
      }
      return { ok: true };
    },
    [actorInfo, addToast, state]
  );

  // =========================================================================
  // PROCUREMENT WORKFLOW
  // =========================================================================
  const createProcurementOrder = useCallback(
    (orderInput) => {
      const { actor, role } = actorInfo();
      const qty = Math.max(1, Math.round(Number(orderInput.quantity) || 0));
      const unitCost = Math.max(1, Number(orderInput.unitCost) || 15);
      const now = new Date().toISOString();
      const leadDays = Number(orderInput.leadTimeDays) || 5;
      const cleanName = (orderInput.medicineName || '').trim();
      const matchedMed = state.inventory.find(
        (b) => b.medicineName.toLowerCase() === cleanName.toLowerCase()
      );
      const resolvedMedId = matchedMed
        ? matchedMed.medicineId
        : orderInput.medicineId && state.inventory.some((b) => b.medicineId === orderInput.medicineId && b.medicineName.toLowerCase() === cleanName.toLowerCase())
          ? orderInput.medicineId
          : generateId('MED');

      const newOrder = {
        id: generateId('PO'),
        medicineId: resolvedMedId,
        medicineName: cleanName,
        facilityId: orderInput.facilityId,
        supplier: orderInput.supplier || 'Apex Clinical Supply',
        quantity: qty,
        unit: orderInput.unit || 'units',
        unitCost,
        estimatedCost: Number((qty * unitCost).toFixed(2)),
        status: 'Pending Approval',
        priority: orderInput.priority || 'High',
        requestedBy: actor,
        approvedBy: null,
        expectedDeliveryDate: addDaysISO(getTodayISO(), leadDays),
        rationale: orderInput.rationale || 'Procurement request created via MedMesh planning engine.',
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        procurementOrders: [newOrder, ...prev.procurementOrders],
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: now,
            actor,
            role,
            category: 'Procurement',
            action: 'PO Created',
            details: `Created ${newOrder.id} for ${qty} ${newOrder.unit} of ${newOrder.medicineName} (Est. ₹${newOrder.estimatedCost.toLocaleString('en-IN')}).`,
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Created procurement request ${newOrder.id}.`, 'success', 'Purchase Request Created');
      return newOrder;
    },
    [actorInfo, addToast, state.inventory]
  );

  const updateProcurementStatus = useCallback(
    (orderId, nextStatus) => {
      const { actor, role } = actorInfo();
      const res = applyProcurementStatusChange(state, { orderId, nextStatus, actor, role });
      if (!res.ok) return;
      setState(res.state);
      if (nextStatus === 'Received') {
        addToast(
          `Received ${orderId} — ${res.order.quantity} ${res.order.unit} added to inventory!`,
          'success',
          'Stock Replenished'
        );
      } else {
        addToast(`Purchase order ${orderId} marked as ${nextStatus}.`, 'info', 'Procurement Updated');
      }
    },
    [actorInfo, addToast, state]
  );

  // =========================================================================
  // NOTIFICATIONS, SETTINGS & RESET DEMO DATA
  // =========================================================================
  const toggleNotificationRead = useCallback((notificationId) => {
    setState((prev) => {
      const exists = (prev.readNotificationIds || []).includes(notificationId);
      return {
        ...prev,
        readNotificationIds: exists
          ? prev.readNotificationIds.filter((id) => id !== notificationId)
          : [...(prev.readNotificationIds || []), notificationId],
      };
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const allIds = analytics.notifications.map((n) => n.id);
    setState((prev) => ({
      ...prev,
      readNotificationIds: Array.from(new Set([...(prev.readNotificationIds || []), ...allIds])),
    }));
    addToast('All notifications marked as read.', 'info', 'Notifications Cleared');
  }, [addToast, analytics.notifications]);

  const updateSettings = useCallback(
    (newSettings) => {
      const { actor, role } = actorInfo();
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...newSettings },
        auditLogs: [
          {
            id: generateId('AUD'),
            timestamp: new Date().toISOString(),
            actor,
            role,
            category: 'Settings',
            action: 'Thresholds Updated',
            details: 'Updated MedMesh intelligence engine thresholds and alert parameters.',
          },
          ...prev.auditLogs,
        ],
      }));
      addToast('Intelligence thresholds updated — forecasts recalculated live.', 'success', 'Settings Saved');
    },
    [actorInfo, addToast]
  );

  const resetNetworkData = useCallback(() => {
    const fresh = createSeedData();
    setState(fresh);
    setSimulationState(DEFAULT_SIMULATION);
    setResetCounter((c) => c + 1);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore storage quota issues
    }
    addToast(
      'Regional supply network dataset restored to baseline state.',
      'success',
      'Dataset Restored'
    );
  }, [addToast]);

  const value = useMemo(
    () => ({
      state,
      analytics,
      baselineAnalytics,
      simulation,
      isSimulationActive,
      setSimulation,
      resetSimulation,
      resetCounter,
      user,
      authLoading,
      storageMode,
      isSupabaseConfigured,
      toasts,
      addToast,
      dismissToast,
      loginWithCredentials,
      signUpWithEmail,
      loginAsRole,
      loginAsDemoRole: loginAsRole,
      logout,
      updateProfile,
      addFacility,
      updateFacility,
      toggleFacilityStatus,
      addInventoryBatch,
      updateInventoryBatch,
      adjustStock,
      deleteInventoryBatch,
      importInventoryBatches,
      approveRedistributionProposal,
      executeRedistributionImmediately,
      rejectRedistributionProposal,
      restoreRejectedProposal,
      updateTransferStatus,
      createProcurementOrder,
      updateProcurementStatus,
      toggleNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      resetNetworkData,
      resetDemoData: resetNetworkData,
    }),
    [
      state,
      analytics,
      baselineAnalytics,
      simulation,
      isSimulationActive,
      setSimulation,
      resetSimulation,
      resetCounter,
      user,
      authLoading,
      storageMode,
      toasts,
      addToast,
      dismissToast,
      loginWithCredentials,
      signUpWithEmail,
      loginAsRole,
      logout,
      updateProfile,
      addFacility,
      updateFacility,
      toggleFacilityStatus,
      addInventoryBatch,
      updateInventoryBatch,
      adjustStock,
      deleteInventoryBatch,
      importInventoryBatches,
      approveRedistributionProposal,
      executeRedistributionImmediately,
      rejectRedistributionProposal,
      restoreRejectedProposal,
      updateTransferStatus,
      createProcurementOrder,
      updateProcurementStatus,
      toggleNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      resetNetworkData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
