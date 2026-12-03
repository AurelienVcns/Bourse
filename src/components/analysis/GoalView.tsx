import { InfoHint } from '../ui/InfoHint';
import type { HintKey } from '../../content/hints';
import { motion } from 'framer-motion';
import { CalendarClock, Check, Coins, Crosshair, ShieldCheck, Target } from 'lucide-react';
import { useDeferredValue, useMemo, type ReactNode } from 'react';
import { LIMITS } from '../../lib/finance/defaults';
import { simulate, yearlyRows } from '../../lib/finance/engine';
import { probabilityAtLeast, runMonteCarlo } from '../../lib/finance/montecarlo';
import {
  requiredContributionForProbability,
  requiredHorizon,
  requiredInitialCapital,
  requiredMonthlyContribution,
  type SolveResult,
} from '../../lib/finance/solver';
import { CURRENT_YEAR, formatEuro, formatEuroCompact, formatPercent, formatSignedEuro, formatYears } from '../../lib/format';
import { cn } from '../../lib/math';
import { useSimulation } from '../../state/simulation';
import { useAppStore } from '../../state/store';
import { toast } from '../../state/toast';
import { TimeSeriesChart, TipRow, type ChartLayer } from '../charts/TimeSeriesChart';
import { NumberField } from '../ui/NumberField';
import { Odometer } from '../ui/Odometer';
import { PrecisionSlider, logScale } from '../ui/PrecisionSlider';

const goalScale = logScale(10_000, 5_000_000);
const QUICK_GOALS = [50_000, 100_000, 250_000, 500_000, 1_000_000];
const goalStep = (v: number) => (v < 100_000 ? 1_000 : v < 1_000_000 ? 5_000 : 25_000);

