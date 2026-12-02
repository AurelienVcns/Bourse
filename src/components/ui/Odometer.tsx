import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { memo, useEffect, useMemo } from 'react';
import { formatNumber } from '../../lib/format';
import { cn } from '../../lib/math';

const CELL = 1.16; // height of one digit cell, in em
const WHEEL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

interface DigitProps {
  /** Integer value of the number truncated at this column (e.g. 1234 → column 10 → 123). */
  columnValue: number;
  rollOnMount: boolean;
}

/**
 * One odometer wheel. The spring follows the *full* truncated value, so the wheel always
 * rolls in the direction of the change and wraps naturally from 9 to 0 like a real counter.
 */
const Digit = memo(function Digit({ columnValue, rollOnMount }: DigitProps) {
  const reduce = useReducedMotion();
  const spring = useSpring(rollOnMount ? Math.max(0, columnValue - 12) : columnValue, {
    stiffness: 140,
    damping: 21,
    mass: 0.75,
    restDelta: 0.001,
  });

  useEffect(() => {
    if (reduce) {
      spring.jump(columnValue);
      return;
    }
    const diff = columnValue - spring.get();
    // Very large jumps: keep a short, readable spin instead of thousands of revolutions.
    if (Math.abs(diff) > 24) spring.jump(columnValue - Math.sign(diff) * 24);
    spring.set(columnValue);
  }, [columnValue, spring, reduce]);

  const y = useTransform(spring, (v) => `${-((((v % 10) + 10) % 10) * CELL)}em`);

  return (
    <span className="relative inline-block overflow-hidden align-top" style={{ height: `${CELL}em` }}>
      <motion.span className="flex flex-col items-center" style={{ y }}>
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
  /** Accessible label override (defaults to the formatted number). */
  label?: string;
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
                className="inline-block"
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <Digit columnValue={Math.floor(N / Math.pow(10, tok.q))} rollOnMount={rollOnMount} />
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
