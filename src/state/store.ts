import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { DEFAULT_PARAMS, cloneParams } from '../lib/finance/defaults';
import { applyPatch, presetParams, type ParamsPatch, type Preset } from '../lib/finance/presets';
import type { AssetKey, AssetClassParams, SimulationParams } from '../lib/finance/types';
import { clamp, uid } from '../lib/math';
import { normalizeAllocation, sanitizeParams } from './sanitize';

export type AnalysisTab = 'projection' | 'compare' | 'table' | 'goal' | 'learn';
export type CompareMode = 'overlay' | 'split';
export type TableFilter = 'yearly' | 'five';
export type ControlsTab = 'savings' | 'allocation' | 'advanced';
export type ThemeMode = 'light' | 'dark';
export type LayerKey = 'invested' | 'gains' | 'tax' | 'cone' | 'noFees' | 'scenarioA';

export interface Scenario {
  label: string;
  params: SimulationParams;
  frozenAt: number;
}

export interface Profile {
  id: string;
  name: string;
  params: SimulationParams;
  savedAt: number;
}

export interface UiState {
  activeTab: AnalysisTab;
  compareMode: CompareMode;
  tableFilter: TableFilter;
  layers: Record<LayerKey, boolean>;
  exploded: boolean;
  autoOrbit: boolean;
  controlsTab: ControlsTab;
  theme: ThemeMode;
  goalTarget: number;
  locks: Record<AssetKey, boolean>;
  /** Lessons of the "Apprendre" view marked as read. */
  learned: string[];
  /** The beginner walkthrough has been completed or dismissed. */
  onboarded: boolean;
}

export const DEFAULT_UI: UiState = {
  activeTab: 'projection',
  compareMode: 'overlay',
  tableFilter: 'yearly',
  layers: { invested: true, gains: true, tax: true, cone: true, noFees: false, scenarioA: true },
  exploded: false,
  autoOrbit: true,
  controlsTab: 'savings',
  theme: 'light',
  goalTarget: 250_000,
  locks: { equities: false, savings: false, bonds: false },
  learned: [],
  onboarded: false,
};

export interface ExportPayload {
  app: 'wealth-lab';
  version: number;
  exportedAt: string;
  state: {
    params: SimulationParams;
    scenarioA: Scenario | null;
    scenarioBLabel: string;
    profiles: Profile[];
    ui: UiState;
  };
}

interface AppState {
  params: SimulationParams;
  scenarioA: Scenario | null;
  scenarioBLabel: string;
  profiles: Profile[];
  ui: UiState;

  setParams: (patch: ParamsPatch) => void;
  setParam: <K extends keyof Omit<SimulationParams, 'allocation'>>(key: K, value: SimulationParams[K]) => void;
  setWeight: (key: AssetKey, value: number) => void;
  setBoundary: (index: 0 | 1, position: number) => void;
  setAsset: (key: AssetKey, field: keyof Omit<AssetClassParams, 'weight'>, value: number) => void;
  toggleLock: (key: AssetKey) => void;
  rebalanceEqually: () => void;
  resetParams: () => void;
  applyPreset: (preset: Preset) => void;
  /** Applies a patch on top of the current parameters (lessons, onboarding). */
  applyTry: (t: {
    params: ParamsPatch;
    tab?: AnalysisTab;
    goal?: number;
    compareA?: { label: string; params: ParamsPatch; labelB: string };
    label?: string;
    replace?: boolean;
  }) => void;
  toggleLearned: (id: string, value?: boolean) => void;
  freezeScenarioA: (label?: string) => void;
  clearScenarioA: () => void;
  swapScenarios: () => void;
  applyVariant: (patch: ParamsPatch | ((p: SimulationParams) => ParamsPatch), label: string) => void;
  saveProfile: (name: string) => Profile;
  loadProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  setUi: (patch: Partial<UiState>) => void;
  toggleLayer: (key: LayerKey) => void;
  exportData: () => ExportPayload;
  importData: (raw: unknown) => { ok: true } | { ok: false; error: string };
}

/* ------------------------------------------------------------------------------------------------
 * Debounced, failure-tolerant localStorage (private mode, quota…) with a save-status channel.
 * ---------------------------------------------------------------------------------------------- */

type SaveStatus = { status: 'idle' | 'pending' | 'saved' | 'error'; at: number };
type Listener = (s: SaveStatus) => void;
const saveListeners = new Set<Listener>();
let saveStatus: SaveStatus = { status: 'idle', at: 0 };
const emitSave = (s: SaveStatus) => {
  saveStatus = s;
  saveListeners.forEach((l) => l(s));
};
export const saveChannel = {
  get: () => saveStatus,
  subscribe: (l: Listener) => {
    saveListeners.add(l);
    return () => {
      saveListeners.delete(l);
    };
  },
};

