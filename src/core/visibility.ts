import type { Action, CombatState, ConditionId, Entity, Gestalt, StatBlock, FogOp, Id, InventoryEntry, Kind, MapData, MapObject, Pt, Scenery, Token, Wall } from './types';

/**
 * The only door between the game master's data and the players.
 * Player window and server sync show what this returns, never the entity itself.
 *
 * Rule of this file: every projection is built field by field (allow list). A field that nobody listed here stays
 * with the game master, also when a module invents it tomorrow.
 */
export const mayKnow = (e: Entity, characterId?: Id | null) => !e.deletedAt && (e.visibility === 'players' || (!!characterId && !!e.knownBy?.includes(characterId)));

/** Working material of the game master. Never leaves the device, whatever its visibility says. */
const DM_ONLY: ReadonlySet<Kind> = new Set<Kind>(['scene', 'adventure', 'encounter', 'trap', 'puzzle', 'todo', 'layout', 'automation', 'proposal', 'template', 'table', 'combat', 'playlist', 'sound', 'dicepreset', 'effect', 'dialogue']);
/** Kinds whose one-line summary is written for the table. For persons, places and monsters it is usually a note to self. */
const PUBLIC_SUMMARY: ReadonlySet<Kind> = new Set<Kind>(['handout', 'lore', 'rule', 'spell', 'quest', 'event', 'species', 'class', 'background', 'feat', 'condition', 'feature', 'calendar']);

const NPC_PUBLIC = ['nickname', 'species', 'age', 'gender', 'job', 'status', 'look', 'clothes', 'face', 'faceCut']; // look, clothes: appearance of the generated portrait. face: cut of the own picture
const pick = (o: Record<string, any> | undefined, keys: string[]) => Object.fromEntries(keys.filter((k) => o && k in o && o[k] !== undefined).map((k) => [k, o![k]]));

const HANDOUT_PUBLIC = ['style', 'text', 'font', 'seal', 'sealColor', 'form', 'title', 'age', 'damage', 'initial', 'language', 'translated', 'picture', 'subline', 'reward', 'masthead', 'dateLine', 'ads', 'signatures', 'stamp', 'mapId', 'crop', 'mark', 'revealed'];
/** The look of a handout. Coming pictures of a sequence and notes stay at home. */
export const handoutForPlayers = (d: Record<string, any> | undefined) => ({ style: 'pergament', text: '', ...pick(d, HANDOUT_PUBLIC) }) as Record<string, any> & { style: string; text: string };

/** The shell of an entity without anything the game master wrote for themselves. */
function shell(e: Entity<any>, data: Record<string, any>): Entity<any> {
  return {
    id: e.id, kind: e.kind, campaignId: e.campaignId, name: e.name, summary: PUBLIC_SUMMARY.has(e.kind) ? e.summary : undefined, image: e.image,
    tags: [], visibility: 'players', body: e.body, data, links: [], source: e.source, createdAt: e.createdAt, updatedAt: e.updatedAt, deletedAt: null,
  };
}

