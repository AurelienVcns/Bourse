import { simulate, snapshotAt } from './engine';
import { probabilityAtLeast, runMonteCarlo } from './montecarlo';
import type { SimulationParams } from './types';

function finalNet(p: SimulationParams): number {
  return snapshotAt(simulate(p), p, p.years).net;
}

/** Generic monotone bisection: smallest x in [lo, hi] such that f(x) >= target. */
function bisect(f: (x: number) => number, target: number, lo: number, hi: number, iterations = 64): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < iterations; i++) {
    const mid = (a + b) / 2;
    if (f(mid) >= target) b = mid;
    else a = mid;
    if (b - a < 0.005) break;
  }
  return b;
}

export type SolveResult =
  | { kind: 'already'; value: 0 }
  | { kind: 'value'; value: number }
  | { kind: 'unreachable' };

/**
 * Monthly contribution required to reach `target` (display units: nominal or real,
 * net of the selected tax mode) at the end of the horizon, all else being equal.
 */
export function requiredMonthlyContribution(p: SimulationParams, target: number): SolveResult {
  const f = (c: number) => finalNet({ ...p, monthlyContribution: c });
  if (f(0) >= target) return { kind: 'already', value: 0 };
  let hi = 1_000;
  while (f(hi) < target) {
    hi *= 2;
    if (hi > 50_000_000) return { kind: 'unreachable' };
  }
  return { kind: 'value', value: Math.ceil(bisect(f, target, 0, hi)) };
}

/** Initial capital required to reach `target`, keeping the current monthly effort. */
export function requiredInitialCapital(p: SimulationParams, target: number): SolveResult {
  const f = (c: number) => finalNet({ ...p, initialCapital: c });
  if (f(0) >= target) return { kind: 'already', value: 0 };
  let hi = 10_000;
  while (f(hi) < target) {
    hi *= 2;
    if (hi > 5_000_000_000) return { kind: 'unreachable' };
  }
  return { kind: 'value', value: Math.ceil(bisect(f, target, 0, hi)) };
}

/** Number of years (month precision) needed to reach `target` with the current settings. */
export function requiredHorizon(p: SimulationParams, target: number, maxYears = 80): SolveResult {
  const res = simulate(p, maxYears);
  const q = { ...p, years: maxYears };
  if (snapshotAt(res, q, 0).net >= target) return { kind: 'already', value: 0 };
  for (let m = 1; m <= res.months; m++) {
    if (snapshotAt(res, q, m / 12).net >= target) return { kind: 'value', value: m / 12 };
  }
  return { kind: 'unreachable' };
}

/**
 * Monthly contribution so that at least `probability` of the Monte Carlo paths reach the
 * target (e.g. 0.8 → the target is reached in 4 market scenarios out of 5).
 */
export function requiredContributionForProbability(
  p: SimulationParams,
  target: number,
  probability = 0.8,
  paths = 300,
): SolveResult {
  const reach = (c: number) => {
    const q = { ...p, monthlyContribution: c };
    const mc = runMonteCarlo(q, simulate(q), { paths });
    return probabilityAtLeast(mc, target);
  };
  if (reach(0) >= probability) return { kind: 'already', value: 0 };
  let hi = 1_000;
  while (reach(hi) < probability) {
    hi *= 2;
    if (hi > 5_000_000) return { kind: 'unreachable' };
  }
  let lo = 0;
  for (let i = 0; i < 22 && hi - lo > 1; i++) {
    const mid = (lo + hi) / 2;
    if (reach(mid) >= probability) hi = mid;
    else lo = mid;
  }
  return { kind: 'value', value: Math.ceil(hi) };
}