let pendingWrite: { name: string; value: string } | null = null;
let writeTimer: ReturnType<typeof setTimeout> | undefined;

function flushWrite() {
  if (!pendingWrite) return;
  const { name, value } = pendingWrite;
  pendingWrite = null;
  try {
    window.localStorage.setItem(name, value);
    emitSave({ status: 'saved', at: Date.now() });
  } catch {
    emitSave({ status: 'error', at: Date.now() });
  }
}

const debouncedStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    pendingWrite = { name, value };
    emitSave({ status: 'pending', at: Date.now() });
    clearTimeout(writeTimer);
    writeTimer = setTimeout(flushWrite, 350);
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* storage unavailable — nothing to remove */
    }
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushWrite);
  window.addEventListener('beforeunload', flushWrite);
}

/* ------------------------------------------------------------------------------------------------
 * Allocation helpers
 * ---------------------------------------------------------------------------------------------- */

const KEYS: AssetKey[] = ['equities', 'savings', 'bonds'];

function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const shares = sum > 0 ? weights.map((w) => (w / sum) * total) : weights.map(() => total / weights.length);
  const floors = shares.map(Math.floor);
  let rest = Math.round(total - floors.reduce((a, b) => a + b, 0));
  const order = shares.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i] += 1;
    rest -= 1;
  }
  return floors;
}

export function describeAllocation(p: SimulationParams): string {
  const a = p.allocation;
  return `${a.equities.weight}/${a.bonds.weight}/${a.savings.weight}`;
}

function autoLabel(p: SimulationParams): string {
  return `${describeAllocation(p)} · ${Math.round(p.monthlyContribution)} €/mois · ${p.years} ans`;
}

