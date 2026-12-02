import { InfoHint } from '../ui/InfoHint';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, PieChart, PiggyBank, Plus, RotateCcw, Settings2, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { contributionForMonth } from '../../lib/finance/engine';
import { LIMITS } from '../../lib/finance/defaults';
import { CURRENT_YEAR, formatEuro, formatEuroCompact, formatNumber, formatPercent } from '../../lib/format';
import { clamp, cn } from '../../lib/math';
import { useAppStore } from '../../state/store';
import { toast } from '../../state/toast';
import { NumberField } from '../ui/NumberField';
import { PrecisionSlider, linearScale, powerScale } from '../ui/PrecisionSlider';
import { SectionLabel } from '../ui/primitives';
import { SegmentedControl } from '../ui/SegmentedControl';
import type { ControlsTab } from '../../state/store';
import { AdvancedSettings } from './AdvancedSettings';
import { AllocationControl } from './AllocationControl';

const capitalScale = powerScale(LIMITS.initialCapital.min, LIMITS.initialCapital.max, 2.2);
const monthlyScale = powerScale(LIMITS.monthlyContribution.min, LIMITS.monthlyContribution.max, 1.7);
const yearsScale = linearScale(LIMITS.years.min, LIMITS.years.max);
const growthScale = linearScale(0, LIMITS.contributionGrowth.max);

const capitalStep = (v: number) => (v < 2_000 ? 50 : v < 20_000 ? 100 : v < 100_000 ? 500 : 1_000);
const monthlyStep = (v: number) => (v < 500 ? 10 : v < 2_000 ? 25 : 50);

function QuickButton({ onClick, children, label }: { onClick: () => void; children: ReactNode; label: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-label={label}
      className="chip tnum !h-[24px] !px-2 font-mono !text-[11px]"
    >
      {children}
    </motion.button>
  );
}

function Section({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('space-y-3', className)}>{children}</section>;
}

const TAB_HINTS: Record<ControlsTab, string> = {
  savings: 'Ce que vous placez : capital de départ, effort mensuel et durée.',
  allocation: 'Où va l’argent : actions, obligations et livrets, avec leurs rendements.',
  advanced: 'Ce qui grignote le résultat : inflation, fiscalité, frais et règle de retrait.',
};

