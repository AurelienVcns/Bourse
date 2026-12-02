import { motion } from 'framer-motion';
import { GripVertical, Lock, Scale, Unlock } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ASSET_META, EQUITY_BOND_CORRELATION, LIMITS } from '../../lib/finance/defaults';
import { portfolioReturn, portfolioVolatility } from '../../lib/finance/engine';
import { ASSET_KEYS, type AssetKey } from '../../lib/finance/types';
import { formatPercent } from '../../lib/format';
import { clamp, cn } from '../../lib/math';
import { useAppStore } from '../../state/store';
import { NumberField } from '../ui/NumberField';
import { Tip } from '../ui/primitives';

const BAR_ORDER: AssetKey[] = ['equities', 'bonds', 'savings'];
const TEXT_ON: Record<AssetKey, string> = { equities: 'var(--on-eq)', savings: 'var(--on-sv)', bonds: '#ffffff' };

const ALLOCATION_PRESETS: { label: string; w: Record<AssetKey, number> }[] = [
  { label: 'Prudent', w: { equities: 20, bonds: 50, savings: 30 } },
  { label: 'Équilibré', w: { equities: 50, bonds: 25, savings: 25 } },
  { label: 'Dynamique', w: { equities: 80, bonds: 10, savings: 10 } },
  { label: '100 % ETF', w: { equities: 100, bonds: 0, savings: 0 } },
];

