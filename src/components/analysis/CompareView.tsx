import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, ArrowRight, Camera, Columns2, Layers2, Snowflake, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { ASSET_META } from '../../lib/finance/defaults';
import { PRESETS, type ParamsPatch } from '../../lib/finance/presets';
import { ASSET_KEYS, type SimulationParams, type YearRow } from '../../lib/finance/types';
import {
  CURRENT_YEAR,
  formatEuro,
  formatEuroCompact,
  formatPercent,
  formatSignedEuro,
  formatSignedPercent,
} from '../../lib/format';
import { cn, niceTicks } from '../../lib/math';
import { usePlayback } from '../../state/playback';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type CompareMode } from '../../state/store';
import { toast } from '../../state/toast';
import { TimeSeriesChart, TipRow, type ChartLayer } from '../charts/TimeSeriesChart';
import { Odometer } from '../ui/Odometer';
import { SegmentedControl } from '../ui/SegmentedControl';

const COLOR_A = 'var(--color-sv)';
const COLOR_B = 'var(--color-gold-bright)';

const VARIANTS: { label: string; patch: ParamsPatch | ((p: SimulationParams) => ParamsPatch) }[] = [
  { label: 'Démarrer 5 ans plus tôt', patch: (p) => ({ years: Math.min(40, p.years + 5) }) },
  { label: '100 % Livret', patch: { allocation: { equities: { weight: 0 }, bonds: { weight: 0 }, savings: { weight: 100 } } } },
  { label: '80 % ETF / 20 % Livret', patch: { allocation: { equities: { weight: 80 }, bonds: { weight: 0 }, savings: { weight: 20 } } } },
  { label: 'Frais réduits à 0,20 %', patch: { feeRate: 0.2 } },
  { label: '+100 €/mois', patch: (p) => ({ monthlyContribution: Math.min(5000, p.monthlyContribution + 100) }) },
  { label: 'Versement ×2', patch: (p) => ({ monthlyContribution: Math.min(5000, p.monthlyContribution * 2) }) },
];

function MiniAllocation({ p }: { p: SimulationParams }) {
  return (
    <div className="flex h-1.5 w-full gap-[2px]">
      {ASSET_KEYS.map((k) =>
        p.allocation[k].weight > 0 ? (
          <span
            key={k}
            className="h-full rounded-full"
            style={{ width: `${p.allocation[k].weight}%`, background: ASSET_META[k].color }}
            title={`${ASSET_META[k].short} ${p.allocation[k].weight} %`}
          />
        ) : null,
      )}
    </div>
  );
}

