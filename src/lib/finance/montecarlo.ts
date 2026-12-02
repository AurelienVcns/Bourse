import { EQUITY_BOND_CORRELATION } from './defaults';
import { deflatorAt, portfolioVolatility, taxRateAt } from './engine';
import type { MonteCarloResult, SimulationParams, SimulationResult } from './types';

/** Mulberry32 — tiny, fast, seedable PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal generator (Box–Muller, caches the second draw). */
export function gaussian(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u <= Number.EPSILON) u = rand();
    const v = rand();
    const mag = Math.sqrt(-2 * Math.log(u));
    spare = mag * Math.sin(2 * Math.PI * v);
    return mag * Math.cos(2 * Math.PI * v);
  };
}

function quantile(sorted: Float64Array, q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.min(sorted.length - 1, lo + 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface MonteCarloOptions {
  paths?: number;
  seed?: number;
  rho?: number;
}

/**
 * Monte Carlo cone of probabilities.
 *
 * Equities and bonds follow correlated monthly log-normal returns whose arithmetic mean
 * matches the deterministic engine (so the deterministic curve is the expected value and
 * the median sits slightly below it — the volatility drag). Regulated savings are
 * deterministic and reuse the base simulation. Common random numbers (fixed seed) keep
 * the cone perfectly stable while sliders move.
 */
export function runMonteCarlo(
  p: SimulationParams,
  base: SimulationResult,
  { paths = 500, seed = 0x5eed, rho = EQUITY_BOND_CORRELATION }: MonteCarloOptions = {},
): MonteCarloResult {
  const years = base.years;
  const months = base.months;
  const w = base.weights;
  const rand = mulberry32(seed);
  const gauss = gaussian(rand);

  const rE = p.allocation.equities.rate / 100;
  const rB = p.allocation.bonds.rate / 100;
  const sE = p.allocation.equities.volatility / 100 / Math.sqrt(12);
  const sB = p.allocation.bonds.volatility / 100 / Math.sqrt(12);

  const monthlyGrowth = (r: number) =>
    p.compounding === 'monthly' ? Math.log(Math.max(1e-9, 1 + r / 12)) : Math.log(Math.max(1e-9, 1 + r)) / 12;
  const muE = monthlyGrowth(rE) - (sE * sE) / 2;
  const muB = monthlyGrowth(rB) - (sB * sB) / 2;
  const feeFactor = 1 - Math.max(0, p.feeRate) / 100 / 12;
  const sq = Math.sqrt(Math.max(0, 1 - rho * rho));

  // Pre-compute per-year constants.
  const taxRates = new Float64Array(years + 1);
  const deflators = new Float64Array(years + 1);
  for (let y = 0; y <= years; y++) {
    taxRates[y] = taxRateAt(p, y);
    deflators[y] = deflatorAt(p, y);
  }

  const columns: Float64Array[] = [];
  for (let y = 0; y <= years; y++) columns.push(new Float64Array(paths));

  const init = base.contrib[0];
  for (let k = 0; k < paths; k++) {
    let E = init * w.equities;
    let B = init * w.bonds;
    columns[0][k] = base.eq[0] + base.sv[0] + base.bd[0];
    for (let m = 1; m <= months; m++) {
      const c = base.contrib[m];
      E += c * w.equities;
      B += c * w.bonds;
      const zE = gauss();
      const zB = rho * zE + sq * gauss();
      E *= Math.exp(muE + sE * zE) * feeFactor;
      B *= Math.exp(muB + sB * zB) * feeFactor;
      if (m % 12 === 0) {
        const y = m / 12;
        const S = base.sv[m];
        const taxable = Math.max(0, E + B - base.cEq[m] - base.cBd[m]);
        const net = (E + S + B - taxable * taxRates[y]) * deflators[y];
        columns[y][k] = net;
      }
    }
  }

  const p10 = new Float64Array(years + 1);
  const p25 = new Float64Array(years + 1);
  const p50 = new Float64Array(years + 1);
  const p75 = new Float64Array(years + 1);
  const p90 = new Float64Array(years + 1);
  for (let y = 0; y <= years; y++) {
    const col = columns[y];
    col.sort();
    p10[y] = quantile(col, 0.1);
    p25[y] = quantile(col, 0.25);
    p50[y] = quantile(col, 0.5);
    p75[y] = quantile(col, 0.75);
    p90[y] = quantile(col, 0.9);
  }

  const finals = columns[years];
  const real = p.valueMode === 'real';
  const investedFinal = real
    ? base.rEq[months] + base.rSv[months] + base.rBd[months]
    : base.cEq[months] + base.cSv[months] + base.cBd[months];
  let losses = 0;
  let sum = 0;
  for (let k = 0; k < paths; k++) {
    if (finals[k] < investedFinal - 1e-6) losses++;
    sum += finals[k];
  }

  return {
    years,
    paths,
    p10,
    p25,
    p50,
    p75,
    p90,
    finals,
    probLoss: paths > 0 ? losses / paths : 0,
    mean: paths > 0 ? sum / paths : 0,
    portfolioVol: portfolioVolatility(p, rho),
  };
}

/** Probability (0–1) that the final value reaches at least `target`. */
export function probabilityAtLeast(mc: MonteCarloResult, target: number): number {
  const a = mc.finals;
  if (a.length === 0) return 0;
  // Binary search the first index whose value is >= target (array sorted ascending).
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return (a.length - lo) / a.length;
}

/** Interpolates a percentile series at fractional time t. */
export function bandAt(series: Float64Array, t: number): number {
  const n = series.length - 1;
  if (n <= 0) return series[0] ?? 0;
  const f = Math.min(n, Math.max(0, t));
  const i0 = Math.floor(f);
  const i1 = Math.min(n, i0 + 1);
  return series[i0] + (series[i1] - series[i0]) * (f - i0);
}