function ProbabilityGauge({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75;
  const tone = value >= 0.8 ? 'var(--color-volt)' : value >= 0.5 ? 'var(--color-gold-bright)' : 'var(--color-signal)';
  return (
    <div className="relative h-[88px] w-[88px] shrink-0">
      <svg viewBox="0 0 88 88" className="h-full w-full rotate-[135deg]">
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="6" strokeDasharray={`${arc} ${c}`} strokeLinecap="round" />
        <motion.circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${arc} ${c}`}
          initial={{ strokeDashoffset: arc }}
          animate={{ strokeDashoffset: arc * (1 - value) }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
          style={{ filter: `drop-shadow(0 0 6px ${tone})` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="text-[20px] font-semibold tracking-tight text-bone">
          <Odometer value={value * 100} suffix="%" suffixClassName="ml-0.5 text-[0.6em] text-mute" />
        </span>
      </div>
    </div>
  );
}

function ResultTile({ icon, label, children, sub, accent, hint }: { icon: ReactNode; label: string; children: ReactNode; sub?: ReactNode; accent?: boolean; hint?: HintKey }) {
  return (
    <div className={cn('panel-flat p-4', accent && 'shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-volt)_25%,transparent)] !bg-volt/[0.04]')}>
      <p className="flex items-center gap-2 text-[11.5px] text-faint">
        <span className="text-mute">{icon}</span>
        {label}
        {hint && <InfoHint id={hint} />}
      </p>
      <div className="mt-2 text-[24px] font-semibold leading-none tracking-tight text-bone">{children}</div>
      {sub && <p className="mt-2 text-[11.5px] leading-relaxed text-faint">{sub}</p>}
    </div>
  );
}

function solved(r: SolveResult, render: (v: number) => ReactNode, already: ReactNode, unreachable: ReactNode = 'Hors de portée') {
  if (r.kind === 'already') return already;
  if (r.kind === 'unreachable') return <span className="text-[18px] text-mute">{unreachable}</span>;
  return render(r.value);
}

export function GoalView() {
  const { params, mc, final, rows: currentRows } = useSimulation();
  const goal = useAppStore((s) => s.ui.goalTarget);
  const setUi = useAppStore((s) => s.setUi);
  const setParam = useAppStore((s) => s.setParam);
  const target = useDeferredValue(goal);

  const monthly = useMemo(() => requiredMonthlyContribution(params, target), [params, target]);
  const horizon = useMemo(() => requiredHorizon(params, target), [params, target]);
  const capital = useMemo(() => requiredInitialCapital(params, target), [params, target]);
  const prudent = useMemo(() => requiredContributionForProbability(params, target, 0.8), [params, target]);
  const probNow = useMemo(() => probabilityAtLeast(mc, target), [mc, target]);

  const goalParams = useMemo(
    () => (monthly.kind === 'value' ? { ...params, monthlyContribution: monthly.value } : params),
    [monthly, params],
  );
  const goalRows = useMemo(() => yearlyRows(simulate(goalParams), goalParams), [goalParams]);
  const probAtRequired = useMemo(() => {
    if (monthly.kind !== 'value') return probNow;
    return probabilityAtLeast(runMonteCarlo(goalParams, simulate(goalParams), { paths: 400 }), target);
  }, [monthly, goalParams, target, probNow]);

  const requiredValue = monthly.kind === 'value' ? monthly.value : 0;
  const delta = requiredValue - params.monthlyContribution;
  const overMax = requiredValue > LIMITS.monthlyContribution.max;
  const reachedNow = final.net >= target;

  const layers = useMemo<ChartLayer[]>(
    () => [
      {
        kind: 'area',
        id: 'goal',
        upper: goalRows.map((r) => r.net),
        lower: goalRows.map((r) => r.invested),
        color: 'var(--color-volt)',
        opacity: 0.14,
      },
      { kind: 'line', id: 'cur', values: currentRows.map((r) => r.net), color: 'var(--color-bone-dim)', width: 1.5, dash: '3 4', hover: true, endDot: true },
      { kind: 'line', id: 'req', values: goalRows.map((r) => r.net), color: 'var(--color-volt)', width: 2.25, glow: true, hover: true, endDot: true },
    ],
    [goalRows, currentRows],
  );

  const apply = (v: number) => {
    const clamped = Math.min(LIMITS.monthlyContribution.max, v);
    setParam('monthlyContribution', clamped);
    toast(`Versement mensuel réglé à ${formatEuro(clamped)}`, {
      description: overMax ? 'Plafonné au maximum du simulateur (5 000 €/mois).' : 'Toutes les vues ont été recalculées.',
    });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
      <div className="space-y-4">
        <div className="panel-flat space-y-4 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[12.5px] font-medium text-bone">
              <Target className="h-4 w-4 text-volt" /> Objectif patrimonial
            </p>
            <NumberField
              className="w-[150px]"
              label="Objectif patrimonial"
              value={goal}
              min={1_000}
              max={50_000_000}
              step={1_000}
              suffix="€"
              onChange={(v) => setUi({ goalTarget: v })}
            />
          </div>
          <PrecisionSlider
            label="Objectif patrimonial"
            value={Math.min(5_000_000, Math.max(10_000, goal))}
            onChange={(v) => setUi({ goalTarget: v })}
            min={10_000}
            max={5_000_000}
            step={goalStep}
            scale={goalScale}
            ticks={[10_000, 100_000, 1_000_000, 5_000_000]}
            magnets={QUICK_GOALS}
            formatTick={formatEuroCompact}
            formatValue={formatEuro}
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_GOALS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setUi({ goalTarget: g })}
                className={cn('chip tnum !h-[26px] font-mono !text-[11.5px]', goal === g && '!bg-volt !text-on-volt !shadow-none')}
              >
                {formatEuroCompact(g)}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] leading-relaxed text-faint">
            Atteindre <span className="tnum text-bone-dim">{formatEuro(target)}</span>{' '}
            {params.valueMode === 'real' ? 'en euros constants ' : ''}
            {params.taxMode !== 'gross' ? 'nets de fiscalité ' : ''}en {params.years} ans ({CURRENT_YEAR + params.years}), avec{' '}
            {formatEuroCompact(params.initialCapital)} de départ et l’allocation actuelle.
          </p>
        </div>

        <div className="panel-flat flex items-center gap-4 p-4">
          <ProbabilityGauge value={probNow} />
          <div>
            <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-bone">Probabilité avec vos réglages actuels <InfoHint id="probability" /></p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-faint">
              Part des {mc.paths} trajectoires Monte Carlo qui atteignent l’objectif à {formatEuro(params.monthlyContribution)}/mois.
            </p>
          </div>
        </div>

        <div className="panel-flat space-y-3 p-4">
          <p className="text-[12px] leading-relaxed text-faint">
            {reachedNow ? (
              <span className="text-good">
                Votre trajectoire actuelle dépasse déjà l’objectif : <span className="tnum font-mono">{formatEuro(final.net)}</span>.
              </span>
            ) : (
              <>
                Projection actuelle : <span className="tnum font-mono text-bone-dim">{formatEuro(final.net)}</span> · manque{' '}
                <span className="tnum font-mono text-signal">{formatEuro(target - final.net)}</span>
              </>
            )}
          </p>
          {(prudent.kind === 'value' || monthly.kind === 'value') && (
            <div className="flex flex-wrap gap-2">
              {monthly.kind === 'value' && (
                <button type="button" className="btn btn-volt" onClick={() => apply(monthly.value)}>
                  <Check className="h-4 w-4" /> Appliquer {formatEuro(Math.min(LIMITS.monthlyContribution.max, monthly.value))}/mois
                </button>
              )}
              {prudent.kind === 'value' && (
                <button type="button" className="btn" onClick={() => apply(prudent.value)}>
                  <ShieldCheck className="h-4 w-4" /> Effort prudent · {formatEuro(Math.min(LIMITS.monthlyContribution.max, prudent.value))}
                </button>
              )}
            </div>
          )}
          <p className="border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-ghost">
            Calcul inverse par dichotomie sur le moteur complet (capitalisation, frais, fiscalité, inflation). Valeur finale vérifiée :{' '}
            <span className="tnum">{formatEuro(goalRows[goalRows.length - 1]?.net ?? 0)}</span>.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <ResultTile
            accent
            icon={<Crosshair className="h-3.5 w-3.5" />}
            label="Effort mensuel requis"
            hint="requiredMonthly"
            sub={
              monthly.kind === 'value' ? (
                <>
                  <span className={cn('tnum', delta > 0 ? 'text-signal' : 'text-good')}>{formatSignedEuro(delta)}/mois</span> par rapport à
                  aujourd’hui · {formatPercent(probAtRequired * 100, 0)} de probabilité
                  {overMax && <span className="block text-signal">Au-delà du plafond de 5 000 €/mois du simulateur.</span>}
                </>
              ) : monthly.kind === 'already' ? (
                'Votre capital initial suffit : l’objectif est atteint sans aucun versement.'
              ) : (
                'Objectif hors de portée avec ces rendements.'
              )
            }
          >
            {solved(
              monthly,
              (v) => (
                <span className="flex items-baseline gap-1">
                  <Odometer value={v} suffix="€" suffixClassName="ml-1 text-[0.6em] text-mute" />
                  <span className="text-[13px] text-faint">/mois</span>
                </span>
              ),
              <span className="flex items-center gap-2 text-good">
                <Check className="h-5 w-5" /> 0 €
              </span>,
            )}
          </ResultTile>
          <ResultTile
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            label="Effort prudent (80 % de réussite)"
            hint="probability"
            sub="Versement qui atteint l’objectif dans 4 scénarios de marché sur 5."
          >
            {solved(
              prudent,
              (v) => (
                <span className="flex items-baseline gap-1">
                  <Odometer value={v} suffix="€" suffixClassName="ml-1 text-[0.6em] text-mute" />
                  <span className="text-[13px] text-faint">/mois</span>
                </span>
              ),
              <span className="text-good">0 €</span>,
            )}
          </ResultTile>
          <ResultTile
            icon={<CalendarClock className="h-3.5 w-3.5" />}
            label="Horizon nécessaire au rythme actuel"
            sub={horizon.kind === 'value' ? `Objectif atteint en ${CURRENT_YEAR + Math.ceil(horizon.value)}.` : 'Non atteint en 80 ans.'}
          >
            {solved(horizon, (v) => <span className="tnum">{formatYears(v)}</span>, <span className="text-good">Déjà atteint</span>)}
          </ResultTile>
          <ResultTile
            icon={<Coins className="h-3.5 w-3.5" />}
            label="Capital de départ équivalent"
            sub={`En conservant ${formatEuro(params.monthlyContribution)}/mois sur ${params.years} ans.`}
          >
            {solved(
              capital,
              (v) => <Odometer value={v} suffix="€" suffixClassName="ml-1 text-[0.6em] text-mute" />,
              <span className="text-good">Aucun</span>,
            )}
          </ResultTile>
        </div>

        <div className="panel-flat p-3">
          <TimeSeriesChart
            compact
            layers={layers}
            xMax={params.years}
            height={230}
            refLines={[{ value: target, label: `Objectif ${formatEuroCompact(target)}`, color: 'var(--color-volt)' }]}
            renderTooltip={(y) => (
              <div>
                <p className="mb-1 text-[12px] font-medium text-bone">
                  Année {y} · {CURRENT_YEAR + y}
                </p>
                <TipRow color="var(--color-volt)" shape="line" label="Trajectoire objectif" value={formatEuro(goalRows[y]?.net ?? 0)} strong />
                <TipRow color="var(--color-bone-dim)" shape="line" label="Trajectoire actuelle" value={formatEuro(currentRows[y]?.net ?? 0)} />
              </div>
            )}
            ariaLabel={`Trajectoire nécessaire pour atteindre ${formatEuro(target)}`}
          />
        </div>
      </div>
    </div>
  );
}