const gestaltForPlayers = (g: Gestalt | null | undefined, whole: boolean) => (!g ? undefined : { id: g.id, name: g.name, art: g.art, image: g.image, ...(whole ? { tp: g.tp, auto: g.auto, block: blockForPlayers(g.block), eigen: pick(g.eigen, ['hp', 'maxHp', 'tempHp']) } : {}) });
const BLOCK_PUBLIC = ['size', 'type', 'ac', 'hp', 'speed', 'abilities', 'saves', 'skills', 'senses', 'pb', 'cr'];
const actionForPlayers = (a: Action): Action => pick(a, ['name', 'text', 'attack', 'damage', 'save', 'area', 'recharge']) as Action;
/** The numbers of a beast somebody has become or commands. Nothing else of the bestiary entry. */
export const blockForPlayers = (b: Partial<StatBlock>) => ({ ...pick(b, BLOCK_PUBLIC), traits: (b.traits ?? []).map((t) => pick(t, ['name', 'text'])), actions: (b.actions ?? []).map(actionForPlayers), bonusActions: (b.bonusActions ?? []).map(actionForPlayers) }) as Gestalt['block'];
/** A companion or summoned creature, for the person whose hero it follows. */
export interface PublicCompanion { id: Id; name: string; art: string; image?: Id | null; hp: number; maxHp: number; ac: number; speed: StatBlock['speed']; traits: { name: string; text: string }[]; attacks: Action[]; tokenId?: Id }
export function companionForOwner(c: { id: Id; name: string; art: string; image?: Id | null; hp: number; maxHp: number; ac?: number; tokenId?: Id }, block: Partial<StatBlock>): PublicCompanion {
  const b = blockForPlayers(block);
  return { id: c.id, name: c.name, art: c.art, image: c.image, hp: c.hp, maxHp: c.maxHp, ac: c.ac ?? b.ac ?? 10, speed: b.speed ?? { gehen: 9 }, traits: b.traits as any, attacks: [...b.actions!, ...b.bonusActions!], tokenId: c.tokenId };
}
/** What everybody at the table knows about a hero of the group. */
function heroForOthers(e: Entity<any>): Entity<any> {
  const d = e.data ?? {};
  return {
    ...shell(e, {
      player: d.player, species: d.species, classes: (d.classes ?? []).map((c: any) => pick(c, ['id', 'name', 'level', 'subclass'])),
      hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp, conditions: (d.conditions ?? []).map((c: any) => ({ id: c.id })), figureId: d.figureId, gestalt: gestaltForPlayers(d.gestalt, false),
      derived: d.derived ? { level: d.derived.level } : undefined,
    }),
    body: undefined,
  };
}
/** An unidentified thing keeps its real name with the game master. */
export function inventoryForPlayers(list: InventoryEntry[] | undefined, itemOf?: (id: Id) => Entity<any> | undefined): InventoryEntry[] {
  return (list ?? []).map((i) => {
    const item = i.itemId ? itemOf?.(i.itemId) : undefined;
    const base = pick(i, ['id', 'qty', 'equipped', 'attuned', 'parentId', 'slot', 'weight', 'chargesUsed']) as InventoryEntry;
    const veiled = i.unidentified || (!!item?.data?.unidentified && i.unidentified !== false);
    if (!veiled) return { ...base, name: i.name, itemId: i.itemId, note: i.note };
    return { ...base, name: item?.data?.unidentified?.name || 'Unbekannter Gegenstand', unidentified: true };
  });
}
const SHEET = ['player', 'rules', 'species', 'background', 'classes', 'xp', 'abilities', 'skills', 'saves', 'languages', 'proficiencies', 'feats', 'features', 'hp', 'maxHp', 'tempHp', 'hitDiceUsed', 'deathSaves', 'exhaustion', 'inspiration', 'concentration', 'slotsUsed', 'resources', 'spells', 'spellAbility', 'coins', 'speed', 'derived', 'appearance', 'traits', 'figureId', 'face', 'faceCut'];
/** The whole sheet, for the person who plays this hero. */
function heroForOwner(e: Entity<any>, itemOf?: (id: Id) => Entity<any> | undefined): Entity<any> {
  const d = e.data ?? {};
  return shell(e, { ...pick(d, SHEET), gestalt: gestaltForPlayers(d.gestalt, true), conditions: (d.conditions ?? []).map((c: any) => pick(c, ['id', 'rounds'])), inventory: inventoryForPlayers(d.inventory, itemOf) });
}

