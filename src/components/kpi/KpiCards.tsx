import { motion } from 'framer-motion';
import { Activity, Banknote, Gem, Minus, Plus, Sprout, Waypoints } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { LIMITS } from '../../lib/finance/defaults';
import { annualizedReturn } from '../../lib/finance/engine';
import { bandAt } from '../../lib/finance/montecarlo';
import {
  CURRENT_YEAR,
  formatEuro,
  formatEuroCompact,
  formatNumber,
  formatPercent,
  formatSignedEuro,
  formatSignedPercent,
} from '../../lib/format';
import { clamp, cn } from '../../lib/math';
import { usePlayback } from '../../state/playback';
import { useDisplaySnapshot, useDisplayTime, useSimulation } from '../../state/simulation';
import { useAppStore } from '../../state/store';
import { Sparkline } from '../charts/Sparkline';
import { Odometer } from '../ui/Odometer';
import { InfoHint } from '../ui/InfoHint';
import { SpotlightCard } from '../ui/SpotlightCard';
import type { HintKey } from '../../content/hints';

function CardHeader({ icon, title, right, hint }: { icon: ReactNode; title: string; right?: ReactNode; hint?: HintKey }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="eyebrow flex min-w-0 items-center gap-2 whitespace-nowrap !text-mute">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/[0.05] text-bone-dim shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors group-hover/spot:bg-volt group-hover/spot:text-on-volt">
          {icon}
        </span>
        <span className="truncate">{title}</span>
        {hint && <InfoHint id={hint} />}
      </p>
      {right}
    </div>
  );
}

