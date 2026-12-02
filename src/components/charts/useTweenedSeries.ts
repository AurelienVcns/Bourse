import { useEffect, useRef, useState } from 'react';
import { easeOutCubic } from '../../lib/math';

export interface SeriesFrame {
  arrays: Record<string, number[]>;
  xMax: number;
  yMax: number;
}

function sameFrame(a: SeriesFrame, b: SeriesFrame): boolean {
  if (a.xMax !== b.xMax || a.yMax !== b.yMax) return false;
  const ka = Object.keys(a.arrays);
  const kb = Object.keys(b.arrays);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    const x = a.arrays[k];
    const y = b.arrays[k];
    if (!y || x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  }
  return true;
}

function pad(arr: number[] | undefined, len: number, fallback: number[]): number[] {
  const src = arr ?? fallback.map(() => 0);
  if (src.length >= len) return src;
  const last = src.length ? src[src.length - 1] : 0;
  return [...src, ...new Array(len - src.length).fill(last)];
}

/**
 * Interpolates every series point-by-point (and the axis domains) between two states with
 * an ease-out curve, so curves morph fluidly whenever a parameter changes.
 */
export function useTweenedSeries(target: SeriesFrame, duration = 620, disabled = false): SeriesFrame {
  const [frame, setFrame] = useState<SeriesFrame>(target);
  const current = useRef<SeriesFrame>(target);
  const raf = useRef(0);

  useEffect(() => {
    if (sameFrame(current.current, target)) return;
    cancelAnimationFrame(raf.current);
    if (disabled) {
      current.current = target;
      setFrame(target);
      return;
    }
    const from = current.current;
    const keys = Object.keys(target.arrays);
    const lengths: Record<string, number> = {};
    const fromArrays: Record<string, number[]> = {};
    const toArrays: Record<string, number[]> = {};
    for (const k of keys) {
      const len = Math.max(from.arrays[k]?.length ?? 0, target.arrays[k].length);
      lengths[k] = len;
      fromArrays[k] = pad(from.arrays[k], len, target.arrays[k]);
      toArrays[k] = pad(target.arrays[k], len, target.arrays[k]);
    }
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const e = easeOutCubic(p);
      if (p >= 1) {
        current.current = target;
        setFrame(target);
        return;
      }
      const arrays: Record<string, number[]> = {};
      for (const k of keys) {
        const a = fromArrays[k];
        const b = toArrays[k];
        const out = new Array<number>(lengths[k]);
        for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * e;
        arrays[k] = out;
      }
      const next: SeriesFrame = {
        arrays,
        xMax: from.xMax + (target.xMax - from.xMax) * e,
        yMax: from.yMax + (target.yMax - from.yMax) * e,
      };
      current.current = next;
      setFrame(next);
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration, disabled]);

  return frame;
}
