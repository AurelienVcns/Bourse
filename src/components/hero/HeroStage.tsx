import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Focus, Layers, Orbit, ZoomIn, ZoomOut } from 'lucide-react';
import { Component, Suspense, lazy, useMemo, useRef, useState, type ReactNode } from 'react';
import { ASSET_META } from '../../lib/finance/defaults';
import { bandAt } from '../../lib/finance/montecarlo';
import { STRATA_ORDER, type AssetKey } from '../../lib/finance/types';
import { CURRENT_YEAR, formatEuro, formatEuroCompact, formatNumber, formatPercent } from '../../lib/format';
import { cn } from '../../lib/math';
import { useInView } from '../../hooks/useInView';
import { usePlayback } from '../../state/playback';
import { useSceneBus } from '../../state/sceneBus';
import { useDisplaySnapshot, useSimulation } from '../../state/simulation';
import { useAppStore } from '../../state/store';
import { Odometer } from '../ui/Odometer';
import { Tip } from '../ui/primitives';
import { PITCH, computeTowerLayout, footprintSide, heightForValue } from '../scene/towerLayout';
import { TimelapseBar } from './TimelapseBar';

const WealthScene = lazy(() => import('../scene/WealthScene').then((m) => ({ default: m.WealthScene })));

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** 2D fallback when WebGL is unavailable: stacked strata bars. */
function FlatFallback({ values }: { values: Record<AssetKey, number> }) {
  const total = Object.values(values).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex h-[60%] w-40 flex-col-reverse gap-[2px]">
        {STRATA_ORDER.map((k) => (
          <motion.div
            key={k}
            className="w-full rounded-[4px]"
            style={{ background: ASSET_META[k].color }}
            animate={{ height: `${(Math.max(0, values[k]) / total) * 100}%` }}
          />
        ))}
      </div>
      <p className="absolute bottom-24 text-[12px] text-faint">WebGL indisponible — rendu simplifié.</p>
    </div>
  );
}

function SceneLoader() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-3">
        <div className="relative h-10 w-10">
          <span className="absolute inset-0 animate-spin rounded-full border border-volt/20 border-t-volt [animation-duration:1.1s]" />
        </div>
        <span className="eyebrow">Initialisation du laboratoire</span>
      </div>
    </div>
  );
}

