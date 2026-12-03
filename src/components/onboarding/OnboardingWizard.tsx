import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  GraduationCap,
  Home,
  LifeBuoy,
  Palmtree,
  ShieldCheck,
  Sparkles,
  Sunrise,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PARAMS, cloneParams } from '../../lib/finance/defaults';
import { simulate, snapshotAt } from '../../lib/finance/engine';
import { bandAt, probabilityAtLeast, runMonteCarlo } from '../../lib/finance/montecarlo';
import { applyPatch, type ParamsPatch } from '../../lib/finance/presets';
import { requiredContributionForProbability } from '../../lib/finance/solver';
import { CURRENT_YEAR, formatEuro, formatEuroCompact, formatPercent } from '../../lib/format';
import { cn } from '../../lib/math';
import { openLesson, useLearnNav } from '../../state/learnNav';
import { useAppStore } from '../../state/store';
import { toast } from '../../state/toast';
import { NumberField } from '../ui/NumberField';

type Objective = 'safety' | 'project' | 'retirement' | 'freedom' | 'discover';
type Emergency = 'yes' | 'partial' | 'no';
type Risk = 'prudent' | 'balanced' | 'dynamic';

interface Answers {
  objective: Objective;
  years: number;
  target: number;
  emergency: Emergency;
  initial: number;
  monthly: number;
  risk: Risk;
}

const OBJECTIVES: { id: Objective; title: string; text: string; icon: ReactNode; years: number; target: number }[] = [
  { id: 'safety', title: 'Me constituer un matelas', text: 'Avoir de quoi faire face aux imprévus', icon: <LifeBuoy className="h-5 w-5" />, years: 3, target: 10_000 },
  { id: 'project', title: 'Financer un projet', text: 'Apport immobilier, voyage, études…', icon: <Home className="h-5 w-5" />, years: 8, target: 40_000 },
  { id: 'retirement', title: 'Préparer ma retraite', text: 'Compléter mes revenus plus tard', icon: <Sunrise className="h-5 w-5" />, years: 25, target: 300_000 },
  { id: 'freedom', title: 'Devenir plus libre', text: 'Pouvoir travailler moins, ou autrement', icon: <Palmtree className="h-5 w-5" />, years: 20, target: 500_000 },
  { id: 'discover', title: 'Juste découvrir', text: 'Voir ce que ça donnerait, sans objectif', icon: <Sparkles className="h-5 w-5" />, years: 15, target: 50_000 },
];

const RISKS: { id: Risk; answer: string; label: string; text: string; w: { equities: number; bonds: number; savings: number } }[] = [
  {
    id: 'prudent',
    answer: 'Je vends pour arrêter les frais',
    label: 'Prudent',
    text: 'Vous dormez mieux avec peu de variations : priorité à la sécurité.',
    w: { equities: 20, bonds: 30, savings: 50 },
  },
  {
    id: 'balanced',
    answer: 'Je ne touche à rien et j’attends',
    label: 'Équilibré',
    text: 'Vous acceptez des baisses temporaires pour viser plus de rendement.',
    w: { equities: 50, bonds: 20, savings: 30 },
  },
  {
    id: 'dynamic',
    answer: 'J’en profite pour acheter plus',
    label: 'Dynamique',
    text: 'Vous voyez les baisses comme des soldes : priorité à la croissance.',
    w: { equities: 80, bonds: 10, savings: 10 },
  },
];

const HORIZONS = [2, 3, 5, 8, 10, 15, 20, 25, 30];
const MONTHLY = [50, 100, 200, 300, 500, 1000];

/** The risk actually advised: the horizon caps how much risk makes sense. */
function effectiveRisk(a: Answers): { risk: Risk | 'cash'; capped: boolean } {
  if (a.years < 3) return { risk: 'cash', capped: true };
  const order: Risk[] = ['prudent', 'balanced', 'dynamic'];
  const max: Risk = a.years < 5 ? 'prudent' : a.years < 8 ? 'balanced' : 'dynamic';
  const r = order.indexOf(a.risk) > order.indexOf(max) ? max : a.risk;
  return { risk: r, capped: r !== a.risk };
}

function planPatch(a: Answers): ParamsPatch {
  const { risk } = effectiveRisk(a);
  const w = risk === 'cash' ? { equities: 0, bonds: 0, savings: 100 } : RISKS.find((r) => r.id === risk)!.w;
  return {
    initialCapital: a.initial,
    monthlyContribution: a.monthly,
    contributionGrowth: 1,
    years: a.years,
    feeRate: 0.3,
    allocation: { equities: { weight: w.equities }, bonds: { weight: w.bonds }, savings: { weight: w.savings } },
  };
}

