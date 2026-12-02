import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HINTS, type HintKey } from '../../content/hints';
import { LESSON_BY_ID } from '../../content/lessons';
import { cn } from '../../lib/math';
import { openLesson } from '../../state/learnNav';

const WIDTH = 288;

/**
 * Small "?" button next to a statistic. Opens a plain-language explanation (tap or click),
 * with a link to the matching lesson of the "Apprendre" view.
 */
export function InfoHint({ id, className, label }: { id: HintKey; className?: string; label?: string }) {
  const hint = HINTS[id];
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const popId = useId();

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const vw = window.innerWidth;
    const width = Math.min(WIDTH, vw - 24);
    const left = Math.min(Math.max(12, r.left + r.width / 2 - width / 2), vw - width - 12);
    const h = pop.current?.offsetHeight ?? 220;
    const above = r.bottom + 10 + h > window.innerHeight && r.top - 10 - h > 0;
    setPos({ left, top: above ? r.top - 10 - h : r.bottom + 10, above });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t)) return;
      setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const reflow = () => place();
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', reflow, true);
    window.addEventListener('resize', reflow);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', reflow, true);
      window.removeEventListener('resize', reflow);
    };
  }, [open, place]);

  const lesson = hint.lesson ? LESSON_BY_ID[hint.lesson] : undefined;

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label ?? `Qu’est-ce que « ${hint.title} » ?`}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={cn(
          'inline-grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full font-sans text-[10.5px] font-semibold normal-case leading-none tracking-normal transition-colors',
          open ? 'bg-volt text-on-volt' : 'bg-white/[0.06] text-mute shadow-[inset_0_0_0_1px_var(--hairline-strong)] hover:bg-volt/15 hover:text-volt',
          className,
        )}
      >
        ?
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={pop}
              id={popId}
              role="dialog"
              aria-label={hint.title}
              initial={{ opacity: 0, y: pos?.above ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, width: Math.min(WIDTH, window.innerWidth - 24) }}
              className="fixed z-[80] rounded-2xl bg-ink-800 p-4 text-left font-sans normal-case tracking-normal shadow-[var(--popover-shadow),inset_0_0_0_1px_var(--hairline-strong)]"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13.5px] font-semibold leading-snug text-bone">{hint.title}</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="-mr-1 -mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-faint hover:bg-white/5 hover:text-bone"
                  aria-label="Fermer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-bone-dim">
                {hint.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {'tip' in hint && hint.tip && (
                <p className="mt-3 rounded-xl bg-volt/[0.08] px-3 py-2 text-[12px] leading-relaxed text-bone-dim shadow-[inset_0_0_0_1px_rgb(var(--tint)/0.04)]">
                  {hint.tip}
                </p>
              )}
              {lesson && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openLesson(lesson.id);
                  }}
                  className="group mt-3 flex w-full items-center justify-between gap-2 rounded-xl px-1 py-1 text-[12px] font-medium text-volt hover:underline"
                >
                  <span className="truncate">Leçon : {lesson.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
