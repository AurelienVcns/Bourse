import { DEFAULT_PARAMS, cloneParams } from './defaults';
import type { AssetKey, AssetClassParams, SimulationParams } from './types';

type AllocationPatch = Partial<Record<AssetKey, Partial<AssetClassParams>>>;
export type ParamsPatch = Partial<Omit<SimulationParams, 'allocation'>> & { allocation?: AllocationPatch };

export function applyPatch(base: SimulationParams, patch: ParamsPatch): SimulationParams {
  const next = cloneParams(base);
  const { allocation, ...rest } = patch;
  Object.assign(next, rest);
  if (allocation) {
    for (const key of Object.keys(allocation) as AssetKey[]) {
      next.allocation[key] = { ...next.allocation[key], ...allocation[key] };
    }
  }
  return next;
}

export type PresetIcon = 'sprout' | 'trending' | 'scale' | 'percent' | 'clock' | 'target' | 'shield' | 'flame';

export interface Preset {
  id: string;
  title: string;
  subtitle: string;
  icon: PresetIcon;
  /** Parameters applied on top of the default parameters. */
  params: ParamsPatch;
  /** When defined, a "Scénario A" is frozen from `params` patched with `a`, before B is applied. */
  comparison?: { labelA: string; a: ParamsPatch; labelB: string };
  /** Optional goal for the reverse calculator. */
  goal?: number;
  /** Analysis tab to open after applying the preset. */
  tab?: 'projection' | 'compare' | 'table' | 'goal';
}

export const PRESETS: Preset[] = [
  {
    id: 'beginner',
    title: 'Débutant 150 €/mois',
    subtitle: '1 000 € de départ, 150 €/mois, 20 ans, allocation équilibrée',
    icon: 'sprout',
    params: {
      initialCapital: 1_000,
      monthlyContribution: 150,
      contributionGrowth: 2,
      years: 20,
      allocation: {
        equities: { weight: 50 },
        savings: { weight: 40 },
        bonds: { weight: 10 },
      },
      feeRate: 0.3,
    },
    tab: 'projection',
  },
  {
    id: 'etf-long-term',
    title: 'Stratégie ETF Long Terme',
    subtitle: '10 000 € + 500 €/mois indexés +2 %/an, 90 % ETF Monde, PEA, 30 ans',
    icon: 'trending',
    params: {
      initialCapital: 10_000,
      monthlyContribution: 500,
      contributionGrowth: 2,
      years: 30,
      allocation: {
        equities: { weight: 90, rate: 8, volatility: 16 },
        savings: { weight: 10 },
        bonds: { weight: 0 },
      },
      feeRate: 0.2,
      taxMode: 'pea',
    },
    tab: 'projection',
  },
  {
    id: 'livret-vs-bourse',
    title: 'Comparatif Livret vs Bourse',
    subtitle: 'A : 100 % Livret · B : 80 % ETF / 20 % Livret — 300 €/mois sur 25 ans',
    icon: 'scale',
    params: {
      initialCapital: 5_000,
      monthlyContribution: 300,
      contributionGrowth: 0,
      years: 25,
      allocation: {
        equities: { weight: 80 },
        savings: { weight: 20 },
        bonds: { weight: 0 },
      },
      feeRate: 0.2,
    },
    comparison: {
      labelA: '100 % Livret',
      a: { allocation: { equities: { weight: 0 }, savings: { weight: 100 }, bonds: { weight: 0 } } },
      labelB: '80 % ETF / 20 % Livret',
    },
    tab: 'compare',
  },
  {
    id: 'fees-impact',
    title: 'Impact des frais',
    subtitle: 'A : gestion pilotée 1,80 % · B : ETF 0,20 % — même allocation, 30 ans',
    icon: 'percent',
    params: {
      initialCapital: 20_000,
      monthlyContribution: 400,
      contributionGrowth: 1,
      years: 30,
      allocation: {
        equities: { weight: 80 },
        savings: { weight: 0 },
        bonds: { weight: 20 },
      },
      feeRate: 0.2,
    },
    comparison: { labelA: 'Gestion pilotée 1,80 %', a: { feeRate: 1.8 }, labelB: 'ETF 0,20 %' },
    tab: 'compare',
  },
  {
    id: 'start-earlier',
    title: 'Démarrer 5 ans plus tôt',
    subtitle: 'A : 20 ans d’épargne · B : 25 ans — le coût de l’attente',
    icon: 'clock',
    params: {
      initialCapital: 2_000,
      monthlyContribution: 250,
      contributionGrowth: 0,
      years: 25,
      allocation: {
        equities: { weight: 70 },
        savings: { weight: 20 },
        bonds: { weight: 10 },
      },
    },
    comparison: { labelA: 'Démarrage dans 5 ans', a: { years: 20 }, labelB: 'Démarrage aujourd’hui' },
    tab: 'compare',
  },
  {
    id: 'fire',
    title: 'Indépendance financière',
    subtitle: '20 000 € + 1 500 €/mois +3 %/an, 85 % actions, objectif 1 M€',
    icon: 'flame',
    params: {
      initialCapital: 20_000,
      monthlyContribution: 1_500,
      contributionGrowth: 3,
      years: 25,
      allocation: {
        equities: { weight: 85 },
        savings: { weight: 10 },
        bonds: { weight: 5 },
      },
      feeRate: 0.2,
      taxMode: 'pea',
    },
    goal: 1_000_000,
    tab: 'goal',
  },
  {
    id: 'prudent',
    title: 'Profil prudent',
    subtitle: 'Fonds euros & livrets, 20 % actions, assurance-vie sur 15 ans',
    icon: 'shield',
    params: {
      initialCapital: 30_000,
      monthlyContribution: 200,
      contributionGrowth: 1,
      years: 15,
      allocation: {
        equities: { weight: 20 },
        savings: { weight: 30 },
        bonds: { weight: 50, rate: 3.5, volatility: 3 },
      },
      feeRate: 0.6,
    },
    tab: 'projection',
  },
  {
    id: 'goal-500k',
    title: 'Objectif 500 000 €',
    subtitle: 'Calculer l’effort mensuel pour atteindre 500 k€ en 25 ans',
    icon: 'target',
    params: {
      initialCapital: 15_000,
      monthlyContribution: 500,
      years: 25,
    },
    goal: 500_000,
    tab: 'goal',
  },
];

export function presetParams(preset: Preset): SimulationParams {
  return applyPatch(DEFAULT_PARAMS, preset.params);
}
