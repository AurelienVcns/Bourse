import { FlaskConical } from 'lucide-react';
import { PEA_LOCK_YEARS, EQUITY_BOND_CORRELATION } from '../../lib/finance/defaults';
import { formatNumber } from '../../lib/format';

const ITEMS = [
  {
    t: 'Capitalisation',
    d: 'Mensuelle : chaque classe d’actifs rapporte taux annuel / 12 chaque mois. Annuelle : intérêts simples au prorata temporis, crédités à chaque anniversaire. Les versements sont effectués en début de mois.',
  },
  {
    t: 'Monte Carlo',
    d: `500 trajectoires à rendements log-normaux mensuels (actions et obligations corrélées à ${formatNumber(EQUITY_BOND_CORRELATION, 2)}), calibrés pour que l’espérance égale la projection déterministe. Graine fixe : le cône reste stable quand vous bougez un réglage.`,
  },
  {
    t: 'Fiscalité',
    d: `Calculée à la sortie sur les plus-values latentes des actions et obligations. PEA : prélèvements sociaux après ${PEA_LOCK_YEARS} ans, flat tax avant. CTO : flat tax. Les livrets réglementés sont exonérés.`,
  },
  {
    t: 'Euros constants',
    d: 'Chaque versement est converti en euros d’aujourd’hui à sa date, le patrimoine est déflaté à la date d’observation : les gains affichés sont des gains réels de pouvoir d’achat.',
  },
];

export function Methodology() {
  return (
    <footer className="mx-auto max-w-[1680px] px-4 pb-16 pt-6 sm:px-6">
      <div className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-sm">
            <p className="eyebrow flex items-center gap-2">
              <FlaskConical className="h-3.5 w-3.5" /> Méthodologie
            </p>
            <h2 className="mt-2 font-serif text-[30px] leading-[1.05] text-bone">
              Un moteur <em className="text-volt">transparent</em>, calculé dans votre navigateur.
            </h2>
            <p className="mt-3 text-[12.5px] leading-relaxed text-faint">
              Aucune donnée ne quitte votre appareil. Les résultats sont des projections indicatives fondées sur des hypothèses de rendement
              constantes : ils ne constituent ni une garantie ni un conseil en investissement. Les performances passées ne préjugent pas des
              performances futures.
            </p>
          </div>
          <dl className="grid flex-1 gap-4 sm:grid-cols-2 lg:max-w-[760px]">
            {ITEMS.map((i) => (
              <div key={i.t} className="panel-flat p-4">
                <dt className="text-[13px] font-medium text-bone">{i.t}</dt>
                <dd className="mt-1.5 text-[12px] leading-relaxed text-faint">{i.d}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="hairline-x my-6" />
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-ghost">
          <span className="font-mono tracking-[0.18em]">WEALTH LAB · v1.0</span>
          <span>
            Raccourcis : <span className="kbd">⌘K</span> commandes · <span className="kbd">Espace</span> time-lapse · <span className="kbd">E</span> vue
            éclatée · <span className="kbd">O</span> orbite · <span className="kbd">1</span>–<span className="kbd">5</span> vues · <span className="kbd">T</span> thème
          </span>
        </div>
      </div>
    </footer>
  );
}
