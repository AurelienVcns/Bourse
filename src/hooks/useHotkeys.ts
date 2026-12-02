import { useEffect } from 'react';
import { useCommandPalette } from '../components/command/CommandPalette';
import { usePlayback } from '../state/playback';
import { useAppStore, type AnalysisTab } from '../state/store';

const TAB_KEYS: Record<string, AnalysisTab> = { '1': 'projection', '2': 'compare', '3': 'goal', '4': 'table', '5': 'learn' };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function isInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('button, a, [role="slider"], [role="tab"], [role="radio"], [role="switch"], [role="option"]'));
}

/** Global keyboard shortcuts: ⌘/Ctrl+K, Space (time-lapse), E, O, 1–4. */
export function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useCommandPalette.getState().toggle();
        return;
      }
      if (useCommandPalette.getState().open) return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;

      const app = useAppStore.getState();
      if (e.key === ' ' && !isInteractive(e.target)) {
        e.preventDefault();
        usePlayback.getState().toggle(app.params.years);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'e') app.setUi({ exploded: !app.ui.exploded });
      else if (k === 'o') app.setUi({ autoOrbit: !app.ui.autoOrbit });
      else if (k === 't') app.setUi({ theme: app.ui.theme === 'light' ? 'dark' : 'light' });
      else if (TAB_KEYS[e.key]) app.setUi({ activeTab: TAB_KEYS[e.key] });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
