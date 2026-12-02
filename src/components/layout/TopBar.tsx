import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownToLine, ArrowUpFromLine, Bookmark, Check, CloudOff, Command, Loader2, Moon, Plus, Sun, Trash2, Compass
} from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { exportJson, importJson } from '../../lib/io';
import { formatEuroCompact } from '../../lib/format';
import { useLearnNav } from '../../state/learnNav';
import { cn } from '../../lib/math';
import { finalSnapshot } from '../../lib/finance/engine';
import { saveChannel, useAppStore } from '../../state/store';
import { toast } from '../../state/toast';
import { useCommandPalette } from '../command/CommandPalette';
import { Tip } from '../ui/primitives';
import { IntentNav } from './IntentNav';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="wl-top" x1="0" x2="1">
          <stop offset="0" stopColor="#f4ffd6" />
          <stop offset="1" stopColor="#c8f05a" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#0c0e12" stroke="var(--hairline-strong)" />
      <rect x="7" y="20" width="18" height="4" rx="1.5" fill="#37acd9" />
      <rect x="9" y="14.5" width="14" height="4" rx="1.5" fill="#7453cc" />
      <rect x="11" y="9" width="10" height="4" rx="1.5" fill="url(#wl-top)" />
      <circle cx="16" cy="6" r="1.1" fill="#f3b54a" />
    </svg>
  );
}

function useNow(interval = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}

function SaveIndicator() {
  const status = useSyncExternalStore(saveChannel.subscribe, saveChannel.get, saveChannel.get);
  const now = useNow();
  const ago = Math.max(0, Math.round((now - status.at) / 1000));
  const label =
    status.status === 'pending'
      ? 'Enregistrement…'
      : status.status === 'error'
        ? 'Stockage indisponible'
        : status.status === 'saved'
          ? ago < 5
            ? 'Enregistré'
            : ago < 60
              ? `Enregistré · ${ago} s`
              : `Enregistré · ${Math.round(ago / 60)} min`
          : 'Sauvegarde locale active';
  return (
    <Tip label="Sauvegarde automatique dans ce navigateur (localStorage)">
      <span className="hidden items-center gap-2 rounded-full bg-white/[0.03] px-2.5 py-1 text-[11.5px] text-faint shadow-[inset_0_0_0_1px_var(--hairline)] 2xl:inline-flex">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status.status}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            className="grid h-3.5 w-3.5 place-items-center"
          >
            {status.status === 'pending' ? (
              <Loader2 className="h-3 w-3 animate-spin text-volt" />
            ) : status.status === 'error' ? (
              <CloudOff className="h-3 w-3 text-signal" />
            ) : (
              <Check className="h-3 w-3 text-volt" />
            )}
          </motion.span>
        </AnimatePresence>
        <span className="tnum">{label}</span>
      </span>
    </Tip>
  );
}

