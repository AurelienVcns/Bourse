import { MotionConfig, motion } from 'framer-motion';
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
import { useHotkeys } from './hooks/useHotkeys';
import { useTimelapseDriver } from './hooks/useTimelapse';
import { SimulationProvider, useSimulation } from './state/simulation';

function TimelapseDriver() {
  const { params } = useSimulation();
  useTimelapseDriver(params.years);
  return null;
}

function Lab() {
  useHotkeys();
  return (
    <>
      <TimelapseDriver />
      <Backdrop />
      <TopBar />
      <main id="top" className="mx-auto max-w-[1680px] px-4 pb-28 pt-2 sm:px-6 xl:pb-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="grid gap-4 xl:grid-cols-[372px_minmax(0,1fr)] 2xl:grid-cols-[392px_minmax(0,1fr)]"
        >
          {/* Below xl the 3D stage and KPIs lead, then the controls, then the analysis. */}
          <div id="controls" className="order-2 xl:sticky xl:top-[76px] xl:order-none xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:max-h-[calc(100dvh-88px)] xl:self-start xl:overflow-y-auto xl:overscroll-contain xl:rounded-[22px] [scrollbar-width:none]">
            <ControlPanel />
          </div>

          <div className="@container/main order-1 min-w-0 xl:order-none xl:col-start-2 xl:row-start-1">
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-12 @4xl/main:col-span-8 @4xl/main:row-span-2">
                <HeroStage />
              </div>
              <FinalWealthCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-4" delay={0.15} />
              <GainsCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-4" delay={0.22} />
              <TippingCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-5" delay={0.29} />
              <IncomeCard className="col-span-12 @xl/main:col-span-6 @4xl/main:col-span-3" delay={0.36} />
              <ConeCard className="col-span-12 @4xl/main:col-span-4" delay={0.43} />
            </div>
          </div>

          <div className="order-3 min-w-0 xl:order-none xl:col-start-2 xl:row-start-2">
            <AnalysisPanel />
          </div>
        </motion.div>
      </main>
      <Methodology />
      <ResultDock />
      <CommandPalette />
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
