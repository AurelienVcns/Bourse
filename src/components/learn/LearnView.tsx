import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Compass,
  FlaskConical,
  GraduationCap,
  Info,
  Lightbulb,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { GLOSSARY } from '../../content/glossary';
import { ALL_LESSONS, LESSON_BY_ID, MODULES, MODULE_OF, type Lesson, type LessonBlock } from '../../content/lessons';
import { cn } from '../../lib/math';
import { useLearnNav } from '../../state/learnNav';
import { useAppStore } from '../../state/store';
import { toast } from '../../state/toast';

const MODULE_ACCENT: Record<string, string> = {
  basics: 'var(--color-volt)',
  products: 'var(--color-sv)',
  etf: 'var(--color-eq)',
  risk: 'var(--color-gold-bright)',
  envelopes: 'var(--color-bd)',
  method: 'var(--color-good)',
};

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/* ── Lesson blocks ──────────────────────────────────────────────────────────── */

function Block({ block }: { block: LessonBlock }) {
  switch (block.kind) {
    case 'p':
      return <p className="text-[14.5px] leading-[1.7] text-bone-dim">{block.text}</p>;
    case 'list':
      return (
        <ul className="space-y-2">
          {block.items.map((it, i) => (
            <li key={i} className="flex gap-3 text-[14px] leading-relaxed text-bone-dim">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-volt" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      );
    case 'callout': {
      const Icon = block.tone === 'warn' ? TriangleAlert : block.tone === 'tip' ? Lightbulb : Info;
      const color = block.tone === 'warn' ? 'var(--color-gold-bright)' : block.tone === 'tip' ? 'var(--color-volt)' : 'var(--color-sv)';
      return (
        <div
          className="flex gap-3 rounded-2xl px-4 py-3.5"
          style={{
            background: `color-mix(in oklab, ${color} 8%, transparent)`,
            boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 22%, transparent)`,
          }}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} />
          <div className="text-[13.5px] leading-relaxed text-bone-dim">
            {block.title && <p className="mb-0.5 font-semibold text-bone">{block.title}</p>}
            {block.text}
          </div>
        </div>
      );
    }
    case 'figures':
      return (
        <div className="grid gap-2 sm:grid-cols-3">
          {block.items.map((f) => (
            <div key={f.label} className="panel-flat px-4 py-3">
              <p className="tnum text-[22px] font-light tracking-tight text-bone">{f.value}</p>
              <p className="mt-1 text-[12px] leading-snug text-faint">{f.label}</p>
            </div>
          ))}
        </div>
      );
    case 'compare':
      return (
        <div className="overflow-x-auto rounded-2xl shadow-[inset_0_0_0_1px_var(--hairline-strong)]">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-white/[0.03] text-[11.5px] text-faint">
                <th className="px-4 py-2.5 font-medium">
                  <span className="sr-only">Critère</span>
                </th>
                <th className="px-4 py-2.5 font-medium">{block.a}</th>
                <th className="px-4 py-2.5 font-medium">{block.b}</th>
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r) => (
                <tr key={r.label} className="border-t border-[var(--hairline)]">
                  <td className="px-4 py-2.5 text-bone">{r.label}</td>
                  <td className="tnum px-4 py-2.5 font-mono text-[12.5px] text-bone-dim">{r.a}</td>
                  <td className="tnum px-4 py-2.5 font-mono text-[12.5px] text-bone-dim">{r.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/* ── Lesson reader ──────────────────────────────────────────────────────────── */

function LessonReader({ lesson }: { lesson: Lesson }) {
  const setLesson = useLearnNav((s) => s.setLesson);
  const learned = useAppStore((s) => s.ui.learned);
  const toggleLearned = useAppStore((s) => s.toggleLearned);
  const applyTry = useAppStore((s) => s.applyTry);
  const mod = MODULE_OF[lesson.id];
  const idx = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const next = ALL_LESSONS[idx + 1];
  const prev = ALL_LESSONS[idx - 1];
  const done = learned.includes(lesson.id);
  const accent = MODULE_ACCENT[mod.id];

  const go = (id: string | null) => {
    setLesson(id);
    document.getElementById('analysis')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <article className="mx-auto max-w-[720px]">
      <button type="button" onClick={() => go(null)} className="flex items-center gap-2 rounded-lg py-1 text-[13px] text-mute hover:text-bone">
        <ArrowLeft className="h-4 w-4" /> Tous les modules
      </button>

      <p className="mt-4 flex flex-wrap items-center gap-2 text-[12px] text-faint">
        <span
          className="rounded-full px-2.5 py-1 font-medium"
          style={{ color: accent, background: `color-mix(in oklab, ${accent} 10%, transparent)` }}
        >
          {mod.title}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {lesson.minutes} min de lecture
        </span>
        {done && (
          <span className="flex items-center gap-1 text-good">
            <Check className="h-3.5 w-3.5" /> Lue
          </span>
        )}
      </p>
      <h3 className="mt-3 font-serif text-[30px] leading-[1.1] tracking-tight text-bone sm:text-[38px]">{lesson.title}</h3>
      <p className="mt-3 text-[16px] leading-relaxed text-mute">{lesson.summary}</p>

      <div className="mt-7 space-y-5">
        {lesson.blocks.map((b, i) => (
          <Block key={i} block={b} />
        ))}
      </div>

      <div className="mt-8 rounded-2xl bg-volt/[0.07] p-5 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-volt)_25%,transparent)]">
        <p className="eyebrow !text-volt">À retenir</p>
        <p className="mt-2 text-[15px] font-medium leading-relaxed text-bone">{lesson.takeaway}</p>
        {lesson.try && (
          <button
            type="button"
            className="btn btn-volt mt-4 max-w-full"
            onClick={() => {
              const t = lesson.try!;
              applyTry({ params: t.params, tab: t.tab ?? 'projection', goal: t.goal, compareA: t.compareA, label: t.label });
              toggleLearned(lesson.id, true);
              toast(`Simulation mise à jour : ${t.label}`);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <FlaskConical className="h-4 w-4 shrink-0" /> <span className="truncate">Essayer : {lesson.try.label}</span>
          </button>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-5">
        <button type="button" className={cn('btn', done && '!text-good')} onClick={() => toggleLearned(lesson.id)}>
          <Check className="h-4 w-4" /> {done ? 'Marquée comme lue' : 'Marquer comme lue'}
        </button>
        <div className="flex min-w-0 gap-2">
          {prev && (
            <button type="button" className="icon-btn" aria-label={`Leçon précédente : ${prev.title}`} onClick={() => go(prev.id)}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          {next && (
            <button
              type="button"
              className="btn min-w-0"
              onClick={() => {
                toggleLearned(lesson.id, true);
                go(next.id);
              }}
            >
              <span className="max-w-[220px] truncate">Suivante : {next.title}</span> <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/* ── Glossary ───────────────────────────────────────────────────────────────── */

function Glossary() {
  const [q, setQ] = useState('');
  const setLesson = useLearnNav((s) => s.setLesson);
  const items = useMemo(() => {
    const n = normalize(q.trim());
    if (!n) return GLOSSARY;
    return GLOSSARY.filter((g) => normalize(g.term).includes(n) || normalize(g.definition).includes(n));
  }, [q]);

  return (
    <section aria-labelledby="glossary-title" className="panel-flat flex min-h-0 flex-col self-start p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 id="glossary-title" className="flex items-center gap-2 text-[14px] font-semibold text-bone">
          <BookOpen className="h-4 w-4 text-mute" /> Glossaire
        </h3>
        <span className="tnum font-mono text-[11px] text-faint">{GLOSSARY.length} termes</span>
      </div>
      <label className="field mt-3 flex h-10 items-center gap-2 px-3">
        <Search className="h-4 w-4 shrink-0 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ETF, PEA, volatilité…"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-bone outline-none placeholder:text-ghost"
          aria-label="Rechercher dans le glossaire"
        />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Effacer la recherche" className="text-faint hover:text-bone">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>
      <dl className="mt-3 max-h-[560px] space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {items.map((g) => (
          <div key={g.term} className="rounded-xl px-2.5 py-2 hover:bg-white/[0.03]">
            <dt className="text-[13px] font-semibold text-bone">{g.term}</dt>
            <dd className="mt-0.5 text-[12.5px] leading-relaxed text-mute">
              {g.definition}{' '}
              {g.lesson && LESSON_BY_ID[g.lesson] && (
                <button
                  type="button"
                  onClick={() => {
                    setLesson(g.lesson!);
                    document.getElementById('analysis')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="whitespace-nowrap font-medium text-volt hover:underline"
                >
                  Leçon →
                </button>
              )}
            </dd>
          </div>
        ))}
        {items.length === 0 && <p className="px-2.5 py-6 text-center text-[12.5px] text-faint">Aucun terme ne correspond.</p>}
      </dl>
    </section>
  );
}

/* ── Overview ───────────────────────────────────────────────────────────────── */

function Overview() {
  const setLesson = useLearnNav((s) => s.setLesson);
  const setWizard = useLearnNav((s) => s.setWizard);
  const learned = useAppStore((s) => s.ui.learned);
  const total = ALL_LESSONS.length;
  const count = ALL_LESSONS.filter((l) => learned.includes(l.id)).length;
  const nextLesson = ALL_LESSONS.find((l) => !learned.includes(l.id));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 @3xl/main:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl bg-volt/[0.07] p-5 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-volt)_22%,transparent)]">
          <p className="eyebrow !text-volt">Jamais investi ?</p>
          <p className="mt-2 max-w-[460px] text-[15px] leading-relaxed text-bone">
            Répondez à quelques questions simples : on vous propose un plan de départ adapté à votre objectif et à votre tolérance au risque, puis on
            l’affiche dans le simulateur.
          </p>
          <button type="button" className="btn btn-volt mt-4" onClick={() => setWizard(true)}>
            <Compass className="h-4 w-4" /> Lancer « Premiers pas »
          </button>
        </div>
        <div className="panel-flat flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-bone">
              <GraduationCap className="h-4 w-4 text-mute" /> Votre progression
            </p>
            <span className="tnum font-mono text-[12px] text-bone">
              {count}/{total} leçons
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.07]">
            <motion.div className="h-full rounded-full bg-volt" initial={false} animate={{ width: `${(count / total) * 100}%` }} />
          </div>
          {nextLesson ? (
            <button type="button" onClick={() => setLesson(nextLesson.id)} className="group mt-4 text-left">
              <span className="text-[11.5px] text-faint">{count === 0 ? 'Commencer par' : 'Continuer avec'}</span>
              <span className="mt-0.5 flex items-center gap-2 text-[14px] font-medium text-bone group-hover:text-volt">
                {nextLesson.title} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ) : (
            <p className="mt-4 text-[13px] text-good">Bravo, vous avez tout lu ! Le glossaire reste là pour réviser.</p>
          )}
        </div>
      </div>

      <div className="grid gap-5 @4xl/main:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid content-start gap-3 @2xl/main:grid-cols-2">
          {MODULES.map((m, mi) => {
            const accent = MODULE_ACCENT[m.id];
            const done = m.lessons.filter((l) => learned.includes(l.id)).length;
            return (
              <section key={m.id} className="panel-flat p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-wide" style={{ color: accent }}>
                      MODULE {String(mi + 1).padStart(2, '0')} · {m.level.toUpperCase()}
                    </p>
                    <h3 className="mt-1 text-[16px] font-semibold text-bone">{m.title}</h3>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-faint">{m.subtitle}</p>
                  </div>
                  <span
                    className="tnum shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px]"
                    style={{ color: accent, background: `color-mix(in oklab, ${accent} 10%, transparent)` }}
                  >
                    {done}/{m.lessons.length}
                  </span>
                </div>
                <ol className="mt-3 space-y-0.5">
                  {m.lessons.map((l) => {
                    const read = learned.includes(l.id);
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          onClick={() => setLesson(l.id)}
                          className="group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/[0.04]"
                        >
                          <span
                            className={cn(
                              'grid h-5 w-5 shrink-0 place-items-center rounded-full',
                              read ? 'bg-good text-white' : 'shadow-[inset_0_0_0_1.5px_var(--hairline-strong)]',
                            )}
                          >
                            {read && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[13px] text-bone-dim group-hover:text-bone">{l.title}</span>
                          <span className="tnum shrink-0 font-mono text-[10.5px] text-ghost">{l.minutes} min</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
        <Glossary />
      </div>

      <p className="text-[11.5px] leading-relaxed text-faint">
        Contenu pédagogique général, qui ne constitue pas un conseil en investissement personnalisé. Les règles fiscales et les taux évoluent :
        vérifiez-les sur service-public.fr. Les performances passées ne préjugent pas des performances futures.
      </p>
    </div>
  );
}

export function LearnView() {
  const lessonId = useLearnNav((s) => s.lesson);
  const lesson = lessonId ? LESSON_BY_ID[lessonId] : undefined;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={lesson?.id ?? 'overview'}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.25 }}
      >
        {lesson ? <LessonReader lesson={lesson} /> : <Overview />}
      </motion.div>
    </AnimatePresence>
  );
}
