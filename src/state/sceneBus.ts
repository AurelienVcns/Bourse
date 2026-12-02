import { create } from 'zustand';

export type CameraCommand = 'zoomIn' | 'zoomOut' | 'reset';

interface SceneBus {
  command: { type: CameraCommand; nonce: number } | null;
  send: (type: CameraCommand) => void;
}

/** Tiny event bus so DOM controls can drive the WebGL camera rig. */
export const useSceneBus = create<SceneBus>()((set) => ({
  command: null,
  send: (type) => set({ command: { type, nonce: Math.random() } }),
}));