export function forPlayers(e: Entity<any>, characterId?: Id | null, itemOf?: (id: Id) => Entity<any> | undefined): Entity<any> | null {
  if (!e || e.deletedAt) return null;
  // a map has no visibility of its own: the game master shows it by putting it on the stage. Its name can be a spoiler.
  if (e.kind === 'map') return { ...shell(e, mapForPlayers(e.data)), name: mayKnow(e) ? e.name : 'Karte', body: undefined };
  if (e.kind === 'character') return characterId === e.id ? heroForOwner(e, itemOf) : heroForOthers(e);
  if (DM_ONLY.has(e.kind) || !mayKnow(e, characterId)) return null;
  const d = e.data ?? {};
  switch (e.kind) {
    case 'npc': return shell(e, pick(d, NPC_PUBLIC));
    case 'quest': return shell(e, { ...pick(d, ['type', 'status', 'deadline']), reward: pick(d.reward, ['xp', 'gold', 'text']), goals: (d.goals ?? []).filter((g: any) => !g.hidden).map((g: any) => pick(g, ['id', 'text', 'done', 'optional'])) });
    case 'place': return shell(e, pick(d, ['type', 'parentId', 'climate', 'state', 'discovered']));
    case 'faction': return shell(e, pick(d, ['type', 'reputation']));
    case 'handout': return shell(e, handoutForPlayers(d));
    case 'lore': return shell(e, pick(d, ['type', 'domain', 'symbol', 'speakers', 'script']));
    case 'event': return shell(e, pick(d, ['time', 'endTime', 'type', 'placeId']));
    case 'tracker': return shell(e, pick(d, ['value', 'max', 'unit', 'style', 'color', 'category', 'dueTime']));
    case 'session': return shell(e, { ...pick(d, ['number', 'date', 'status', 'recap']) });
    case 'item': {
      if (d.unidentified) return { ...shell(e, { category: d.category, weight: d.weight, slot: d.slot }), name: d.unidentified.name || 'Unbekannter Gegenstand', body: d.unidentified.text, source: undefined };
      return shell(e, pick(d, ['category', 'weight', 'price', 'rarity', 'attunement', 'charges', 'weapon', 'armor', 'slot', 'bonus', 'capacity', 'consumable', 'effect']));
    }
    case 'spell': return shell(e, pick(d, ['level', 'school', 'castingTime', 'range', 'rangeM', 'components', 'duration', 'concentration', 'ritual', 'classes', 'attack', 'save', 'halfOnSave', 'damage', 'heal', 'area', 'higher']));
    case 'monster': return shell(e, { ...pick(d, ['size', 'type', 'face', 'faceCut']), lore: (d.lore ?? []).filter((l: any) => l.known).map((l: any) => ({ text: l.text, known: true })) });
    case 'shop': return shell(e, pick(d, ['type', 'open', 'placeId']));
    case 'stronghold': return shell(e, pick(d, ['type', 'motto', 'placeId']));
    case 'ship': return shell(e, pick(d, ['type', 'motto', 'placeId']));
    case 'warrant': return shell(e, pick(d, ['crime', 'reward', 'alive', 'state', 'placeId']));
    case 'calendar': return shell(e, pick(d, ['months', 'weekdays', 'moons', 'holidays', 'yearName', 'sun']));
    case 'rule': case 'condition': return shell(e, pick(d, ['category', 'chapter']));
    default: return shell(e, {});
  }
}

// ------------------------------------------------------------------ map geometry

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;
/**
 * Does the way from a to b meet the wall c-d? Ending exactly on it counts, starting on it does not. The small tolerance
 * matters: on hex maps walls run over cell centres, and rounding must not open a gap there.
 */
export function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = cross(rx, ry, sx, sy);
  if (Math.abs(den) < 1e-12) return false;
  const t = cross(c[0] - a[0], c[1] - a[1], sx, sy) / den, u = cross(c[0] - a[0], c[1] - a[1], rx, ry) / den;
  return t > 1e-6 && t < 1 + 1e-6 && u >= -1e-9 && u <= 1 + 1e-9;
}
export const blocksSight = (w: Wall) => w.kind === 'wand' || ((w.kind === 'tuer' || w.kind === 'geheimtuer') && !w.open);
export const blocksMove = (w: Wall) => blocksSight(w) || w.kind === 'fenster';
export const clearLine = (walls: Wall[], a: Pt, b: Pt, blocks: (w: Wall) => boolean = blocksSight) => !walls.some((w) => blocks(w) && crosses(a, b, w.a, w.b));

