import { motion } from 'framer-motion';
import { Pause, Play, RotateCcw, Square } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { CURRENT_YEAR, formatNumber } from '../../lib/format';
import { clamp, cn } from '../../lib/math';
import { usePlayback, type PlaybackSpeed } from '../../state/playback';
import { useDisplayTime } from '../../state/simulation';
import { Tip } from '../ui/primitives';

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export function TimelapseBar() {
  const { t, live, horizon } = useDisplayTime();
  const playing = usePlayback((s) => s.playing);
  const speed = usePlayback((s) => s.speed);
  const { toggle, seek, setSpeed, stop, pause } = usePlayback.getState();
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const progress = horizon > 0 ? t / horizon : 1;
  const yearsShown = Math.floor(t + 1e-6);
  const tickStep = horizon <= 10 ? 1 : horizon <= 20 ? 5 : 5;
  const ticks = Array.from({ length: Math.floor(horizon / tickStep) + 1 }, (_, i) => i * tickStep);

  const seekFromEvent = (e: PointerEvent) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const p = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    seek(p * horizon);
  };

  return (
    <div className="flex items-center gap-2 rounded-2xl bg-ink-950/70 p-2 pr-2.5 sm:gap-3 sm:pr-3 shadow-[inset_0_0_0_1px_var(--hairline-strong),0_20px_40px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl">
      <Tip label={playing ? 'Pause' : 'Lancer le time-lapse'} kbd="Espace" side="top" align="start">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => toggle(horizon)}
          aria-label={playing ? 'Mettre en pause le time-lapse' : 'Lancer le time-lapse'}
          className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-volt text-on-volt shadow-[0_0_30px_-6px_color-mix(in_oklab,var(--color-volt)_80%,transparent)]"
        >
          {playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
          {playing && <span className="absolute inset-0 animate-ping rounded-xl bg-volt/30 [animation-duration:1.6s]" />}
        </motion.button>
      </Tip>
      <div className="flex shrink-0 flex-col items-start leading-none">
        <span className="eyebrow !text-[9.5px]">{live ? 'Horizon' : playing ? 'Lecture' : 'Pause'}</span>
        <span className="tnum mt-1 font-mono text-[13px] text-bone">
          An {formatNumber(yearsShown)}
          <span className="text-faint">/{horizon}</span>
          <span className="ml-1.5 hidden text-[11px] text-mute min-[400px]:inline">{CURRENT_YEAR + yearsShown}</span>
        </span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Position du time-lapse"
        aria-valuemin={0}
        aria-valuemax={horizon}
        aria-valuenow={Math.round(t * 10) / 10}
        aria-valuetext={`Année ${yearsShown}`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            pause();
            seek(clamp(Math.round(t) + (e.key === 'ArrowRight' ? 1 : -1), 0, horizon));
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setScrubbing(true);
          pause();
          seekFromEvent(e);
        }}
        onPointerMove={(e) => scrubbing && seekFromEvent(e)}
        onPointerUp={(e) => {
          setScrubbing(false);
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="relative mx-1 h-9 min-w-[72px] flex-1 cursor-pointer touch-none outline-none"
      >
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/[0.08]" />
        <div
          className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-gradient-to-r from-volt/20 to-volt"
          style={{ width: `${progress * 100}%` }}
        />
        {ticks.map((y) => (
          <span
            key={y}
            className={cn(
              'absolute top-1/2 h-2.5 w-px -translate-y-1/2',
              y <= t + 1e-6 ? 'bg-volt/70' : 'bg-bone/20',
            )}
            style={{ left: `${(y / horizon) * 100}%` }}
          />
        ))}
        {ticks.map((y) =>
          y > 0 && y < horizon ? (
            <span
              key={`l${y}`}
              className="tnum absolute bottom-[-3px] -translate-x-1/2 font-mono text-[9px] text-faint"
              style={{ left: `${(y / horizon) * 100}%` }}
            >
              {y}
            </span>
          ) : null,
        )}
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-900 shadow-[0_0_0_2px_var(--color-volt),0_0_18px_color-mix(in_oklab,var(--color-volt)_60%,transparent)]"
          style={{ left: `${progress * 100}%` }}
        />
      </div>

      <div className="hidden items-center gap-0.5 rounded-lg bg-white/[0.04] p-0.5 sm:flex" role="radiogroup" aria-label="Vitesse">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={speed === s}
            onClick={() => setSpeed(s)}
            className={cn(
              'tnum h-6 rounded-md px-1.5 font-mono text-[10.5px] transition-colors',
              speed === s ? 'bg-pill text-pill-fg shadow-[var(--pill-shadow)]' : 'text-faint hover:text-bone',
            )}
          >
            {s === 0.5 ? '½' : s}×
          </button>
        ))}
      </div>
      <Tip label={live ? 'Rejouer depuis l’an 0' : 'Revenir au direct'} side="top" align="end" className="shrink-0">
        <button
          type="button"
          className="icon-btn !h-8 !w-8"
          aria-label={live ? 'Rejouer' : 'Arrêter le time-lapse'}
          onClick={() => {
            if (live) {
              seek(0);
              toggle(horizon);
            } else stop();
          }}
        >
          {live ? <RotateCcw className="h-3.5 w-3.5" /> : <Square className="h-3 w-3" fill="currentColor" />}
        </button>
      </Tip>
    </div>
  );
}
