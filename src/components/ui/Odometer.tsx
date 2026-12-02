import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { memo, useEffect, useMemo, useRef } from 'react';
import { formatNumber } from '../../lib/format';
import { cn } from '../../lib/math';

const CELL = 1.16; // height of one digit cell, in em
const WHEEL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/**
 * Soft vertical feather on each digit window: a digit caught mid-roll dissolves into the
 * edges instead of showing a hard-cut sliver of its neighbour (resting glyphs sit entirely
 * inside the opaque band).
 */
const WINDOW_MASK = 'linear-gradient(to bottom, transparent 0%, #000 17%, #000 83%, transparent 100%)';

const ROLL = { type: 'spring', stiffness: 140, damping: 21, mass: 0.75, restDelta: 0.001 } as const;

interface DigitProps {
  /** Integer value of the number truncated at this column (e.g. 1234 → column 10 → 123). */
  columnValue: number;
  /**
   * Live mode: exact wheel position computed mechanically by the parent (continuous value
   * with carries). When null, the wheel springs to `columnValue`.
   */
  mechanical: number | null;
  rollOnMount: boolean;
}

/**
 * One odometer wheel.
 * - At rest, a spring follows the *full* truncated value, so the wheel always rolls in the
 *   direction of the change and wraps naturally from 9 to 0.
 * - Live (time-lapse), the position is driven frame by frame like a mechanical counter, so
 *   higher wheels only turn during a carry and never lag behind the value.
 */