const inside = (p: Pt, poly: Pt[]) => {
  let on = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > p[1]) !== (poly[j][1] > p[1]) && p[0] < ((poly[j][0] - poly[i][0]) * (p[1] - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) on = !on;
  return on;
};
const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const hits = (op: FogOp, p: Pt) => {
  switch (op.k) {
    case 'alles': return true;
    case 'rechteck': return p[0] >= Math.min(op.a[0], op.b[0]) && p[0] <= Math.max(op.a[0], op.b[0]) && p[1] >= Math.min(op.a[1], op.b[1]) && p[1] <= Math.max(op.a[1], op.b[1]);
    case 'pinsel': return op.points.length === 1 ? Math.hypot(p[0] - op.points[0][0], p[1] - op.points[0][1]) <= op.r : op.points.some((q, i) => i > 0 && segDist(p, op.points[i - 1], q) <= op.r);
    case 'flaeche': return inside(p, op.points);
  }
};
/** Fog of war: `v: true` uncovers, `v: false` covers again. An enabled fog without operations covers the whole map. */
export function isUncovered(fog: MapData['fog'] | undefined, p: Pt): boolean {
  if (!fog?.enabled) return true;
  let open = false;
  for (const op of fog.ops ?? []) if (op.v !== open && hits(op, p)) open = op.v;
  return open;
}
/** Can the group see a spot right now? Fog first, then the line of sight of the heroes when the map uses sight. */
export function groupSees(m: MapData, p: Pt, size = 1): boolean {
  const r = size * 0.38, spots: Pt[] = [p, [p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] - r, p[1] + r], [p[0] + r, p[1] + r]];
  if (!spots.some((s) => isUncovered(m.fog, s))) return false;
  if (!m.vision) return true;
  const eyes = (m.tokens ?? []).filter((t) => t.side === 'held' && !t.dead);
  if (!eyes.length) return false;
  const lights = (m.lights ?? []).filter((l) => l.on);
  return eyes.some((e) => {
    const far = Math.hypot(e.x - p[0], e.y - p[1]) - size / 2;
    const lit = m.ambient > 0.25 || far <= (e.vision?.dark ?? 0) + 1 || far <= 1.5 || lights.some((l) => Math.hypot(l.x - p[0], l.y - p[1]) <= Math.max(l.dim, l.bright) + 1);
    return lit && spots.some((s) => clearLine(m.walls ?? [], [e.x, e.y], s));
  });
}

// ------------------------------------------------------------------ map projection

const THING: Record<MapObject['type'], string> = { truhe: 'Truhe', falle: 'Falle', portal: 'Portal', hebel: 'Hebel', schild: 'Schild', pin: 'Markierung', treppe: 'Treppe', gegenstand: 'Gegenstand' };
const OPEN_STATE = /^(offen|zu|geschlossen|geoeffnet|geöffnet|an|aus|aktiv|inaktiv|ausgeloest|ausgelöst|entschaerft|entschärft|entdeckt|leer|benutzt)$/i;
const plainToken = (t: Token): Token => ({
  id: t.id, x: t.x, y: t.y, size: t.size, name: t.name, image: t.image, figureId: t.figureId, entityId: t.entityId, color: t.color, side: t.side,
  rotation: t.rotation, elevation: t.elevation, conditions: t.conditions, dead: t.dead, aura: t.aura, begleiterVon: t.begleiterVon, reitet: t.reitet,
  gestalt: t.gestalt && t.side === 'held' ? { id: t.gestalt.id, name: t.gestalt.name, monsterId: t.gestalt.monsterId, vorher: { size: t.gestalt.vorher?.size ?? 1, shift: 0 } } : undefined,
});
/** `hurt` 0 … 1 instead of numbers for everybody who is not a hero. Applying it twice changes nothing. */
const tokenForPlayers = (t: Token): Token => (t.side === 'held' ? { ...plainToken(t), hp: t.hp, maxHp: t.maxHp, vision: t.vision } : { ...plainToken(t), hurt: t.maxHp ? Math.max(0, Math.min(1, Math.round(((t.hp ?? 0) / t.maxHp) * 4) / 4)) : t.hurt });
const wallForPlayers = (w: Wall, i: number): Wall => {
  // a secret door looks like any other wall until it is opened: no id, no lock, no "open: false" that would give it away
  if (w.kind === 'geheimtuer') return w.open ? { id: w.id, a: w.a, b: w.b, kind: 'tuer', open: true } : { id: `w${i}`, a: w.a, b: w.b, kind: 'wand' };
  return w.kind === 'tuer' ? { id: w.id, a: w.a, b: w.b, kind: 'tuer', open: !!w.open } : { id: w.kind === 'wand' ? `w${i}` : w.id, a: w.a, b: w.b, kind: w.kind };
};
/** A trap is a secret until the game master uncovers it on purpose (`hidden: false`). */
const objectVisible = (o: MapObject) => (o.type === 'falle' ? o.hidden === false : !o.hidden);

