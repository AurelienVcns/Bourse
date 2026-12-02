import { PEA_LOCK_YEARS } from './defaults';
import type {
  AssetKey,
  ClassSnapshot,
  SimulationParams,
  SimulationResult,
  Snapshot,
  TippingPoint,
  YearRow,
} from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Normalises the allocation so that weights always sum to exactly 1.
 * An empty allocation falls back to 100 % regulated savings.
 */
export function normalizedWeights(p: SimulationParams): Record<AssetKey, number> {
  const e = Math.max(0, p.allocation.equities.weight);
  const s = Math.max(0, p.allocation.savings.weight);
  const b = Math.max(0, p.allocation.bonds.weight);
  const sum = e + s + b;
  if (sum <= 0) return { equities: 0, savings: 1, bonds: 0 };
  return { equities: e / sum, savings: s / sum, bonds: b / sum };
}

/** Monthly contribution paid during month m (1-based), including the yearly raise. */
export function contributionForMonth(p: SimulationParams, m: number): number {
  const yearIndex = Math.floor((m - 1) / 12);
  return Math.max(0, p.monthlyContribution) * Math.pow(1 + p.contributionGrowth / 100, yearIndex);
}

/**
 * Deterministic month-by-month engine.
 *
 * Timeline convention: month m spans [(m-1)/12, m/12]. The contribution is paid at the
 * beginning of the month, the return is applied over the month, then fees are deducted.
 *
 * - monthly compounding: each class earns rate/12 every month (nominal annual rate).
 * - annual compounding : interest accrues simply (pro rata temporis) and is credited
 *   once a year, on the anniversary — like a regulated savings account.
 * - fees apply to equities and bonds only (regulated savings carry no fees by law).
 */
export function simulate(p: SimulationParams, years: number = p.years): SimulationResult {
  const months = Math.max(0, Math.round(years * 12));
  const n = months + 1;
  const w = normalizedWeights(p);

  const eq = new Float64Array(n);
  const sv = new Float64Array(n);
  const bd = new Float64Array(n);
  const cEq = new Float64Array(n);
  const cSv = new Float64Array(n);
  const cBd = new Float64Array(n);
  const rEq = new Float64Array(n);
  const rSv = new Float64Array(n);
  const rBd = new Float64Array(n);
  const fees = new Float64Array(n);
  const feesReal = new Float64Array(n);
  const contrib = new Float64Array(n);

  const rE = p.allocation.equities.rate / 100;
  const rS = p.allocation.savings.rate / 100;
  const rB = p.allocation.bonds.rate / 100;
  const fee = Math.max(0, p.feeRate) / 100;
  const infl = p.inflation / 100;
  const monthlyDeflator = 1 / Math.pow(1 + infl, 1 / 12);

  const init = Math.max(0, p.initialCapital);
  let E = init * w.equities;
  let S = init * w.savings;
  let B = init * w.bonds;
  let CE = E;
  let CS = S;
  let CB = B;
  let RE = E;
  let RS = S;
  let RB = B;
  let F = 0;
  let FR = 0;

  eq[0] = E;
  sv[0] = S;
  bd[0] = B;
  cEq[0] = CE;
  cSv[0] = CS;
  cBd[0] = CB;
  rEq[0] = RE;
  rSv[0] = RS;
  rBd[0] = RB;
  contrib[0] = init;

  // Annual-compounding accumulators.
  let accE = 0;
  let accS = 0;
  let accB = 0;
  let feeAccE = 0;
  let feeAccB = 0;

  let deflStart = 1; // deflator at the start of the current month

  for (let m = 1; m <= months; m++) {
    const c = contributionForMonth(p, m);
    contrib[m] = c;

    const ce = c * w.equities;
    const cs = c * w.savings;
    const cb = c * w.bonds;
    E += ce;
    S += cs;
    B += cb;
    CE += ce;
    CS += cs;
    CB += cb;
    RE += ce * deflStart;
    RS += cs * deflStart;
    RB += cb * deflStart;

    const deflEnd = deflStart * monthlyDeflator;

    if (p.compounding === 'monthly') {
      E += E * (rE / 12);
      S += S * (rS / 12);
      B += B * (rB / 12);
      const fe = E * (fee / 12);
      const fb = B * (fee / 12);
      E -= fe;
      B -= fb;
      F += fe + fb;
      FR += (fe + fb) * deflEnd;
    } else {
      accE += E * (rE / 12);
      accS += S * (rS / 12);
      accB += B * (rB / 12);
      feeAccE += E * (fee / 12);
      feeAccB += B * (fee / 12);
      if (m % 12 === 0) {
        E += accE - feeAccE;
        S += accS;
        B += accB - feeAccB;
        F += feeAccE + feeAccB;
        FR += (feeAccE + feeAccB) * deflEnd;
        accE = accS = accB = feeAccE = feeAccB = 0;
      }
    }

    // A class can never go below zero (negative returns are floored at total loss).
    if (E < 0) E = 0;
    if (S < 0) S = 0;
    if (B < 0) B = 0;

    eq[m] = E;
    sv[m] = S;
    bd[m] = B;
    cEq[m] = CE;
    cSv[m] = CS;
    cBd[m] = CB;
    rEq[m] = RE;
    rSv[m] = RS;
    rBd[m] = RB;
    fees[m] = F;
    feesReal[m] = FR;
    deflStart = deflEnd;
  }

  return { months, years, eq, sv, bd, cEq, cSv, cBd, rEq, rSv, rBd, fees, feesReal, contrib, weights: w };
}