function Choice({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'rounded-2xl p-3.5 text-left transition-all',
        active
          ? 'bg-volt/[0.08] shadow-[inset_0_0_0_1.5px_var(--color-volt)]'
          : 'bg-white/[0.02] shadow-[inset_0_0_0_1px_var(--hairline-strong)] hover:bg-white/[0.04]',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'tnum h-10 rounded-xl px-3.5 font-mono text-[13px] transition-colors',
        active ? 'bg-volt text-on-volt' : 'bg-white/[0.03] text-bone-dim shadow-[inset_0_0_0_1px_var(--hairline-strong)] hover:text-bone',
      )}
    >
      {children}
    </button>
  );
}

function StepTitle({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text?: ReactNode }) {
  return (
    <div className="mb-5">
      <p className="eyebrow !text-volt">{eyebrow}</p>
      <h2 className="mt-2 font-serif text-[26px] leading-[1.15] tracking-tight text-bone sm:text-[30px]">{title}</h2>
      {text && <p className="mt-2 text-[14px] leading-relaxed text-mute">{text}</p>}
    </div>
  );
}

function Recap({ a, onMonthly }: { a: Answers; onMonthly: (v: number) => void }) {
  const { risk, capped } = effectiveRisk(a);
  const result = useMemo(() => {
    const p = applyPatch(cloneParams(DEFAULT_PARAMS), planPatch(a));
    const res = simulate(p);
    const snap = snapshotAt(res, p, p.years);
    const mc = runMonteCarlo(p, res, { paths: 400 });
    return {
      snap,
      p10: bandAt(mc.p10, p.years),
      p90: bandAt(mc.p90, p.years),
      prob: a.objective === 'discover' ? null : probabilityAtLeast(mc, a.target),
      needed:
        a.objective === 'discover' || probabilityAtLeast(mc, a.target) >= 0.7
          ? null
          : requiredContributionForProbability(p, a.target, 0.7, 200),
    };
  }, [a]);
  const riskLabel = risk === 'cash' ? '100 % livrets' : RISKS.find((r) => r.id === risk)!.label;
  const w = risk === 'cash' ? { equities: 0, bonds: 0, savings: 100 } : RISKS.find((r) => r.id === risk)!.w;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-volt/[0.07] p-4 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-volt)_22%,transparent)]">
        <p className="text-[12.5px] text-mute">
          Dans {a.years} ans ({CURRENT_YEAR + a.years}), dans le scénario moyen
        </p>
        <p className="tnum mt-1 text-[36px] font-semibold leading-none tracking-[-0.03em] text-bone">{formatEuro(result.snap.net)}</p>
        <p className="tnum mt-2 text-[12.5px] text-mute">
          dont <span className="text-bone">{formatEuroCompact(result.snap.invested)}</span> versés et{' '}
          <span className="text-gold-bright">{formatEuroCompact(result.snap.net - result.snap.invested)}</span> de gains · fourchette réaliste{' '}
          {formatEuroCompact(result.p10)} – {formatEuroCompact(result.p90)}
        </p>
        {result.prob !== null && (
          <p className="mt-3 text-[13px] text-bone">
            Chance d’atteindre {formatEuroCompact(a.target)} :{' '}
            <span className={cn('tnum font-semibold', result.prob >= 0.7 ? 'text-good' : result.prob >= 0.45 ? 'text-gold-bright' : 'text-signal')}>
              {formatPercent(result.prob * 100, 0)}
            </span>
          </p>
        )}
        {result.needed && (
          <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
            {result.needed.kind === 'value' && result.needed.value <= 5_000 ? (
              <>
                Pour 7 chances sur 10, il faudrait environ{' '}
                <span className="tnum font-semibold text-bone">{formatEuro(Math.ceil(result.needed.value / 10) * 10)}/mois</span>{' '}
                <button
                  type="button"
                  className="font-medium text-volt hover:underline"
                  onClick={() => result.needed?.kind === 'value' && onMonthly(Math.ceil(result.needed.value / 10) * 10)}
                >
                  Utiliser ce montant
                </button>{' '}
                — ou allonger la durée, ou revoir l’objectif.
              </>
            ) : (
              <>Objectif très ambitieux pour cette durée : allongez l’horizon ou revoyez le montant visé.</>
            )}
          </p>
        )}
      </div>

      <div className="panel-flat p-4">
        <p className="text-[12.5px] font-medium text-bone">Votre plan de départ : {riskLabel}</p>
        <div className="mt-2.5 flex h-3 overflow-hidden rounded-full">
          {w.equities > 0 && <div className="bg-eq" style={{ width: `${w.equities}%` }} />}
          {w.bonds > 0 && <div className="bg-bd" style={{ width: `${w.bonds}%` }} />}
          {w.savings > 0 && <div className="bg-sv" style={{ width: `${w.savings}%` }} />}
        </div>
        <p className="tnum mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-mute">
          <span>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-eq" />
            Actions (ETF Monde) {w.equities} %
          </span>
          <span>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-bd" />
            Obligations {w.bonds} %
          </span>
          <span>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-sv" />
            Livrets {w.savings} %
          </span>
        </p>
        <ul className="mt-3 space-y-1.5 text-[12.5px] leading-relaxed text-bone-dim">
          <li>• {formatEuro(a.monthly)} par mois, augmentés de 1 % par an, sur {a.years} ans.</li>
          {a.years >= 5 && w.equities > 0 && <li>• La partie ETF peut se loger dans un PEA (fiscalité réduite après 5 ans).</li>}
          {capped && (
            <li className="text-gold-bright">
              • {risk === 'cash' ? 'Moins de 3 ans : la Bourse est trop risquée, on reste sur des livrets.' : 'Votre durée est courte : on a réduit la part d’actions par rapport à votre réponse.'}
            </li>
          )}
          {a.emergency !== 'yes' && (
            <li className="text-gold-bright">• Priorité : compléter votre épargne de précaution sur un livret avant d’investir en Bourse.</li>
          )}
        </ul>
      </div>
      <p className="text-[11px] leading-relaxed text-faint">
        Simulation pédagogique à partir d’hypothèses moyennes, pas un conseil en investissement. Vous pourrez tout ajuster ensuite.
      </p>
    </div>
  );
}

