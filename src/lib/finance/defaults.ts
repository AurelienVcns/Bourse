import type { AssetKey, SimulationParams } from './types';

export const ASSET_META: Record<
  AssetKey,
  { label: string; short: string; description: string; color: string; glow: string }
> = {
  equities: {
    label: 'Actions / ETF Monde',
    short: 'Actions',
    description: 'ETF indiciels, actions mondiales — rendement élevé, forte volatilité.',
    color: '#6d5cf6',
    glow: '#a99bff',
  },
  savings: {
    label: 'Livrets réglementés',
    short: 'Livrets',
    description: 'Livret A, LDDS, LEP — capital garanti, aucune volatilité, sans frais.',
    color: '#14b3a0',
    glow: '#7fe3d4',
  },
  bonds: {
    label: 'Obligations / Fonds euros',
    short: 'Obligations',
    description: 'Obligations, fonds euros, autres — rendement modéré, faible volatilité.',
    color: '#f0a03a',
    glow: '#ffd08a',
  },
};

export const LIMITS = {
  initialCapital: { min: 0, max: 250_000 },
  monthlyContribution: { min: 0, max: 5_000 },
  contributionGrowth: { min: 0, max: 10 },
  years: { min: 1, max: 40 },
  rate: { min: -5, max: 20 },
  volatility: { min: 0, max: 40 },
  inflation: { min: 0, max: 10 },
  feeRate: { min: 0, max: 3 },
  withdrawalRate: { min: 1, max: 10 },
  taxRate: { min: 0, max: 60 },
} as const;

export const DEFAULT_PARAMS: SimulationParams = {
  initialCapital: 10_000,
  monthlyContribution: 300,
  contributionGrowth: 2,
  years: 25,
  allocation: {
    equities: { weight: 60, rate: 8, volatility: 16 },
    savings: { weight: 25, rate: 3, volatility: 0 },
    bonds: { weight: 15, rate: 4.5, volatility: 5 },
  },
  compounding: 'monthly',
  inflation: 2,
  valueMode: 'nominal',
  taxMode: 'gross',
  socialTaxRate: 17.2,
  flatTaxRate: 30,
  feeRate: 0.2,
  withdrawalRate: 4,
};

/** Equity/bond correlation used by the Monte Carlo engine. */
export const EQUITY_BOND_CORRELATION = 0.15;

/** PEA: gains are exempt from income tax after this holding period (years). */
export const PEA_LOCK_YEARS = 5;

export function cloneParams(p: SimulationParams): SimulationParams {
  return {
    ...p,
    allocation: {
      equities: { ...p.allocation.equities },
      savings: { ...p.allocation.savings },
      bonds: { ...p.allocation.bonds },
    },
  };
}