const Digit = memo(function Digit({ columnValue, mechanical, rollOnMount }: DigitProps) {
  const reduce = useReducedMotion();
  const pos = useMotionValue(rollOnMount && mechanical === null ? Math.max(0, columnValue - 12) : (mechanical ?? columnValue));

  useEffect(() => {
    if (mechanical !== null) {
      pos.set(mechanical);
      return;
    }
    if (reduce) {
      pos.set(columnValue);
      return;
    }
    const diff = columnValue - pos.get();
    if (Math.abs(diff) < 1e-4) return;
    // Very large jumps: keep a short, readable spin instead of thousands of revolutions.
    if (Math.abs(diff) > 24) pos.set(columnValue - Math.sign(diff) * 24);
    const controls = animate(pos, columnValue, ROLL);
    return () => controls.stop();
  }, [columnValue, mechanical, pos, reduce]);

  const y = useTransform(pos, (v) => `${-((((v % 10) + 10) % 10) * CELL)}em`);

  return (
    <span
      className="relative block overflow-hidden"
      style={{ height: `${CELL}em`, lineHeight: `${CELL}em`, maskImage: WINDOW_MASK, WebkitMaskImage: WINDOW_MASK, contain: 'paint' }}
    >
      <motion.span className="flex flex-col items-center will-change-transform" style={{ y }}>
        {WHEEL.map((d, i) => (
          <span key={i} className="block text-center" style={{ height: `${CELL}em`, lineHeight: `${CELL}em` }}>
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
});

type Token = { kind: 'digit'; key: string; q: number } | { kind: 'sep'; key: string; char: string };

export interface OdometerProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Show an explicit "+" for positive values. */
  signed?: boolean;
  className?: string;
  suffixClassName?: string;
  rollOnMount?: boolean;
  /**
   * The value is being driven continuously (time-lapse): wheels follow it mechanically,
   * frame by frame, instead of springing to each new value.
   */
  live?: boolean;
  /** Accessible label override (defaults to the formatted number). */
  label?: string;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Fraction of its own cycle during which a live wheel rolls to the next digit. */
const CARRY_WINDOW = 0.25;
/** Beyond this speed (cells per second) a live wheel simply ticks: rolling would only blur. */
const TICK_SPEED = 4;

/**
 * Live wheel positions. Each wheel rests on a crisp digit and rolls to the next one only
 * during the last quarter of its own cycle — like the carry of a mechanical counter — while
 * wheels spinning too fast to be read tick digitally instead of flickering mid-roll.
 */
function mechanicalPositions(exact: number, columns: number, speed: number): number[] {
  const out = new Array<number>(columns);
  for (let q = 0; q < columns; q++) {
    const scaled = exact / Math.pow(10, q);
    const base = Math.floor(scaled);
    if (speed / Math.pow(10, q) > TICK_SPEED) {
      out[q] = base;
      continue;
    }
    const t = Math.min(1, Math.max(0, (scaled - base - (1 - CARRY_WINDOW)) / CARRY_WINDOW));
    out[q] = base + smoothstep(t);
  }
  return out;
}

/** Smoothed rate of change of the displayed value, in units of the last digit per second. */
function useLiveSpeed(exact: number, live: boolean): number {
  const ref = useRef({ value: exact, at: 0, speed: 0 });
  const r = ref.current;
  if (!live) {
    r.value = exact;
    r.at = 0;
    r.speed = 0;
    return 0;
  }
  const now = performance.now();
  const dt = (now - r.at) / 1000;
  if (r.at === 0 || dt > 0.5) {
    r.at = now;
    r.value = exact;
  } else if (dt > 0.004) {
    const instant = Math.abs(exact - r.value) / dt;
    r.speed = r.speed === 0 ? instant : r.speed + (instant - r.speed) * 0.35;
    r.value = exact;
    r.at = now;
  }
  return r.speed;
}

/**
 * Rolling-digits counter: every digit is an independent spring-driven wheel with tabular
 * figures, new leading digits slide in, separators stay perfectly still.
 */
export function Odometer({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  signed = false,
  className,
  suffixClassName,
  rollOnMount = false,
  live = false,
  label,
}: OdometerProps) {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, decimals);
  const N = Math.round(Math.abs(safe) * factor);
  const negative = safe < 0 && N > 0;
  const integerPart = Math.floor(N / factor);
  const intDigits = Math.max(1, String(integerPart).length);

  const tokens = useMemo<Token[]>(() => {
    const out: Token[] = [];
    for (let i = intDigits - 1; i >= 0; i--) {
      out.push({ kind: 'digit', key: `i${i}`, q: i + decimals });
      if (i > 0 && i % 3 === 0) out.push({ kind: 'sep', key: `s${i}`, char: ' ' });
    }
    if (decimals > 0) {
      out.push({ kind: 'sep', key: 'dec', char: ',' });
      for (let j = 1; j <= decimals; j++) out.push({ kind: 'digit', key: `f${j}`, q: decimals - j });
    }
    return out;
  }, [intDigits, decimals]);

  const columns = intDigits + decimals;
  const exact = Math.abs(safe) * factor;
  const speed = useLiveSpeed(exact, live);
  const mechanical = live ? mechanicalPositions(exact, columns, speed) : null;

  const sign = negative ? '−' : signed && N > 0 ? '+' : '';
  const aria = label ?? `${sign}${prefix}${formatNumber(Math.abs(safe), decimals)}${suffix}`;

  return (
    <span className={cn('tnum inline-flex items-baseline whitespace-nowrap', className)} aria-label={aria} role="img">
      <span aria-hidden className="inline-flex items-start">
        {(sign || prefix) && (
          <span className="inline-block" style={{ height: `${CELL}em`, lineHeight: `${CELL}em` }}>
            {sign}
            {prefix}
          </span>
        )}
        <AnimatePresence initial={false} mode="popLayout">
          {tokens.map((tok) =>
            tok.kind === 'digit' ? (
              <motion.span
                key={tok.key}
                className="inline-block overflow-hidden"
                style={{ height: `${CELL}em` }}
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <Digit
                  columnValue={Math.floor(N / Math.pow(10, tok.q))}
                  mechanical={mechanical ? mechanical[tok.q] : null}
                  rollOnMount={rollOnMount}
                />
              </motion.span>
            ) : (
              <motion.span
                key={tok.key}
                className="inline-block"
                style={{ height: `${CELL}em`, lineHeight: `${CELL}em`, width: tok.char === ',' ? undefined : '0.24em' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {tok.char === ',' ? ',' : ''}
              </motion.span>
            ),
          )}
        </AnimatePresence>
        {suffix && (
          <span className={cn('inline-block', suffixClassName)} style={{ height: `${CELL}em`, lineHeight: `${CELL}em` }}>
            {suffix}
          </span>
        )}
      </span>
    </span>
  );
}
