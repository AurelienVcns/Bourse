import { useMemo } from 'react';
import { PEA_LOCK_YEARS } from '../../lib/finance/defaults';
import { CURRENT_YEAR, formatEuro, formatEuroCompact, formatPercent, formatSignedEuro } from '../../lib/format';
import { cn } from '../../lib/math';
import { usePlayback } from '../../state/playback';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type LayerKey } from '../../state/store';
import { TimeSeriesChart, TipRow, type ChartLayer } from '../charts/TimeSeriesChart';
import { Swatch } from '../ui/primitives';

const C = {
  invested: 'var(--color-bone-dim)',
  gains: 'var(--color-gold-bright)',
  net: 'var(--color-gold-bright)',
  tax: 'var(--color-signal)',
  cone: 'var(--color-volt)',
  noFees: 'var(--color-bone)',
  a: 'var(--color-sv)',
};

interface LegendItem {
  key: LayerKey;
  label: string;
  color: string;
  shape: 'area' | 'line' | 'dash' | 'dot';
  disabled?: boolean;
  hint?: string;
}

export function ProjectionView() {
  const sim = useSimulation();
  const { rows, mc, noFees, scenarioA, params, tipping, final } = sim;
  const layers = useAppStore((s) => s.ui.layers);
  const toggleLayer = useAppStore((s) => s.toggleLayer);
  const playT = usePlayback((s) => s.t);

  const hasTax = params.taxMode !== 'gross';
  const hasFees = params.feeRate > 0;
  const hasCone = mc.portfolioVol > 0.01;
  const show = {
    invested: layers.invested,
    gains: layers.gains,
    tax: layers.tax && hasTax,
    cone: layers.cone && hasCone,
    noFees: layers.noFees && hasFees,
    scenarioA: layers.scenarioA && !!scenarioA,
  };

  const legend: LegendItem[] = [
    { key: 'invested', label: 'Capital investi', color: C.invested, shape: 'area' },
    { key: 'gains', label: 'Intérêts composés', color: C.gains, shape: 'area' },
    { key: 'cone', label: 'Cône Monte Carlo', color: C.cone, shape: 'area', disabled: !hasCone, hint: 'Allocation sans volatilité' },
    { key: 'tax', label: 'Fiscalité latente', color: C.tax, shape: 'area', disabled: !hasTax, hint: 'Mode brut' },
    { key: 'noFees', label: 'Sans frais', color: C.noFees, shape: 'dash', disabled: !hasFees, hint: 'Frais à 0 %' },
    { key: 'scenarioA', label: scenarioA ? `A · ${scenarioA.label}` : 'Scénario A', color: C.a, shape: 'line', disabled: !scenarioA, hint: 'Figez un scénario dans le comparateur' },
  ];

  const chartLayers = useMemo<ChartLayer[]>(() => {
    const net = rows.map((r) => r.net);
    const invested = rows.map((r) => r.invested);
    const out: ChartLayer[] = [];
    if (show.cone) {
      out.push({ kind: 'area', id: 'c90', upper: Array.from(mc.p90), lower: Array.from(mc.p10), color: C.cone, opacity: 0.045, flat: true });
      out.push({ kind: 'area', id: 'c75', upper: Array.from(mc.p75), lower: Array.from(mc.p25), color: C.cone, opacity: 0.06, flat: true });
    }
    if (show.invested) out.push({ kind: 'area', id: 'inv', upper: invested, color: C.invested, opacity: 0.16 });
    if (show.gains)
      out.push({
        kind: 'area',
        id: 'gain',
        upper: net.map((v, i) => Math.max(v, invested[i])),
        lower: invested,
        color: C.gains,
        opacity: 0.26,
      });
    out.push({
      kind: 'area',
      id: 'loss',
      upper: invested,
      lower: net.map((v, i) => Math.min(v, invested[i])),
      color: C.tax,
      opacity: 0.22,
      flat: true,
    });
    if (show.tax) out.push({ kind: 'area', id: 'tax', upper: rows.map((r) => r.gross), lower: net, color: C.tax, opacity: 0.3, flat: true });
    if (show.cone) {
      out.push({ kind: 'line', id: 'p90', values: Array.from(mc.p90), color: C.cone, width: 1, opacity: 0.45 });
      out.push({ kind: 'line', id: 'p10', values: Array.from(mc.p10), color: C.cone, width: 1, opacity: 0.45 });
    }
    if (show.cone) out.push({ kind: 'line', id: 'p50', values: Array.from(mc.p50), color: C.cone, width: 1.25, dash: '4 4', opacity: 0.85, hover: true });
    if (show.invested) out.push({ kind: 'line', id: 'invL', values: invested, color: C.invested, width: 1.25, opacity: 0.7, hover: true });
    if (show.noFees) out.push({ kind: 'line', id: 'nofee', values: noFees, color: C.noFees, width: 1.25, dash: '2 4', opacity: 0.6 });
    if (show.scenarioA && scenarioA)
      out.push({ kind: 'line', id: 'a', values: scenarioA.rows.map((r) => r.net), color: C.a, width: 2, hover: true, endDot: true });
    out.push({ kind: 'line', id: 'net', values: net, color: C.net, width: 2.25, glow: true, hover: true, endDot: true });
    return out;
  }, [rows, mc, noFees, scenarioA, show.cone, show.invested, show.gains, show.tax, show.noFees, show.scenarioA]);

  const xMax = Math.max(params.years, show.scenarioA && scenarioA ? scenarioA.params.years : 0);

  const markers = useMemo(() => {
    const m: { x: number; label: string; color: string }[] = [];
    if (tipping.kind === 'year' && tipping.withinHorizon) m.push({ x: tipping.year, label: 'Bascule', color: 'var(--color-gold-bright)' });
    if (params.taxMode === 'pea' && params.years > PEA_LOCK_YEARS) m.push({ x: PEA_LOCK_YEARS, label: 'PEA 5 ans', color: 'var(--color-signal)' });
    return m;
  }, [tipping, params.taxMode, params.years]);

  const renderTooltip = (year: number) => {
    const r = rows[year];
    const a = scenarioA?.rows[year];
    return (
      <div>
        <p className="mb-1.5 flex items-baseline justify-between gap-4 border-b border-white/[0.07] pb-1.5">
          <span className="text-[12.5px] font-medium text-bone">Année {year}</span>
          <span className="tnum font-mono text-[11px] text-faint">{CURRENT_YEAR + year}</span>
        </p>
        {r ? (
          <>
            <TipRow color={C.net} label="Capital total" value={formatEuro(r.net)} strong />
            <TipRow color={C.invested} label="Effort d’épargne" value={formatEuro(r.invested)} />
            <TipRow color={C.gains} label="Gains cumulés" value={formatSignedEuro(r.net - r.invested)} />
            {hasTax && <TipRow label="Fiscalité latente" value={`−${formatEuro(r.tax)}`} />}
            {hasFees && <TipRow label="Frais cumulés" value={`−${formatEuro(r.fees)}`} />}
            <TipRow
              label={`Rente mensuelle à ${formatPercent(params.withdrawalRate, params.withdrawalRate % 1 ? 2 : 0)}`}
              value={`${formatEuro(r.income)}/mois`}
            />
            {show.cone && mc.p10[year] !== undefined && (
              <TipRow
                color={C.cone}
                label="Fourchette P10–P90"
                value={`${formatEuroCompact(mc.p10[year])} – ${formatEuroCompact(mc.p90[year])}`}
              />
            )}
          </>
        ) : (
          <p className="py-1 text-[12px] text-faint">Au-delà de l’horizon du scénario actuel.</p>
        )}
        {show.scenarioA && a && (
          <div className="mt-1.5 border-t border-white/[0.07] pt-1.5">
            <TipRow color={C.a} label="Scénario A" value={formatEuro(a.net)} />
            {r && <TipRow label="Écart B − A" value={formatSignedEuro(r.net - a.net)} strong />}
          </div>
        )}
      </div>
    );
  };

  const totalInterest = final.net - final.invested;
  const inflationLoss = params.valueMode === 'nominal' && params.inflation > 0 ? final.net * (1 - Math.pow(1 + params.inflation / 100, -params.years)) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Couches du graphique">
        {legend.map((l) => {
          const on = layers[l.key] && !l.disabled;
          return (
            <button
              key={l.key}
              type="button"
              disabled={l.disabled}
              title={l.disabled ? l.hint : undefined}
              aria-pressed={on}
              onClick={() => toggleLayer(l.key)}
              className={cn(
                'chip !h-[28px] max-w-[260px] transition-all disabled:cursor-not-allowed disabled:opacity-35',
                on ? '!text-bone' : '!bg-transparent !text-faint line-through decoration-white/20',
              )}
            >
              <Swatch color={l.color} shape={l.shape} className={cn(!on && 'opacity-40')} />
              <span className="truncate">{l.label}</span>
            </button>
          );
        })}
      </div>

      <TimeSeriesChart
        layers={chartLayers}
        xMax={xMax}
        height={400}
        playhead={playT}
        markers={markers}
        renderTooltip={renderTooltip}
        formatX={(y) => (y === 0 ? 'An 0' : `${y}`)}
        ariaLabel={`Évolution du patrimoine sur ${params.years} ans : de ${formatEuro(rows[0]?.net ?? 0)} à ${formatEuro(final.net)}. Utilisez les flèches pour parcourir les années.`}
      />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          { k: 'Versements totaux', v: formatEuro(final.invested), c: C.invested },
          { k: 'Intérêts composés', v: formatSignedEuro(totalInterest), c: C.gains },
          { k: 'Frais payés', v: `−${formatEuro(final.fees)}`, c: C.tax },
          inflationLoss !== null
            ? { k: 'Érosion monétaire', v: `−${formatEuro(inflationLoss)}`, c: 'var(--color-mute)' }
            : { k: 'Fiscalité latente', v: `−${formatEuro(final.tax)}`, c: C.tax },
        ].map((s) => (
          <div key={s.k} className="panel-flat px-3.5 py-3">
            <p className="flex items-center gap-2 text-[11.5px] text-faint">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.c }} />
              {s.k}
            </p>
            <p className="tnum mt-1 font-mono text-[14px] text-bone">{s.v}</p>
          </div>
        ))}
      </div>
      {inflationLoss !== null && (
        <p className="text-[11.5px] text-ghost">
          Érosion monétaire : pouvoir d’achat perdu par le patrimoine final avec {formatPercent(params.inflation)} d’inflation annuelle — passez en euros
          constants dans les paramètres avancés pour raisonner en euros d’aujourd’hui.
        </p>
      )}
    </div>
  );
}
