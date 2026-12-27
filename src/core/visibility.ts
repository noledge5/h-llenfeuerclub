import type { Entity, Id, MapData } from './types';

/**
 * The only door between the game master's data and the players.
 * Player window and server sync show what this returns, never the entity itself.
 */
export const mayKnow = (e: Entity, characterId?: Id | null) => !e.deletedAt && (e.visibility === 'players' || (!!characterId && !!e.knownBy?.includes(characterId)));

const NPC_PUBLIC = ['nickname', 'species', 'age', 'gender', 'job', 'status'];
const pick = (o: Record<string, any>, keys: string[]) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

export function forPlayers(e: Entity<any>, characterId?: Id | null): Entity<any> | null {
  if (e.kind === 'map') return { ...e, secret: undefined, body: undefined, links: [], data: mapForPlayers(e.data) };
  if (e.kind === 'character') return { ...e, secret: undefined };
  if (!mayKnow(e, characterId)) return null;
  const base = { ...e, secret: undefined, links: [], knownBy: undefined };
  switch (e.kind) {
    case 'npc': return { ...base, data: pick(e.data, NPC_PUBLIC) };
    case 'quest': return { ...base, data: { ...pick(e.data, ['type', 'status', 'reward', 'deadline']), goals: (e.data.goals ?? []).filter((g: any) => !g.hidden) } };
    case 'place': return { ...base, data: pick(e.data, ['type', 'parentId', 'climate', 'state', 'discovered']) };
    case 'faction': return { ...base, data: pick(e.data, ['type', 'reputation']) };
    case 'handout': case 'lore': case 'event': case 'rule': case 'item': case 'spell': case 'tracker': return base;
    case 'monster': return { ...base, data: { ...pick(e.data, ['size', 'type']), lore: (e.data.lore ?? []).filter((l: any) => l.known) } };
    default: return { ...base, data: {} };
  }
}
export function mapForPlayers(m: MapData): MapData {
  return {
    ...m, editor: undefined,
    tokens: m.tokens.filter((t) => !t.hidden).map((t) => (t.side === 'held' ? t : { ...t, hp: undefined, maxHp: undefined, hurt: t.maxHp ? (t.hp ?? 0) / t.maxHp : undefined })),
    objects: (m.objects ?? []).filter((o) => !o.hidden).map((o) => ({ ...o, text: undefined })),
    zones: (m.zones ?? []).filter((z) => !z.hidden),
    drawings: (m.drawings ?? []).filter((d) => !d.dm),
    // a secret door looks like a wall until it is opened
    walls: m.walls.map((w) => (w.kind === 'geheimtuer' && !w.open ? { ...w, kind: 'wand' as const } : w)),
  };
}
