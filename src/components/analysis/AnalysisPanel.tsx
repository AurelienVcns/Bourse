import { AnimatePresence, motion } from 'framer-motion';
import { GitCompareArrows, LineChart, Table2, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/math';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type AnalysisTab } from '../../state/store';
import { CompareView } from './CompareView';
import { GoalView } from './GoalView';
import { ProjectionView } from './ProjectionView';
import { TableView } from './TableView';

const TABS: { id: AnalysisTab; label: string; icon: ReactNode; kbd: string }[] = [
  { id: 'projection', label: 'Projection', icon: <LineChart className="h-4 w-4" />, kbd: '1' },
  { id: 'compare', label: 'Comparateur', icon: <GitCompareArrows className="h-4 w-4" />, kbd: '2' },
  { id: 'table', label: 'Tableau', icon: <Table2 className="h-4 w-4" />, kbd: '3' },
  { id: 'goal', label: 'Objectif', icon: <Target className="h-4 w-4" />, kbd: '4' },
];

const TITLES: Record<AnalysisTab, ReactNode> = {
  projection: (
    <>
      Courbe <em className="text-gold-bright">boule de neige</em>
    </>
  ),
  compare: (
    <>
      Scénario A <em className="text-sv">versus</em> B
    </>
  ),
  table: (
    <>
      Projection <em className="text-volt">année par année</em>
    </>
  ),
  goal: (
    <>
      Calcul <em className="text-volt">inversé</em>
    </>
  ),
};

export function AnalysisPanel() {
  const tab = useAppStore((s) => s.ui.activeTab);
  const setUi = useAppStore((s) => s.setUi);
  const { scenarioA } = useSimulation();

  return (
    <section id="analysis" aria-label="Analyse" className="panel scroll-mt-24 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Analyse</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={tab}
              initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mt-1.5 font-serif text-[30px] leading-none tracking-tight text-bone sm:text-[34px]"
            >
              {TITLES[tab]}
            </motion.h2>
          </AnimatePresence>
        </div>
        <div
          role="tablist"
          aria-label="Vues d’analyse"
          className="relative flex max-w-full overflow-x-auto rounded-2xl bg-black/30 p-1 shadow-[inset_0_0_0_1px_var(--hairline)]"
        >
          {TABS.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                onClick={() => setUi({ activeTab: t.id })}
                className={cn(
                  'relative z-0 flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium transition-colors',
                  active ? 'text-ink-950' : 'text-mute hover:text-bone',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="analysis-tab"
                    className="absolute inset-0 -z-10 rounded-xl bg-bone shadow-[0_4px_18px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.7)]"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                  />
                )}
                {t.icon}
                <span>{t.label}</span>
                {t.id === 'compare' && scenarioA && (
                  <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-ink-950' : 'bg-sv')} aria-label="Scénario A actif" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          id={`panel-${tab}`}
          role="tabpanel"
          initial={{ opacity: 0, y: 14, filter: 'blur(8px)', scale: 0.995 }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }}
          exit={{ opacity: 0, y: -10, filter: 'blur(8px)', scale: 0.995 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {tab === 'projection' && <ProjectionView />}
          {tab === 'compare' && <CompareView />}
          {tab === 'table' && <TableView />}
          {tab === 'goal' && <GoalView />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
