import { create } from 'zustand';
import { setBusCampaign } from './bus';
import type { Id } from './types';

export interface Toast { id: number; text: string; tone?: 'gut' | 'warnung' | 'gefahr'; action?: { label: string; run: () => void } }
interface AppState {
  campaignId: Id | null;
  setCampaign: (id: Id | null) => void;
  /** entity shown in the quick-look drawer */
  peekId: Id | null;
  peek: (id: Id | null) => void;
  searchOpen: boolean;
  setSearch: (open: boolean) => void;
  toasts: Toast[];
  toast: (text: string, opts?: Omit<Toast, 'id' | 'text'>) => void;
  dismiss: (id: number) => void;
}
const read = () => { try { return localStorage.getItem('hfc-campaign'); } catch { return null; } };
let n = 0;

export const useApp = create<AppState>((set, get) => ({
  campaignId: read(),
  setCampaign: (id) => {
    try { id ? localStorage.setItem('hfc-campaign', id) : localStorage.removeItem('hfc-campaign'); } catch { /* storage blocked */ }
    setBusCampaign(id);
    set({ campaignId: id });
  },
  peekId: null,
  peek: (id) => set({ peekId: id }),
  searchOpen: false,
  setSearch: (open) => set({ searchOpen: open }),
  toasts: [],
  toast: (text, opts) => {
    const id = ++n;
    set({ toasts: [...get().toasts.slice(-3), { id, text, ...opts }] });
    setTimeout(() => get().dismiss(id), opts?.action ? 9000 : 4200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
setBusCampaign(read());

/** Outside of React. */
export const campaignId = () => useApp.getState().campaignId;
export const toast: AppState['toast'] = (text, opts) => useApp.getState().toast(text, opts);
export const peekEntity = (id: Id) => useApp.getState().peek(id);