export function ControlPanel() {
  const params = useAppStore((s) => s.params);
  const setParam = useAppStore((s) => s.setParam);
  const reset = useAppStore((s) => s.resetParams);
  const tab = useAppStore((s) => s.ui.controlsTab);
  const setUi = useAppStore((s) => s.setUi);

  const lastMonthly = contributionForMonth(params, params.years * 12);
  const bumpCapital = (d: number) =>
    setParam('initialCapital', clamp(params.initialCapital + d, LIMITS.initialCapital.min, LIMITS.initialCapital.max));
  const bumpMonthly = (d: number) =>
    setParam(
      'monthlyContribution',
      clamp(params.monthlyContribution + d, LIMITS.monthlyContribution.min, LIMITS.monthlyContribution.max),
    );

  return (
    <aside aria-label="Paramètres de simulation" className="panel flex flex-col">
      <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <SlidersHorizontal className="h-3 w-3" /> Paramètres
          </p>
          <h2 className="mt-1.5 font-serif text-[26px] leading-none tracking-tight text-bone">
            Votre <em className="text-volt">situation</em>
          </h2>
        </div>
        <button
          type="button"
          className="btn !h-[30px] !px-2.5 !text-[12px]"
          onClick={() => {
            reset();
            toast('Simulation réinitialisée', { tone: 'info' });
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Réinitialiser
        </button>
      </header>

      <div className="px-5 pb-4">
        <SegmentedControl<ControlsTab>
          id="controls-tab"
          label="Groupe de paramètres"
          stretch
          value={tab}
          onChange={(t) => setUi({ controlsTab: t })}
          options={[
            { value: 'savings', label: 'Épargne', icon: <PiggyBank className="h-3.5 w-3.5" /> },
            { value: 'allocation', label: 'Allocation', icon: <PieChart className="h-3.5 w-3.5" /> },
            { value: 'advanced', label: 'Avancé', icon: <Settings2 className="h-3.5 w-3.5" /> },
          ]}
        />
        <p className="mt-2.5 text-[11.5px] leading-relaxed text-faint">{TAB_HINTS[tab]}</p>
      </div>
      <div className="hairline-x" />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6 px-5 py-5"
        >
          {tab === 'savings' && (
            <>
        {/* 01 — Initial capital */}
        <Section>
          <SectionLabel
            index="01"
            right={
              <NumberField
                className="w-[132px]"
                label="Capital initial"
                value={params.initialCapital}
                min={LIMITS.initialCapital.min}
                max={LIMITS.initialCapital.max}
                step={100}
                suffix="€"
                onChange={(v) => setParam('initialCapital', v)}
              />
            }
          >
            Capital initial
          </SectionLabel>
          <PrecisionSlider
            label="Capital initial"
            value={params.initialCapital}
            onChange={(v) => setParam('initialCapital', v)}
            min={LIMITS.initialCapital.min}
            max={LIMITS.initialCapital.max}
            step={capitalStep}
            scale={capitalScale}
            ticks={[0, 10_000, 50_000, 100_000, 250_000]}
            magnets={[1_000, 5_000, 10_000, 25_000, 50_000, 100_000, 150_000, 200_000]}
            formatTick={formatEuroCompact}
            formatValue={formatEuro}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <QuickButton label="Retirer 1 000 €" onClick={() => bumpCapital(-1_000)}>
              <Minus className="h-3 w-3" />1 000
            </QuickButton>
            <QuickButton label="Ajouter 500 €" onClick={() => bumpCapital(500)}>
              <Plus className="h-3 w-3" />
              500 €
            </QuickButton>
            <QuickButton label="Ajouter 1 000 €" onClick={() => bumpCapital(1_000)}>
              <Plus className="h-3 w-3" />1 000 €
            </QuickButton>
            <QuickButton label="Ajouter 10 000 €" onClick={() => bumpCapital(10_000)}>
              <Plus className="h-3 w-3" />
              10 k€
            </QuickButton>
          </div>
        </Section>

        {/* 02 — Monthly contribution */}
        <Section>
          <SectionLabel
            index="02"
            right={
              <NumberField
                className="w-[132px]"
                label="Versement mensuel"
                value={params.monthlyContribution}
                min={LIMITS.monthlyContribution.min}
                max={LIMITS.monthlyContribution.max}
                step={10}
                suffix="€/m"
                onChange={(v) => setParam('monthlyContribution', v)}
              />
            }
          >
            Versement mensuel
          </SectionLabel>
          <PrecisionSlider
            label="Versement mensuel programmé"
            value={params.monthlyContribution}
            onChange={(v) => setParam('monthlyContribution', v)}
            min={LIMITS.monthlyContribution.min}
            max={LIMITS.monthlyContribution.max}
            step={monthlyStep}
            scale={monthlyScale}
            ticks={[0, 250, 1_000, 2_500, 5_000]}
            magnets={[50, 100, 150, 200, 300, 500, 750, 1_000, 1_500, 2_000, 3_000]}
            formatTick={formatEuroCompact}
            formatValue={(v) => `${formatEuro(v)}/mois`}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <QuickButton label="Retirer 50 € par mois" onClick={() => bumpMonthly(-50)}>
              <Minus className="h-3 w-3" />
              50
            </QuickButton>
            <QuickButton label="Ajouter 50 € par mois" onClick={() => bumpMonthly(50)}>
              <Plus className="h-3 w-3" />
              50 €
            </QuickButton>
            <QuickButton label="Ajouter 100 € par mois" onClick={() => bumpMonthly(100)}>
              <Plus className="h-3 w-3" />
              100 €
            </QuickButton>
            <QuickButton label="Ajouter 500 € par mois" onClick={() => bumpMonthly(500)}>
              <Plus className="h-3 w-3" />
              500 €
            </QuickButton>
          </div>

          <div className="panel-flat space-y-2 px-3 pb-2 pt-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-bone">Augmentation annuelle <InfoHint id="contributionGrowth" /></p>
                <p className="text-[11.5px] text-faint">Suit l’évolution de vos revenus</p>
              </div>
              <NumberField
                size="sm"
                className="w-[80px]"
                label="Augmentation annuelle du versement"
                value={params.contributionGrowth}
                min={LIMITS.contributionGrowth.min}
                max={LIMITS.contributionGrowth.max}
                step={0.5}
                decimals={1}
                suffix="%"
                onChange={(v) => setParam('contributionGrowth', v)}
              />
            </div>
            <PrecisionSlider
              label="Augmentation annuelle du versement"
              value={params.contributionGrowth}
              onChange={(v) => setParam('contributionGrowth', v)}
              min={0}
              max={LIMITS.contributionGrowth.max}
              step={0.1}
              scale={growthScale}
              minor={40}
              magnets={[1, 2, 3, 5]}
              formatValue={(v) => `+${formatPercent(v)} / an`}
              accent="var(--color-gold-bright)"
            />
            {params.monthlyContribution > 0 && (
              <p className="tnum pb-1 text-[11.5px] text-faint">
                Année {params.years} :{' '}
                <span className="text-bone-dim">{formatEuro(lastMonthly)}/mois</span> · effort annuel initial{' '}
                <span className="text-bone-dim">{formatEuro(params.monthlyContribution * 12)}</span>
              </p>
            )}
          </div>
        </Section>

        {/* 03 — Horizon */}
        <Section>
          <SectionLabel
            index="03"
            right={
              <NumberField
                className="w-[96px]"
                label="Horizon de placement"
                value={params.years}
                min={LIMITS.years.min}
                max={LIMITS.years.max}
                suffix="ans"
                onChange={(v) => setParam('years', Math.round(v))}
              />
            }
          >
            Horizon
          </SectionLabel>
          <PrecisionSlider
            label="Horizon de placement"
            value={params.years}
            onChange={(v) => setParam('years', Math.round(v))}
            min={LIMITS.years.min}
            max={LIMITS.years.max}
            step={1}
            scale={yearsScale}
            minor={39}
            ticks={[1, 5, 10, 15, 20, 30, 40]}
            magnets={[5, 10, 15, 20, 30]}
            formatTick={(v) => `${v}`}
            formatValue={(v) => `${formatNumber(v)} an${v > 1 ? 's' : ''} · ${CURRENT_YEAR + v}`}
          />
          <p className="text-[11.5px] text-faint">
            Échéance <span className="tnum text-bone-dim">{CURRENT_YEAR + params.years}</span> ·{' '}
            {params.years * 12} versements programmés
          </p>
        </Section>

            </>
          )}

          {tab === 'allocation' && (
            <Section>
              <SectionLabel index="Σ" hint="allocation" right={<span className="eyebrow">= 100 %</span>}>
                Répartition du portefeuille
              </SectionLabel>
              <AllocationControl />
            </Section>
          )}

          {tab === 'advanced' && <AdvancedSettings />}
        </motion.div>
      </AnimatePresence>
    </aside>
  );
}
