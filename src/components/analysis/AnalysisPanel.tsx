import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { CURRENT_YEAR, formatEuro, formatNumber } from '../../lib/format';
import { INTENTS } from '../layout/IntentNav';
import { useSimulation } from '../../state/simulation';
import { useAppStore, type AnalysisTab } from '../../state/store';
import { CompareView } from './CompareView';
import { GoalView } from './GoalView';
import { ProjectionView } from './ProjectionView';
import { TableView } from './TableView';
import { LearnView } from '../learn/LearnView';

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
  learn: (
    <>
      L’école de <em className="text-volt">l’investissement</em>
    </>
  ),
};

export function AnalysisPanel() {
  const tab = useAppStore((s) => s.ui.activeTab);
  const { final, params } = useSimulation();
  const intent = INTENTS.find((i) => i.id === tab) ?? INTENTS[0];
  const multiple = final.invested > 0 ? final.net / final.invested : 1;

  return (
    <section id="analysis" aria-label={intent.label} className="panel scroll-mt-28 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{intent.question}</p>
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
        {tab !== 'projection' && tab !== 'learn' && (
          <p className="tnum flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-faint">
            <span>
              Scénario actuel : <span className="font-mono text-bone">{formatEuro(final.net)}</span> en {CURRENT_YEAR + params.years}
            </span>
            <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] text-bone shadow-[inset_0_0_0_1px_var(--hairline)]">
              ×{formatNumber(multiple, 2)}
            </span>
          </p>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          id={`panel-${tab}`}
          initial={{ opacity: 0, y: 14, filter: 'blur(8px)', scale: 0.995 }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }}
          exit={{ opacity: 0, y: -10, filter: 'blur(8px)', scale: 0.995 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {tab === 'projection' && <ProjectionView />}
          {tab === 'compare' && <CompareView />}
          {tab === 'table' && <TableView />}
          {tab === 'goal' && <GoalView />}
          {tab === 'learn' && <LearnView />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