export function HeroStage() {
  const sim = useSimulation();
  const snap = useDisplaySnapshot();
  const theme = useAppStore((s) => s.ui.theme);
  const exploded = useAppStore((s) => s.ui.exploded);
  const autoOrbit = useAppStore((s) => s.ui.autoOrbit);
  const showCone = useAppStore((s) => s.ui.layers.cone);
  const setUi = useAppStore((s) => s.setUi);
  const playing = usePlayback((s) => s.playing);
  const send = useSceneBus((s) => s.send);
  const reduce = useReducedMotion() ?? false;
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef);
  const [hasWebGL] = useState(webglAvailable);

  const unit = sim.voxelUnit;
  const finalVoxels = useMemo(
    () =>
      STRATA_ORDER.reduce(
        (acc, k) => acc + Math.max(sim.final.classes[k].value, sim.final.classes[k].contributed) / unit,
        0,
      ),
    [sim.final, unit],
  );
  const side = footprintSide(finalVoxels);
  const layout = useMemo(() => computeTowerLayout(snap.classes, unit, side), [snap.classes, unit, side]);
  const towerHeight = Math.ceil(finalVoxels / (side * side)) * PITCH;
  // Frame the camera so the optimistic (P90) ring stays in view, within reason.
  const p90Height = showCone ? heightForValue(sim.mc.p90[sim.mc.p90.length - 1] ?? 0, unit, side * side) : 0;
  const finalHeight = Math.min(Math.max(towerHeight, p90Height * 0.95), towerHeight * 1.7);

  const volatility = useMemo(
    () => ({
      equities: sim.params.allocation.equities.volatility,
      savings: sim.params.allocation.savings.volatility,
      bonds: sim.params.allocation.bonds.volatility,
    }),
    [sim.params.allocation],
  );
  const classValues = useMemo(
    () => ({
      equities: snap.classes.equities.value,
      savings: snap.classes.savings.value,
      bonds: snap.classes.bonds.value,
    }),
    [snap.classes],
  );
  const bands = useMemo(
    () =>
      showCone && sim.mc.portfolioVol > 0.01
        ? { p10: bandAt(sim.mc.p10, snap.t), p50: bandAt(sim.mc.p50, snap.t), p90: bandAt(sim.mc.p90, snap.t) }
        : null,
    [showCone, sim.mc, snap.t],
  );

  const gains = snap.net - snap.invested;
  const multiple = snap.invested > 0 ? snap.net / snap.invested : 0;
  const year = Math.floor(snap.t + 1e-6);
  const totalForShare = STRATA_ORDER.reduce((a, k) => a + Math.max(0, snap.classes[k].value), 0) || 1;

  return (
    <section
      ref={stageRef}
      id="stage"
      aria-label="Visualiseur 3D du patrimoine"
      className="panel relative isolate min-h-[520px] scroll-mt-24 overflow-hidden lg:min-h-[600px]"
    >
      {/* Ambient aurora behind the canvas edges */}
      <div aria-hidden className="pointer-events-none absolute -inset-1/4 -z-10 animate-aurora opacity-60 blur-3xl">
        <div className="absolute left-[30%] top-[25%] h-[45%] w-[40%] rounded-full bg-volt/10" />
        <div className="absolute left-[50%] top-[40%] h-[40%] w-[35%] rounded-full bg-sv/10" />
      </div>

      <div className="absolute inset-0">
        {hasWebGL ? (
          <SceneBoundary fallback={<FlatFallback values={classValues} />}>
            <Suspense fallback={<SceneLoader />}>
              <WealthScene
                layout={layout}
                finalHeight={finalHeight}
                volatility={volatility}
                classValues={classValues}
                bands={bands}
                unit={unit}
                exploded={exploded}
                autoOrbit={autoOrbit}
                playing={playing}
                reducedMotion={reduce}
                active={inView}
                theme={theme}
              />
            </Suspense>
          </SceneBoundary>
        ) : (
          <FlatFallback values={classValues} />
        )}
      </div>

      {/* Readability scrims */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-ink-900/90 via-ink-900/40 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-ink-900/95 via-ink-900/50 to-transparent" />

      {/* Headline figure */}
      <div className="pointer-events-none absolute left-5 top-5 max-w-[calc(100%-2.5rem)] sm:left-7 sm:top-6">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-block h-1.5 w-1.5 rounded-full',
              playing ? 'bg-volt animate-pulse-dot' : snap.live ? 'bg-volt' : 'bg-gold-bright',
            )}
          />
          <span className="eyebrow">
            {snap.live ? `Projection à ${snap.horizon} ans · ${CURRENT_YEAR + snap.horizon}` : `Time-lapse · année ${year} · ${CURRENT_YEAR + year}`}
          </span>
          {sim.params.valueMode === 'real' && <span className="eyebrow !text-sv">· € constants</span>}
        </div>
        <div className="mt-3 flex items-baseline gap-1 text-[44px] font-light leading-none tracking-[-0.035em] text-bone sm:text-[64px] xl:text-[76px]">
          <Odometer value={snap.net} live={playing} rollOnMount suffix="€" suffixClassName="ml-2 text-[0.5em] text-mute" />
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mute">
          <span>
            dont{' '}
            <span className={cn('tnum font-medium', gains >= 0 ? 'text-gold-bright' : 'text-signal')}>
              {gains >= 0 ? '+' : '−'}
              {formatEuro(Math.abs(gains))}
            </span>{' '}
            {gains >= 0 ? 'd’intérêts composés' : 'de perte réelle'}
          </span>
          <span className="tnum rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] text-bone shadow-[inset_0_0_0_1px_var(--hairline)]">
            ×{formatNumber(multiple, 2)}
          </span>
          {sim.params.taxMode !== 'gross' && <span className="text-faint">net de fiscalité</span>}
        </p>
      </div>

      {/* Camera controls */}
      <div className="absolute right-4 top-4 z-40 flex flex-col gap-1.5 sm:right-5 sm:top-5">
        <Tip label="Vue éclatée" kbd="E" side="left">
          <button
            type="button"
            className="icon-btn backdrop-blur"
            data-active={exploded}
            aria-pressed={exploded}
            aria-label="Vue éclatée des strates"
            onClick={() => setUi({ exploded: !exploded })}
          >
            <Layers className="h-4 w-4" />
          </button>
        </Tip>
        <Tip label="Orbite automatique" kbd="O" side="left">
          <button
            type="button"
            className="icon-btn backdrop-blur"
            data-active={autoOrbit}
            aria-pressed={autoOrbit}
            aria-label="Orbite automatique"
            onClick={() => setUi({ autoOrbit: !autoOrbit })}
          >
            <Orbit className="h-4 w-4" />
          </button>
        </Tip>
        <div className="my-0.5 h-px bg-white/10" />
        <Tip label="Zoomer" side="left">
          <button type="button" className="icon-btn backdrop-blur" aria-label="Zoomer" onClick={() => send('zoomIn')}>
            <ZoomIn className="h-4 w-4" />
          </button>
        </Tip>
        <Tip label="Dézoomer" side="left">
          <button type="button" className="icon-btn backdrop-blur" aria-label="Dézoomer" onClick={() => send('zoomOut')}>
            <ZoomOut className="h-4 w-4" />
          </button>
        </Tip>
        <Tip label="Recentrer la caméra" side="left">
          <button type="button" className="icon-btn backdrop-blur" aria-label="Recentrer la caméra" onClick={() => send('reset')}>
            <Focus className="h-4 w-4" />
          </button>
        </Tip>
      </div>

      {/* Strata legend + voxel key (kept in the left column, clear of the tower) */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 hidden h-[320px] w-[460px] max-w-full sm:block bg-[radial-gradient(ellipse_at_bottom_left,var(--stage-scrim)_0%,var(--stage-scrim-soft)_38%,transparent_70%)]"
      />
      <div className={cn(
          'pointer-events-none absolute bottom-[86px] left-5 z-40 hidden space-y-3 transition-opacity duration-500 sm:left-7 sm:block',
          exploded && 'opacity-0',
        )}>
        <ul className="space-y-1.5">
          {[...STRATA_ORDER].reverse().map((k) => {
            const v = snap.classes[k].value;
            const share = (Math.max(0, v) / totalForShare) * 100;
            return (
              <li key={k} className="flex items-center gap-2.5 text-[12px]">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ASSET_META[k].color }} />
                <span className="w-[84px] text-bone-dim">{ASSET_META[k].short}</span>
                <span className="tnum w-[76px] text-right font-mono text-[11.5px] text-bone">{formatEuroCompact(v)}</span>
                <span className="tnum w-[44px] text-right font-mono text-[11px] text-faint">{formatPercent(share, 0)}</span>
              </li>
            );
          })}
        </ul>
        <div className="hidden space-y-1.5 border-t border-white/[0.06] pt-2.5 text-[11px] text-faint md:block">
          <p className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-bone/50" /> versé
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-gold-bright shadow-[0_0_8px_var(--color-gold-bright)]" /> intérêts
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-[2px] bg-signal" /> perte
            </span>
            <span className="tnum font-mono text-mute">1 cube = {formatEuro(unit)}</span>
          </p>
          <p className="hidden text-ghost lg:block">Glisser pour pivoter · ⌘/Ctrl + molette pour zoomer</p>
        </div>
      </div>

      {/* Transport */}
      <div className="absolute inset-x-4 bottom-4 z-40 sm:inset-x-5">
        <TimelapseBar />
      </div>

      <AnimatePresence>
        {sim.stale && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute right-16 top-6 eyebrow !text-volt"
          >
            calcul…
          </motion.span>
        )}
      </AnimatePresence>
    </section>
  );
}
