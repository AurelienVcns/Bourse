import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { formatNumber, parseLooseNumber } from '../../lib/format';
import { clamp, cn, roundToStep } from '../../lib/math';

export interface NumberFieldProps {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  label: string;
  className?: string;
  inputClassName?: string;
  size?: 'sm' | 'md';
}

/**
 * Direct numeric entry: formatted French display at rest, raw editing on focus,
 * ↑/↓ to nudge (⇧ ×10), Enter to commit, Esc to cancel. Accepts "12,5", "250k", "1,2M".
 */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  decimals = 0,
  suffix,
  prefix,
  label,
  className,
  inputClassName,
  size = 'md',
}: NumberFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft('');
  }, [editing]);

  const commit = () => {
    const parsed = parseLooseNumber(draft);
    if (parsed !== null) {
      const v = clamp(roundToStep(parsed, Math.pow(10, -decimals)), min, max);
      if (v !== value) onChange(v);
    }
    setEditing(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
      inputRef.current?.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(false);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const base = parseLooseNumber(draft) ?? value;
      const delta = (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
      const v = clamp(roundToStep(base + delta, step), min, max);
      setDraft(String(v).replace('.', ','));
      onChange(v);
    }
  };

  const display = formatNumber(value, decimals);

  return (
    <label
      className={cn(
        'field inline-flex cursor-text items-center gap-1',
        size === 'sm' ? 'h-[28px] rounded-[8px] px-2 text-[12px]' : '',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      {prefix && <span className="text-faint">{prefix}</span>}
      <input
        ref={inputRef}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        className={cn('tnum w-full min-w-0 bg-transparent text-right outline-none', inputClassName)}
        value={editing ? draft : display}
        onFocus={(e) => {
          setEditing(true);
          setDraft(String(roundToStep(value, Math.pow(10, -decimals))).replace('.', ','));
          requestAnimationFrame(() => e.target.select());
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
      />
      {suffix && <span className="shrink-0 text-faint">{suffix}</span>}
    </label>
  );
}
