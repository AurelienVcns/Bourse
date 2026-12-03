import { MotionConfig, motion } from 'framer-motion';
import { useEffect } from 'react';
import { cn } from './lib/math';
import { AnalysisPanel } from './components/analysis/AnalysisPanel';
import { CommandPalette } from './components/command/CommandPalette';
import { ControlPanel } from './components/controls/ControlPanel';
import { HeroStage } from './components/hero/HeroStage';
import { ConeCard, FinalWealthCard, GainsCard, IncomeCard, TippingCard } from './components/kpi/KpiCards';
import { Backdrop } from './components/layout/Backdrop';
import { Methodology } from './components/layout/Methodology';
import { ResultDock } from './components/layout/ResultDock';
import { TopBar } from './components/layout/TopBar';
import { Toaster } from './components/ui/primitives';
import { OnboardingWizard } from './components/onboarding/OnboardingWizard';
import { useLearnNav } from './state/learnNav';
import { useHotkeys } from './hooks/useHotkeys';
import { useTimelapseDriver } from './hooks/useTimelapse';
import { SimulationProvider, useSimulation } from './state/simulation';
import { useAppStore } from './state/store';

function TimelapseDriver() {
  const { params } = useSimulation();
  useTimelapseDriver(params.years);
  return null;
}

function useThemeAttribute() {
  const theme = useAppStore((s) => s.ui.theme);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f2f3f6' : '#0a0b0e');
  }, [theme]);
}

/** First visit: offer the beginner walkthrough once the page has settled. */
function useFirstVisit() {
  useEffect(() => {
    if (useAppStore.getState().ui.onboarded) return;
    const id = window.setTimeout(() => useLearnNav.getState().setWizard(true), 900);
    return () => window.clearTimeout(id);
  }, []);
}

function Lab() {
  useHotkeys();
  useThemeAttribute();
  useFirstVisit();
  const tab = useAppStore((s) => s.ui.activeTab);
  return (
    <>
      <TimelapseDriver />
      <Backdrop />
      <TopBar />
      <main id="top" className="mx-auto max-w-[1680px] px-4 pb-28 pt-3 sm:px-6 xl:pb-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)] 2xl:grid-cols-[380px_minmax(0,1fr)]"
        >
          {/* Settings: a compact, tabbed column that stays in view on desktop. */}
          <div
            id="controls"
            className="order-2 xl:sticky xl:top-[88px] xl:order-none xl:max-h-[calc(100dvh-100px)] xl:self-start xl:overflow-y-auto xl:overscroll-contain xl:rounded-[22px] [scrollbar-width:none]"
          >
            <ControlPanel />
          </div>

          {/* Workspace: one view per question (projection, comparison, goal, detail). */}
          <div id="workspace" className="@container/main order-1 min-w-0 scroll-mt-32 space-y-4 xl:order-none">
            <div className={cn('grid grid-cols-12 gap-4', tab !== 'projection' && 'hidden')}>
              <div className="col-span-12 @4xl/main:col-span-8 @4xl/main:row-span-2">
                <HeroStage />
              </div>
              <FinalWealthCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-4" delay={0.15} />
              <GainsCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-4" delay={0.22} />
              <TippingCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-5" delay={0.29} />
              <IncomeCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-3" delay={0.36} />
              <ConeCard className="col-span-12 @4xl/main:col-span-4" delay={0.43} />
            </div>
            <AnalysisPanel />
          </div>
        </motion.div>
      </main>
      <Methodology />
      <ResultDock />
      <CommandPalette />
      <OnboardingWizard />
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SimulationProvider>
        <Lab />
      </SimulationProvider>
    </MotionConfig>
  );
}
