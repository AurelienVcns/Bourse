import { DEFAULT_PARAMS, LIMITS, cloneParams } from '../lib/finance/defaults';
import type { AssetKey, SimulationParams } from '../lib/finance/types';
import { clamp } from '../lib/math';

const num = (v: unknown, fallback: number, lo: number, hi: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
};

const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : fallback;

/** Coerces any untrusted object (localStorage, imported JSON) into valid parameters. */
export function sanitizeParams(input: unknown): SimulationParams {
  const d = DEFAULT_PARAMS;
  if (!input || typeof input !== 'object') return cloneParams(d);
  const o = input as Record<string, unknown>;
  const alloc = (o.allocation && typeof o.allocation === 'object' ? o.allocation : {}) as Record<string, unknown>;
  const asset = (key: AssetKey) => {
    const a = (alloc[key] && typeof alloc[key] === 'object' ? alloc[key] : {}) as Record<string, unknown>;
    const def = d.allocation[key];
    return {
      weight: num(a.weight, def.weight, 0, 100),
      rate: num(a.rate, def.rate, LIMITS.rate.min, LIMITS.rate.max),
      volatility: num(a.volatility, def.volatility, LIMITS.volatility.min, LIMITS.volatility.max),
    };
  };
  const params: SimulationParams = {
    initialCapital: num(o.initialCapital, d.initialCapital, LIMITS.initialCapital.min, LIMITS.initialCapital.max),
    monthlyContribution: num(
      o.monthlyContribution,
      d.monthlyContribution,
      LIMITS.monthlyContribution.min,
      LIMITS.monthlyContribution.max,
    ),
    contributionGrowth: num(o.contributionGrowth, d.contributionGrowth, LIMITS.contributionGrowth.min, LIMITS.contributionGrowth.max),
    years: Math.round(num(o.years, d.years, LIMITS.years.min, LIMITS.years.max)),
    allocation: { equities: asset('equities'), savings: asset('savings'), bonds: asset('bonds') },
    compounding: oneOf(o.compounding, ['monthly', 'annual'] as const, d.compounding),
    inflation: num(o.inflation, d.inflation, LIMITS.inflation.min, LIMITS.inflation.max),
    valueMode: oneOf(o.valueMode, ['nominal', 'real'] as const, d.valueMode),
    taxMode: oneOf(o.taxMode, ['gross', 'pea', 'cto'] as const, d.taxMode),
    socialTaxRate: num(o.socialTaxRate, d.socialTaxRate, LIMITS.taxRate.min, LIMITS.taxRate.max),
    flatTaxRate: num(o.flatTaxRate, d.flatTaxRate, LIMITS.taxRate.min, LIMITS.taxRate.max),
    feeRate: num(o.feeRate, d.feeRate, LIMITS.feeRate.min, LIMITS.feeRate.max),
    withdrawalRate: num(o.withdrawalRate, d.withdrawalRate, LIMITS.withdrawalRate.min, LIMITS.withdrawalRate.max),
  };
  return normalizeAllocation(params);
}

/** Forces integer weights summing to exactly 100 (largest remainder method). */
export function normalizeAllocation(p: SimulationParams): SimulationParams {
  const keys: AssetKey[] = ['equities', 'savings', 'bonds'];
  const raw = keys.map((k) => Math.max(0, p.allocation[k].weight));
  const sum = raw.reduce((a, b) => a + b, 0);
  const next = cloneParams(p);
  if (sum <= 0) {
    next.allocation.equities.weight = 0;
    next.allocation.savings.weight = 100;
    next.allocation.bonds.weight = 0;
    return next;
  }
  const scaled = raw.map((w) => (w / sum) * 100);
  const floors = scaled.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i] += 1;
    rest -= 1;
  }
  keys.forEach((k, i) => {
    next.allocation[k].weight = floors[i];
  });
  return next;
}