/** Effective tax rate applied to taxable gains when liquidating at time t (years). */
export function taxRateAt(p: SimulationParams, t: number): number {
  switch (p.taxMode) {
    case 'gross':
      return 0;
    case 'cto':
      return p.flatTaxRate / 100;
    case 'pea':
      return (t >= PEA_LOCK_YEARS - 1e-9 ? p.socialTaxRate : p.flatTaxRate) / 100;
  }
}

export function deflatorAt(p: SimulationParams, t: number): number {
  return p.valueMode === 'real' ? Math.pow(1 + p.inflation / 100, -t) : 1;
}

/**
 * Builds a fully derived snapshot at fractional time t (years) by interpolating the
 * monthly arrays. Latent tax is computed on nominal gains of the taxable envelope
 * (equities + bonds); regulated savings interest is tax-exempt.
 */
export function snapshotAt(res: SimulationResult, p: SimulationParams, t: number): Snapshot {
  const f = clamp(t * 12, 0, res.months);
  const i0 = Math.floor(f);
  const i1 = Math.min(i0 + 1, res.months);
  const a = f - i0;
  const L = (arr: Float64Array) => arr[i0] + (arr[i1] - arr[i0]) * a;
  const tt = f / 12;

  const E = L(res.eq);
  const S = L(res.sv);
  const B = L(res.bd);
  const cE = L(res.cEq);
  const cS = L(res.cSv);
  const cB = L(res.cBd);

  const gainE = E - cE;
  const gainB = B - cB;
  const taxable = Math.max(0, gainE + gainB);
  const tax = taxable * taxRateAt(p, tt);

  // Allocate the tax to the classes that carry positive gains.
  const posE = Math.max(0, gainE);
  const posB = Math.max(0, gainB);
  const posSum = posE + posB;
  const taxE = posSum > 0 ? (tax * posE) / posSum : 0;
  const taxB = posSum > 0 ? (tax * posB) / posSum : 0;

  const real = p.valueMode === 'real';
  const d = deflatorAt(p, tt);
  const gross = (E + S + B) * d;
  const net = (E + S + B - tax) * d;
  const invE = real ? L(res.rEq) : cE;
  const invS = real ? L(res.rSv) : cS;
  const invB = real ? L(res.rBd) : cB;
  const invested = invE + invS + invB;
  const fees = real ? L(res.feesReal) : L(res.fees);

  const classes: Record<AssetKey, ClassSnapshot> = {
    equities: { value: (E - taxE) * d, contributed: invE },
    savings: { value: S * d, contributed: invS },
    bonds: { value: (B - taxB) * d, contributed: invB },
  };

  return {
    t: tt,
    gross,
    net,
    invested,
    gains: net - invested,
    tax: tax * d,
    fees,
    deflator: d,
    income: (net * (p.withdrawalRate / 100)) / 12,
    classes,
  };
}