function ProfilesMenu() {
  const profiles = useAppStore((s) => s.profiles);
  const saveProfile = useAppStore((s) => s.saveProfile);
  const loadProfile = useAppStore((s) => s.loadProfile);
  const deleteProfile = useAppStore((s) => s.deleteProfile);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const save = () => {
    const p = saveProfile(name);
    setName('');
    toast('Profil enregistré', { description: p.name });
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" className="btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <Bookmark className="h-4 w-4" />
        <span className="hidden sm:inline">Profils</span>
        {profiles.length > 0 && (
          <span className="tnum grid h-[18px] min-w-[18px] place-items-center rounded-full bg-volt px-1 font-mono text-[10px] font-semibold text-on-volt">
            {profiles.length}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Profils enregistrés"
            initial={{ opacity: 0, y: -8, scale: 0.97, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -6, scale: 0.98, filter: 'blur(4px)' }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[340px] origin-top-right overflow-hidden rounded-2xl bg-ink-800/95 shadow-[0_30px_80px_-10px_rgb(0_0_0/0.85),inset_0_0_0_1px_var(--hairline-strong)] backdrop-blur-2xl"
          >
            <div className="border-b border-white/[0.07] p-3">
              <p className="eyebrow mb-2">Enregistrer la simulation</p>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="Nom du profil (ex. PEA 2030)"
                  className="field min-w-0 flex-1 font-sans"
                  aria-label="Nom du profil"
                />
                <button type="submit" className="btn btn-volt !px-3" aria-label="Enregistrer le profil">
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>
            <div className="scroll-area max-h-[320px] p-1.5">
              {profiles.length === 0 ? (
                <p className="px-3 py-6 text-center text-[12.5px] text-faint">
                  Aucun profil pour l’instant. Vos simulations enregistrées apparaîtront ici.
                </p>
              ) : (
                profiles.map((p) => (
                  <div key={p.id} className="group flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-white/[0.04]">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        loadProfile(p.id);
                        setOpen(false);
                        toast('Profil chargé', { description: p.name, tone: 'info' });
                      }}
                    >
                      <span className="block truncate text-[13px] text-bone">{p.name}</span>
                      <span className="tnum block text-[11px] text-faint">
                        {formatEuroCompact(finalSnapshot(p.params).net)} à {p.params.years} ans ·{' '}
                        {new Date(p.savedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Supprimer ${p.name}`}
                      onClick={() => deleteProfile(p.id)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-faint opacity-0 transition-opacity hover:bg-signal/15 hover:text-signal group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopBar() {
  const openPalette = useCommandPalette((s) => s.setOpen);
  const [scrolled, setScrolled] = useState(false);
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300',
        scrolled ? 'bg-ink-950/75 shadow-[0_1px_0_var(--hairline)] backdrop-blur-xl' : 'bg-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-3 px-4 sm:px-6 xl:h-[72px]">
        <a href="#top" className="flex min-w-0 items-center gap-2.5 sm:gap-3" aria-label="WEALTH LAB — accueil">
          <LogoMark className="h-8 w-8" />
          <span className="flex items-baseline gap-1.5">
            <span className="text-[14px] font-semibold tracking-[0.22em] text-bone">WEALTH</span>
            <span className="font-serif text-[20px] italic leading-none text-volt">Lab</span>
          </span>
        </a>
        <IntentNav compact pillId="intent-lg" className="hidden lg:flex xl:hidden" />
        <IntentNav pillId="intent-xl" className="hidden xl:flex" />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <SaveIndicator />
          <button
            type="button"
            onClick={() => openPalette(true)}
            className="btn group max-sm:!w-[34px] max-sm:!px-0 sm:!pr-2 text-mute"
            aria-label="Ouvrir la palette de commandes"
          >
            <Command className="h-4 w-4" />
            <span className="hidden text-[12.5px] text-faint group-hover:text-bone 2xl:inline">Commandes & scénarios</span>
            <span className="hidden items-center gap-0.5 sm:flex">
              <span className="kbd">{isMac ? '⌘' : 'Ctrl'}</span>
              <span className="kbd">K</span>
            </span>
          </button>
          <Tip label="Premiers pas : définir mon plan" align="end">
            <button
              type="button"
              className="btn max-xl:!w-[34px] max-xl:!px-0 text-volt"
              aria-label="Premiers pas : définir mon plan"
              onClick={() => useLearnNav.getState().setWizard(true)}
            >
              <Compass className="h-4 w-4" />
              <span className="hidden text-[12.5px] xl:inline">Premiers pas</span>
            </button>
          </Tip>
          <ThemeToggle />
          <ProfilesMenu />
          <Tip label="Exporter (JSON)" align="end">
            <button type="button" className="icon-btn" aria-label="Exporter la simulation en JSON" onClick={exportJson}>
              <ArrowDownToLine className="h-4 w-4" />
            </button>
          </Tip>
          <Tip label="Importer (JSON)" align="end">
            <button type="button" className="icon-btn" aria-label="Importer une simulation JSON" onClick={importJson}>
              <ArrowUpFromLine className="h-4 w-4" />
            </button>
          </Tip>
        </div>
      </div>
      <div className="mx-auto max-w-[1680px] px-4 pb-2.5 sm:px-6 lg:hidden">
        <IntentNav compact pillId="intent-sm" className="w-full [&>button]:flex-1 [&>button]:justify-center" />
      </div>
    </header>
  );
}

function ThemeToggle() {
  const theme = useAppStore((s) => s.ui.theme);
  const setUi = useAppStore((s) => s.setUi);
  const light = theme === 'light';
  return (
    <Tip label={light ? 'Thème sombre' : 'Thème clair'} kbd="T">
      <button
        type="button"
        className="icon-btn overflow-hidden"
        aria-label={light ? 'Passer en thème sombre' : 'Passer en thème clair'}
        onClick={() => setUi({ theme: light ? 'dark' : 'light' })}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ y: 14, opacity: 0, rotate: -40 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: -14, opacity: 0, rotate: 40 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="grid place-items-center"
          >
            {light ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </motion.span>
        </AnimatePresence>
      </button>
    </Tip>
  );
}

