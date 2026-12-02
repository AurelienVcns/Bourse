import { motion } from 'framer-motion';
import { Download, Waypoints } from 'lucide-react';
import { useMemo } from 'react';
import type { YearRow } from '../../lib/finance/types';
import { CURRENT_YEAR, formatEuro, formatNumber } from '../../lib/format';
import { cn } from '../../lib/math';
import { usePlayback } from '../../state/playback';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type TableFilter } from '../../state/store';
import { toast } from '../../state/toast';
import { SegmentedControl } from '../ui/SegmentedControl';

function exportCsv(rows: YearRow[]) {
  const header = [
    'Année',
    'Calendrier',
    'Versé dans l’année',
    'Versé cumulé',
    'Intérêts de l’année',
    'Gains cumulés',
    'Frais cumulés',
    'Fiscalité latente',
    'Patrimoine brut',
    'Patrimoine net',
  ];
  const fmt = (v: number) => v.toFixed(2).replace('.', ',');
  const lines = rows.map((r) =>
    [r.year, CURRENT_YEAR + r.year, fmt(r.contributedYear), fmt(r.invested), fmt(r.interestYear), fmt(r.net - r.invested), fmt(r.fees), fmt(r.tax), fmt(r.gross), fmt(r.net)].join(';'),
  );
  const blob = new Blob(['﻿' + [header.join(';'), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wealth-lab-projection-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TableView() {
  const { rows, tipping, params } = useSimulation();
  const filter = useAppStore((s) => s.ui.tableFilter);
  const setUi = useAppStore((s) => s.setUi);
  const playT = usePlayback((s) => s.t);

  const visible = useMemo(
    () => rows.filter((r) => r.year > 0 && (filter === 'yearly' || r.year % 5 === 0 || r.year === params.years)),
    [rows, filter, params.years],
  );
  const maxNet = Math.max(1, ...rows.map((r) => Math.max(r.net, r.invested)));
  const tipYear = tipping.kind === 'year' ? tipping.year : null;
  const currentYear = playT !== null ? Math.max(1, Math.ceil(playT - 1e-6)) : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<TableFilter>
          id="table-filter"
          label="Granularité"
          size="sm"
          value={filter}
          onChange={(v) => setUi({ tableFilter: v })}
          options={[
            { value: 'yearly', label: 'Annuelle' },
            { value: 'five', label: 'Tous les 5 ans' },
          ]}
        />
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-3 text-[11px] text-faint sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-bone/45" /> versé
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-gold-bright" /> intérêts
            </span>
          </span>
          <button
            type="button"
            className="btn !h-[30px] !text-[12px]"
            onClick={() => {
              exportCsv(rows);
              toast('Projection exportée en CSV');
            }}
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="scroll-area max-h-[520px] rounded-xl shadow-[inset_0_0_0_1px_var(--hairline)]">
        <table className="tnum w-full min-w-[860px] border-separate border-spacing-0 text-[12px]">
          <thead className="sticky top-0 z-10 bg-ink-800/95 backdrop-blur">
            <tr className="text-left text-[11px] text-faint">
              {['Année', 'Versé / an', 'Versé cumulé', 'Intérêts / an', 'Gains cumulés', 'Frais cumulés', 'Fiscalité', 'Patrimoine net', ''].map((h, i) => (
                <th key={i} className={cn('border-b border-white/[0.07] px-3 py-2.5 font-normal', i > 0 && i < 8 && 'text-right', i === 8 && 'w-[180px]')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => {
              const gains = r.net - r.invested;
              const isTip = r.year === tipYear;
              const isCurrent = currentYear === r.year;
              const invW = (Math.min(r.invested, r.net) / maxNet) * 100;
              const gainW = (Math.max(0, gains) / maxNet) * 100;
              return (
                <motion.tr
                  key={`${filter}-${r.year}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i * 0.018, 0.6), duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    'group font-mono transition-colors hover:bg-white/[0.025]',
                    isCurrent && 'bg-volt/[0.06]',
                    isTip && 'bg-gold/[0.06]',
                  )}
                >
                  <td className={cn('border-b border-white/[0.04] px-3 py-2 font-sans', isCurrent && 'shadow-[inset_2px_0_0_var(--color-volt)]')}>
                    <span className="text-bone">{r.year}</span>
                    <span className="ml-2 text-ghost">{CURRENT_YEAR + r.year}</span>
                    {isTip && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gold/15 px-1.5 py-[1px] text-[10px] text-gold-bright">
                        <Waypoints className="h-2.5 w-2.5" /> bascule
                      </span>
                    )}
                  </td>
                  <td className="border-b border-white/[0.04] px-3 py-2 text-right text-bone-dim">{formatNumber(r.contributedYear)}</td>
                  <td className="border-b border-white/[0.04] px-3 py-2 text-right text-bone-dim">{formatNumber(r.invested)}</td>
                  <td className={cn('border-b border-white/[0.04] px-3 py-2 text-right', r.interestYear >= 0 ? 'text-gold-bright' : 'text-signal')}>
                    {r.interestYear >= 0 ? '+' : '−'}
                    {formatNumber(Math.abs(r.interestYear))}
                  </td>
                  <td className={cn('border-b border-white/[0.04] px-3 py-2 text-right', gains >= 0 ? 'text-bone' : 'text-signal')}>
                    {gains >= 0 ? '+' : '−'}
                    {formatNumber(Math.abs(gains))}
                  </td>
                  <td className="border-b border-white/[0.04] px-3 py-2 text-right text-faint">{r.fees > 0.5 ? `−${formatNumber(r.fees)}` : '—'}</td>
                  <td className="border-b border-white/[0.04] px-3 py-2 text-right text-faint">{r.tax > 0.5 ? `−${formatNumber(r.tax)}` : '—'}</td>
                  <td className="border-b border-white/[0.04] px-3 py-2 text-right text-[12.5px] font-medium text-bone">{formatEuro(r.net)}</td>
                  <td className="border-b border-white/[0.04] px-3 py-2">
                    <div className="flex h-2 w-full gap-[2px]">
                      <motion.span
                        className="h-full rounded-l-full bg-bone/45"
                        initial={{ width: 0 }}
                        animate={{ width: `${invW}%` }}
                        transition={{ delay: Math.min(i * 0.018, 0.6) + 0.1, type: 'spring', stiffness: 140, damping: 24 }}
                      />
                      {gainW > 0.2 && (
                        <motion.span
                          className="h-full rounded-r-full bg-gold-bright"
                          initial={{ width: 0 }}
                          animate={{ width: `${gainW}%` }}
                          transition={{ delay: Math.min(i * 0.018, 0.6) + 0.18, type: 'spring', stiffness: 140, damping: 24 }}
                        />
                      )}
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-ghost">
        Montants en {params.valueMode === 'real' ? 'euros constants (pouvoir d’achat d’aujourd’hui)' : 'euros courants'}
        {params.taxMode !== 'gross' ? ', patrimoine net de la fiscalité latente en cas de sortie' : ''}.
      </p>
    </div>
  );
}
