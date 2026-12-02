import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { formatEuroCompact } from '../../lib/format';
import { areaPath, clamp, cn, linePath, niceTicks, type Pt } from '../../lib/math';
import { useElementSize } from '../../hooks/useInView';
import { useTweenedSeries, type SeriesFrame } from './useTweenedSeries';

export interface AreaLayer {
  kind: 'area';
  id: string;
  upper: number[];
  /** Lower edge; defaults to the baseline. */
  lower?: number[];
  color: string;
  /** Peak opacity of the vertical gradient wash. */
  opacity?: number;
  flat?: boolean;
}

export interface LineLayer {
  kind: 'line';
  id: string;
  values: number[];
  color: string;
  width?: number;
  dash?: string;
  opacity?: number;
  glow?: boolean;
  /** Show a dot on this series at the crosshair. */
  hover?: boolean;
  /** Draw a labelled dot at the end of the series. */
  endDot?: boolean;
}

export type ChartLayer = AreaLayer | LineLayer;

export interface TimeSeriesChartProps {
  layers: ChartLayer[];
  xMax: number;
  height: number;
  yMax?: number;
  /** Fractional year of the time-lapse playhead, or null in live mode. */
  playhead?: number | null;
  refLines?: { value: number; label: string; color: string }[];
  markers?: { x: number; label: string; color: string }[];
  renderTooltip?: (year: number) => ReactNode;
  ariaLabel: string;
  compact?: boolean;
  className?: string;
  /** Formatter for the x tick labels. */
  formatX?: (year: number) => string;
}

const PAD = { top: 18, right: 18, bottom: 30, left: 58 };
const PAD_COMPACT = { top: 12, right: 12, bottom: 24, left: 50 };

/**
 * Custom SVG time-series engine: morphing monotone curves, gradient washes, nice animated
 * axes, magnetic crosshair with a spring tooltip, time-lapse reveal with ghosted future.
 */
