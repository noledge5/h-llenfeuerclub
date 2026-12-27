import type { BusEvents } from '@/core/bus';

export type RollMode = 'normal' | 'vorteil' | 'nachteil';
/** offen: everybody sees it. blind: players see only that a roll happened. geheim: players see nothing. */
export type Openness = 'offen' | 'blind' | 'geheim';
export interface DicePresetData { formula: string; color: string; mode?: RollMode; openness?: Openness; order?: number }
declare module '@/core/types' { interface DataMap { dicepreset: DicePresetData } }

export type RollEvent = BusEvents['dice.rolled'];
