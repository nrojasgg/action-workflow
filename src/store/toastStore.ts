import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error' | 'loading';

export interface ToastMessage {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastState {
  toasts: ToastMessage[];
  showToast: (message: string, kind?: ToastKind, durationMs?: number) => string;
  updateToast: (id: string, message: string, kind: ToastKind, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleDismiss(id: string, durationMs: number, dismiss: (id: string) => void) {
  const existing = timers.get(id);
  if (existing) clearTimeout(existing);
  if (durationMs > 0) {
    const t = setTimeout(() => {
      timers.delete(id);
      dismiss(id);
    }, durationMs);
    timers.set(id, t);
  }
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  showToast: (message, kind = 'info', durationMs = kind === 'loading' ? 0 : 4000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, kind }],
    }));
    scheduleDismiss(id, durationMs, get().dismissToast);
    return id;
  },

  updateToast: (id, message, kind, durationMs = kind === 'loading' ? 0 : 4000) => {
    set((state) => ({
      toasts: state.toasts.some((t) => t.id === id)
        ? state.toasts.map((t) => (t.id === id ? { ...t, message, kind } : t))
        : [...state.toasts.slice(-3), { id, message, kind }],
    }));
    scheduleDismiss(id, durationMs, get().dismissToast);
  },

  dismissToast: (id) => {
    const existing = timers.get(id);
    if (existing) {
      clearTimeout(existing);
      timers.delete(id);
    }
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
