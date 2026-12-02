import { AnimatePresence, motion, useSpring, useTransform } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp, cn, roundToStep } from '../../lib/math';

export interface SliderScale {
  toPos: (v: number) => number;
  fromPos: (p: number) => number;
}

export const linearScale = (min: number, max: number): SliderScale => ({
  toPos: (v) => (max === min ? 0 : (v - min) / (max - min)),
  fromPos: (p) => min + p * (max - min),
});

/** Power scale: more resolution near `min` (exp > 1). */
export const powerScale = (min: number, max: number, exp = 2): SliderScale => ({
  toPos: (v) => Math.pow(clamp((v - min) / (max - min), 0, 1), 1 / exp),
  fromPos: (p) => min + Math.pow(clamp(p, 0, 1), exp) * (max - min),
});

/** Logarithmic scale for ranges spanning several orders of magnitude (min > 0). */
export const logScale = (min: number, max: number): SliderScale => ({
  toPos: (v) => (Math.log(Math.max(min, v)) - Math.log(min)) / (Math.log(max) - Math.log(min)),
  fromPos: (p) => Math.exp(Math.log(min) + clamp(p, 0, 1) * (Math.log(max) - Math.log(min))),
});

export interface PrecisionSliderProps {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number | ((v: number) => number);
  scale?: SliderScale;
  /** Labelled graduations. */
  ticks?: number[];
  /** Values the thumb snaps to when dragged nearby. */
  magnets?: number[];
  formatTick?: (v: number) => string;
  formatValue: (v: number) => string;
  label: string;
  /** Number of minor graduations drawn on the ruler. */
  minor?: number;
  accent?: string;
  disabled?: boolean;
  className?: string;
}

const MAGNET_PX = 9;

/**
 * Custom high-precision slider: ruler with a dynamic "lens" graduation that swells around the
 * thumb, magnetic snapping on key values, spring-smoothed thumb, full keyboard support.
 */
