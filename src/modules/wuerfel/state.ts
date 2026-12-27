import { create } from 'zustand';
import { emit, on } from '@/core/bus';
import { nanoid } from 'nanoid';
import { roll, type RollOptions, type RollResult } from '@/core/dice';
import type { Openness, RollEvent, RollMode } from './types';

/** Small and without three.js: the dice button is there from the first second. */
interface DiceState {
  tray: boolean;
  /** rolls on show. Several at once = group roll. */
  shown: RollEvent[] | null;
  shownAt: number;
  /** the big table of the module: while it is open, dice roll there and stay */
  table: HTMLElement | null;
}
export const useDice = create<DiceState>(() => ({ tray: false, shown: null, shownAt: 0, table: null }));
export const openTray = (tray: boolean) => useDice.setState({ tray });
export const dismissRoll = () => useDice.setState({ shown: null });

/** Rolls of one moment belong together (group roll, attack with damage). */
let batch: RollEvent[] = [], timer: ReturnType<typeof setTimeout> | undefined, listening = false;
export function listen() {
  if (listening) return;
  listening = true;
  on('dice.rolled', (p) => {
    batch.push(p);
    clearTimeout(timer);
    timer = setTimeout(() => { useDice.setState({ shown: batch, shownAt: Date.now() }); batch = []; }, 25);
  });
}

export interface LastRoll { expr: string; options: RollOptions }
let last: LastRoll | null = null;
export const lastRoll = () => last;
const openness = (o?: Openness): Pick<RollOptions, 'secret' | 'blind'> => (o === 'geheim' ? { secret: true } : o === 'blind' ? { blind: true } : {});
export function quickRoll(expr: string, o: RollOptions & { openness?: Openness; mode?: RollMode } = {}): RollResult {
  const { openness: open, ...rest } = o;
  const options = { ...rest, ...(open ? openness(open) : {}) };
  last = { expr, options: { ...options, manual: undefined } };
  return roll(expr, options);
}
export const repeatLast = () => { if (last) roll(last.expr, last.options); };
/** Rolls that were computed elsewhere (mass roll): one entry in the log, all dice on the table. */
export const announce = (p: Omit<RollEvent, 'id'>) => emit('dice.rolled', { ...p, id: nanoid(8) });