function ScenarioCard({ tag, color, label, p, final }: { tag: string; color: string; label: string; p: SimulationParams; final: YearRow }) {
  return (
    <div className="panel-flat relative overflow-hidden p-4">
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: color }} />
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md font-mono text-[11px] font-semibold text-ink-950" style={{ background: color }}>
            {tag}
          </span>
          <span className="truncate text-[13px] font-medium text-bone">{label}</span>
        </span>
        <span className="tnum shrink-0 font-mono text-[11px] text-faint">{p.years} ans</span>
      </div>
      <p className="tnum mt-3 text-[26px] font-light tracking-tight text-bone">{formatEuro(final.net)}</p>
      <div className="mt-3 space-y-2">
        <MiniAllocation p={p} />
        <dl className="tnum grid grid-cols-3 gap-2 font-mono text-[10.5px]">
          <div>
            <dt className="text-faint">Départ</dt>
            <dd className="text-bone-dim">{formatEuroCompact(p.initialCapital)}</dd>
          </div>
          <div>
            <dt className="text-faint">Mensuel</dt>
            <dd className="text-bone-dim">{formatEuroCompact(p.monthlyContribution)}</dd>
          </div>
          <div>
            <dt className="text-faint">Frais</dt>
            <dd className="text-bone-dim">{formatPercent(p.feeRate, 2)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function EmptyState() {
  const freeze = useAppStore((s) => s.freezeScenarioA);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const comparisons = PRESETS.filter((p) => p.comparison);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <div className="panel-flat flex flex-col justify-center p-6">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-sv/15 text-sv shadow-[inset_0_0_0_1px_rgb(55_172_217/0.3)]">
          <Snowflake className="h-5 w-5" />
        </span>
        <h3 className="mt-4 font-serif text-[28px] leading-tight text-bone">
          Figez un <em className="text-sv">scénario A</em>, puis faites varier B.
        </h3>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-mute">
          Le scénario A est photographié tel quel. Chaque réglage modifie ensuite le scénario B, superposé en temps réel avec l’écart final en
          euros et en pourcentage.
        </p>
        <div className="mt-5">
          <button
            type="button"
            className="btn btn-volt"
            onClick={() => {
              freeze();
              toast('Scénario A figé', { description: 'Modifiez vos réglages : ils deviennent le scénario B.' });
            }}
          >
            <Camera className="h-4 w-4" /> Figer le scénario actuel comme A
          </button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="eyebrow">Comparatifs prêts à l’emploi</p>
        {comparisons.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              applyPreset(p);
              toast(p.title, { description: 'Scénarios A et B chargés.', tone: 'info' });
            }}
            className="panel-flat group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.05]"
          >
            <span>
              <span className="block text-[13px] font-medium text-bone">{p.title}</span>
              <span className="block text-[12px] text-faint">{p.subtitle}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-volt" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function CompareView() {
  const { scenarioA, rows, params, label, final } = useSimulation();
  const mode = useAppStore((s) => s.ui.compareMode);
  const setUi = useAppStore((s) => s.setUi);
  const swap = useAppStore((s) => s.swapScenarios);
  const clearA = useAppStore((s) => s.clearScenarioA);
  const freeze = useAppStore((s) => s.freezeScenarioA);
  const applyVariant = useAppStore((s) => s.applyVariant);
  const playT = usePlayback((s) => s.t);

  const xMax = Math.max(params.years, scenarioA?.params.years ?? 0);
  const aNet = useMemo(() => scenarioA?.rows.map((r) => r.net) ?? [], [scenarioA]);
  const bNet = useMemo(() => rows.map((r) => r.net), [rows]);
  const delta = scenarioA ? final.net - scenarioA.final.net : 0;
  const deltaPct = scenarioA && scenarioA.final.net > 0 ? (delta / scenarioA.final.net) * 100 : 0;
  const positive = delta >= 0;

  const overlayLayers = useMemo<ChartLayer[]>(() => {
    if (!scenarioA) return [];
    const len = Math.min(aNet.length, bNet.length);
    const upper = Array.from({ length: len }, (_, i) => Math.max(aNet[i], bNet[i]));
    const lower = Array.from({ length: len }, (_, i) => Math.min(aNet[i], bNet[i]));
    return [
      { kind: 'area', id: 'gap', upper, lower, color: positive ? 'var(--color-good)' : 'var(--color-signal)', opacity: 0.16, flat: true },
      { kind: 'line', id: 'aInv', values: scenarioA.rows.map((r) => r.invested), color: COLOR_A, width: 1, dash: '2 4', opacity: 0.55 },
      { kind: 'line', id: 'bInv', values: rows.map((r) => r.invested), color: COLOR_B, width: 1, dash: '2 4', opacity: 0.55 },
      { kind: 'line', id: 'a', values: aNet, color: COLOR_A, width: 2, hover: true, endDot: true },
      { kind: 'line', id: 'b', values: bNet, color: COLOR_B, width: 2.25, hover: true, endDot: true, glow: true },
    ];
  }, [scenarioA, aNet, bNet, rows, positive]);

  const sharedMax = useMemo(() => niceTicks(Math.max(...aNet, ...bNet, 1) * 1.04, 4).top, [aNet, bNet]);

  if (!scenarioA) return <EmptyState />;

  const tooltip = (year: number) => {
    const a = scenarioA.rows[year];
    const b = rows[year];
    return (
      <div>
        <p className="mb-1.5 flex items-baseline justify-between gap-4 border-b border-white/[0.07] pb-1.5">
          <span className="text-[12.5px] font-medium text-bone">Année {year}</span>
          <span className="tnum font-mono text-[11px] text-faint">{CURRENT_YEAR + year}</span>
        </p>
        <TipRow color={COLOR_A} label={`A · ${scenarioA.label}`.slice(0, 34)} value={a ? formatEuro(a.net) : '—'} />
        <TipRow color={COLOR_B} label={`B · ${label}`.slice(0, 34)} value={b ? formatEuro(b.net) : '—'} />
        {a && b && (
          <TipRow
            label="Écart B − A"
            value={`${formatSignedEuro(b.net - a.net)} (${formatSignedPercent(a.net > 0 ? ((b.net - a.net) / a.net) * 100 : 0)})`}
            strong
          />
        )}
      </div>
    );
  };

  const milestones = [5, 10, 15, 20, 25, 30, 35, 40].filter((y) => y <= xMax);
  if (!milestones.includes(xMax)) milestones.push(xMax);

  return (
    <div className="space-y-4">
      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <ScenarioCard tag="A" color={COLOR_A} label={scenarioA.label} p={scenarioA.params} final={scenarioA.final} />
        <div className="flex flex-col items-center justify-center gap-1 px-4 py-2 text-center">
          <span className="eyebrow">Écart final</span>
          <span className={cn('text-[30px] font-light leading-none tracking-tight', positive ? 'text-good' : 'text-signal')}>
            <Odometer value={delta} signed suffix="€" suffixClassName="ml-1 text-[0.55em]" />
          </span>
          <span
            className={cn(
              'tnum rounded-full px-2.5 py-0.5 font-mono text-[12px]',
              positive ? 'bg-good/10 text-good' : 'bg-signal/10 text-signal',
            )}
          >
            {formatSignedPercent(deltaPct)}
          </span>
          <button type="button" onClick={swap} className="chip mt-2 !h-[26px]" title="Inverser A et B">
            <ArrowLeftRight className="h-3.5 w-3.5" /> Inverser
          </button>
        </div>
        <ScenarioCard tag="B" color={COLOR_B} label={label} p={params} final={final} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="eyebrow mr-1">Variantes de A →</span>
          {VARIANTS.map((v) => (
            <button
              key={v.label}
              type="button"
              className="chip !h-[26px] !text-[11.5px]"
              onClick={() => applyVariant(v.patch, v.label)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl<CompareMode>
            id="compare-mode"
            label="Mode d’affichage"
            size="sm"
            value={mode}
            onChange={(m) => setUi({ compareMode: m })}
            options={[
              { value: 'overlay', label: 'Superposé', icon: <Layers2 className="h-3.5 w-3.5" /> },
              { value: 'split', label: 'Côte à côte', icon: <Columns2 className="h-3.5 w-3.5" /> },
            ]}
          />
          <button
            type="button"
            className="icon-btn !h-[32px] !w-[32px]"
            title="Re-figer A avec le scénario actuel"
            aria-label="Re-figer A avec le scénario actuel"
            onClick={() => {
              freeze(label === 'Scénario B' || label === 'Scénario actuel' ? undefined : label);
              toast('Scénario A mis à jour');
            }}
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
          <button type="button" className="icon-btn !h-[32px] !w-[32px]" title="Supprimer le scénario A" aria-label="Supprimer le scénario A" onClick={clearA}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {mode === 'overlay' ? (
          <motion.div key="overlay" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <TimeSeriesChart
              layers={overlayLayers}
              xMax={xMax}
              height={360}
              playhead={playT}
              renderTooltip={tooltip}
              ariaLabel={`Comparaison du scénario A (${formatEuro(scenarioA.final.net)}) et du scénario B (${formatEuro(final.net)}).`}
            />
          </motion.div>
        ) : (
          <motion.div
            key="split"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="grid gap-3 md:grid-cols-2"
          >
            {[
              { tag: 'A', color: COLOR_A, data: scenarioA.rows, years: scenarioA.params.years },
              { tag: 'B', color: COLOR_B, data: rows, years: params.years },
            ].map((s) => (
              <div key={s.tag} className="panel-flat p-3">
                <p className="mb-1 flex items-center gap-2 text-[12px] text-mute">
                  <span className="grid h-5 w-5 place-items-center rounded font-mono text-[10px] font-semibold text-ink-950" style={{ background: s.color }}>
                    {s.tag}
                  </span>
                  {s.tag === 'A' ? scenarioA.label : label}
                </p>
                <TimeSeriesChart
                  compact
                  layers={[
                    { kind: 'area', id: 'inv', upper: s.data.map((r) => r.invested), color: 'var(--color-bone-dim)', opacity: 0.14 },
                    {
                      kind: 'area',
                      id: 'g',
                      upper: s.data.map((r) => Math.max(r.net, r.invested)),
                      lower: s.data.map((r) => r.invested),
                      color: s.color,
                      opacity: 0.3,
                    },
                    { kind: 'line', id: 'n', values: s.data.map((r) => r.net), color: s.color, width: 2, hover: true, endDot: true },
                  ]}
                  xMax={xMax}
                  yMax={sharedMax}
                  height={280}
                  playhead={playT}
                  renderTooltip={(y) => {
                    const r = s.data[y];
                    return r ? (
                      <div>
                        <p className="mb-1 text-[12px] font-medium text-bone">
                          Année {y} · {CURRENT_YEAR + y}
                        </p>
                        <TipRow color={s.color} label="Capital total" value={formatEuro(r.net)} strong />
                        <TipRow label="Versé" value={formatEuro(r.invested)} />
                        <TipRow label="Gains" value={formatSignedEuro(r.net - r.invested)} />
                      </div>
                    ) : (
                      <p className="text-[12px] text-faint">Au-delà de l’horizon ({s.years} ans).</p>
                    );
                  }}
                  ariaLabel={`Scénario ${s.tag}`}
                />
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="scroll-area -mx-1 px-1">
        <table className="tnum w-full min-w-[560px] text-[12px]">
          <thead>
            <tr className="text-left text-faint">
              <th className="py-2 font-normal">Jalon</th>
              <th className="py-2 text-right font-normal">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: COLOR_A }} /> A
                </span>
              </th>
              <th className="py-2 text-right font-normal">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: COLOR_B }} /> B
                </span>
              </th>
              <th className="py-2 text-right font-normal">Écart</th>
              <th className="py-2 text-right font-normal">%</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {milestones.map((y) => {
              const a = scenarioA.rows[y]?.net;
              const b = rows[y]?.net;
              const d = a !== undefined && b !== undefined ? b - a : null;
              return (
                <tr key={y} className="border-t border-white/[0.05]">
                  <td className="py-2 font-sans text-mute">
                    {y} ans <span className="text-ghost">· {CURRENT_YEAR + y}</span>
                  </td>
                  <td className="py-2 text-right text-bone-dim">{a !== undefined ? formatEuro(a) : '—'}</td>
                  <td className="py-2 text-right text-bone-dim">{b !== undefined ? formatEuro(b) : '—'}</td>
                  <td className={cn('py-2 text-right', d === null ? 'text-ghost' : d >= 0 ? 'text-good' : 'text-signal')}>
                    {d !== null ? formatSignedEuro(d) : '—'}
                  </td>
                  <td className="py-2 text-right text-faint">{d !== null && a ? formatSignedPercent((d / a) * 100) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