const cardMotion = {
  initial: { opacity: 0, y: 18, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
};

function Appear({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) {
  return (
    <motion.div
      className={className}
      {...cardMotion}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* 1 ─ Final wealth ───────────────────────────────────────────────────────── */

export function FinalWealthCard({ className, delay = 0 }: { className?: string; delay?: number }) {
  const { rows, scenarioA, params, result } = useSimulation();
  const snap = useDisplaySnapshot();
  const playing = usePlayback((st) => st.playing);
  const net = useMemo(() => rows.map((r) => r.net), [rows]);
  const aFinal = scenarioA?.final.net;
  const delta = aFinal !== undefined && snap.live ? snap.net - aFinal : null;
  const irrYear = Math.max(1, Math.floor(snap.t + 1e-6));
  const irr = useMemo(() => annualizedReturn(result, params, irrYear), [result, params, irrYear]);
  const inflationFactor = Math.pow(1 + params.inflation / 100, snap.t);
  const other = params.valueMode === 'real' ? snap.net * inflationFactor : snap.net / inflationFactor;

  return (
    <Appear delay={delay} className={className}>
      <SpotlightCard className="flex h-full flex-col p-5">
        <CardHeader
          icon={<Gem className="h-3.5 w-3.5" />}
          title="Patrimoine final estimé"
          hint="finalWealth"
          right={
            delta !== null ? (
              <span
                className={cn(
                  'tnum shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px] shadow-[inset_0_0_0_1px_var(--hairline)]',
                  delta >= 0 ? 'bg-good/10 text-good' : 'bg-signal/10 text-signal',
                )}
                title="Écart avec le scénario A"
              >
                vs A {formatSignedPercent(aFinal ? (delta / aFinal) * 100 : 0)}
              </span>
            ) : null
          }
        />
        <div className="mt-4 text-[38px] font-light leading-none tracking-[-0.03em] text-bone">
          <Odometer value={snap.net} live={playing} suffix="€" suffixClassName="ml-1.5 text-[0.55em] text-mute" />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 text-[11.5px]">
          <div className="rounded-lg bg-black/25 px-2.5 py-2 shadow-[inset_0_0_0_1px_var(--hairline)]">
            <dt className="flex items-center gap-1.5 text-faint">Rendement net annualisé <InfoHint id="irr" /></dt>
            <dd className="tnum mt-0.5 font-mono text-[13px] text-bone">
              {irr === null ? '—' : <Odometer value={irr} live={playing} decimals={2} suffix={"\u00a0%"} />}
            </dd>
          </div>
          <div className="rounded-lg bg-black/25 px-2.5 py-2 shadow-[inset_0_0_0_1px_var(--hairline)]">
            <dt className="flex items-center gap-1.5 text-faint">{params.valueMode === 'real' ? 'En euros courants' : 'En euros d’aujourd’hui'} <InfoHint id="realEuros" /></dt>
            <dd className="tnum mt-0.5 font-mono text-[13px] text-bone">{formatEuroCompact(other)}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="space-y-1 text-[11.5px] text-faint">
            {params.taxMode !== 'gross' ? (
              <p className="tnum flex items-center gap-1.5">
                <InfoHint id="tax" /> Brut {formatEuroCompact(snap.gross)} · fiscalité <span className="text-signal">−{formatEuroCompact(snap.tax)}</span>
              </p>
            ) : (
              <p className="flex items-center gap-1.5"><InfoHint id="tax" /> Avant fiscalité de sortie</p>
            )}
            <p className="tnum flex items-center gap-1.5">
              <InfoHint id="fees" /> Frais cumulés <span className="text-bone-dim">−{formatEuroCompact(snap.fees)}</span>
            </p>
          </div>
          <Sparkline values={net} color="var(--color-gold-bright)" marker={snap.live ? null : snap.t} width={120} height={44} />
        </div>
      </SpotlightCard>
    </Appear>
  );
}

/* 2 ─ Total gains & multiplier ───────────────────────────────────────────── */

export function GainsCard({ className, delay = 0 }: { className?: string; delay?: number }) {
  const { rows } = useSimulation();
  const snap = useDisplaySnapshot();
  const playing = usePlayback((st) => st.playing);
  const gainsSeries = useMemo(() => rows.map((r) => Math.max(0, r.net - r.invested)), [rows]);
  const investedSeries = useMemo(() => rows.map((r) => r.invested), [rows]);
  const gains = snap.net - snap.invested;
  const multiple = snap.invested > 0 ? snap.net / snap.invested : 0;
  const total = Math.max(1, snap.invested + Math.max(0, gains));
  const investedShare = (snap.invested / total) * 100;
  const yearIdx = Math.min(rows.length - 1, Math.max(1, Math.ceil(snap.t - 1e-6)));
  const interestThisYear = rows[yearIdx]?.interestYear ?? 0;

  return (
    <Appear delay={delay} className={className}>
      <SpotlightCard className="flex h-full flex-col p-5" glow="rgb(243 181 74 / 0.08)">
        <CardHeader
          icon={<Sprout className="h-3.5 w-3.5" />}
          title="Plus-value générée"
          hint="gains"
          right={
            <span className="tnum rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[12px] text-gold-bright shadow-[inset_0_0_0_1px_rgb(211_142_34/0.3)]">
              <Odometer value={multiple} live={playing} decimals={1} prefix="×" />
            </span>
          }
        />
        <div className={cn('mt-4 text-[38px] font-light leading-none tracking-[-0.03em]', gains >= 0 ? 'text-bone' : 'text-signal')}>
          <Odometer value={gains} live={playing} signed suffix="€" suffixClassName="ml-1.5 text-[0.55em] text-mute" />
        </div>
        <div className="mt-5 rounded-lg bg-gold/[0.06] px-3 py-2.5 shadow-[inset_0_0_0_1px_rgb(211_142_34/0.18)]">
          <p className="flex items-center gap-1.5 text-[11.5px] text-faint">Rythme des intérêts, année {yearIdx} <InfoHint id="interestPace" /></p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-bone">
            <span className="tnum font-mono text-[15px] text-gold-bright">
              {interestThisYear >= 0 ? '+' : '−'}
              {formatNumber(Math.abs(interestThisYear) / 365)} €
            </span>
            <span className="text-[11.5px] text-faint">par jour · {formatEuroCompact(interestThisYear / 12)}/mois, sans lever le petit doigt</span>
          </p>
        </div>
        <div className="mt-auto space-y-2.5 pt-4">
          <div className="flex h-2 w-full gap-[2px]" aria-hidden>
            <motion.div
              className="h-full rounded-full bg-bone/40"
              animate={{ width: `${clamp(investedShare, 0, 100)}%` }}
              transition={{ type: 'spring', stiffness: 160, damping: 26 }}
            />
            <motion.div
              className="h-full flex-1 rounded-full bg-gold-bright shadow-[0_0_12px_rgb(243_181_74/0.5)]"
              animate={{ opacity: gains > 0 ? 1 : 0 }}
            />
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-1 text-[11.5px]">
              <span className="flex items-center gap-1.5 text-faint">
                <span className="h-2 w-2 rounded-full bg-bone/40" /> Versé{' '}
                <span className="tnum text-bone-dim">{formatEuroCompact(snap.invested)}</span>
              </span>
              <span className="flex items-center gap-1.5 text-faint">
                <span className="h-2 w-2 rounded-full bg-gold-bright" /> Intérêts{' '}
                <span className="tnum text-bone-dim">{formatPercent(100 - investedShare, 0)}</span>
              </span>
            </div>
            <Sparkline
              values={gainsSeries}
              secondary={investedSeries}
              color="var(--color-gold-bright)"
              marker={snap.live ? null : snap.t}
              width={110}
              height={40}
            />
          </div>
        </div>
      </SpotlightCard>
    </Appear>
  );
}

/* 3 ─ Tipping point ──────────────────────────────────────────────────────── */

export function TippingCard({ className, delay = 0 }: { className?: string; delay?: number }) {
  const { tipping, rows, params } = useSimulation();
  const { t, live } = useDisplayTime();

  const interest = useMemo(() => rows.slice(1).map((r) => Math.max(0, r.interestYear)), [rows]);
  const contributed = useMemo(() => rows.slice(1).map((r) => r.contributedYear), [rows]);
  const reached = tipping.kind === 'year' && t >= tipping.year;

  let headline: ReactNode;
  let caption: ReactNode;
  if (tipping.kind === 'immediate') {
    headline = <span>Dès l’an 1</span>;
    caption = 'Sans versements programmés, votre capital travaille seul dès le départ.';
  } else if (tipping.kind === 'never') {
    headline = <span className="text-mute">Non atteint</span>;
    caption = 'Avec ces rendements, les intérêts ne dépassent jamais vos versements annuels.';
  } else {
    headline = (
      <span className="flex items-baseline gap-2">
        <Odometer value={tipping.year} prefix={"An\u00a0"} />
        <span className="tnum text-[0.42em] font-normal text-mute">{CURRENT_YEAR + tipping.year}</span>
      </span>
    );
    caption = tipping.withinHorizon ? (
      <>
        Vos intérêts annuels (<span className="tnum text-gold-bright">{formatEuroCompact(tipping.interest)}</span>) dépassent
        vos versements (<span className="tnum text-bone-dim">{formatEuroCompact(tipping.contributions)}</span>) : l’argent
        travaille plus que vous.
      </>
    ) : (
      <>Atteint au-delà de votre horizon de {params.years} ans — prolongez pour en profiter.</>
    );
  }

  return (
    <Appear delay={delay} className={className}>
      <SpotlightCard className="flex h-full flex-col p-5">
        <CardHeader
          icon={<Waypoints className="h-3.5 w-3.5" />}
          title="Point de bascule"
          hint="tippingPoint"
          right={
            tipping.kind === 'year' && !live ? (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 font-mono text-[10.5px] transition-colors',
                  reached ? 'bg-volt text-on-volt' : 'bg-white/5 text-faint',
                )}
              >
                {reached ? 'franchi' : 'en approche'}
              </span>
            ) : null
          }
        />
        <div className="mt-4 text-[38px] font-light leading-none tracking-[-0.03em] text-bone">{headline}</div>
        <p className="mt-3 text-[12px] leading-relaxed text-faint">{caption}</p>
        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between text-[10.5px] text-faint">
            <span className="flex items-center gap-1.5">
              <span className="h-[2px] w-3 rounded-full bg-gold-bright" /> intérêts / an
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-[2px] w-3 border-t border-dashed border-faint" /> versements / an
            </span>
          </div>
          <Sparkline
            values={interest}
            secondary={contributed}
            color="var(--color-gold-bright)"
            marker={live ? null : Math.max(0, t - 1)}
            width={260}
            height={46}
            fill={false}
            className="mt-1 w-full"
          />
        </div>
      </SpotlightCard>
    </Appear>
  );
}

/* 4 ─ Potential monthly income ───────────────────────────────────────────── */

export function IncomeCard({ className, delay = 0 }: { className?: string; delay?: number }) {
  const { rows, params } = useSimulation();
  const snap = useDisplaySnapshot();
  const playing = usePlayback((st) => st.playing);
  const setParam = useAppStore((s) => s.setParam);
  const rate = useAppStore((s) => s.params.withdrawalRate);
  const income = useMemo(() => rows.map((r) => r.income), [rows]);
  const bump = (d: number) =>
    setParam('withdrawalRate', clamp(Math.round((rate + d) * 100) / 100, LIMITS.withdrawalRate.min, LIMITS.withdrawalRate.max));

  return (
    <Appear delay={delay} className={className}>
      <SpotlightCard className="flex h-full flex-col p-5">
        <CardHeader icon={<Banknote className="h-3.5 w-3.5" />} title="Rente mensuelle" hint="income" />
        <div className="mt-4 text-[34px] font-light leading-none tracking-[-0.03em] text-bone">
          <Odometer value={snap.income} live={playing} suffix="€" suffixClassName="ml-1 text-[0.5em] text-mute" />
          <span className="ml-1 text-[13px] text-faint">/mois</span>
        </div>
        <p className="tnum mt-2 text-[11.5px] text-faint">soit {formatEuro(snap.income * 12)} par an</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div className="flex items-center gap-1 rounded-lg bg-black/30 p-0.5 shadow-[inset_0_0_0_1px_var(--hairline)]">
            <button
              type="button"
              aria-label="Diminuer le taux de retrait"
              onClick={() => bump(-0.25)}
              className="grid h-6 w-6 place-items-center rounded-md text-mute hover:bg-white/5 hover:text-bone"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="tnum w-[58px] text-center font-mono text-[11.5px] text-bone">{formatPercent(params.withdrawalRate, 2)}</span>
            <button
              type="button"
              aria-label="Augmenter le taux de retrait"
              onClick={() => bump(0.25)}
              className="grid h-6 w-6 place-items-center rounded-md text-mute hover:bg-white/5 hover:text-bone"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <Sparkline values={income} color="var(--color-volt)" marker={snap.live ? null : snap.t} width={84} height={34} />
        </div>
      </SpotlightCard>
    </Appear>
  );
}

/* 5 ─ Monte Carlo cone summary ───────────────────────────────────────────── */

export function ConeCard({ className, delay = 0 }: { className?: string; delay?: number }) {
  const { mc, final } = useSimulation();
  const { t, live } = useDisplayTime();
  const p10 = bandAt(mc.p10, t);
  const p50 = bandAt(mc.p50, t);
  const p90 = bandAt(mc.p90, t);
  const det = live ? final.net : null;
  const lo = Math.min(p10, det ?? p10) * 0.92;
  const hi = Math.max(p90, det ?? p90) * 1.04;
  const pos = (v: number) => `${clamp(((v - lo) / (hi - lo || 1)) * 100, 0, 100)}%`;
  const deterministic = mc.portfolioVol < 0.01;

  return (
    <Appear delay={delay} className={className}>
      <SpotlightCard className="flex h-full flex-col p-5" glow="rgb(55 172 217 / 0.08)">
        <CardHeader
          icon={<Activity className="h-3.5 w-3.5" />}
          title="Cône de probabilités"
          hint="cone"
          right={<span className="tnum shrink-0 whitespace-nowrap font-mono text-[10.5px] text-faint">{mc.paths} tirages</span>}
        />
        {deterministic ? (
          <p className="mt-4 text-[12.5px] leading-relaxed text-faint">
            Allocation sans volatilité : la trajectoire est certaine, aucun aléa de marché à simuler.
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { k: 'Pessimiste', s: 'P10', v: p10 },
                { k: 'Médian', s: 'P50', v: p50 },
                { k: 'Optimiste', s: 'P90', v: p90 },
              ].map((b) => (
                <div key={b.s}>
                  <p className="text-[10.5px] text-faint">
                    {b.k} <span className="font-mono">{b.s}</span>
                  </p>
                  <p className="tnum mt-1 text-[16px] font-medium tracking-tight text-bone">{formatEuroCompact(b.v)}</p>
                </div>
              ))}
            </div>
            <div className="relative mt-4 h-6" aria-hidden>
              <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />
              <motion.div
                className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-volt/25 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-volt)_40%,transparent)]"
                animate={{ left: pos(p10), width: `calc(${pos(p90)} - ${pos(p10)})` }}
                transition={{ type: 'spring', stiffness: 200, damping: 28 }}
              />
              <motion.div
                className="absolute top-1/2 h-4 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-bone"
                animate={{ left: pos(p50) }}
                transition={{ type: 'spring', stiffness: 200, damping: 28 }}
              />
              {det !== null && (
                <motion.div
                  className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-gold-bright"
                  animate={{ left: pos(det) }}
                  transition={{ type: 'spring', stiffness: 200, damping: 28 }}
                  title="Projection déterministe"
                />
              )}
            </div>
          </>
        )}
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3 text-[11.5px]">
          <div className="rounded-lg bg-black/25 px-2.5 py-2 shadow-[inset_0_0_0_1px_var(--hairline)]">
            <p className="flex items-center gap-1.5 text-faint">Risque de perte <InfoHint id="lossRisk" /></p>
            <p className={cn('tnum mt-0.5 font-mono text-[13px]', mc.probLoss > 0.1 ? 'text-signal' : 'text-bone')}>
              {formatPercent(mc.probLoss * 100)}
            </p>
          </div>
          <div className="rounded-lg bg-black/25 px-2.5 py-2 shadow-[inset_0_0_0_1px_var(--hairline)]">
            <p className="flex items-center gap-1.5 text-faint">Volatilité <InfoHint id="volatility" /></p>
            <p className="tnum mt-0.5 font-mono text-[13px] text-bone">{formatPercent(mc.portfolioVol)}</p>
          </div>
        </div>
        {det !== null && !deterministic && (
          <p className="tnum mt-2 text-[10.5px] text-ghost">
            ◆ projection déterministe {formatSignedEuro(det - p50)} vs médiane (traînée de volatilité)
          </p>
        )}
      </SpotlightCard>
    </Appear>
  );
}
