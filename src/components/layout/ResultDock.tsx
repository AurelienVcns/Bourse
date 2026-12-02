import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CURRENT_YEAR, formatEuroCompact, formatNumber } from '../../lib/format';
import { useSimulation } from '../../state/simulation';
import { Odometer } from '../ui/Odometer';

/**
 * Small screens only: while the controls are on screen and the 3D stage has scrolled away,
 * a floating dock keeps the projected wealth in sight, so every tweak has visible feedback.
 * Tapping it brings the stage back.
 */
export function ResultDock() {
  const { final, params } = useSimulation();
  const [stageVisible, setStageVisible] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const stage = document.getElementById('stage');
    const controls = document.getElementById('controls');
    const observers: IntersectionObserver[] = [];
    if (stage) {
      const io = new IntersectionObserver(([e]) => setStageVisible(e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' });
      io.observe(stage);
      observers.push(io);
    }
    if (controls) {
      const io = new IntersectionObserver(([e]) => setControlsVisible(e.isIntersecting));
      io.observe(controls);
      observers.push(io);
    }
    return () => observers.forEach((io) => io.disconnect());
  }, []);

  const show = controlsVisible && !stageVisible;
  const gains = final.net - final.invested;
  const multiple = final.invested > 0 ? final.net / final.invested : 1;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          className="fixed inset-x-3 bottom-3 z-30 xl:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <button
            type="button"
            onClick={() => document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="mx-auto flex w-full max-w-[560px] items-center gap-3 rounded-2xl bg-ink-800/90 px-4 py-3 text-left shadow-[0_18px_50px_rgb(0_0_0/0.55),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur-xl"
            aria-label="Revenir à la visualisation 3D"
          >
            <span className="min-w-0 flex-1">
              <span className="eyebrow block truncate">
                À {params.years} ans · {CURRENT_YEAR + params.years}
              </span>
              <span className="mt-1 block text-[24px] font-light leading-none tracking-[-0.03em] text-bone">
                <Odometer value={final.net} suffix="€" suffixClassName="ml-1 text-[0.6em] text-mute" />
              </span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="tnum rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] text-bone shadow-[inset_0_0_0_1px_var(--hairline)]">
                ×{formatNumber(multiple, 2)}
              </span>
              <span className={gains >= 0 ? 'tnum text-[11px] text-gold-bright' : 'tnum text-[11px] text-signal'}>
                {gains >= 0 ? '+' : '−'}
                {formatEuroCompact(Math.abs(gains))} {gains >= 0 ? 'd’intérêts' : 'de perte'}
              </span>
            </span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-mute">
              <ArrowUp className="h-4 w-4" />
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