export function TimeSeriesChart({
  layers,
  xMax,
  height,
  yMax: yMaxOverride,
  playhead = null,
  refLines = [],
  markers = [],
  renderTooltip,
  ariaLabel,
  compact,
  className,
  formatX = (y) => `${y}`,
}: TimeSeriesChartProps) {
  const uid = useId().replace(/:/g, '');
  const wrapRef = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(wrapRef);
  const reduce = useReducedMotion() ?? false;
  const pad = compact ? PAD_COMPACT : PAD;

  // Collect the data and its natural maximum.
  const target = useMemo<SeriesFrame>(() => {
    const arrays: Record<string, number[]> = {};
    let max = 0;
    for (const l of layers) {
      if (l.kind === 'area') {
        arrays[`${l.id}:u`] = l.upper;
        if (l.lower) arrays[`${l.id}:l`] = l.lower;
        for (const v of l.upper) max = Math.max(max, v);
      } else {
        arrays[l.id] = l.values;
        for (const v of l.values) max = Math.max(max, v);
      }
    }
    for (const r of refLines) max = Math.max(max, r.value);
    const top = niceTicks(yMaxOverride ?? max * 1.04, compact ? 4 : 5).top;
    return { arrays, xMax: Math.max(1, xMax), yMax: top };
  }, [layers, xMax, yMaxOverride, refLines, compact]);

  const frame = useTweenedSeries(target, 640, reduce);
  const ticks = useMemo(() => niceTicks(target.yMax, compact ? 4 : 5).ticks, [target.yMax, compact]);

  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = Math.max(10, height - pad.top - pad.bottom);
  const x = (year: number) => pad.left + (year / frame.xMax) * innerW;
  const y = (v: number) => pad.top + innerH * (1 - clamp(v, -frame.yMax * 0.1, frame.yMax * 1.2) / frame.yMax);

  const pts = (arr: number[]): Pt[] => arr.map((v, i) => ({ x: x(i), y: y(v) }));

  // Draw-in reveal on mount.
  const [revealP, setRevealP] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      setRevealP(1);
      return;
    }
    const controls = animate(0, 1, { duration: 1.3, ease: [0.16, 1, 0.3, 1], delay: 0.1, onUpdate: setRevealP });
    return () => controls.stop();
  }, [reduce]);
  const fullClip = innerW + pad.right + 4;
  const clipW = Math.max(0, Math.min(fullClip * revealP, playhead !== null ? x(playhead) - pad.left + 2 : fullClip));

  // Crosshair.
  const [hover, setHover] = useState<number | null>(null);
  const [tipSize, setTipSize] = useState({ w: 220, h: 120 });
  const tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tipRef.current) return;
    const r = tipRef.current.getBoundingClientRect();
    if (Math.abs(r.width - tipSize.w) > 1 || Math.abs(r.height - tipSize.h) > 1) setTipSize({ w: r.width, h: r.height });
  });
  const maxYear = Math.floor(target.xMax + 1e-6);

  const onMove = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = (clientX - rect.left - pad.left) / innerW;
    setHover(clamp(Math.round(rel * frame.xMax), 0, maxYear));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    setHover((h) => {
      const cur = h ?? maxYear;
      if (e.key === 'Home') return 0;
      if (e.key === 'End') return maxYear;
      return clamp(cur + (e.key === 'ArrowRight' ? 1 : -1), 0, maxYear);
    });
  };

  const xStep = frame.xMax <= 8 ? 1 : frame.xMax <= 16 ? 2 : frame.xMax <= 30 ? 5 : 10;
  const xTicks: number[] = [];
  for (let v = 0; v <= maxYear; v += xStep) xTicks.push(v);
  if (xTicks[xTicks.length - 1] !== maxYear && maxYear - xTicks[xTicks.length - 1] >= xStep * 0.5) xTicks.push(maxYear);

  const lines = layers.filter((l): l is LineLayer => l.kind === 'line');
  const areas = layers.filter((l): l is AreaLayer => l.kind === 'area');

  const hoverX = hover !== null ? x(hover) : 0;
  const tipLeft = hover !== null ? (hoverX + 16 + tipSize.w > width - 4 ? hoverX - 16 - tipSize.w : hoverX + 16) : 0;

  return (
    <div
      ref={wrapRef}
      className={cn('relative w-full select-none outline-none', className)}
      style={{ height }}
      tabIndex={0}
      role="img"
      aria-label={ariaLabel}
      onKeyDown={onKey}
      onBlur={() => setHover(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} className="absolute inset-0 overflow-visible">
          <defs>
            <clipPath id={`clip-${uid}`}>
              <rect x={pad.left - 2} y={0} height={height} width={clipW} />
            </clipPath>
            <clipPath id={`plot-${uid}`}>
              <rect x={pad.left} y={pad.top - 8} width={innerW + 2} height={innerH + 8} />
            </clipPath>
            {areas.map((a) => (
              <linearGradient key={a.id} id={`g-${uid}-${a.id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={a.color} stopOpacity={a.opacity ?? 0.22} />
                <stop offset="100%" stopColor={a.color} stopOpacity={a.flat ? (a.opacity ?? 0.22) : 0.02} />
              </linearGradient>
            ))}
            <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Grid + y axis */}
          <g>
            <AnimatePresence initial={false}>
              {ticks.map((t) => (
                <motion.g
                  key={t}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {/* While the domain morphs, ticks outside the plot fade instead of spilling over the UI above. */}
                  <g style={{ opacity: y(t) >= pad.top - 1 && y(t) <= height - pad.bottom + 1 ? 1 : 0, transition: 'opacity 160ms' }}>
                    <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--hairline)" strokeWidth={1} />
                    <text
                      x={pad.left - 10}
                      y={y(t)}
                      dy="0.32em"
                      textAnchor="end"
                      className="tnum fill-faint font-mono"
                      fontSize={compact ? 9.5 : 10.5}
                    >
                      {formatEuroCompact(t)}
                    </text>
                  </g>
                </motion.g>
              ))}
            </AnimatePresence>
            {xTicks.map((t) => (
              <text
                key={`x${t}`}
                x={x(t)}
                y={height - pad.bottom + (compact ? 15 : 18)}
                textAnchor={t === 0 ? 'start' : t === maxYear ? 'end' : 'middle'}
                className="tnum fill-faint font-mono"
                fontSize={compact ? 9.5 : 10.5}
              >
                {formatX(t)}
              </text>
            ))}
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(0)}
              y2={y(0)}
              stroke="var(--hairline-strong)"
              strokeWidth={1}
            />
          </g>

          {/* Markers (vertical) */}
          {markers.map((m) =>
            m.x >= 0 && m.x <= frame.xMax ? (
              <g key={m.label}>
                <line
                  x1={x(m.x)}
                  x2={x(m.x)}
                  y1={pad.top}
                  y2={height - pad.bottom}
                  stroke={m.color}
                  strokeOpacity={0.5}
                  strokeDasharray="2 4"
                />
                <text x={x(m.x) + 6} y={pad.top + 10} fontSize={10} className="fill-mute font-mono">
                  {m.label}
                </text>
              </g>
            ) : null,
          )}

          {/* Ghost of the future during time-lapse */}
          {playhead !== null && (
            <g clipPath={`url(#plot-${uid})`} opacity={0.22}>
              {lines.map((l) => (
                <path
                  key={`ghost-${l.id}`}
                  d={linePath(pts(frame.arrays[l.id] ?? []))}
                  fill="none"
                  stroke={l.color}
                  strokeWidth={1.25}
                  strokeDasharray="2 4"
                />
              ))}
            </g>
          )}

          {/* Data */}
          <g clipPath={`url(#clip-${uid})`}>
            <g clipPath={`url(#plot-${uid})`}>
              {areas.map((a) => {
                const up = frame.arrays[`${a.id}:u`] ?? [];
                const lo = frame.arrays[`${a.id}:l`] ?? up.map(() => 0);
                return (
                  <path key={a.id} d={areaPath(pts(up), pts(lo))} fill={`url(#g-${uid}-${a.id})`} />
                );
              })}
              {lines.map((l) => (
                <path
                  key={l.id}
                  d={linePath(pts(frame.arrays[l.id] ?? []))}
                  fill="none"
                  stroke={l.color}
                  strokeOpacity={l.opacity ?? 1}
                  strokeWidth={l.width ?? 2}
                  strokeDasharray={l.dash}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter={l.glow ? `url(#glow-${uid})` : undefined}
                />
              ))}
            </g>
          </g>

          {/* End dots */}
          {playhead === null &&
            lines
              .filter((l) => l.endDot)
              .map((l) => {
                const arr = frame.arrays[l.id] ?? [];
                const lastIdx = Math.min(arr.length - 1, Math.floor(frame.xMax + 1e-6));
                if (lastIdx < 0) return null;
                return (
                  <motion.circle
                    key={`end-${l.id}`}
                    cx={x(lastIdx)}
                    cy={y(arr[lastIdx])}
                    r={4.5}
                    fill={l.color}
                    stroke="var(--surface)"
                    strokeWidth={2}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 1.2, type: 'spring', stiffness: 400, damping: 18 }}
                  />
                );
              })}

          {/* Reference lines (horizontal) */}
          {refLines.map((r) => (
            <g key={r.label}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(r.value)}
                y2={y(r.value)}
                stroke={r.color}
                strokeWidth={1}
                strokeDasharray="6 5"
              />
              <rect
                x={width - pad.right - 8 - r.label.length * 6.1}
                y={y(r.value) - 20}
                width={r.label.length * 6.1 + 8}
                height={16}
                rx={4}
                fill="var(--color-ink-950)"
                opacity={0.8}
              />
              <text x={width - pad.right - 4} y={y(r.value) - 9} textAnchor="end" fontSize={10.5} className="fill-bone font-mono">
                {r.label}
              </text>
            </g>
          ))}

          {/* Playhead */}
          {playhead !== null && (
            <g>
              <line
                x1={x(playhead)}
                x2={x(playhead)}
                y1={pad.top - 6}
                y2={height - pad.bottom}
                stroke="var(--color-volt)"
                strokeWidth={1.5}
                filter={`url(#glow-${uid})`}
              />
              {lines
                .filter((l) => l.hover)
                .map((l) => {
                  const arr = frame.arrays[l.id] ?? [];
                  const i0 = Math.floor(playhead);
                  const i1 = Math.min(arr.length - 1, i0 + 1);
                  const v = (arr[i0] ?? 0) + ((arr[i1] ?? 0) - (arr[i0] ?? 0)) * (playhead - i0);
                  return (
                    <circle key={`ph-${l.id}`} cx={x(playhead)} cy={y(v)} r={5} fill={l.color} stroke="var(--surface)" strokeWidth={2} />
                  );
                })}
            </g>
          )}

          {/* Crosshair */}
          {hover !== null && (
            <g pointerEvents="none">
              <motion.line
                initial={false}
                animate={{ x1: hoverX, x2: hoverX }}
                transition={{ type: 'spring', stiffness: 700, damping: 40 }}
                y1={pad.top - 4}
                y2={height - pad.bottom}
                stroke="var(--color-bone)"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              {lines
                .filter((l) => l.hover)
                .map((l) => {
                  const v = frame.arrays[l.id]?.[hover];
                  if (v === undefined) return null;
                  return (
                    <motion.circle
                      key={`h-${l.id}`}
                      initial={false}
                      animate={{ cx: hoverX, cy: y(v) }}
                      transition={{ type: 'spring', stiffness: 700, damping: 40 }}
                      r={4.5}
                      fill={l.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                  );
                })}
              <text
                x={hoverX}
                y={height - pad.bottom + (compact ? 15 : 18)}
                textAnchor="middle"
                fontSize={10.5}
                className="tnum fill-bone font-mono"
              >
                {formatX(hover)}
              </text>
            </g>
          )}

          {/* Pointer capture */}
          <rect
            x={pad.left}
            y={0}
            width={innerW}
            height={height}
            fill="transparent"
            onPointerMove={(e) => onMove(e.clientX)}
            onPointerDown={(e) => onMove(e.clientX)}
            onPointerLeave={() => setHover(null)}
            style={{ cursor: 'crosshair', touchAction: 'pan-y' }}
          />
        </svg>
      )}

      <AnimatePresence>
        {hover !== null && renderTooltip && (
          <motion.div
            ref={tipRef}
            key="tip"
            initial={{ opacity: 0, scale: 0.96, x: tipLeft, y: pad.top }}
            animate={{ opacity: 1, scale: 1, x: tipLeft, y: pad.top }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 520, damping: 38, opacity: { duration: 0.15 } }}
            className="pointer-events-none absolute left-0 top-0 z-20 min-w-[220px] rounded-xl bg-ink-750/95 p-3 shadow-[0_24px_50px_-12px_rgb(0_0_0/0.8),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur-xl"
          >
            {renderTooltip(hover)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Row used inside chart tooltips. */
export function TipRow({
  color,
  label,
  value,
  strong,
  shape = 'dot',
}: {
  color?: string;
  label: string;
  value: ReactNode;
  strong?: boolean;
  shape?: 'dot' | 'line';
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-[3px] text-[12px]">
      <span className="flex items-center gap-2 text-mute">
        {color &&
          (shape === 'dot' ? (
            <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          ) : (
            <span className="h-[2px] w-3 rounded-full" style={{ background: color }} />
          ))}
        {label}
      </span>
      <span className={cn('tnum font-mono', strong ? 'text-[13px] font-medium text-bone' : 'text-bone-dim')}>{value}</span>
    </div>
  );
}
