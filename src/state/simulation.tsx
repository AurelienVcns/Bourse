import { createContext, useContext, useDeferredValue, useMemo, type ReactNode } from 'react';
import { findTippingPoint, simulate, snapshotAt, yearlyRows } from '../lib/finance/engine';
import { runMonteCarlo } from '../lib/finance/montecarlo';
import type {
  MonteCarloResult,
  SimulationParams,
  SimulationResult,
  Snapshot,
  TippingPoint,
  YearRow,
} from '../lib/finance/types';
import { usePlayback } from './playback';
import { useAppStore } from './store';

export interface ScenarioData {
  label: string;
  params: SimulationParams;
  result: SimulationResult;
  rows: YearRow[];
  final: YearRow;
}

export interface SimulationData {
  params: SimulationParams;
  label: string;
  result: SimulationResult;
  rows: YearRow[];
  final: YearRow;
  mc: MonteCarloResult;
  /** Net value per year without any management fee (same display settings). */
  noFees: number[];
  tipping: TippingPoint;
  scenarioA: ScenarioData | null;
  /** Euros represented by one voxel of the 3D tower (constant over the horizon). */
  voxelUnit: number;
  /** True while React is still catching up with the latest slider value. */
  stale: boolean;
}

const SimulationContext = createContext<SimulationData | null>(null);

const VOXEL_UNITS = [10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
export const VOXEL_BUDGET = 2_400;

function pickVoxelUnit(max: number): number {
  for (const u of VOXEL_UNITS) if (max / u <= VOXEL_BUDGET) return u;
  return VOXEL_UNITS[VOXEL_UNITS.length - 1];
}

export function SimulationProvider({ children }: { children: ReactNode }) {
  const liveParams = useAppStore((s) => s.params);
  const scenarioA = useAppStore((s) => s.scenarioA);
  const label = useAppStore((s) => s.scenarioBLabel);
  const params = useDeferredValue(liveParams);

  const core = useMemo(() => {
    const result = simulate(params);
    const rows = yearlyRows(result, params);
    const final = rows[rows.length - 1];
    const noFeeParams = { ...params, feeRate: 0 };
    const noFeeResult = simulate(noFeeParams);
    const noFees = Array.from({ length: params.years + 1 }, (_, y) => snapshotAt(noFeeResult, noFeeParams, y).net);
    const tipping = findTippingPoint(params);
    let max = 0;
    for (const r of rows) max = Math.max(max, r.gross, r.invested);
    return { result, rows, final, noFees, tipping, voxelUnit: pickVoxelUnit(max) };
  }, [params]);

  const mc = useMemo(() => runMonteCarlo(params, core.result), [params, core.result]);

  const scenario = useMemo<ScenarioData | null>(() => {
    if (!scenarioA) return null;
    // Scenario A is shown with the display settings of the current scenario so both are comparable.
    const p: SimulationParams = {
      ...scenarioA.params,
      valueMode: params.valueMode,
      inflation: params.inflation,
      withdrawalRate: params.withdrawalRate,
    };
    const result = simulate(p);
    const rows = yearlyRows(result, p);
    return { label: scenarioA.label, params: p, result, rows, final: rows[rows.length - 1] };
  }, [scenarioA, params.valueMode, params.inflation, params.withdrawalRate]);

  const value = useMemo<SimulationData>(
    () => ({ params, label, ...core, mc, scenarioA: scenario, stale: params !== liveParams }),
    [params, label, core, mc, scenario, liveParams],
  );

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}

export function useSimulation(): SimulationData {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used inside <SimulationProvider>');
  return ctx;
}

/** Time currently displayed (time-lapse playhead, or end of horizon in live mode). */
export function useDisplayTime(): { t: number; live: boolean; horizon: number } {
  const { params } = useSimulation();
  const t = usePlayback((s) => s.t);
  const horizon = params.years;
  if (t === null) return { t: horizon, live: true, horizon };
  return { t: Math.min(horizon, Math.max(0, t)), live: false, horizon };
}

/** Snapshot at the displayed time — recomputed cheaply by interpolation. */
export function useDisplaySnapshot(): Snapshot & { live: boolean; horizon: number } {
  const { result, params } = useSimulation();
  const { t, live, horizon } = useDisplayTime();
  return useMemo(() => ({ ...snapshotAt(result, params, t), live, horizon }), [result, params, t, live, horizon]);
}
