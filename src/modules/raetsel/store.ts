import { emit } from '@/core/bus';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Entity, Id, MapObject } from '@/core/types';
import { isSolved, newSeed, solution, startHints, startState, typeInfo, type Level, type PuzzleData, type PuzzleType, type State } from './logic';
import type { TrapData } from './traps';

/** Entities from the "Neu" menu have no data yet. */
export const puzzleOf = (e: Entity<'puzzle'>): PuzzleData | null => (e.data?.type ? e.data : null);
export const NEW_TRAP: TrapData = { family: 'mechanisch', tier: 1, trigger: '', detect: { skill: 'Wahrnehmung', dc: 13 }, disarm: { skill: 'Diebeswerkzeug', dc: 13, text: '' }, stages: [{ text: '', save: { ability: 'dex', dc: 13, half: true }, damage: { dice: '2d10', type: 'stich' } }], hints: [] };
/** Fills gaps, also for traps from the generator. */
export const trapOf = (e: Entity<'trap'>): TrapData => ({ ...NEW_TRAP, ...e.data, stages: e.data?.stages?.length ? e.data.stages : [{ ...NEW_TRAP.stages[0], ...(e.data?.effectText ? { text: e.data.effectText, damage: undefined, save: undefined } : {}) }], hints: e.data?.hints ?? [] });

export function freshPuzzle(type: PuzzleType, level: Level, seed = newSeed()): Pick<PuzzleData, 'type' | 'level' | 'seed' | 'state' | 'solved' | 'solvedAt' | 'hints'> {
  return { type, level, seed, state: startState(type, level, seed), solved: false, solvedAt: null, hints: startHints(type, level, seed).map((text) => ({ text, shown: false })) };
}
export const secretOf = (type: PuzzleType, level: Level, seed: string) => `**Lösung:** ${solution(type, level, seed, startState(type, level, seed))}`;
export async function createPuzzle(type: PuzzleType, campaignId: Id | null, level: Level = 1) {
  const info = typeInfo(type), d = freshPuzzle(type, level);
  return createEntity('puzzle', { name: info.title, summary: info.line, campaignId, source: 'eigen', tags: [info.title], secret: secretOf(type, level, d.seed), data: { ...d, intro: info.intro } });
}
export async function rebuild(id: Id, type: PuzzleType, level: Level, seed?: string) {
  const d = freshPuzzle(type, level, seed);
  await updateEntity<'puzzle'>(id, (e) => { const old = e.data.type; e.secret = secretOf(type, level, d.seed); e.data = { ...e.data, ...d, intro: e.data.intro && old === type ? e.data.intro : typeInfo(type).intro }; if (!old || e.name === 'Neues Rätsel' || e.name === typeInfo(old).title) { e.name = typeInfo(type).title; e.summary = typeInfo(type).line; } });
}
export async function putState(e: Entity<'puzzle'>, state: State) {
  const d = e.data, won = !d.solved && isSolved(d.type, d.level, d.seed, state);
  await updateEntity<'puzzle'>(e.id, { data: won ? { state, solved: true, solvedAt: Date.now() } : { state } }, { version: false });
  if (won) await announce(e);
}
export async function announce(e: Entity<'puzzle'>) {
  sound.sfx('fanfare');
  emit('note.logged', { text: `Rätsel gelöst: ${e.name}.${e.data.consequence ? ` ${e.data.consequence}` : ''}` }, e.campaignId);
  await setObject(e, 'gelöst');
}
/** State of the thing on the map that belongs to a puzzle or a trap. */
export async function setObject(e: Entity<any>, state: string) {
  const { mapId, objectId } = e.data ?? {};
  if (!mapId || !objectId) return;
  let there = false;
  await updateEntity<'map'>(mapId, (m) => { const o = m.data.objects?.find((x) => x.id === objectId); if (o) { there = true; o.state = state; if (state !== 'scharf') o.hidden = false; } }, { version: false });
  if (there) emit('map.object', { mapId, objectId, name: e.name, state }, e.campaignId);
}
export async function placeOnMap(e: Entity<any>, mapId: Id) {
  const map = (await db.entities.get(mapId)) as Entity<'map'> | undefined;
  if (!map) return;
  const trap = e.kind === 'trap', o: MapObject = { id: newId(), x: Math.floor(map.data.w / 2) + .5, y: Math.floor(map.data.h / 2) + .5, type: trap ? 'falle' : 'hebel', name: e.name, hidden: trap, state: trap ? 'scharf' : 'oben', entityId: e.id, text: e.summary };
  await updateEntity<'map'>(mapId, (m) => { m.data.objects = [...(m.data.objects ?? []), o]; });
  await updateEntity(e.id, { data: { mapId, objectId: o.id } });
  toast(`„${e.name}“ liegt in der Mitte von „${map.name}“${trap ? ', für Spielende unsichtbar' : ''}`, { tone: 'gut', action: { label: 'Karte öffnen', run: () => { location.hash = `#/m/spieltisch/${mapId}`; } } });
}