/* ------------------------------------------------------------------------------------------------
 * Store
 * ---------------------------------------------------------------------------------------------- */

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      params: cloneParams(DEFAULT_PARAMS),
      scenarioA: null,
      scenarioBLabel: 'Scénario actuel',
      profiles: [],
      ui: { ...DEFAULT_UI, layers: { ...DEFAULT_UI.layers }, locks: { ...DEFAULT_UI.locks } },

      setParams: (patch) => set((s) => ({ params: normalizeAllocation(applyPatch(s.params, patch)) })),

      setParam: (key, value) => set((s) => ({ params: { ...s.params, [key]: value } })),

      setWeight: (key, value) =>
        set((s) => {
          const { locks } = s.ui;
          const w = KEYS.map((k) => s.params.allocation[k].weight);
          const idx = KEYS.indexOf(key);
          const free = KEYS.map((k, i) => i !== idx && !locks[k]);
          const lockedSum = KEYS.reduce((acc, k, i) => (i !== idx && locks[k] ? acc + w[i] : acc), 0);
          if (!free.some(Boolean)) return s;
          const v = clamp(Math.round(value), 0, 100 - lockedSum);
          const remaining = 100 - lockedSum - v;
          const freeIdx = KEYS.map((_, i) => i).filter((i) => free[i]);
          const shares = distribute(
            remaining,
            freeIdx.map((i) => w[i]),
          );
          const next = cloneParams(s.params);
          next.allocation[key].weight = v;
          freeIdx.forEach((i, j) => {
            next.allocation[KEYS[i]].weight = shares[j];
          });
          return { params: next };
        }),

      setBoundary: (index, position) =>
        set((s) => {
          const a = s.params.allocation;
          const next = cloneParams(s.params);
          const pos = Math.round(position);
          if (index === 0) {
            const span = a.equities.weight + a.bonds.weight;
            const eq = clamp(pos, 0, span);
            next.allocation.equities.weight = eq;
            next.allocation.bonds.weight = span - eq;
          } else {
            const lo = a.equities.weight;
            const cut = clamp(pos, lo, 100);
            next.allocation.bonds.weight = cut - lo;
            next.allocation.savings.weight = 100 - cut;
          }
          return { params: next };
        }),

      setAsset: (key, field, value) =>
        set((s) => {
          const next = cloneParams(s.params);
          next.allocation[key][field] = value;
          return { params: next };
        }),

      toggleLock: (key) => set((s) => ({ ui: { ...s.ui, locks: { ...s.ui.locks, [key]: !s.ui.locks[key] } } })),

      rebalanceEqually: () =>
        set((s) => {
          const next = cloneParams(s.params);
          const shares = distribute(100, [1, 1, 1]);
          KEYS.forEach((k, i) => {
            next.allocation[k].weight = shares[i];
          });
          return { params: next, ui: { ...s.ui, locks: { equities: false, savings: false, bonds: false } } };
        }),

      resetParams: () =>
        set((s) => ({
          params: cloneParams(DEFAULT_PARAMS),
          scenarioA: null,
          scenarioBLabel: 'Scénario actuel',
          ui: { ...s.ui, locks: { equities: false, savings: false, bonds: false } },
        })),

      applyPreset: (preset) =>
        set((s) => {
          const params = normalizeAllocation(presetParams(preset));
          const ui: UiState = { ...s.ui, locks: { equities: false, savings: false, bonds: false } };
          if (preset.tab) ui.activeTab = preset.tab;
          if (preset.goal) ui.goalTarget = preset.goal;
          if (preset.comparison) {
            ui.layers = { ...ui.layers, scenarioA: true };
            return {
              params,
              ui,
              scenarioA: {
                label: preset.comparison.labelA,
                params: normalizeAllocation(applyPatch(params, preset.comparison.a)),
                frozenAt: Date.now(),
              },
              scenarioBLabel: preset.comparison.labelB,
            };
          }
          return { params, ui, scenarioBLabel: preset.title };
        }),

      applyTry: (t) =>
        set((s) => {
          const base = t.replace ? cloneParams(DEFAULT_PARAMS) : s.params;
          const params = normalizeAllocation(applyPatch(base, t.params));
          const ui: UiState = { ...s.ui, locks: { equities: false, savings: false, bonds: false } };
          if (t.tab) ui.activeTab = t.tab;
          if (t.goal) ui.goalTarget = t.goal;
          if (t.compareA) {
            ui.layers = { ...ui.layers, scenarioA: true };
            return {
              params,
              ui,
              scenarioA: {
                label: t.compareA.label,
                params: normalizeAllocation(applyPatch(base, { ...t.params, ...t.compareA.params, allocation: { ...t.params.allocation, ...t.compareA.params.allocation } })),
                frozenAt: Date.now(),
              },
              scenarioBLabel: t.compareA.labelB,
            };
          }
          return { params, ui, scenarioBLabel: t.label ?? s.scenarioBLabel };
        }),

      toggleLearned: (id, value) =>
        set((s) => {
          const has = s.ui.learned.includes(id);
          const next = value ?? !has;
          if (next === has) return {};
          return { ui: { ...s.ui, learned: next ? [...s.ui.learned, id] : s.ui.learned.filter((x) => x !== id) } };
        }),

      freezeScenarioA: (label) =>
        set((s) => ({
          scenarioA: { label: label ?? autoLabel(s.params), params: cloneParams(s.params), frozenAt: Date.now() },
          scenarioBLabel: 'Scénario B',
          ui: { ...s.ui, layers: { ...s.ui.layers, scenarioA: true } },
        })),

      clearScenarioA: () => set({ scenarioA: null, scenarioBLabel: 'Scénario actuel' }),

      swapScenarios: () =>
        set((s) => {
          if (!s.scenarioA) return s;
          return {
            params: cloneParams(s.scenarioA.params),
            scenarioA: { label: s.scenarioBLabel, params: cloneParams(s.params), frozenAt: Date.now() },
            scenarioBLabel: s.scenarioA.label,
          };
        }),

      applyVariant: (patchOrFn, label) =>
        set((s) => {
          const scenarioA = s.scenarioA ?? {
            label: autoLabel(s.params),
            params: cloneParams(s.params),
            frozenAt: Date.now(),
          };
          const basis = scenarioA.params;
          const patch = typeof patchOrFn === 'function' ? patchOrFn(basis) : patchOrFn;
          return {
            scenarioA,
            params: normalizeAllocation(applyPatch(basis, patch)),
            scenarioBLabel: label,
            ui: { ...s.ui, activeTab: 'compare', layers: { ...s.ui.layers, scenarioA: true } },
          };
        }),

      saveProfile: (name) => {
        const profile: Profile = {
          id: uid('profile'),
          name: name.trim() || autoLabel(get().params),
          params: cloneParams(get().params),
          savedAt: Date.now(),
        };
        set((s) => ({ profiles: [profile, ...s.profiles].slice(0, 24) }));
        return profile;
      },

      loadProfile: (id) =>
        set((s) => {
          const p = s.profiles.find((x) => x.id === id);
          return p ? { params: sanitizeParams(p.params), scenarioBLabel: p.name } : s;
        }),

      deleteProfile: (id) => set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id) })),

      setUi: (patch) => set((s) => ({ ui: { ...s.ui, ...patch } })),

      toggleLayer: (key) => set((s) => ({ ui: { ...s.ui, layers: { ...s.ui.layers, [key]: !s.ui.layers[key] } } })),

      exportData: () => {
        const s = get();
        return {
          app: 'wealth-lab',
          version: 1,
          exportedAt: new Date().toISOString(),
          state: {
            params: s.params,
            scenarioA: s.scenarioA,
            scenarioBLabel: s.scenarioBLabel,
            profiles: s.profiles,
            ui: s.ui,
          },
        };
      },

      importData: (raw) => {
        if (!raw || typeof raw !== 'object') return { ok: false, error: 'Fichier illisible.' };
        const o = raw as Record<string, unknown>;
        const state = (o.app === 'wealth-lab' && o.state && typeof o.state === 'object' ? o.state : o) as Record<
          string,
          unknown
        >;
        if (!state.params && !('initialCapital' in state)) {
          return { ok: false, error: 'Aucune simulation WEALTH LAB trouvée dans ce fichier.' };
        }
        const restored = rehydrate(state.params ? state : { params: state });
        set(restored);
        return { ok: true };
      },
    }),
    {
      name: 'wealth-lab/v1',
      version: 1,
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (s) => ({
        params: s.params,
        scenarioA: s.scenarioA,
        scenarioBLabel: s.scenarioBLabel,
        profiles: s.profiles,
        ui: s.ui,
      }),
      merge: (persisted, current) => ({ ...current, ...rehydrate(persisted) }),
    },
  ),
);

