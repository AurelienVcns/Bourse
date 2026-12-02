import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '../../lib/math';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  title?: string;
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  id: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  stretch?: boolean;
  label: string;
}

/** Pill tabs morphing between options with a shared `layoutId`. */
export function SegmentedControl<T extends string>({
  id,
  value,
  options,
  onChange,
  size = 'md',
  className,
  stretch,
  label,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'relative inline-flex items-center rounded-[12px] bg-black/30 p-[3px] shadow-[inset_0_0_0_1px_var(--hairline)]',
        stretch && 'flex w-full',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative z-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] font-medium transition-colors disabled:opacity-35',
              size === 'sm' ? 'h-[26px] px-2.5 text-[11.5px]' : 'h-[30px] px-3 text-[12.5px]',
              stretch && 'flex-1',
              active ? 'text-ink-950' : 'text-mute hover:text-bone',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-[9px] bg-bone shadow-[0_2px_10px_rgb(0_0_0/0.35),inset_0_1px_0_rgb(255_255_255/0.6)]"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
              />
            )}
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