export function PrecisionSlider({
  value,
  onChange,
  min,
  max,
  step,
  scale,
  ticks = [],
  magnets = [],
  formatTick,
  formatValue,
  label,
  minor = 56,
  accent = 'var(--color-volt)',
  disabled,
  className,
}: PrecisionSliderProps) {
  const sc = useMemo(() => scale ?? linearScale(min, max), [scale, min, max]);
  const ref = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [snapped, setSnapped] = useState<number | null>(null);

  const pos = clamp(sc.toPos(value), 0, 1);
  const spring = useSpring(pos, { stiffness: 700, damping: 48, mass: 0.6 });
  useEffect(() => {
    spring.set(pos);
  }, [pos, spring]);
  const left = useTransform(spring, (p) => `${p * 100}%`);

  const stepAt = useCallback((v: number) => (typeof step === 'function' ? step(v) : step), [step]);

  const valueFromClientX = useCallback(
    (clientX: number) => {
      const rect = rectRef.current ?? ref.current?.getBoundingClientRect();
      if (!rect) return { v: value, magnet: null as number | null };
      const p = clamp((clientX - rect.left) / rect.width, 0, 1);
      for (const m of magnets) {
        if (Math.abs(sc.toPos(m) - p) * rect.width <= MAGNET_PX) return { v: m, magnet: m };
      }
      const raw = sc.fromPos(p);
      return { v: clamp(roundToStep(raw, stepAt(raw)), min, max), magnet: null };
    },
    [magnets, sc, stepAt, min, max, value],
  );

  const commit = useCallback(
    (v: number, magnet: number | null) => {
      if (magnet !== null && magnet !== snapped) {
        setSnapped(magnet);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate?.(6);
          } catch {
            /* vibration not permitted — purely cosmetic */
          }
        }
      } else if (magnet === null && snapped !== null) {
        setSnapped(null);
      }
      if (v !== value) onChange(v);
    },
    [onChange, snapped, value],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    rectRef.current = e.currentTarget.getBoundingClientRect();
    setDragging(true);
    const { v, magnet } = valueFromClientX(e.clientX);
    commit(v, magnet);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = rectRef.current ?? e.currentTarget.getBoundingClientRect();
    setHover(clamp((e.clientX - rect.left) / rect.width, 0, 1));
    if (!dragging) return;
    const { v, magnet } = valueFromClientX(e.clientX);
    commit(v, magnet);
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    rectRef.current = null;
    setDragging(false);
    setSnapped(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const s = stepAt(value);
    const big = e.shiftKey ? 10 : 1;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = value + s * big;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = value - s * big;
        break;
      case 'PageUp':
        next = value + s * 10;
        break;
      case 'PageDown':
        next = value - s * 10;
        break;
      case 'Home':
        next = min;
        break;
      case 'End':
        next = max;
        break;
    }
    if (next !== null) {
      e.preventDefault();
      onChange(clamp(roundToStep(next, s), min, max));
    }
  };

  const active = dragging || focused;
  const lensCenter = dragging || hover === null ? pos : hover;
  const sigma = dragging ? 0.075 : 0.05;

  const minorTicks = useMemo(() => Array.from({ length: minor + 1 }, (_, i) => i / minor), [minor]);

  return (
    <div className={cn('relative select-none', disabled && 'opacity-40', className)}>
      <div
        ref={ref}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={formatValue(value)}
        aria-disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={cn(
          'group relative h-[46px] touch-none outline-none',
          disabled ? 'cursor-not-allowed' : dragging ? 'cursor-grabbing' : 'cursor-pointer',
        )}
      >
        {/* Ruler — minor graduations with a magnifying lens around the thumb / pointer */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[24px]">
          {minorTicks.map((p, i) => {
            const d = (p - lensCenter) / sigma;
            const lens = Math.exp(-d * d);
            const isFilled = p <= pos + 1e-9;
            const major = i % 8 === 0;
            const h = (major ? 7 : 4) + lens * (dragging ? 14 : hover !== null || focused ? 10 : 5);
            return (
              <span
                key={i}
                className="absolute bottom-0 w-px origin-bottom rounded-full"
                style={{
                  left: `${p * 100}%`,
                  height: h,
                  background: isFilled ? accent : 'var(--color-bone)',
                  opacity: isFilled ? 0.25 + lens * 0.65 : 0.1 + lens * 0.35,
                  transition: dragging ? 'none' : 'height 220ms var(--ease-spring), opacity 220ms',
                }}
              />
            );
          })}
          {magnets.map((m) => {
            const p = clamp(sc.toPos(m), 0, 1);
            const hit = snapped === m;
            return (
              <motion.span
                key={`m-${m}`}
                className="absolute bottom-0 h-[5px] w-[5px] -translate-x-1/2 translate-y-[9px] rounded-full"
                style={{ left: `${p * 100}%`, background: p <= pos ? accent : 'var(--color-ghost)' }}
                animate={hit ? { scale: [1, 2.2, 1.4] } : { scale: 1 }}
                transition={{ duration: 0.35 }}
              />
            );
          })}
        </div>

        {/* Track */}
        <div className="pointer-events-none absolute inset-x-0 top-[28px] h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{
              width: left,
              background: `linear-gradient(90deg, color-mix(in oklab, ${accent} 25%, transparent), ${accent})`,
            }}
          />
        </div>

        {/* Hover ghost */}
        {hover !== null && !dragging && !disabled && (
          <div
            className="pointer-events-none absolute top-[2px] h-[32px] w-px bg-bone/25"
            style={{ left: `${hover * 100}%` }}
          />
        )}

        {/* Thumb */}
        <motion.div className="pointer-events-none absolute top-0 h-[40px] w-0" style={{ left }}>
          <div
            className="absolute left-1/2 top-[2px] h-[30px] w-[2px] -translate-x-1/2 rounded-full transition-shadow"
            style={{ background: accent, boxShadow: active ? `0 0 14px ${accent}` : 'none' }}
          />
          <motion.div
            className="absolute left-1/2 top-[29.5px] h-[15px] w-[15px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: 'var(--color-ink-900)',
              boxShadow: `0 0 0 2px ${accent}, 0 0 0 5px var(--thumb-halo), 0 4px 14px var(--thumb-shadow)`,
            }}
            animate={{ scale: dragging ? 1.25 : focused ? 1.12 : 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 26 }}
          />
          <AnimatePresence>
            {active && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                className="tnum absolute bottom-[46px] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-bone px-2 py-[3px] font-mono text-[11px] font-medium text-ink-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
              >
                {formatValue(value)}
                {snapped !== null && <span className="ml-1 text-[9px] uppercase tracking-wider opacity-60">aimanté</span>}
                <span className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-[4px] border-t-[4px] border-x-transparent border-t-bone" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Labelled graduations */}
      {ticks.length > 0 && (
        <div className="relative h-[16px]">
          {ticks.map((t, i) => {
            const p = clamp(sc.toPos(t), 0, 1);
            const edge = i === 0 && p < 0.04 ? 'left' : i === ticks.length - 1 && p > 0.96 ? 'right' : 'center';
            const near = Math.abs(t - value) < 1e-9;
            return (
              <button
                key={t}
                type="button"
                tabIndex={-1}
                disabled={disabled}
                onClick={() => onChange(t)}
                className={cn(
                  'tnum absolute top-0 font-mono text-[10px] transition-colors hover:text-bone',
                  near ? 'text-bone' : 'text-faint',
                )}
                style={{
                  left: `${p * 100}%`,
                  transform: edge === 'center' ? 'translateX(-50%)' : edge === 'right' ? 'translateX(-100%)' : 'none',
                }}
              >
                {formatTick ? formatTick(t) : t}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