const STEPS = ['welcome', 'objective', 'horizon', 'emergency', 'money', 'risk', 'recap'] as const;

export function OnboardingWizard() {
  const open = useLearnNav((s) => s.wizard);
  const setWizard = useLearnNav((s) => s.setWizard);
  const setUi = useAppStore((s) => s.setUi);
  const applyTry = useAppStore((s) => s.applyTry);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [a, setA] = useState<Answers>({
    objective: 'retirement',
    years: 25,
    target: 300_000,
    emergency: 'yes',
    initial: 1_000,
    monthly: 200,
    risk: 'balanced',
  });
  const dialog = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<Answers>) => setA((x) => ({ ...x, ...patch }));

  const close = () => {
    setWizard(false);
    setUi({ onboarded: true });
  };

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => dialog.current?.focus());
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const go = (d: number) => {
    setDir(d);
    setStep((s) => Math.min(STEPS.length - 1, Math.max(0, s + d)));
  };

  const apply = () => {
    applyTry({
      params: planPatch(a),
      replace: true,
      tab: a.objective === 'discover' ? 'projection' : 'goal',
      goal: a.objective === 'discover' ? undefined : a.target,
      label: 'Mon plan',
    });
    close();
    toast('Votre plan est prêt : explorez-le et ajustez les réglages à gauche.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const id = STEPS[step];
  const objective = OBJECTIVES.find((o) => o.id === a.objective)!;

  let body: ReactNode = null;
  if (id === 'welcome') {
    body = (
      <>
        <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-volt text-on-volt">
          <Compass className="h-6 w-6" />
        </div>
        <StepTitle
          eyebrow="Premiers pas · 2 minutes"
          title={
            <>
              Bienvenue ! Construisons <em className="text-volt">votre</em> plan.
            </>
          }
          text="Pas besoin de rien connaître à la Bourse. Quelques questions simples, et le simulateur vous montre ce que votre épargne pourrait devenir — avec des explications à chaque étape."
        />
        <ul className="space-y-2.5 text-[13.5px] text-bone-dim">
          <li className="flex gap-3">
            <span className="tnum grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.05] font-mono text-[11px] text-bone">1</span>
            Votre objectif et votre horizon
          </li>
          <li className="flex gap-3">
            <span className="tnum grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.05] font-mono text-[11px] text-bone">2</span>
            Ce que vous pouvez mettre de côté
          </li>
          <li className="flex gap-3">
            <span className="tnum grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.05] font-mono text-[11px] text-bone">3</span>
            Votre rapport au risque → un plan de départ concret
          </li>
        </ul>
      </>
    );
  } else if (id === 'objective') {
    body = (
      <>
        <StepTitle eyebrow="Étape 1 / 5 · Objectif" title="Pourquoi voulez-vous investir ?" text="Votre objectif détermine la durée et la prudence de votre plan." />
        <div role="radiogroup" aria-label="Objectif" className="grid gap-2 sm:grid-cols-2">
          {OBJECTIVES.map((o) => (
            <Choice
              key={o.id}
              active={a.objective === o.id}
              onClick={() => set({ objective: o.id, years: o.years, target: o.target })}
              className={o.id === 'discover' ? 'sm:col-span-2' : undefined}
            >
              <span className="flex items-center gap-3">
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', a.objective === o.id ? 'bg-volt text-on-volt' : 'bg-white/[0.05] text-mute')}>
                  {o.icon}
                </span>
                <span>
                  <span className="block text-[14px] font-medium text-bone">{o.title}</span>
                  <span className="block text-[12px] text-faint">{o.text}</span>
                </span>
              </span>
            </Choice>
          ))}
        </div>
      </>
    );
  } else if (id === 'horizon') {
    body = (
      <>
        <StepTitle
          eyebrow="Étape 2 / 5 · Horizon"
          title="Dans combien de temps aurez-vous besoin de cet argent ?"
          text="C’est la question la plus importante : plus l’horizon est long, plus vous pouvez traverser les baisses de la Bourse."
        />
        <div role="radiogroup" aria-label="Horizon" className="flex flex-wrap gap-2">
          {HORIZONS.map((y) => (
            <Pill key={y} active={a.years === y} onClick={() => set({ years: y })}>
              {y} ans
            </Pill>
          ))}
        </div>
        {a.objective !== 'discover' && (
          <div className="mt-6">
            <p className="text-[13px] font-medium text-bone">
              {a.objective === 'retirement' || a.objective === 'freedom' ? 'Capital visé' : 'Montant visé'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <NumberField
                label="Montant visé"
                value={a.target}
                min={1_000}
                max={5_000_000}
                step={1_000}
                suffix="€"
                className="w-[170px]"
                onChange={(v) => set({ target: v })}
              />
              {(a.objective === 'retirement' || a.objective === 'freedom') && (
                <span className="text-[12.5px] text-faint">
                  ≈ {formatEuro((a.target * 0.04) / 12)}/mois de rente avec la règle des 4 %
                </span>
              )}
            </div>
          </div>
        )}
        <p className="mt-5 text-[12.5px] text-faint">
          Exemple pour « {objective.title.toLowerCase()} » : environ {objective.years} ans. Repère : moins de 3 ans → livrets uniquement.
        </p>
      </>
    );
  } else if (id === 'emergency') {
    body = (
      <>
        <StepTitle
          eyebrow="Étape 3 / 5 · Sécurité"
          title="Avez-vous une épargne de précaution ?"
          text="Soit 3 à 6 mois de dépenses disponibles sur un livret, pour les imprévus. Elle évite de devoir vendre vos placements au mauvais moment."
        />
        <div role="radiogroup" aria-label="Épargne de précaution" className="grid gap-2">
          {(
            [
              ['yes', 'Oui, j’ai 3 à 6 mois de dépenses de côté'],
              ['partial', 'En partie, moins de 3 mois'],
              ['no', 'Non, pas encore'],
            ] as const
          ).map(([k, label]) => (
            <Choice key={k} active={a.emergency === k} onClick={() => set({ emergency: k })}>
              <span className="text-[14px] text-bone">{label}</span>
            </Choice>
          ))}
        </div>
        {a.emergency !== 'yes' && (
          <div className="mt-4 flex gap-3 rounded-2xl bg-gold/[0.08] px-4 py-3 text-[13px] leading-relaxed text-bone-dim shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-gold)_25%,transparent)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-bright" />
            <span>
              Bon réflexe : commencez par remplir un Livret A ou un LDDS. Vous pouvez quand même simuler votre plan d’investissement pour la suite.
            </span>
          </div>
        )}
      </>
    );
  } else if (id === 'money') {
    body = (
      <>
        <StepTitle
          eyebrow="Étape 4 / 5 · Montants"
          title="Combien pouvez-vous investir ?"
          text="Uniquement de l’argent dont vous n’aurez pas besoin avant l’échéance. Commencer petit est très bien : la régularité compte plus que le montant."
        />
        <p className="text-[13px] font-medium text-bone">Chaque mois</p>
        <div role="radiogroup" aria-label="Versement mensuel" className="mt-2 flex flex-wrap gap-2">
          {MONTHLY.map((m) => (
            <Pill key={m} active={a.monthly === m} onClick={() => set({ monthly: m })}>
              {m} €
            </Pill>
          ))}
          <NumberField
            label="Versement mensuel"
            value={a.monthly}
            min={0}
            max={5_000}
            step={10}
            suffix="€/m"
            className="w-[130px]"
            onChange={(v) => set({ monthly: v })}
          />
        </div>
        <p className="mt-5 text-[13px] font-medium text-bone">Pour démarrer (somme déjà disponible)</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {[0, 1_000, 5_000, 10_000].map((v) => (
            <Pill key={v} active={a.initial === v} onClick={() => set({ initial: v })}>
              {v === 0 ? '0 €' : formatEuroCompact(v)}
            </Pill>
          ))}
          <NumberField
            label="Capital de départ"
            value={a.initial}
            min={0}
            max={1_000_000}
            step={500}
            suffix="€"
            className="w-[140px]"
            onChange={(v) => set({ initial: v })}
          />
        </div>
      </>
    );
  } else if (id === 'risk') {
    body = (
      <>
        <StepTitle
          eyebrow="Étape 5 / 5 · Risque"
          title="Votre placement perd 30 % en quelques mois. Que faites-vous ?"
          text="Ça arrive en moyenne une fois tous les 7 à 10 ans en Bourse (2008, 2020…). Répondez honnêtement : il n’y a pas de mauvaise réponse."
        />
        <div role="radiogroup" aria-label="Tolérance au risque" className="grid gap-2">
          {RISKS.map((r) => (
            <Choice key={r.id} active={a.risk === r.id} onClick={() => set({ risk: r.id })}>
              <span className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-medium text-bone">{r.answer}</span>
                <span className="shrink-0 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-mute">{r.label}</span>
              </span>
              {a.risk === r.id && <span className="mt-1 block text-[12.5px] text-mute">{r.text}</span>}
            </Choice>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            close();
            openLesson('crashes');
          }}
          className="mt-4 flex items-center gap-2 text-[12.5px] font-medium text-volt hover:underline"
        >
          <TriangleAlert className="h-3.5 w-3.5" /> Voir les krachs de l’histoire
        </button>
      </>
    );
  } else {
    body = (
      <>
        <StepTitle eyebrow="Votre plan" title="Voici ce que votre épargne pourrait devenir" />
        <Recap a={a} onMonthly={(v) => set({ monthly: v })} />
      </>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[var(--stage-scrim-soft)] p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label="Premiers pas"
            tabIndex={-1}
            initial={{ y: 30, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="relative flex max-h-[92dvh] w-full max-w-[620px] flex-col overflow-hidden rounded-t-3xl bg-ink-800 shadow-[var(--popover-shadow),inset_0_0_0_1px_var(--hairline-strong)] outline-none sm:rounded-3xl"
          >
            <div className="flex items-center gap-3 px-5 pt-5 sm:px-7">
              <div className="flex flex-1 gap-1" aria-hidden>
                {STEPS.map((s, i) => (
                  <span key={s} className={cn('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-volt' : 'bg-white/[0.08]')} />
                ))}
              </div>
              <button type="button" onClick={close} className="icon-btn !h-8 !w-8" aria-label="Fermer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.div
                  key={id}
                  initial={{ opacity: 0, x: dir * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: dir * -24 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                >
                  {body}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--hairline)] px-5 py-4 sm:px-7">
              {step === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    useAppStore.getState().setUi({ activeTab: 'learn' });
                  }}
                  className="flex items-center gap-2 text-[13px] text-mute hover:text-bone"
                >
                  <GraduationCap className="h-4 w-4" /> Lire les leçons d’abord
                </button>
              ) : (
                <button type="button" className="btn" onClick={() => go(-1)}>
                  <ArrowLeft className="h-4 w-4" /> Retour
                </button>
              )}
              {id === 'recap' ? (
                <button type="button" className="btn btn-volt" onClick={apply}>
                  Appliquer mon plan <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" className="btn btn-volt" onClick={() => go(1)}>
                  {step === 0 ? 'Commencer' : 'Continuer'} <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
