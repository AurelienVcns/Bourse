import { AnimatePresence, motion } from 'framer-motion';
import {
  Moon,
  Sun,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bookmark,
  Camera,
  Clock,
  CornerDownLeft,
  Euro,
  Flame,
  GitCompareArrows,
  Layers,
  LineChart,
  Orbit,
  Percent,
  Play,
  RotateCcw,
  Scale,
  Search,
  Shield,
  Sparkles,
  Sprout,
  Table2,
  Target,
  TrendingUp,
  Waves,
  BookOpen,
  Compass,
  GraduationCap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { PRESETS, type PresetIcon } from '../../lib/finance/presets';
import { exportJson, importJson } from '../../lib/io';
import { cn } from '../../lib/math';
import { usePlayback } from '../../state/playback';
import { useAppStore, type AnalysisTab } from '../../state/store';
import { openLesson, useLearnNav } from '../../state/learnNav';
import { ALL_LESSONS } from '../../content/lessons';
import { toast } from '../../state/toast';

interface PaletteState {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
}

export const useCommandPalette = create<PaletteState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((s) => ({ open: !s.open })),
}));

interface Command {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  kbd?: string;
  keywords?: string;
  run: () => void;
}

const PRESET_ICONS: Record<PresetIcon, ReactNode> = {
  sprout: <Sprout className="h-4 w-4" />,
  trending: <TrendingUp className="h-4 w-4" />,
  scale: <Scale className="h-4 w-4" />,
  percent: <Percent className="h-4 w-4" />,
  clock: <Clock className="h-4 w-4" />,
  target: <Target className="h-4 w-4" />,
  shield: <Shield className="h-4 w-4" />,
  flame: <Flame className="h-4 w-4" />,
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

function score(cmd: Command, query: string): number {
  if (!query) return 1;
  const hay = normalize(`${cmd.title} ${cmd.subtitle ?? ''} ${cmd.keywords ?? ''} ${cmd.group}`);
  const title = normalize(cmd.title);
  let s = 0;
  for (const token of normalize(query).split(/\s+/).filter(Boolean)) {
    const i = hay.indexOf(token);
    if (i === -1) return 0;
    s += title.startsWith(token) ? 4 : title.includes(token) ? 2 : 1;
  }
  return s;
}

function scrollToAnalysis() {
  requestAnimationFrame(() => document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

export function CommandPalette() {
  const open = useCommandPalette((s) => s.open);
  const setOpen = useCommandPalette((s) => s.setOpen);
  const profiles = useAppStore((s) => s.profiles);
  const ui = useAppStore((s) => s.ui);
  const valueMode = useAppStore((s) => s.params.valueMode);
  const years = useAppStore((s) => s.params.years);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const st = useAppStore.getState;
    const goTab = (tab: AnalysisTab) => {
      st().setUi({ activeTab: tab });
      scrollToAnalysis();
    };
    const list: Command[] = [
      ...PRESETS.map<Command>((p) => ({
        id: `preset-${p.id}`,
        group: 'Scénarios prêts à l’emploi',
        title: p.title,
        subtitle: p.subtitle,
        icon: PRESET_ICONS[p.icon],
        keywords: 'preset modele exemple',
        run: () => {
          st().applyPreset(p);
          toast(p.title, { description: p.comparison ? 'Scénarios A et B chargés dans le comparateur.' : 'Préréglage appliqué.', tone: 'info' });
          if (p.tab && p.tab !== 'projection') scrollToAnalysis();
        },
      })),
      {
        id: 'timelapse',
        group: 'Actions',
        title: 'Lancer le time-lapse',
        subtitle: `Simulation animée année par année sur ${years} ans`,
        icon: <Play className="h-4 w-4" />,
        kbd: 'Espace',
        keywords: 'play cinematique animation lecture',
        run: () => {
          usePlayback.getState().seek(0);
          usePlayback.getState().play(years);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      },
      {
        id: 'freeze',
        group: 'Actions',
        title: 'Figer le scénario A',
        subtitle: 'Photographier les réglages actuels pour les comparer',
        icon: <Camera className="h-4 w-4" />,
        keywords: 'comparer snapshot',
        run: () => {
          st().freezeScenarioA();
          st().setUi({ activeTab: 'compare' });
          toast('Scénario A figé', { description: 'Vos prochains réglages forment le scénario B.' });
          scrollToAnalysis();
        },
      },
      {
        id: 'save-profile',
        group: 'Actions',
        title: 'Sauvegarder comme profil',
        subtitle: 'Conserver cette simulation dans vos profils locaux',
        icon: <Bookmark className="h-4 w-4" />,
        keywords: 'enregistrer profil sauvegarde',
        run: () => {
          const p = st().saveProfile('');
          toast('Profil enregistré', { description: p.name });
        },
      },
      {
        id: 'export',
        group: 'Actions',
        title: 'Exporter en JSON',
        subtitle: 'Paramètres, scénarios, profils et préférences',
        icon: <ArrowDownToLine className="h-4 w-4" />,
        keywords: 'telecharger sauvegarde backup',
        run: exportJson,
      },
      {
        id: 'import',
        group: 'Actions',
        title: 'Importer un fichier JSON',
        subtitle: 'Restaurer une simulation exportée',
        icon: <ArrowUpFromLine className="h-4 w-4" />,
        keywords: 'charger restaurer upload',
        run: importJson,
      },
      {
        id: 'reset',
        group: 'Actions',
        title: 'Réinitialiser la simulation',
        subtitle: 'Revenir aux paramètres par défaut',
        icon: <RotateCcw className="h-4 w-4" />,
        keywords: 'reset defaut effacer',
        run: () => {
          st().resetParams();
          toast('Simulation réinitialisée', { tone: 'info' });
        },
      },
      {
        id: 'theme',
        group: 'Affichage',
        title: ui.theme === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair',
        icon: ui.theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />,
        kbd: 'T',
        keywords: 'mode clair sombre dark light couleur apparence',
        run: () => st().setUi({ theme: st().ui.theme === 'light' ? 'dark' : 'light' }),
      },
      {
        id: 'explode',
        group: 'Affichage',
        title: ui.exploded ? 'Rassembler les strates' : 'Vue éclatée des strates',
        icon: <Layers className="h-4 w-4" />,
        kbd: 'E',
        keywords: '3d exploser separer',
        run: () => st().setUi({ exploded: !st().ui.exploded }),
      },
      {
        id: 'orbit',
        group: 'Affichage',
        title: ui.autoOrbit ? 'Arrêter l’orbite automatique' : 'Activer l’orbite automatique',
        icon: <Orbit className="h-4 w-4" />,
        kbd: 'O',
        keywords: '3d rotation camera',
        run: () => st().setUi({ autoOrbit: !st().ui.autoOrbit }),
      },
      {
        id: 'value-mode',
        group: 'Affichage',
        title: valueMode === 'real' ? 'Afficher en euros courants' : 'Afficher en euros constants',
        subtitle: 'Neutraliser (ou non) l’inflation',
        icon: <Euro className="h-4 w-4" />,
        keywords: 'inflation reel nominal pouvoir achat',
        run: () => st().setParam('valueMode', st().params.valueMode === 'real' ? 'nominal' : 'real'),
      },
      {
        id: 'cone',
        group: 'Affichage',
        title: ui.layers.cone ? 'Masquer le cône Monte Carlo' : 'Afficher le cône Monte Carlo',
        icon: <Waves className="h-4 w-4" />,
        keywords: 'probabilites percentile volatilite',
        run: () => st().toggleLayer('cone'),
      },
      { id: 'tab-projection', group: 'Navigation', title: 'Projection — combien j’aurai ?', icon: <LineChart className="h-4 w-4" />, kbd: '1', run: () => goTab('projection') },
      { id: 'tab-compare', group: 'Navigation', title: 'Comparer — quel scénario choisir ?', icon: <GitCompareArrows className="h-4 w-4" />, kbd: '2', run: () => goTab('compare') },
      { id: 'tab-table', group: 'Navigation', title: 'Détail — année par année', icon: <Table2 className="h-4 w-4" />, kbd: '4', run: () => goTab('table') },
      { id: 'tab-goal', group: 'Navigation', title: 'Objectif — combien épargner ?', icon: <Target className="h-4 w-4" />, kbd: '3', run: () => goTab('goal') },
      { id: 'tab-learn', group: 'Navigation', title: 'Apprendre — leçons et glossaire', icon: <GraduationCap className="h-4 w-4" />, kbd: '5', run: () => { useLearnNav.getState().setLesson(null); goTab('learn'); } },
      { id: 'wizard', group: 'Navigation', title: 'Premiers pas — définir mon plan (débutant)', icon: <Compass className="h-4 w-4" />, run: () => useLearnNav.getState().setWizard(true) },
      ...ALL_LESSONS.map((l) => ({ id: `lesson-${l.id}`, group: 'Leçons', title: l.title, subtitle: l.summary, icon: <BookOpen className="h-4 w-4" />, run: () => openLesson(l.id) })),
      ...profiles.map<Command>((p) => ({
        id: `profile-${p.id}`,
        group: 'Mes profils',
        title: p.name,
        subtitle: `Enregistré le ${new Date(p.savedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`,
        icon: <Sparkles className="h-4 w-4" />,
        keywords: 'profil charger',
        run: () => {
          st().loadProfile(p.id);
          toast('Profil chargé', { description: p.name, tone: 'info' });
        },
      })),
    ];
    return list;
  }, [profiles, ui.exploded, ui.autoOrbit, ui.layers.cone, valueMode, years]);

  const results = useMemo(() => {
    return commands
      .map((c, i) => ({ c, s: score(c, query), i }))
      .filter((x) => x.s > 0)
      .sort((a, b) => (query ? b.s - a.s || a.i - b.i : a.i - b.i))
      .map((x) => x.c);
  }, [commands, query]);

  const groups = useMemo(() => {
    const map = new Map<string, Command[]>();
    for (const c of results) {
      if (!map.has(c.group)) map.set(c.group, []);
      map.get(c.group)!.push(c);
    }
    return [...map.entries()];
  }, [results]);
  const flat = groups.flatMap(([, cs]) => cs);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const runAt = (i: number) => {
    const cmd = flat[i];
    if (!cmd) return;
    setOpen(false);
    setTimeout(cmd.run, 60);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-md" onClick={() => setOpen(false)} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Palette de commandes"
            initial={{ opacity: 0, y: -16, scale: 0.97, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, scale: 0.98, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative w-full max-w-[640px] overflow-hidden rounded-[22px] bg-ink-800/95 shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur-2xl"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => (flat.length ? (a + 1) % flat.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runAt(active);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(false);
              }
            }}
          >
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-5">
              <Search className="h-4 w-4 shrink-0 text-faint" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un scénario, une action…"
                aria-label="Rechercher une commande"
                aria-activedescendant={flat[active] ? `cmd-${flat[active].id}` : undefined}
                className="h-14 w-full bg-transparent text-[15px] text-bone placeholder:text-faint focus:outline-none"
              />
              <span className="kbd">esc</span>
            </div>
            <div ref={listRef} className="scroll-area max-h-[52vh] p-2" role="listbox">
              {flat.length === 0 && <p className="px-4 py-10 text-center text-[13px] text-faint">Aucun résultat pour « {query} »</p>}
              {groups.map(([group, cmds]) => (
                <div key={group} className="mb-1">
                  <p className="eyebrow px-3 pb-1.5 pt-3">{group}</p>
                  {cmds.map((c) => {
                    const idx = flat.indexOf(c);
                    const isActive = idx === active;
                    return (
                      <button
                        key={c.id}
                        id={`cmd-${c.id}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-index={idx}
                        onMouseMove={() => setActive(idx)}
                        onClick={() => runAt(idx)}
                        className="relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                      >
                        {isActive && (
                          <motion.span
                            layoutId="cmd-active"
                            className="absolute inset-0 rounded-xl bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--hairline-strong)]"
                            transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                          />
                        )}
                        <span
                          className={cn(
                            'relative grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors',
                            isActive ? 'bg-volt text-on-volt' : 'bg-white/[0.05] text-mute',
                          )}
                        >
                          {c.icon}
                        </span>
                        <span className="relative min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] text-bone">{c.title}</span>
                          {c.subtitle && <span className="block truncate text-[12px] text-faint">{c.subtitle}</span>}
                        </span>
                        {c.kbd && <span className="kbd relative">{c.kbd}</span>}
                        {isActive && <CornerDownLeft className="relative h-3.5 w-3.5 text-faint" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-2.5 text-[11px] text-faint">
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="kbd">↑</span>
                  <span className="kbd">↓</span> naviguer
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="kbd">↵</span> exécuter
                </span>
              </span>
              <span className="font-mono tracking-wider">WEALTH LAB</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
