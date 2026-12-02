import { useEffect } from 'react';
import { playbackDuration, usePlayback } from '../state/playback';

/**
 * Drives the time-lapse: advances the playhead with requestAnimationFrame while playing,
 * then hands the stage back to live mode shortly after reaching the horizon.
 */
export function useTimelapseDriver(horizon: number) {
  const playing = usePlayback((s) => s.playing);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { t, speed, playing: still } = usePlayback.getState();
      if (!still) return;
      const next = (t ?? 0) + (dt * speed * horizon) / playbackDuration(horizon);
      if (next >= horizon) {
        usePlayback.setState({ t: horizon, playing: false });
        return;
      }
      usePlayback.setState({ t: next });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, horizon]);

  // Leave the end frame on screen for a beat, then return to live mode.
  const t = usePlayback((s) => s.t);
  useEffect(() => {
    if (playing || t === null || t < horizon - 1e-6) return;
    const id = setTimeout(() => {
      const s = usePlayback.getState();
      if (!s.playing && s.t !== null && s.t >= horizon - 1e-6) usePlayback.setState({ t: null });
    }, 1600);
    return () => clearTimeout(id);
  }, [playing, t, horizon]);

  // Horizon changed under the playhead: clamp it.
  useEffect(() => {
    const s = usePlayback.getState();
    if (s.t !== null && s.t > horizon) usePlayback.setState({ t: horizon });
  }, [horizon]);
}
