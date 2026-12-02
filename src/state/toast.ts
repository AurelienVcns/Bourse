import { create } from 'zustand';
import { uid } from '../lib/math';

export type ToastTone = 'success' | 'info' | 'error';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastState {
  toasts: Toast[];
  push: (title: string, opts?: { description?: string; tone?: ToastTone; duration?: number }) => void;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (title, opts = {}) => {
    const toast: Toast = { id: uid('toast'), title, description: opts.description, tone: opts.tone ?? 'success' };
    set((s) => ({ toasts: [...s.toasts, toast].slice(-4) }));
    setTimeout(() => get().dismiss(toast.id), opts.duration ?? 3400);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (title: string, opts?: Parameters<ToastState['push']>[1]) =>
  useToasts.getState().push(title, opts);