/** What the 3D view may build: only layers that the picture of the map shows as well. Marks, labels, room names and the recipe of the generator stay out. */
export function sceneryOf(m: MapData): Scenery | undefined {
  const e = m.editor, piece = (s: any) => ({ t: String(s.t), x: s.x, y: s.y, r: s.r ?? 0, s: s.s ?? 1, ...(s.f ? { f: true } : {}) });
  if (e?.v !== 1) return m.scenery && { theme: m.scenery.theme, base: m.scenery.base, res: m.scenery.res, terrain: m.scenery.terrain, rooms: m.scenery.rooms ?? [], pieces: (m.scenery.pieces ?? []).map(piece), wood: m.scenery.wood, veiled: m.scenery.veiled };
  const show = (l: string) => !e.layers?.[l]?.hidden;
  return {
    theme: e.theme, base: e.base, res: e.res, terrain: show('gelaende') ? e.terrain : undefined, rooms: show('raeume') ? (e.rooms ?? []).map((r: any) => r.pts) : [], pieces: show('objekte') ? (e.stamps ?? []).map(piece) : [],
    wood: e.wallStyle === 'holz', veiled: (e.walls ?? []).filter((w: any) => w.hide).map((w: any) => [w.a, w.b]),
  };
}
export function mapForPlayers(m: MapData): MapData {
  const tokens = (m.tokens ?? []).filter((t) => !t.hidden && (t.side === 'held' || groupSees(m, [t.x, t.y], t.size)));
  const shown = new Set(tokens.map((t) => t.id));
  return {
    type: m.type, w: m.w, h: m.h, cell: m.cell, grid: m.grid, background: m.background ? { assetId: m.background.assetId, color: m.background.color } : undefined,
    walls: (m.walls ?? []).map(wallForPlayers),
    lights: (m.lights ?? []).filter((l) => l.on && (!l.tokenId || shown.has(l.tokenId))).map((l) => ({ id: l.id, x: l.x, y: l.y, bright: l.bright, dim: l.dim, color: l.color, flicker: l.flicker, on: true, tokenId: l.tokenId })),
    tokens: tokens.map(tokenForPlayers),
    objects: (m.objects ?? []).filter((o) => objectVisible(o) && isUncovered(m.fog, [o.x, o.y])).map((o) => ({ id: o.id, x: o.x, y: o.y, type: o.type, name: o.type === 'schild' || o.type === 'pin' ? o.name : THING[o.type] ?? 'Gegenstand', hidden: false, state: o.state && OPEN_STATE.test(o.state) ? o.state : undefined })),
    zones: (m.zones ?? []).filter((z) => !z.hidden).map((z) => ({ id: z.id, points: z.points, type: z.type, ...(z.quiet ? { quiet: true } : {}) })),
    drawings: (m.drawings ?? []).filter((d) => !d.dm).map((d) => ({ id: d.id, points: d.points, color: d.color, width: d.width, temporary: d.temporary })),
    templates: (m.templates ?? []).filter((t: any) => !t.dm && !t.hidden).map((t) => ({ id: t.id, shape: t.shape, x: t.x, y: t.y, angle: t.angle, size: t.size, width: t.width, color: t.color, label: t.label })),
    fog: { enabled: !!m.fog?.enabled, ops: m.fog?.ops ?? [], explored: m.fog?.explored },
    ambient: m.ambient, vision: m.vision, weather: m.weather, plainLook: m.plainLook, scenery: sceneryOf(m),
  };
}
/**
 * For a device that is not the game master's: also walls, lights, zones and drawings under the fog stay at home, and nothing
 * points at library entries (a "Fremder" whose entityId is the vampire would tell everything).
 */
