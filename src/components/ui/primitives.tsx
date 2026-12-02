import { InfoHint } from './InfoHint';
import type { HintKey } from '../../content/hints';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/math';
import { useToasts } from '../../state/toast';

/* ── Toggle ─────────────────────────────────────────────────────────────────── */

export function Toggle({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[20px] w-[34px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-300',
        checked ? 'bg-volt' : 'bg-white/10 shadow-[inset_0_0_0_1px_var(--hairline-strong)]',
        className,
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 700, damping: 34 }}
        className={cn('h-[16px] w-[16px] rounded-full shadow-md', checked ? 'ml-auto bg-ink-950' : 'bg-bone')}
      />
    </button>
  );
}

/* ── Tooltip ────────────────────────────────────────────────────────────────── */

export function Tip({
  label,
  children,
  side = 'bottom',
  className,
  kbd,
  align = 'center',
}: {
  label: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  kbd?: string;
  /** Horizontal anchoring for top / bottom tooltips — use 'end' next to a right edge. */
  align?: 'start' | 'center' | 'end';
}) {
  const horizontal = { start: 'left-0', center: 'left-1/2 -translate-x-1/2', end: 'right-0' }[align];
  const pos = {
    top: `bottom-full mb-2 ${horizontal}`,
    bottom: `top-full mt-2 ${horizontal}`,
    left: 'right-full top-1/2 mr-2 -translate-y-1/2',
    right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  }[side];
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 flex items-center gap-2 whitespace-nowrap rounded-lg bg-ink-700/95 px-2.5 py-1.5 text-[11.5px] text-bone opacity-0 shadow-[0_10px_30px_rgb(0_0_0/0.5),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur transition-all duration-200 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100',
          side === 'bottom' && 'translate-y-1 group-hover/tip:translate-y-0',
          side === 'top' && '-translate-y-1 group-hover/tip:translate-y-0',
          pos,
        )}
      >
        {label}
        {kbd && <span className="kbd">{kbd}</span>}
      </span>
    </span>
  );
}

/* ── Collapsible (height: auto spring) ─────────────────────────────────────── */

export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ height: { type: 'spring', stiffness: 260, damping: 32 }, opacity: { duration: 0.25 } }}
          className={cn('overflow-hidden', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Toaster ────────────────────────────────────────────────────────────────── */

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.94, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 12, scale: 0.96, filter: 'blur(4px)' }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-2xl bg-ink-750/95 px-4 py-3 shadow-[0_20px_50px_rgb(0_0_0/0.6),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur-xl"
          >
            <span className="mt-[1px]">
              {t.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-volt" />}
              {t.tone === 'info' && <Info className="h-4 w-4 text-sv" />}
              {t.tone === 'error' && <TriangleAlert className="h-4 w-4 text-signal" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-bone">{t.title}</p>
              {t.description && <p className="mt-0.5 text-[12px] text-mute">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-faint transition-colors hover:text-bone"
              aria-label="Fermer la notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ── Section heading used throughout the lab ───────────────────────────────── */

export function SectionLabel({ index, children, right, hint }: { index?: string; children: ReactNode; right?: ReactNode; hint?: HintKey }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {index && <span className="font-mono text-[10px] text-volt/80">{index}</span>}
        <span className="eyebrow !text-mute">{children}</span>
        {hint && <InfoHint id={hint} />}
      </div>
      {right}
    </div>
  );
}

export function Swatch({ color, shape = 'dot', className }: { color: string; shape?: 'dot' | 'line' | 'dash' | 'area'; className?: string }) {
  if (shape === 'line') return <span className={cn('inline-block h-[2px] w-3.5 rounded-full', className)} style={{ background: color }} />;
  if (shape === 'dash')
    return (
      <span
        className={cn('inline-block h-[2px] w-3.5', className)}
        style={{ background: `repeating-linear-gradient(90deg, ${color} 0 3px, transparent 3px 5px)` }}
      />
    );
  if (shape === 'area')
    return (
      <span
        className={cn('inline-block h-2.5 w-3.5 rounded-[3px]', className)}
        style={{ background: `color-mix(in oklab, ${color} 30%, transparent)`, boxShadow: `inset 0 2px 0 ${color}` }}
      />
    );
  return <span className={cn('inline-block h-2 w-2 rounded-full', className)} style={{ background: color }} />;
}
