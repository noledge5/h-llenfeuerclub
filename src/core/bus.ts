import type { Id } from './types';

/**
 * Everything that happens goes over this bus: combat, dice, time, quests, scenes.
 * Sound, effects, automations, statistics and the session log only listen here.
 * Payloads are plain JSON.
 */
export interface BusEvents {
  'entity.created': { id: Id; kind: string; name: string };
  'entity.deleted': { id: Id; kind: string; name: string };
  'dice.rolled': { id: string; expr: string; total: number; label?: string; by?: string; secret?: boolean; /** players see only that a roll happened; always comes with secret */ blind?: boolean; crit?: 'treffer' | 'patzer'; dice: { sides: number; value: number; dropped?: boolean }[]; characterId?: Id };
  'scene.started': { sceneId: Id; name: string };
  'scene.completed': { sceneId: Id; name: string };
  'combat.started': { combatId: Id; encounterId?: Id | null; mapId?: Id | null; boss?: boolean };
  'combat.round': { combatId: Id; round: number; encounterId?: Id | null };
  'combat.turn': { combatId: Id; combatantId: Id; name: string; side: string };
  'combat.ended': { combatId: Id; rounds: number; victory?: boolean };
  'creature.damaged': { combatId?: Id; combatantId?: Id; entityId?: Id | null; tokenId?: Id | null; name: string; amount: number; type?: string; hp: number; maxHp: number; crit?: boolean; by?: string };
  'creature.healed': { combatId?: Id; combatantId?: Id; entityId?: Id | null; tokenId?: Id | null; name: string; amount: number; hp: number; maxHp: number; by?: string };
  'creature.defeated': { combatId?: Id; combatantId?: Id; entityId?: Id | null; tokenId?: Id | null; name: string; side: string; xp?: number; cr?: number; boss?: boolean };
  'creature.condition': { entityId?: Id | null; tokenId?: Id | null; name: string; condition: string; on: boolean };
  'spell.cast': { spellId?: Id; name: string; casterId?: Id; mapId?: Id; from?: [number, number]; to?: [number, number]; effect?: string };
  /** play a visual effect on the table. Positions in cells. */
  'fx.play': { effect: string; mapId?: Id; from?: [number, number]; to?: [number, number]; size?: number };
  'sfx.play': { sound: string; volume?: number };
  'time.advanced': { minutes: number; time: number; oldTime: number };
  'time.day': { day: number; time: number };
  'weather.changed': { kind: string; temperature: number };
  'party.moved': { placeId: Id; name: string };
  'rest.short': { characterIds: Id[] };
  'rest.long': { characterIds: Id[] };
  /** uses of a power on the sheet: rage, focus points, or one the campaign invented */
  'power.changed': { characterId: Id; name: string; powerId: Id; power: string; left: number; max: number; delta: number };
  'character.levelup': { characterId: Id; name: string; level: number };
  'quest.updated': { questId: Id; name: string; status: string };
  'quest.completed': { questId: Id; name: string; xp?: number; gold?: number };
  'tracker.changed': { trackerId: Id; name: string; value: number; max: number };
  'tracker.reached': { trackerId: Id; name: string; at: number; text: string };
  'npc.status': { npcId: Id; name: string; status: string };
  'npc.attitude': { npcId: Id; name: string; attitude: number; delta: number };
  'faction.reputation': { factionId: Id; name: string; reputation: number; delta: number };
  'map.door': { mapId: Id; wallId: Id; open: boolean };
  'map.object': { mapId: Id; objectId: Id; name: string; state: string };
  'map.entered': { mapId: Id; tokenId: Id; name: string; x: number; y: number };
  'map.ping': { mapId: Id; x: number; y: number; by?: string; color?: string };
  'item.gained': { itemId?: Id; name: string; characterId?: Id };
  'gold.changed': { amount: number; reason?: string };
  'session.started': { sessionId: Id; number: number };
  'session.ended': { sessionId: Id; number: number; minutes: number };
  'stage.changed': { mode: string };
  'note.logged': { text: string; marked?: boolean };
}
export type BusEventName = keyof BusEvents;

export interface BusMessage<E extends BusEventName = BusEventName> { type: E; payload: BusEvents[E]; campaignId: Id | null; at: number }
type Handler<E extends BusEventName> = (payload: BusEvents[E], msg: BusMessage<E>) => void;

const handlers = new Map<string, Set<Handler<any>>>();
let activeCampaign: Id | null = null;
export const setBusCampaign = (id: Id | null) => { activeCampaign = id; };

export function emit<E extends BusEventName>(type: E, payload: BusEvents[E], campaignId: Id | null = activeCampaign) {
  const msg: BusMessage<E> = { type, payload, campaignId, at: Date.now() };
  for (const key of [type, '*']) handlers.get(key)?.forEach((h) => { try { h(payload, msg); } catch (err) { console.error(`bus ${type}`, err); } });
}

/** Returns the unsubscribe function. `on('*', …)` hears everything. */
export function on<E extends BusEventName>(type: E, handler: Handler<E>): () => void;
export function on(type: '*', handler: (payload: any, msg: BusMessage) => void): () => void;
export function on(type: string, handler: Handler<any>): () => void {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type)!.add(handler);
  return () => { handlers.get(type)?.delete(handler); };
}