export function mapForDevice(m: MapData, /** ground the group has explored on a map with sight */ explored: (p: Pt) => boolean = () => false): MapData {
  const p = mapForPlayers(m), open = (q: Pt) => isUncovered(m.fog, q) && (!m.vision || explored(q) || groupSees(m, q, 0.2));
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const near = (a: Pt, b: Pt) => {
    // a wall counts as seen when something next to it is uncovered
    const c = mid(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * 0.45, ny = ((b[0] - a[0]) / l) * 0.45;
    return [a, b, c].some((q) => open(q) || open([q[0] + nx, q[1] + ny]) || open([q[0] - nx, q[1] - ny]));
  };
  return {
    ...p, background: { color: p.background?.color },
    walls: p.walls.filter((w) => near(w.a, w.b)),
    lights: p.lights.filter((l) => open([l.x, l.y])),
    zones: p.zones?.filter((z) => z.points.some(open)),
    objects: p.objects?.filter((o) => open([o.x, o.y])),
    drawings: p.drawings?.filter((d) => d.points.some(open)),
    tokens: p.tokens.map((t) => (t.side === 'held' ? t : { ...t, entityId: undefined, figureId: undefined })).map((t) => (t.gestalt ? { ...t, gestalt: { ...t.gestalt, monsterId: undefined } } : t)),
    fog: { enabled: false, ops: [] }, vision: false,
    // would show the ground plan of what nobody has found yet
    scenery: undefined,
  };
}

// ------------------------------------------------------------------ combat

export type HealthWord = 'unverletzt' | 'verletzt' | 'angeschlagen' | 'schwer verletzt' | 'besiegt';
/** Players hear how a creature looks, never its hit points. */
export function healthWord(hp: number, max: number): HealthWord {
  if (hp <= 0) return 'besiegt';
  const p = max > 0 ? hp / max : 1;
  return p >= 1 ? 'unverletzt' : p > 0.6 ? 'verletzt' : p > 0.3 ? 'angeschlagen' : 'schwer verletzt';
}
export interface PublicCombatant { id: Id; name: string; side: Token['side']; hero: boolean; /** heroes only */ entityId?: Id | null; tokenId?: Id | null; state: HealthWord; hp?: number; maxHp?: number; conditions: ConditionId[]; active: boolean; image?: Id | null }
export interface PublicCombat { id: Id; round: number; paused: boolean; order: PublicCombatant[]; /** null while somebody hidden acts */ activeId: Id | null }

export const initiativeOrder = (c: CombatState) => c.combatants.map((x, i) => ({ x, i })).sort((a, b) => (b.x.initiative ?? -999) - (a.x.initiative ?? -999) || a.i - b.i).map((r) => r.x);

export function combatForPlayers(e: Entity<'combat'> | undefined | null): PublicCombat | null {
  if (!e || e.deletedAt || (e.data.status !== 'laeuft' && e.data.status !== 'pause')) return null;
  const all = initiativeOrder(e.data), now = all[e.data.turn];
  const order = all.filter((c) => !c.hidden && c.initiative !== null).map((c): PublicCombatant => {
    const hero = c.side === 'held' || c.kind === 'character';
    return {
      id: c.id, name: c.name, side: c.side, hero, entityId: hero ? c.entityId : undefined, tokenId: c.tokenId,
      state: c.dead ? 'besiegt' : healthWord(c.hp, c.maxHp), hp: hero ? c.hp : undefined, maxHp: hero ? c.maxHp : undefined,
      conditions: c.conditions.map((x) => x.id), active: !!now && !now.hidden && now.id === c.id,
    };
  });
  return { id: e.id, round: e.data.round, paused: e.data.status === 'pause', order, activeId: now && !now.hidden ? now.id : null };
}

// ------------------------------------------------------------------ puzzles

/** The only way of a puzzle to the players, and only while it is on the stage. `device` is what can be seen of the machine. The puzzle module draws it up without the seed, because the seed is the answer. */
export interface PublicPuzzle<V = any> { id: Id; name: string; intro?: string; hints: string[]; solved: boolean; /** what happens, once it is solved */ consequence?: string; picture?: Id | null; device: V }
export function puzzleForPlayers<V>(e: Entity<any>, device: V): PublicPuzzle<V> | null {
  if (e.deletedAt || e.kind !== 'puzzle') return null;
  const d = e.data ?? {};
  return { id: e.id, name: e.name, intro: d.intro, hints: (d.hints ?? []).filter((h: any) => h.shown && h.text).map((h: any) => h.text), solved: !!d.solved, consequence: d.solved ? d.consequence : undefined, picture: d.picture, device };
}

// ------------------------------------------------------------------ tavern games

/** A tavern game as one seat sees it, or as everybody does (`me` = null). `board` comes from the `view` of the game: covered dice and cards are only in it for the one who holds them. */
export interface PublicGame<V = any> { id: string; game: string; seats: { id: string; name: string; image?: Id | null }[]; me: string | null; turn: string[]; stake?: string; say: string[]; over: string[] | null; board: V }
/** Which seat the house plays, how bold it is and what a check adds stays at home. */
export function gameForPlayers<V>(t: { id: string; game: string; seats: { id: string; name: string; image?: Id | null }[]; say: string[] }, me: string | null, more: { turn: string[]; stake?: string; over: string[] | null; board: V }): PublicGame<V> {
  return { id: t.id, game: t.game, seats: t.seats.map((s) => ({ id: s.id, name: s.name, image: s.image ?? null })), me, say: t.say.slice(-5), ...more };
}

// ------------------------------------------------------------------ shops and strongholds on the stage

/** A shop as the group sees it, drawn up by the trade module: prices that hold right now, nothing from under the counter. */
export interface PublicShop {
  id: Id; name: string; type: string; color: string; greeting: string; owner?: string;
  wares: { id: Id; name: string; qty: number; price: number; category?: string }[];
  /** what the heroes put on the counter */
  wishes: { ware: Id; qty: number; name: string; heroId: Id }[];
  auction?: { ware: Id; name: string; category?: string; bid: number; next: number; by: { name: string; heroId?: Id } | null; call: number };
}
/** A stronghold as everybody sees it from the road. */
export interface PublicStronghold { id: Id; name: string; type: string; motto?: string; color?: string; buildings: { type: string; level: number; damage?: number }[]; besieged?: boolean }

/** A craft from outside, in a duel together with the one it fights. Hull and drive in quarters: the group sees holes, not numbers. */
export interface PublicCraft { name?: string; type: string; color: string; hull: number; sail: number; fire?: number; ram?: boolean; figure?: boolean }
export interface PublicShip extends PublicCraft { id: Id; name: string; motto?: string; place: 'hafen' | 'fahrt' | 'gefecht'; foe?: PublicCraft; range?: number; round?: number; flash?: { ours?: boolean; theirs?: boolean; crash?: boolean }; over?: string | null }

// ------------------------------------------------------------------ dice

export interface PublicRoll { id: string; expr: string; /** '?' = blind roll: players see only that something was rolled */ total: number | '?'; label?: string; by?: string; crit?: 'treffer' | 'patzer'; dice: { sides: number; value: number; dropped?: boolean }[]; characterId?: Id; at: number }
/** null for a secret roll. */
export function rollForPlayers(r: { id: string; expr: string; total: number; label?: string; by?: string; secret?: boolean; blind?: boolean; crit?: 'treffer' | 'patzer'; dice: { sides: number; value: number; dropped?: boolean }[]; characterId?: Id }, at = Date.now()): PublicRoll | null {
  if (r.blind) return { id: r.id, expr: '', total: '?', label: 'Verdeckter Wurf', by: 'Die Spielleitung kennt das Ergebnis', dice: [], at };
  if (r.secret) return null;
  return { id: r.id, expr: r.expr, total: r.total, label: r.label, by: r.by, crit: r.crit, dice: r.dice.slice(0, 40).map((d) => ({ sides: d.sides, value: d.value, dropped: d.dropped })), characterId: r.characterId, at };
}

// ------------------------------------------------------------------ the world through the ages
/** The political map at one moment. `cells` is the packed raster of owners. */
export interface PublicWorld {
  id: Id; w: number; h: number; image?: Id | null; color?: string; gw: number; gh: number; cells: string;
  realms: { k: number; name: string; color: string; arms?: Record<string, any>; image?: Id | null }[];
  pins: { id: Id; x: number; y: number; name: string; type: string; state?: string }[];
  /** where the group is, today only */
  party?: { x: number; y: number } | null;
  stand: { id: Id; name: string; text?: string; date: string };
}
/** Field by field. The caller has already left out realms and places nobody knows. */
export const worldForPlayers = (m: Entity<any>, x: Pick<PublicWorld, 'gw' | 'gh' | 'cells' | 'realms' | 'pins' | 'party' | 'stand'>): PublicWorld => ({
  id: m.id, w: m.data.w, h: m.data.h, image: m.data.background?.assetId, color: m.data.background?.color, gw: x.gw, gh: x.gh, cells: x.cells,
  realms: x.realms.map((r) => pick(r, ['k', 'name', 'color', 'arms', 'image']) as PublicWorld['realms'][number]), pins: x.pins.map((p) => pick(p, ['id', 'x', 'y', 'name', 'type', 'state']) as PublicWorld['pins'][number]),
  party: x.party ? { x: x.party.x, y: x.party.y } : null, stand: pick(x.stand, ['id', 'name', 'text', 'date']) as PublicWorld['stand'],
});