/** Year-by-year projection with yearly flows (contributions, market gains, fees). */
export function yearlyRows(res: SimulationResult, p: SimulationParams): YearRow[] {
  const rows: YearRow[] = [];
  for (let y = 0; y <= res.years; y++) {
    const snap = snapshotAt(res, p, y);
    let contributedYear = 0;
    let interestYear = 0;
    let feesYear = 0;
    if (y > 0) {
      const m0 = (y - 1) * 12;
      const m1 = y * 12;
      let c = 0;
      for (let m = m0 + 1; m <= m1; m++) c += res.contrib[m];
      const g0 = res.eq[m0] + res.sv[m0] + res.bd[m0];
      const g1 = res.eq[m1] + res.sv[m1] + res.bd[m1];
      const d = snap.deflator;
      contributedYear = c * d;
      interestYear = (g1 - g0 - c) * d;
      feesYear = (res.fees[m1] - res.fees[m0]) * d;
    }
    rows.push({ ...snap, year: y, contributedYear, interestYear, feesYear });
  }
  return rows;
}

/**
 * Tipping point: first year in which the market gains generated during the year
 * exceed the contributions paid during that same year. Searched far beyond the
 * horizon so the card can tell when it would happen.
 */
export function findTippingPoint(p: SimulationParams, searchYears = 80): TippingPoint {
  if (p.monthlyContribution <= 0) {
    return { kind: 'immediate' };
  }
  const res = simulate(p, Math.max(searchYears, p.years));
  for (let y = 1; y <= res.years; y++) {
    const m0 = (y - 1) * 12;
    const m1 = y * 12;
    let c = 0;
    for (let m = m0 + 1; m <= m1; m++) c += res.contrib[m];
    const g0 = res.eq[m0] + res.sv[m0] + res.bd[m0];
    const g1 = res.eq[m1] + res.sv[m1] + res.bd[m1];
    const interest = g1 - g0 - c;
    if (interest > c && c > 0) {
      return { kind: 'year', year: y, withinHorizon: y <= p.years, interest, contributions: c };
    }
  }
  return { kind: 'never' };
}

/** Convenience: final snapshot of a parameter set. */
export function finalSnapshot(p: SimulationParams): Snapshot {
  const res = simulate(p);
  return snapshotAt(res, p, p.years);
}

/** Annualised volatility of the allocation (equity/bond correlation rho). */
export function portfolioVolatility(p: SimulationParams, rho: number): number {
  const w = normalizedWeights(p);
  const se = p.allocation.equities.volatility / 100;
  const sb = p.allocation.bonds.volatility / 100;
  const v =
    w.equities * w.equities * se * se +
    w.bonds * w.bonds * sb * sb +
    2 * rho * w.equities * w.bonds * se * sb;
  return Math.sqrt(Math.max(0, v)) * 100;
}

/** Weighted expected return of the allocation, in %. */
export function portfolioReturn(p: SimulationParams): number {
  const w = normalizedWeights(p);
  return (
    w.equities * p.allocation.equities.rate +
    w.savings * p.allocation.savings.rate +
    w.bonds * p.allocation.bonds.rate
  );
}

/**
 * Money-weighted annualised return (IRR) of the plan: the constant yearly rate that turns
 * every contribution, at its own date, into the final net value. In constant-euro mode the
 * result is a real return (inflation removed).
 */
export function annualizedReturn(res: SimulationResult, p: SimulationParams, t: number = res.years): number | null {
  const months = Math.min(res.months, Math.round(t * 12));
  if (months <= 0) return null;
  const fvNominal = snapshotAt(res, { ...p, valueMode: 'nominal' }, months / 12).net;
  let paid = 0;
  for (let m = 0; m <= months; m++) paid += res.contrib[m];
  if (paid <= 0 || fvNominal <= 0) return null;
  // Contribution m (m ≥ 1) is paid at the start of month m, i.e. it compounds for (months - m + 1) months.
  const fv = (r: number) => {
    let acc = res.contrib[0] * Math.pow(1 + r, months);
    for (let m = 1; m <= months; m++) acc += res.contrib[m] * Math.pow(1 + r, months - m + 1);
    return acc;
  };
  let lo = -0.08;
  let hi = 0.08;
  if (fv(lo) > fvNominal || fv(hi) < fvNominal) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (fv(mid) < fvNominal) lo = mid;
    else hi = mid;
  }
  const yearly = Math.pow(1 + (lo + hi) / 2, 12) - 1;
  const real = p.valueMode === 'real' ? (1 + yearly) / (1 + p.inflation / 100) - 1 : yearly;
  return real * 100;
}
