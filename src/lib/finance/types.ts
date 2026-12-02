/**
 * Domain types for the WEALTH LAB financial engine.
 * All rates are expressed in percent (8 = 8 %/an) at the boundary of the engine;
 * the engine converts them to decimals internally.
 */

export type AssetKey = 'equities' | 'savings' | 'bonds';

/** Display order used by controls (riskiest first). */
export const ASSET_KEYS: readonly AssetKey[] = ['equities', 'bonds', 'savings'] as const;

/** Physical stacking order in the 3D tower (safest at the foundation). */
export const STRATA_ORDER: readonly AssetKey[] = ['savings', 'bonds', 'equities'] as const;

export interface AssetClassParams {
  /** Share of every contribution allocated to the class, in % (0–100). */
  weight: number;
  /** Expected average annual return, in %. */
  rate: number;
  /** Annualised volatility (standard deviation of returns), in %. */
  volatility: number;
}

export type TaxMode = 'gross' | 'pea' | 'cto';
export type Compounding = 'monthly' | 'annual';
export type ValueMode = 'nominal' | 'real';

export interface SimulationParams {
  initialCapital: number;
  monthlyContribution: number;
  /** Yearly increase of the monthly contribution, in %. */
  contributionGrowth: number;
  /** Investment horizon in whole years (1–40). */
  years: number;
  allocation: Record<AssetKey, AssetClassParams>;
  compounding: Compounding;
  /** Expected yearly inflation, in %. */
  inflation: number;
  /** Display values in current euros (nominal) or constant euros of today (real). */
  valueMode: ValueMode;
  taxMode: TaxMode;
  /** Social contributions applied to PEA gains after the lock period, in %. */
  socialTaxRate: number;
  /** Flat tax (PFU) applied to CTO gains and early PEA withdrawals, in %. */
  flatTaxRate: number;
  /** Yearly management fees applied to equities & bonds, in %. */
  feeRate: number;
  /** Safe withdrawal rate used for the potential income, in %. */
  withdrawalRate: number;
}

/** Raw month-by-month state produced by the deterministic engine (nominal euros). */
export interface SimulationResult {
  months: number;
  years: number;
  /** Balances per class, index = month (0 … months). */
  eq: Float64Array;
  sv: Float64Array;
  bd: Float64Array;
  /** Cumulative contributions per class (nominal). */
  cEq: Float64Array;
  cSv: Float64Array;
  cBd: Float64Array;
  /** Cumulative contributions per class, each deflated to today's euros at its payment date. */
  rEq: Float64Array;
  rSv: Float64Array;
  rBd: Float64Array;
  /** Cumulative management fees paid (nominal and deflated). */
  fees: Float64Array;
  feesReal: Float64Array;
  /** Contribution paid during month m (index 0 = initial capital). */
  contrib: Float64Array;
  /** Normalised weights actually used by the engine. */
  weights: Record<AssetKey, number>;
}

export interface ClassSnapshot {
  /** Value of the class, net of its share of latent tax, in display units. */
  value: number;
  /** Amount contributed to the class, in display units. */
  contributed: number;
}

/** A fully derived picture of the portfolio at time t, in display units. */
export interface Snapshot {
  t: number;
  gross: number;
  net: number;
  invested: number;
  gains: number;
  tax: number;
  fees: number;
  deflator: number;
  /** Potential monthly income using the withdrawal rate. */
  income: number;
  classes: Record<AssetKey, ClassSnapshot>;
}

export interface YearRow extends Snapshot {
  year: number;
  /** Contributions paid during the year (display units). */
  contributedYear: number;
  /** Market gains generated during the year, after fees (display units). */
  interestYear: number;
  /** Fees paid during the year (display units). */
  feesYear: number;
}

export type TippingPoint =
  | { kind: 'immediate' }
  | { kind: 'year'; year: number; withinHorizon: boolean; interest: number; contributions: number }
  | { kind: 'never' };

export interface MonteCarloResult {
  years: number;
  paths: number;
  p10: Float64Array;
  p25: Float64Array;
  p50: Float64Array;
  p75: Float64Array;
  p90: Float64Array;
  /** Final net values of every path, sorted ascending. */
  finals: Float64Array;
  /** Probability (0–1) that the final net value ends below the invested amount. */
  probLoss: number;
  mean: number;
  /** Annualised volatility of the target allocation, in %. */
  portfolioVol: number;
}