/** Tall segmented bar with two draggable boundaries — the three weights always sum to 100 %. */
function SegmentBar() {
  const allocation = useAppStore((s) => s.params.allocation);
  const locks = useAppStore((s) => s.ui.locks);
  const setBoundary = useAppStore((s) => s.setBoundary);
  const barRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<0 | 1 | null>(null);

  const w = BAR_ORDER.map((k) => allocation[k].weight);
  const cuts = [w[0], w[0] + w[1]];
  const handleDisabled = [locks.equities || locks.bonds, locks.bonds || locks.savings];

  const posFromEvent = (e: PointerEvent) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
  };

  const onDown = (index: 0 | 1) => (e: PointerEvent<HTMLButtonElement>) => {
    if (handleDisabled[index]) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(index);
  };
  const onMove = (index: 0 | 1) => (e: PointerEvent<HTMLButtonElement>) => {
    if (drag !== index) return;
    setBoundary(index, posFromEvent(e));
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDrag(null);
  };
  const onKey = (index: 0 | 1) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || handleDisabled[index]) return;
    e.preventDefault();
    setBoundary(index, cuts[index] + d * (e.shiftKey ? 10 : 1));
  };

  return (
    <div className="relative pt-1">
      <div ref={barRef} className="relative flex h-[38px] w-full gap-[2px]">
        {BAR_ORDER.map((k, i) => {
          const pct = w[i];
          const meta = ASSET_META[k];
          return (
            <motion.div
              key={k}
              className="relative flex h-full min-w-0 items-center overflow-hidden rounded-[6px]"
              animate={{ flexGrow: Math.max(pct, 0.0001), opacity: pct > 0 ? 1 : 0 }}
              style={{ flexBasis: 0, background: meta.color }}
              transition={drag !== null ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }}
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 55%), repeating-linear-gradient(90deg, transparent 0 7px, rgb(0 0 0 / 0.06) 7px 8px)',
                }}
              />
              <span
                className="tnum relative truncate px-2 text-[11.5px] font-semibold"
                style={{ color: TEXT_ON[k], opacity: pct >= 9 ? 1 : 0 }}
              >
                {pct >= 22 ? `${meta.short} ${pct} %` : `${pct} %`}
              </span>
            </motion.div>
          );
        })}
      </div>
      {[0, 1].map((idx) => {
        const index = idx as 0 | 1;
        return (
          <button
            key={index}
            type="button"
            aria-label={index === 0 ? 'Frontière Actions / Obligations' : 'Frontière Obligations / Livrets'}
            aria-disabled={handleDisabled[index]}
            onPointerDown={onDown(index)}
            onPointerMove={onMove(index)}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={onKey(index)}
            className={cn(
              'absolute top-1 z-10 grid h-[38px] w-[18px] -translate-x-1/2 touch-none place-items-center outline-none',
              handleDisabled[index] ? 'cursor-not-allowed' : drag === index ? 'cursor-grabbing' : 'cursor-grab',
            )}
            style={{ left: `calc(${cuts[index]}% + ${(index - 0.5) * 2}px)` }}
          >
            <motion.span
              className={cn(
                'grid h-[30px] w-[14px] place-items-center rounded-[5px] bg-ink-900 shadow-[0_0_0_1.5px_var(--color-bone),0_6px_16px_rgb(0_0_0/0.6)]',
                handleDisabled[index] && 'opacity-50',
              )}
              animate={{ scale: drag === index ? 1.12 : 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            >
              {handleDisabled[index] ? (
                <Lock className="h-2.5 w-2.5 text-bone" />
              ) : (
                <GripVertical className="h-3 w-3 text-bone" />
              )}
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}

function AssetRow({ k }: { k: AssetKey }) {
  const a = useAppStore((s) => s.params.allocation[k]);
  const locked = useAppStore((s) => s.ui.locks[k]);
  const setWeight = useAppStore((s) => s.setWeight);
  const setAsset = useAppStore((s) => s.setAsset);
  const toggleLock = useAppStore((s) => s.toggleLock);
  const meta = ASSET_META[k];

  return (
    <div className="panel-flat px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="h-6 w-[3px] shrink-0 rounded-full" style={{ background: meta.color }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-bone">{meta.label}</p>
        </div>
        <Tip label={locked ? 'Déverrouiller' : 'Verrouiller ce poids'} side="left">
          <button
            type="button"
            onClick={() => toggleLock(k)}
            aria-pressed={locked}
            aria-label={locked ? `Déverrouiller ${meta.short}` : `Verrouiller ${meta.short}`}
            className={cn(
              'grid h-[28px] w-[28px] place-items-center rounded-[8px] transition-colors',
              locked ? 'bg-pill text-pill-fg shadow-[var(--pill-shadow)]' : 'text-faint hover:bg-white/5 hover:text-bone',
            )}
          >
            {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
        </Tip>
        <NumberField
          size="sm"
          className="w-[74px]"
          label={`Poids ${meta.short}`}
          value={a.weight}
          min={0}
          max={100}
          suffix="%"
          onChange={(v) => setWeight(k, v)}
        />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 pl-[13px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] text-faint">Rendement</span>
          <NumberField
            size="sm"
            className="w-[78px]"
            label={`Rendement annuel ${meta.short}`}
            value={a.rate}
            min={LIMITS.rate.min}
            max={LIMITS.rate.max}
            step={0.1}
            decimals={1}
            suffix="%"
            onChange={(v) => setAsset(k, 'rate', v)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] text-faint">Volatilité</span>
          <NumberField
            size="sm"
            className="w-[70px]"
            label={`Volatilité ${meta.short}`}
            value={a.volatility}
            min={LIMITS.volatility.min}
            max={LIMITS.volatility.max}
            step={0.5}
            decimals={1}
            suffix="%"
            onChange={(v) => setAsset(k, 'volatility', v)}
          />
        </div>
      </div>
    </div>
  );
}

export function AllocationControl() {
  const params = useAppStore((s) => s.params);
  const setParams = useAppStore((s) => s.setParams);
  const rebalance = useAppStore((s) => s.rebalanceEqually);
  const expected = portfolioReturn(params);
  const vol = portfolioVolatility(params, EQUITY_BOND_CORRELATION);

  return (
    <div className="space-y-3">
      <SegmentBar />
      <div className="flex flex-wrap gap-1.5">
        {ALLOCATION_PRESETS.map((p) => {
          const active = ASSET_KEYS.every((k) => params.allocation[k].weight === p.w[k]);
          return (
            <button
              key={p.label}
              type="button"
              onClick={() =>
                setParams({
                  allocation: {
                    equities: { weight: p.w.equities },
                    bonds: { weight: p.w.bonds },
                    savings: { weight: p.w.savings },
                  },
                })
              }
              className={cn('chip !h-[24px] !text-[11.5px]', active && '!bg-pill !text-pill-fg !shadow-[var(--pill-shadow)]')}
            >
              {p.label}
            </button>
          );
        })}
        <button type="button" onClick={rebalance} className="chip !h-[24px] !text-[11.5px]" title="Répartir à parts égales">
          <Scale className="h-3 w-3" />
          Équilibrer
        </button>
      </div>
      <div className="space-y-2">
        {ASSET_KEYS.map((k) => (
          <AssetRow key={k} k={k} />
        ))}
      </div>
      <div className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2 text-[12px] shadow-[inset_0_0_0_1px_var(--hairline)]">
        <span className="text-faint">
          Rendement attendu <span className="tnum font-medium text-bone">{formatPercent(expected)}</span>
        </span>
        <span className="text-faint">
          Volatilité <span className="tnum font-medium text-bone">{formatPercent(vol)}</span>
        </span>
      </div>
    </div>
  );
}