/** Validates and completes any persisted / imported state. */
function rehydrate(input: unknown): Pick<AppState, 'params' | 'scenarioA' | 'scenarioBLabel' | 'profiles' | 'ui'> {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const ui = (o.ui && typeof o.ui === 'object' ? o.ui : {}) as Partial<UiState>;
  const tabs: AnalysisTab[] = ['projection', 'compare', 'table', 'goal', 'learn'];
  const sa = o.scenarioA as Partial<Scenario> | null | undefined;
  const profiles = Array.isArray(o.profiles) ? (o.profiles as Partial<Profile>[]) : [];
  return {
    params: sanitizeParams(o.params),
    scenarioA:
      sa && typeof sa === 'object' && sa.params
        ? {
            label: typeof sa.label === 'string' ? sa.label.slice(0, 80) : 'Scénario A',
            params: sanitizeParams(sa.params),
            frozenAt: typeof sa.frozenAt === 'number' ? sa.frozenAt : Date.now(),
          }
        : null,
    scenarioBLabel: typeof o.scenarioBLabel === 'string' ? o.scenarioBLabel.slice(0, 80) : 'Scénario actuel',
    profiles: profiles
      .filter((p) => p && typeof p === 'object' && p.params)
      .slice(0, 24)
      .map((p) => ({
        id: typeof p.id === 'string' ? p.id : uid('profile'),
        name: typeof p.name === 'string' ? p.name.slice(0, 60) : 'Profil',
        params: sanitizeParams(p.params),
        savedAt: typeof p.savedAt === 'number' ? p.savedAt : Date.now(),
      })),
    ui: {
      ...DEFAULT_UI,
      activeTab: tabs.includes(ui.activeTab as AnalysisTab) ? (ui.activeTab as AnalysisTab) : DEFAULT_UI.activeTab,
      compareMode: ui.compareMode === 'split' ? 'split' : 'overlay',
      tableFilter: ui.tableFilter === 'five' ? 'five' : 'yearly',
      layers: { ...DEFAULT_UI.layers, ...(ui.layers && typeof ui.layers === 'object' ? ui.layers : {}) },
      exploded: Boolean(ui.exploded),
      autoOrbit: ui.autoOrbit === undefined ? DEFAULT_UI.autoOrbit : Boolean(ui.autoOrbit),
      controlsTab: (['savings', 'allocation', 'advanced'] as const).includes(ui.controlsTab as ControlsTab)
        ? (ui.controlsTab as ControlsTab)
        : DEFAULT_UI.controlsTab,
      theme: ui.theme === 'dark' ? 'dark' : 'light',
      goalTarget:
        typeof ui.goalTarget === 'number' && Number.isFinite(ui.goalTarget)
          ? clamp(ui.goalTarget, 1_000, 50_000_000)
          : DEFAULT_UI.goalTarget,
      locks: { ...DEFAULT_UI.locks, ...(ui.locks && typeof ui.locks === 'object' ? ui.locks : {}) },
      learned: Array.isArray(ui.learned) ? ui.learned.filter((x): x is string => typeof x === 'string').slice(0, 100) : [],
      onboarded: Boolean(ui.onboarded),
    },
  };
}
