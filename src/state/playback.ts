import { create } from 'zustand';

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;

interface PlaybackState {
  playing: boolean;
  /** Displayed time in years. `null` = live mode (end of horizon). */
  t: number | null;
  speed: PlaybackSpeed;
  play: (horizon: number) => void;
  pause: () => void;
  toggle: (horizon: number) => void;
  seek: (t: number | null) => void;
  setSpeed: (s: PlaybackSpeed) => void;
  stop: () => void;
}

export const usePlayback = create<PlaybackState>()((set, get) => ({
  playing: false,
  t: null,
  speed: 1,
  play: (horizon) => {
    const { t } = get();
    const restart = t === null || t >= horizon - 1e-3;
    set({ playing: true, t: restart ? 0 : t });
  },
  pause: () => set({ playing: false }),
  toggle: (horizon) => (get().playing ? get().pause() : get().play(horizon)),
  seek: (t) => set({ t }),
  setSpeed: (speed) => set({ speed }),
  stop: () => set({ playing: false, t: null }),
}));

/** Seconds needed to play the whole horizon at speed ×1. */
export function playbackDuration(horizon: number): number {
  return Math.min(16, Math.max(5, horizon * 0.42));
}
