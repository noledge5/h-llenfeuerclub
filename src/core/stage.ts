import { emit } from './bus';
import { getSetting, setSetting } from './db';
import { useSetting } from './hooks';
import type { Entity, Id, WeatherKind } from './types';
import { forPlayers, handoutForPlayers, type PublicCombat, type PublicGame, type PublicPuzzle, type PublicRoll, type PublicShip, type PublicShop, type PublicStronghold, type PublicWorld } from './visibility';

/** What the players' screen (second window, beamer, player devices) shows. The game master changes it, everybody else only reads. */
export interface StageState {
  mode: 'titel' | 'karte' | 'bild' | 'handout' | 'dialog' | 'raetsel' | 'spiel' | 'laden' | 'festung' | 'schiff' | 'welt' | 'replay' | 'pause' | 'schwarz';
  mapId?: Id | null;
  /** mode `welt`: the map of the world and the moment whose borders it shows. Kept apart from `mapId`, which stays on the battle map. */
  welt?: { mapId: Id; stand: Id } | null;
  /** picture asset */
  assetId?: Id | null;
  /** handout, npc, scene, puzzle, shop, stronghold or ship entity */
  entityId?: Id | null;
  title?: string;
  text?: string;
  showInitiative: boolean;
  showDice: boolean;
  /** camera of the player view in cells; null = whole map. The rest is for the 3D view: degrees, no perspective, figure through whose eyes to look. */
  camera?: { x: number; y: number; zoom: number; turn?: number; tilt?: number; flat?: boolean; eye?: Id | null } | null;
  /** the map stands in space */
  raum?: boolean;
  /** a fight is shown once more: which one, and where the game master's controls stand. Its own window reads the recording and filters it. */
  replay?: Rueckschau;
  /** a scene card is on: which one, and how its picture moves */
  film?: Film & { id: Id };
  at: number;
}
export interface Rueckschau { id: Id; steuer: { ms: number; at: number; an: boolean; tempo: number; kurz?: boolean }; raum?: boolean; folgen?: boolean; arena?: boolean }
export interface Film { fahrt: 'naeher' | 'rechts' | 'links' | 'still' }
export const STAGE_DEFAULT: StageState = { mode: 'titel', showInitiative: true, showDice: true, at: 0 };
export const useStage = () => useSetting<StageState>('stage', STAGE_DEFAULT)[0];
export async function setStage(patch: Partial<StageState>) {
  // whoever shows something else ends the scene card
  const next = { ...(await getSetting('stage', STAGE_DEFAULT)), ...(patch.mode ? { film: undefined, replay: undefined } : {}), ...patch, at: Date.now() };
  await setSetting('stage', next);
  emit('stage.changed', { mode: next.mode });
}
/** Second window for the beamer. Same data, own route. Must run inside a click. */
export function openPlayerWindow(): Window | null {
  return window.open(`${location.href.split('#')[0]}#/spieler`, 'hfc-spieler', 'popup,width=1280,height=720');
}

