import { emit } from './bus';
import { getSetting, setSetting } from './db';
import { useSetting } from './hooks';
import type { Id } from './types';

/** What the players' screen (second window, beamer, player devices) shows. The game master changes it, everybody else only reads. */
export interface StageState {
  mode: 'titel' | 'karte' | 'bild' | 'handout' | 'dialog' | 'pause' | 'schwarz';
  mapId?: Id | null;
  /** picture asset */
  assetId?: Id | null;
  /** handout, npc or scene entity */
  entityId?: Id | null;
  title?: string;
  text?: string;
  showInitiative: boolean;
  showDice: boolean;
  /** camera of the player view in cells; null = whole map */
  camera?: { x: number; y: number; zoom: number } | null;
  at: number;
}
export const STAGE_DEFAULT: StageState = { mode: 'titel', showInitiative: true, showDice: true, at: 0 };
export const useStage = () => useSetting<StageState>('stage', STAGE_DEFAULT)[0];
export async function setStage(patch: Partial<StageState>) {
  const next = { ...(await getSetting('stage', STAGE_DEFAULT)), ...patch, at: Date.now() };
  await setSetting('stage', next);
  emit('stage.changed', { mode: next.mode });
}
/** Second window for the beamer. Same data, own route. Must run inside a click. */
export function openPlayerWindow(): Window | null {
  return window.open(`${location.href.split('#')[0]}#/spieler`, 'hfc-spieler', 'popup,width=1280,height=720');
}
