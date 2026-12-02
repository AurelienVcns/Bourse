import { InfoHint } from '../ui/InfoHint';
import type { HintKey } from '../../content/hints';
import { Banknote, CalendarClock, Landmark, Percent, TrendingDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { LIMITS, PEA_LOCK_YEARS } from '../../lib/finance/defaults';
import type { Compounding, TaxMode, ValueMode } from '../../lib/finance/types';
import { formatEuro, formatPercent } from '../../lib/format';
import { useSimulation } from '../../state/simulation';
import { useAppStore } from '../../state/store';
import { NumberField } from '../ui/NumberField';
import { PrecisionSlider, linearScale } from '../ui/PrecisionSlider';
import { SegmentedControl } from '../ui/SegmentedControl';

const inflationScale = linearScale(0, 6);
const feeScale = linearScale(0, LIMITS.feeRate.max);

function Block({ icon, title, children, aside, hint }: { icon: ReactNode; title: string; children: ReactNode; aside?: ReactNode; hint?: HintKey }) {
  return (
    <div className="panel-flat space-y-3 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-bone">
          <span className="text-mute">{icon}</span>
          {title}
          {hint && <InfoHint id={hint} />}
        </p>
        {aside}
      </div>
      {children}
    </div>
  );
}

const TAX_COPY: Record<TaxMode, string> = {
  gross: 'Valeurs brutes, avant toute imposition à la sortie.',
  pea: `PEA : exonération d’impôt sur le revenu après ${PEA_LOCK_YEARS} ans, seuls les prélèvements sociaux s’appliquent aux gains. Avant ${PEA_LOCK_YEARS} ans : flat tax.`,
  cto: 'Compte-titres : prélèvement forfaitaire unique (flat tax) sur les plus-values à la sortie.',
};

export function AdvancedSettings() {
  const params = useAppStore((s) => s.params);
  const setParam = useAppStore((s) => s.setParam);
  const { final, noFees } = useSimulation();
  const feeCost = Math.max(0, (noFees[noFees.length - 1] ?? 0) - final.net);
  const feeShare = noFees[noFees.length - 1] > 0 ? (feeCost / noFees[noFees.length - 1]) * 100 : 0;

  return (
    <div className="space-y-2.5 pt-3">
      <Block
        icon={<TrendingDown className="h-3.5 w-3.5" />}
        title="Inflation" hint="inflation"
        aside={
          <NumberField
            size="sm"
            className="w-[78px]"
            label="Inflation annuelle"
            value={params.inflation}
            min={LIMITS.inflation.min}
            max={LIMITS.inflation.max}
            step={0.1}
            decimals={1}
            suffix="%"
            onChange={(v) => setParam('inflation', v)}
          />
        }
      >
        <PrecisionSlider
          label="Inflation annuelle"
          value={params.inflation}
          onChange={(v) => setParam('inflation', v)}
          min={0}
          max={6}
          step={0.1}
          scale={inflationScale}
          minor={30}
          magnets={[1, 2, 3]}
          formatValue={(v) => `${formatPercent(v)} / an`}
          accent="var(--color-signal)"
        />
        <SegmentedControl<ValueMode>
          id="value-mode"
          label="Unité d’affichage"
          stretch
          size="sm"
          value={params.valueMode}
          onChange={(v) => setParam('valueMode', v)}
          options={[
            { value: 'nominal', label: 'Euros courants' },
            { value: 'real', label: 'Euros constants' },
          ]}
        />
        <p className="text-[11.5px] leading-relaxed text-faint">
          {params.valueMode === 'real'
            ? 'Montants exprimés en pouvoir d’achat d’aujourd’hui : chaque versement est déflaté à sa date.'
            : 'Montants nominaux, tels qu’ils apparaîtront sur vos relevés futurs.'}
        </p>
      </Block>

      <Block icon={<Landmark className="h-3.5 w-3.5" />} title="Fiscalité à la sortie" hint="tax">
        <SegmentedControl<TaxMode>
          id="tax-mode"
          label="Régime fiscal"
          stretch
          size="sm"
          value={params.taxMode}
          onChange={(v) => setParam('taxMode', v)}
          options={[
            { value: 'gross', label: 'Brut' },
            { value: 'pea', label: 'PEA' },
            { value: 'cto', label: 'CTO · Flat tax' },
          ]}
        />
        <p className="text-[11.5px] leading-relaxed text-faint">{TAX_COPY[params.taxMode]}</p>
        {params.taxMode !== 'gross' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-2 text-[11.5px] text-faint">
              Prél. sociaux
              <NumberField
                size="sm"
                className="w-[78px]"
                label="Prélèvements sociaux"
                value={params.socialTaxRate}
                min={LIMITS.taxRate.min}
                max={LIMITS.taxRate.max}
                step={0.1}
                decimals={1}
                suffix="%"
                onChange={(v) => setParam('socialTaxRate', v)}
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-[11.5px] text-faint">
              Flat tax
              <NumberField
                size="sm"
                className="w-[78px]"
                label="Flat tax"
                value={params.flatTaxRate}
                min={LIMITS.taxRate.min}
                max={LIMITS.taxRate.max}
                step={0.1}
                decimals={1}
                suffix="%"
                onChange={(v) => setParam('flatTaxRate', v)}
              />
            </label>
          </div>
        )}
        <p className="text-[11px] text-ghost">Les intérêts des livrets réglementés restent exonérés.</p>
      </Block>

      <Block
        icon={<Percent className="h-3.5 w-3.5" />}
        title="Frais annuels" hint="fees"
        aside={
          <NumberField
            size="sm"
            className="w-[86px]"
            label="Frais annuels"
            value={params.feeRate}
            min={LIMITS.feeRate.min}
            max={LIMITS.feeRate.max}
            step={0.05}
            decimals={2}
            suffix="%"
            onChange={(v) => setParam('feeRate', v)}
          />
        }
      >
        <PrecisionSlider
          label="Frais annuels de gestion"
          value={params.feeRate}
          onChange={(v) => setParam('feeRate', v)}
          min={0}
          max={LIMITS.feeRate.max}
          step={0.05}
          scale={feeScale}
          minor={60}
          ticks={[0.2, 1, 1.8, 3]}
          magnets={[0.2, 0.5, 1, 1.8]}
          formatTick={(v) => (v === 0.2 ? 'ETF 0,2 %' : v === 1.8 ? 'Pilotée' : `${formatPercent(v, v % 1 === 0 ? 0 : 1)}`)}
          formatValue={(v) => `${formatPercent(v, 2)} / an`}
          accent="var(--color-signal)"
        />
        <div className="flex items-center justify-between rounded-lg bg-signal/[0.07] px-2.5 py-2 text-[11.5px] shadow-[inset_0_0_0_1px_rgb(232_96_91/0.18)]">
          <span className="text-mute">Coût des frais sur {params.years} ans</span>
          <span className="tnum font-medium text-bone">
            −{formatEuro(feeCost)} <span className="text-faint">({formatPercent(feeShare)})</span>
          </span>
        </div>
        <p className="text-[11px] text-ghost">Appliqués aux actions et obligations — les livrets réglementés sont sans frais.</p>
      </Block>

      <div className="grid grid-cols-1 gap-2.5">
        <Block icon={<CalendarClock className="h-3.5 w-3.5" />} title="Capitalisation" hint="compounding">
          <SegmentedControl<Compounding>
            id="compounding"
            label="Fréquence de capitalisation"
            stretch
            size="sm"
            value={params.compounding}
            onChange={(v) => setParam('compounding', v)}
            options={[
              { value: 'monthly', label: 'Mensuelle' },
              { value: 'annual', label: 'Annuelle' },
            ]}
          />
          <p className="text-[11.5px] leading-relaxed text-faint">
            {params.compounding === 'monthly'
              ? 'Intérêts crédités chaque mois au taux annuel / 12 — effet boule de neige maximal.'
              : 'Intérêts calculés au prorata et crédités une fois par an, comme un livret.'}
          </p>
        </Block>
        <Block
          icon={<Banknote className="h-3.5 w-3.5" />}
          title="Taux de retrait (rente)"
          hint="income"
          aside={
            <NumberField
              size="sm"
              className="w-[78px]"
              label="Taux de retrait"
              value={params.withdrawalRate}
              min={LIMITS.withdrawalRate.min}
              max={LIMITS.withdrawalRate.max}
              step={0.25}
              decimals={2}
              suffix="%"
              onChange={(v) => setParam('withdrawalRate', v)}
            />
          }
        >
          <p className="text-[11.5px] leading-relaxed text-faint">
            Règle des 4 % : part du capital retirable chaque année avec une forte probabilité de ne pas l’épuiser sur 30 ans.
          </p>
        </Block>
      </div>
    </div>
  );
}