/** Everything the players' screen may know. Beamer, miniature and player devices draw only this. */
export interface StageView {
  mode: StageState['mode'];
  campaign: { name: string; subtitle?: string; image?: Id | null; scenery?: string; weather?: WeatherKind };
  title?: string;
  text?: string;
  mapId?: Id | null;
  /** picture of the modes `bild`, `titel` and the portrait of `dialog` */
  image?: Id | null;
  /** second line of a dialogue */
  role?: string;
  handout?: Record<string, any> & { style: string; text: string };
  /** the person of a dialogue as the group knows them, for the generated portrait */
  person?: Entity<any>;
  /** the puzzle everybody solves together */
  puzzle?: PublicPuzzle;
  /** the tavern game at the table */
  game?: PublicGame;
  shop?: PublicShop;
  stronghold?: PublicStronghold;
  ship?: PublicShip;
  /** the political map at one moment */
  world?: PublicWorld;
  /** is it dark outside right now */
  night?: boolean;
  camera?: StageState['camera'];
  raum?: boolean;
  film?: Film;
  replay?: Rueckschau;
  combat: PublicCombat | null;
  roll: PublicRoll | null;
  at: number;
}
/** Pure. Putting something on the stage reveals exactly what the mode shows, nothing else of the entity. */
export function stageForPlayers(s: StageState, ctx: { campaign?: Entity<any>; entity?: Entity<any>; combat?: PublicCombat | null; puzzle?: PublicPuzzle | null; game?: PublicGame | null; shop?: PublicShop; stronghold?: PublicStronghold; ship?: PublicShip; world?: PublicWorld | null; night?: boolean; roll?: PublicRoll | null }): StageView {
  const c = ctx.campaign, e = ctx.entity?.deletedAt ? undefined : ctx.entity;
  const view: StageView = {
    mode: s.mode, at: s.at, camera: s.camera ?? null, combat: s.showInitiative && ['karte', 'titel', 'bild'].includes(s.mode) ? ctx.combat ?? null : null, roll: s.showDice && s.mode !== 'schwarz' ? ctx.roll ?? null : null,
    campaign: { name: c?.name ?? 'Höllenfeuerclub', subtitle: c?.data?.subtitle, image: c?.image, scenery: c?.data?.scenery, weather: c?.data?.weather?.kind },
    ...(s.film ? { film: { fahrt: s.film.fahrt } } : {}),
  };
  // the real name of a person or thing stays at home when the game master typed another title
  const name = s.title ?? (e && e.kind !== 'scene' && e.kind !== 'map' && e.kind !== 'encounter' ? e.name : undefined);
  switch (s.mode) {
    case 'titel': return { ...view, title: s.title ?? view.campaign.name, text: s.text ?? view.campaign.subtitle, image: s.assetId ?? c?.image };
    case 'karte': return { ...view, mapId: s.mapId ?? null, title: s.title, raum: !!s.raum };
    case 'bild': return { ...view, image: s.assetId ?? e?.image, title: s.title, text: s.text };
    case 'handout': {
      if (e?.kind === 'handout') return { ...view, title: name, image: s.assetId ?? e.image, handout: { ...handoutForPlayers(e.data), ...(s.text ? { text: s.text } : {}) } };
      // a scene shows only its text to read aloud
      return { ...view, title: name, image: s.assetId ?? e?.image, handout: { style: 'pergament', text: s.text ?? (e?.kind === 'scene' ? e.data.readAloud ?? '' : '') } };
    }
    case 'dialog': {
      // under another title only the face is shown, not the name or the job behind it
      const known = !!e && (!s.title || s.title === e.name), p = e?.kind === 'npc' ? forPlayers({ ...e, visibility: 'players' }) : null;
      return { ...view, title: name, text: s.text, image: s.assetId ?? e?.image, role: known ? p?.data.job : undefined, person: p ? { ...p, name: name ?? '', body: undefined, data: known ? p.data : { ...p.data, job: undefined, nickname: undefined } } : undefined };
    }
    case 'raetsel': return { ...view, title: name, puzzle: ctx.puzzle && ctx.puzzle.id === e?.id ? { ...ctx.puzzle, name: name ?? ctx.puzzle.name } : undefined };
    case 'spiel': return { ...view, roll: null, title: s.title, game: ctx.game ?? undefined };
    case 'laden': return { ...view, title: name, shop: ctx.shop?.id === e?.id ? ctx.shop : undefined };
    case 'festung': return { ...view, title: name, text: s.text, night: ctx.night, stronghold: ctx.stronghold?.id === e?.id ? ctx.stronghold : undefined };
    case 'schiff': return { ...view, title: name, text: s.text, night: ctx.night, ship: ctx.ship?.id === e?.id ? ctx.ship : undefined };
    case 'welt': return { ...view, title: s.title, world: ctx.world ?? undefined };
    // the name of a fight may tell too much („Hinterhalt des Grafen“)
    case 'replay': return { ...view, title: s.title ?? 'Der Kampf, noch einmal', replay: s.replay };
    case 'pause': return { ...view, title: s.title, text: s.text };
    default: return view;
  }
}
