import { motion } from 'framer-motion';
import { GitCompareArrows, GraduationCap, LineChart, Table2, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/math';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type AnalysisTab } from '../../state/store';

export interface Intent {
  id: AnalysisTab;
  label: string;
  question: string;
  icon: ReactNode;
  kbd: string;
}

/** The five things people come to find out — the app is organised around them. */
export const INTENTS: Intent[] = [
  { id: 'projection', label: 'Projection', question: 'Combien j’aurai ?', icon: <LineChart className="h-4 w-4" />, kbd: '1' },
  { id: 'compare', label: 'Comparer', question: 'Quel scénario choisir ?', icon: <GitCompareArrows className="h-4 w-4" />, kbd: '2' },
  { id: 'goal', label: 'Objectif', question: 'Combien épargner ?', icon: <Target className="h-4 w-4" />, kbd: '3' },
  { id: 'table', label: 'Détail', question: 'Année par année', icon: <Table2 className="h-4 w-4" />, kbd: '4' },
  { id: 'learn', label: 'Apprendre', question: 'Comprendre l’investissement', icon: <GraduationCap className="h-4 w-4" />, kbd: '5' },
];

export function IntentNav({ className, compact = false, pillId }: { className?: string; compact?: boolean; pillId: string }) {
  const tab = useAppStore((s) => s.ui.activeTab);
  const setUi = useAppStore((s) => s.setUi);
  const { scenarioA } = useSimulation();

  return (
    <nav
      aria-label="Que cherchez-vous ?"
      className={cn('flex max-w-full overflow-x-auto rounded-2xl bg-black/25 p-1 shadow-[inset_0_0_0_1px_var(--hairline)] [scrollbar-width:none]', className)}
    >
      {INTENTS.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            title={`${t.question} (${t.kbd})`}
            onClick={() => {
              setUi({ activeTab: t.id });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={cn(
              'relative z-0 flex shrink-0 items-center gap-2 rounded-xl text-left transition-colors',
              compact ? 'h-9 px-2 sm:px-3' : 'h-11 px-3.5',
              active ? 'text-pill-fg' : 'text-mute hover:text-bone',
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 -z-10 rounded-xl bg-pill shadow-[var(--pill-shadow)]"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
              />
            )}
            <span className={cn(compact && 'max-[420px]:hidden')}>{t.icon}</span>
            <span className="flex flex-col leading-none">
              <span className="text-[13px] font-medium">{t.label}</span>
              {!compact && (
                <span className={cn('mt-1 text-[10.5px]', active ? 'text-pill-fg/60' : 'text-faint')}>{t.question}</span>
              )}
            </span>
            {t.id === 'compare' && scenarioA && (
              <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-sv' : 'bg-sv')} aria-label="Scénario A actif" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
