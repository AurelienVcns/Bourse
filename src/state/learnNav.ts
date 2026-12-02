import { create } from 'zustand';
import { useAppStore } from './store';

interface LearnNav {
  /** Lesson currently opened in the "Apprendre" view. */
  lesson: string | null;
  /** Whether the beginner walkthrough is shown. */
  wizard: boolean;
  setLesson: (id: string | null) => void;
  setWizard: (open: boolean) => void;
}

export const useLearnNav = create<LearnNav>((set) => ({
  lesson: null,
  wizard: false,
  setLesson: (lesson) => set({ lesson }),
  setWizard: (wizard) => set({ wizard }),
}));

/** Jumps to a lesson of the "Apprendre" view from anywhere in the app. */
export function openLesson(id: string) {
  useLearnNav.getState().setLesson(id);
  useAppStore.getState().setUi({ activeTab: 'learn' });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
