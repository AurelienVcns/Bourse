import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS } from '../defaults';
import { findTippingPoint, simulate, snapshotAt, yearlyRows } from '../engine';
import { runMonteCarlo, probabilityAtLeast } from '../montecarlo';
import { applyPatch } from '../presets';
import { requiredHorizon, requiredInitialCapital, requiredMonthlyContribution } from '../solver';
import { parseLooseNumber } from '../../format';

const base = applyPatch(DEFAULT_PARAMS, {
  initialCapital: 10_000,
  monthlyContribution: 0,
  contributionGrowth: 0,
  feeRate: 0,
  inflation: 0,
  taxMode: 'gross',
  valueMode: 'nominal',
  allocation: { equities: { weight: 0 }, savings: { weight: 100, rate: 3 }, bonds: { weight: 0 } },
});

describe('deterministic engine', () => {
  it('annual compounding matches the closed form', () => {
    const p = { ...base, years: 10, compounding: 'annual' as const };
    const s = snapshotAt(simulate(p), p, 10);
    expect(s.net).toBeCloseTo(10_000 * Math.pow(1.03, 10), 6);
  });

  it('monthly compounding matches the closed form', () => {
    const p = applyPatch(base, { years: 1, allocation: { savings: { rate: 6 } } });
    const s = snapshotAt(simulate(p), p, 1);
    expect(s.net).toBeCloseTo(10_000 * Math.pow(1.005, 12), 6);
  });

  it('annuity due with monthly contributions', () => {
    const p = applyPatch(base, { initialCapital: 0, monthlyContribution: 100, years: 1, allocation: { savings: { rate: 12 } } });
    const s = snapshotAt(simulate(p), p, 1);
    expect(s.net).toBeCloseTo(100 * ((Math.pow(1.01, 12) - 1) / 0.01) * 1.01, 6);
    expect(s.invested).toBeCloseTo(1200, 6);
  });

  it('annual compounding credits simple pro-rata interest on contributions', () => {
    const p = applyPatch(base, { initialCapital: 0, monthlyContribution: 100, years: 1, compounding: 'annual', allocation: { savings: { rate: 12 } } });
    const s = snapshotAt(simulate(p), p, 1);
    // Σ 100 × 1% × (12..1) months = 78
    expect(s.net).toBeCloseTo(1200 + 78, 6);
  });

  it('contribution growth raises the effort every year', () => {
    const p = applyPatch(base, { initialCapital: 0, monthlyContribution: 100, contributionGrowth: 10, years: 2, allocation: { savings: { rate: 0 } } });
    const s = snapshotAt(simulate(p), p, 2);
    expect(s.invested).toBeCloseTo(1200 + 1320, 6);
  });

  it('applies CTO flat tax and PEA social charges on market gains only', () => {
    const p = applyPatch(base, { years: 10, compounding: 'annual', allocation: { equities: { weight: 100, rate: 5 }, savings: { weight: 0 } } });
    const gross = 10_000 * Math.pow(1.05, 10);
    const cto = { ...p, taxMode: 'cto' as const };
    expect(snapshotAt(simulate(cto), cto, 10).net).toBeCloseTo(gross - (gross - 10_000) * 0.3, 6);
    const pea = { ...p, taxMode: 'pea' as const };
    expect(snapshotAt(simulate(pea), pea, 10).net).toBeCloseTo(gross - (gross - 10_000) * 0.172, 6);
    const peaEarly = { ...pea, years: 3 };
    const g3 = 10_000 * Math.pow(1.05, 3);
    expect(snapshotAt(simulate(peaEarly), peaEarly, 3).net).toBeCloseTo(g3 - (g3 - 10_000) * 0.3, 6);
    const livret = { ...base, years: 10, taxMode: 'cto' as const };
    expect(snapshotAt(simulate(livret), livret, 10).tax).toBe(0);
  });

  it('fees reduce equities and bonds but never regulated savings', () => {
    const p = applyPatch(base, { years: 20, feeRate: 1.8 });
    expect(snapshotAt(simulate(p), p, 20).fees).toBe(0);
    const q = applyPatch(p, { allocation: { equities: { weight: 100 }, savings: { weight: 0 } } });
    const withFees = snapshotAt(simulate(q), q, 20);
    const noFees = snapshotAt(simulate({ ...q, feeRate: 0 }), { ...q, feeRate: 0 }, 20);
    expect(withFees.fees).toBeGreaterThan(0);
    expect(withFees.net).toBeLessThan(noFees.net);
  });

  it('constant euros deflate the total and the contributions at their own date', () => {
    const p = applyPatch(base, { years: 10, inflation: 2, valueMode: 'real', allocation: { savings: { rate: 0 } } });
    const s = snapshotAt(simulate(p), p, 10);
    expect(s.net).toBeCloseTo(10_000 / Math.pow(1.02, 10), 6);
    expect(s.invested).toBeCloseTo(10_000, 6);
    expect(s.gains).toBeLessThan(0);
  });

  it('yearly rows reconcile flows with balances', () => {
    const p = applyPatch(DEFAULT_PARAMS, { taxMode: 'gross', valueMode: 'nominal' });
    const rows = yearlyRows(simulate(p), p);
    expect(rows).toHaveLength(p.years + 1);
    for (let y = 1; y < rows.length; y++) {
      expect(rows[y].gross - rows[y - 1].gross).toBeCloseTo(rows[y].contributedYear + rows[y].interestYear, 4);
    }
  });

  it('finds the tipping point', () => {
    const tp = findTippingPoint(DEFAULT_PARAMS);
    expect(tp.kind).toBe('year');
    expect(findTippingPoint({ ...DEFAULT_PARAMS, monthlyContribution: 0 }).kind).toBe('immediate');
  });
});

