import { motion } from 'framer-motion';
import { useId, useMemo } from 'react';
import { areaPath, linePath, type Pt } from '../../lib/math';

interface SparklineProps {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  /** Fractional index of the current time (time-lapse marker). */
  marker?: number | null;
  /** Optional secondary series drawn as a thin neutral line (e.g. contributions). */
  secondary?: number[];
  secondaryColor?: string;
  className?: string;
  fill?: boolean;
}

export function Sparkline({
  values,
  color,
  width = 132,
  height = 40,
  marker = null,
  secondary,
  secondaryColor = 'var(--color-faint)',
  className,
  fill = true,
}: SparklineProps) {
  const id = useId().replace(/:/g, '');
  const { line, area, sec, mx, my, min, max } = useMemo(() => {
    const all = secondary ? [...values, ...secondary] : values;
    const max = Math.max(1e-9, ...all);
    const min = Math.min(0, ...all);
    const n = Math.max(1, values.length - 1);
    const px = (i: number) => 2 + (i / n) * (width - 6);
    const py = (v: number) => 3 + (height - 6) * (1 - (v - min) / (max - min || 1));
    const pts: Pt[] = values.map((v, i) => ({ x: px(i), y: py(v) }));
    const base: Pt[] = values.map((_, i) => ({ x: px(i), y: py(min) }));
    let mx = px(n);
    let my = py(values[values.length - 1] ?? 0);
    if (marker !== null && values.length > 1) {
      const i0 = Math.min(n, Math.floor(marker));
      const i1 = Math.min(n, i0 + 1);
      const v = values[i0] + (values[i1] - values[i0]) * (marker - i0);
      mx = px(marker);
      my = py(v);
    }
    return {
      line: linePath(pts),
      area: areaPath(pts, base),
      sec: secondary ? linePath(secondary.map((v, i) => ({ x: px(i), y: py(v) }))) : null,
      mx,
      my,
      min,
      max,
    };
  }, [values, secondary, width, height, marker]);

  return (
    <svg width={width} height={height} className={className} aria-hidden data-min={min} data-max={max}>
      <defs>
        <linearGradient id={`sp-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#sp-${id})`} />}
      {sec && <path d={sec} fill="none" stroke={secondaryColor} strokeWidth={1.25} strokeDasharray="2 3" />}
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
      />
      <circle cx={mx} cy={my} r={3.2} fill={color} stroke="var(--surface)" strokeWidth={1.5} />
      <circle cx={mx} cy={my} r={7} fill={color} opacity={0.18} />
    </svg>
  );
}