describe('monte carlo', () => {
  it('collapses onto the deterministic path without volatility', () => {
    const p = applyPatch(DEFAULT_PARAMS, { allocation: { equities: { volatility: 0 }, bonds: { volatility: 0 } } });
    const res = simulate(p);
    const mc = runMonteCarlo(p, res, { paths: 50 });
    const det = snapshotAt(res, p, p.years).net;
    expect(mc.p10[p.years]).toBeCloseTo(det, 4);
    expect(mc.p90[p.years]).toBeCloseTo(det, 4);
  });

  it('produces an ordered cone whose mean tracks the deterministic value', () => {
    const p = DEFAULT_PARAMS;
    const res = simulate(p);
    const mc = runMonteCarlo(p, res, { paths: 4000 });
    const y = p.years;
    expect(mc.p10[y]).toBeLessThan(mc.p50[y]);
    expect(mc.p50[y]).toBeLessThan(mc.p90[y]);
    const det = snapshotAt(res, p, y).net;
    expect(Math.abs(mc.mean - det) / det).toBeLessThan(0.03);
    expect(probabilityAtLeast(mc, 0)).toBe(1);
  });
});

describe('reverse calculator', () => {
  it('monthly contribution round-trips', () => {
    const p = DEFAULT_PARAMS;
    const r = requiredMonthlyContribution(p, 300_000);
    expect(r.kind).toBe('value');
    if (r.kind === 'value') {
      const s = snapshotAt(simulate({ ...p, monthlyContribution: r.value }), p, p.years).net;
      expect(s).toBeGreaterThanOrEqual(300_000);
      const below = snapshotAt(simulate({ ...p, monthlyContribution: r.value - 1 }), p, p.years).net;
      expect(below).toBeLessThan(300_000);
    }
  });

  it('initial capital and horizon solvers', () => {
    const p = DEFAULT_PARAMS;
    expect(requiredInitialCapital(p, 50_000).kind).not.toBe('unreachable');
    const h = requiredHorizon(p, 200_000);
    expect(h.kind).toBe('value');
  });
});

describe('parsing', () => {
  it('reads french inputs', () => {
    expect(parseLooseNumber('12 500 €')).toBe(12500);
    expect(parseLooseNumber('12,5')).toBe(12.5);
    expect(parseLooseNumber('1,2M')).toBe(1_200_000);
    expect(parseLooseNumber('250k')).toBe(250_000);
    expect(parseLooseNumber('abc')).toBeNull();
  });
});

describe('annualised return', () => {
  it('recovers the effective rate of a single-asset plan', async () => {
    const { annualizedReturn } = await import('../engine');
    const p = applyPatch(base, { monthlyContribution: 200, years: 15, allocation: { savings: { rate: 6 } } });
    const r = annualizedReturn(simulate(p), p);
    expect(r).not.toBeNull();
    expect(r!).toBeCloseTo((Math.pow(1.005, 12) - 1) * 100, 3);
  });
});
