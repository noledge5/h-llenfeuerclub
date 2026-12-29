import { faceOf } from '@/core/portrait';
import { DAY, gameDate } from '@/core/clock';
import { tempo, treffe } from '@/core/gestalt';
import { ABILITIES } from '@/core/rules';
import { stageForPlayers, type StageState } from '@/core/stage';
import type { CharacterData, Entity, Id, Kind, Pt, StatBlock, Token } from '@/core/types';
import { combatForPlayers, companionForOwner, forPlayers, mapForDevice, type PublicCombat, type PublicRoll } from '@/core/visibility';
import { knows, sealText } from '@/modules/handouts/cipher';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { BEGLEITER, wildFrei, wildGrenzen, wildNein, wegText } from '@/modules/charaktere/gestaltRegeln';
import { publicStronghold } from '@/modules/festungen/public';
import { publicShip } from '@/modules/schiffe/public';
import { publicShop } from '@/modules/handel/public';
import { publicPuzzle } from '@/modules/raetsel/moves';
import { publicGame, type Table } from '@/modules/raetsel/kneipe/tisch';
import { publicWorld, type Weltquelle } from '@/modules/welt/wandel/oeffentlich';
import { reichweite } from './bewegung';
import type { FernQuelle } from './fern';
import { lesbar } from './sync';
import { type Bildwunsch, bildFuer } from './portraet';
import { type Antrag, dingeFuer, tatFuer, zauberFuer } from './tat';
import { RECHTE, type BogenWunsch, type ChatMsg, type Rechte, type Runde, type Teile, type TeilKampf, type Teilnehmer, type Umfrage, type Wunsch } from './typen';

/** Everything the game master's browser knows. Raw, with all secrets. It goes into teileFuer() and never anywhere else. */
export interface Quelle {
  runde: Runde; stage: StageState; campaign?: Entity<any>; stageEntity?: Entity<any>; map?: Entity<'map'>; combat?: Entity<'combat'>; roll?: PublicRoll | null; rolls: PublicRoll[];
  /** entities of the campaign */
  entities: Entity<any>[]; characters: Entity<'character'>[]; items: Map<Id, Entity<any>>; chat: ChatMsg[];
  /** picture of a token or hero without an own one */
  bilder: Map<Id, Id>;
  /** the tavern game, only while it is on the stage */
  spiel?: Table | null;
  /** the political map, only while it is on the stage */
  welt?: Weltquelle | null;
  /** monster entries: known shapes of the heroes, stat blocks of companions */
  wesen?: Map<Id, Entity<any>>;
  /** picture of the map with the fog baked in */
  kartenbild?: Id | null; erkundet?: (p: Pt) => boolean;
  /** handouts pushed to one person */
  zettel: Record<string, { id: Id; at: number }>;
  /** deeds from the phones that wait for a yes, and the last answers */
  antraege?: Antrag[];
  /** pictures from the phones, by player, without the files */
  portraets?: Record<string, Bildwunsch>;
  /** the fight in preparation for which everybody rolls */
  vorbereitung?: Entity<'combat'>;
  /** only loaded while a remote control is coupled */
  fern?: FernQuelle;
}
const WISSEN: ReadonlySet<Kind> = new Set<Kind>(['quest', 'npc', 'place', 'faction', 'lore', 'handout', 'event', 'item', 'monster', 'session', 'note', 'tracker']);
export const rechteVon = (r: Runde, t?: Teilnehmer): Rechte => ({ ...RECHTE, ...r.rechte, ...(t?.rechte ?? {}) });

/** [[Real name|what the group reads]]: the name behind a link is the game master's business. */
export const ohneLinks = <T,>(v: T): T => (typeof v === 'string' ? (v.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a) as T) : Array.isArray(v) ? (v.map(ohneLinks) as T) : v && typeof v === 'object' ? (Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ohneLinks(x)])) as T) : v);
/**
 * A handout in another script. Whoever knows the language gets the text with its translation. Everybody else gets the
 * same sheet with glyph codes instead of letters, or the text could be read in the page source. The body is never drawn
 * on the sheet and may hold the translation, so it stays at home.
 */
function handoutFuer(e: Entity<any>, sprachen?: string[]): Entity<any> {
  const d = e.data ?? {};
  if (e.kind !== 'handout' || !d.language || d.translated) return e;
  if (knows(sprachen, d.language)) return { ...e, data: { ...d, translated: true } };
  return { ...e, body: undefined, summary: undefined, data: { ...d, translated: undefined, text: sealText(ohneLinks(d.text ?? '')) } };
}
/** Shop or stronghold on the stage, with today's prices and the light of the hour. */
export function ortFuer(e: Entity<any> | undefined, campaign: Entity<any> | undefined, find: (id: Id) => Entity<any> | undefined): Pick<Parameters<typeof stageForPlayers>[1], 'shop' | 'stronghold' | 'ship' | 'night'> {
  const time = campaign?.data?.time ?? 0;
  return { shop: publicShop(e, (id) => (id ? find(id) : undefined), Math.floor(time / DAY)), stronghold: publicStronghold(e), ship: publicShip(e), night: gameDate(time).night };
}
/** Everything that follows this hero: companions with an entry, and summoned creatures on the map that is shown. */
export function gefolge(hero: Id, q: Pick<Quelle, 'entities' | 'wesen'>, map?: Entity<'map'> | null) {
  const nah = q.entities.filter((e): e is Entity<'npc'> => e.kind === 'npc' && !e.deletedAt && e.data.begleiter?.von === hero), tokens = map?.data.tokens ?? [];
  const eigene = nah.map((e) => ({ id: e.id, name: e.name, art: BEGLEITER[e.data.begleiter!.art as keyof typeof BEGLEITER]?.name ?? 'Begleiter', image: faceOf(e), hp: e.data.begleiter!.hp, maxHp: e.data.begleiter!.maxHp, ac: e.data.begleiter!.ac as number | undefined, token: tokens.find((t) => t.entityId === e.id), block: (q.wesen?.get(e.data.statblockId ?? '')?.data ?? {}) as Partial<StatBlock> }));
  const gerufen = tokens.filter((t) => t.begleiterVon === hero && !t.dead && !t.hidden && !nah.some((e) => e.id === t.entityId)).map((t) => ({ id: t.id, name: t.name, art: 'Beschworen', image: t.image, hp: t.hp ?? 1, maxHp: t.maxHp ?? 1, ac: undefined, token: t, block: (q.wesen?.get(t.entityId ?? '')?.data ?? {}) as Partial<StatBlock> }));
  return [...eigene, ...gerufen];
}
export const gangVon = (b: { hp: number; block: Partial<StatBlock>; token?: Token }) => ({ hp: b.hp, speed: b.block.speed ? tempo({ speed: b.block.speed }) : 9, conditions: (b.token?.conditions ?? []).map((id) => ({ id })) });
/** The projection of one player. Pure. Everything that leaves the game master's browser is built here. */
export function teileFuer(id: string, q: Quelle): Teile {
  const ich = q.runde.teilnehmer[id], cid = ich?.characterId ?? null, alle = Object.values(q.runde.teilnehmer).filter((t) => !t.fern), rechte = rechteVon(q.runde, ich);
  const held = q.characters.find((c) => c.id === cid && !c.deletedAt), itemOf = (x: Id) => q.items.get(x), sprachen = held?.data.languages;
  const taken = new Set(alle.map((t) => t.characterId).filter(Boolean)), u = q.runde.umfrage;
  const clean = (e: Entity<any>): Entity<any> => ({ ...e, updatedAt: e.createdAt, campaignId: null, source: undefined });
  const see = (e: Entity<any>): Entity<any> | null => { const p = forPlayers(e, cid, itemOf); return p && clean(handoutFuer(p, sprachen)); };

  const buehne = stageForPlayers(q.stage, { campaign: q.campaign, entity: q.stageEntity, combat: combatForPlayers(q.combat), puzzle: publicPuzzle(q.stageEntity), game: publicGame(q.stage.mode === 'spiel' ? q.spiel : null, cid), world: q.stage.mode === 'welt' ? publicWorld(q.welt, q.stage.welt?.stand, cid) : null, ...ortFuer(q.stageEntity, q.campaign, (x) => q.items.get(x) ?? q.entities.find((e) => e.id === x)), roll: q.roll });
  if (buehne.handout) { const { mapId: _, ...h } = handoutFuer({ kind: 'handout', data: buehne.handout } as Entity<any>, sprachen).data; buehne.handout = h; }
  if (buehne.person) buehne.person = clean(buehne.person);

  const folge = held ? gefolge(held.id, q, q.stage.mode === 'karte' ? q.map : null) : [];
  let karte: Teile['karte'] = null;
  if (q.stage.mode === 'karte' && q.map && !q.map.deletedAt) {
    const data = mapForDevice(q.map.data, q.erkundet), own = data.tokens.find((t) => cid && t.entityId === cid);
    data.tokens = data.tokens.map((t) => ({ ...t, image: t.image ?? q.bilder.get(t.id) ?? null, figureId: undefined }));
    data.background = { color: data.background?.color, assetId: q.kartenbild ?? null };
    const da = new Set(data.tokens.map((t) => t.id)), sperre = 'Die Spielleitung bewegt gerade die Figuren.', m = q.map.data;
    const raw = own && q.map.data.tokens.find((t) => t.id === own.id);
    karte = {
      id: q.map.id, titel: q.stage.title, bild: q.kartenbild ?? null,
      karte: { id: q.map.id, kind: 'map', campaignId: null, name: 'Karte', tags: [], links: [], visibility: 'players', createdAt: 0, updatedAt: 0, data },
      zug: own && raw && held ? { tokenId: own.id, ...(rechte.bewegen ? reichweite(m, raw, aufRoss(raw, held.data, folge), q.combat) : { max: 0, grund: sperre }) } : null,
      zuege: folge.filter((f) => f.token && da.has(f.token.id)).map((f) => ({ tokenId: f.token!.id, ...(rechte.bewegen ? reichweite(m, f.token!, gangVon(f), q.combat, true) : { max: 0, grund: sperre }) })),
    };
  }
  let bogen: Teile['bogen'] = null;
  if (held) {
    const p = forPlayers(held, held.id, itemOf) as Entity<'character'>;
    bogen = { ...clean(p), image: p.image ?? q.bilder.get(p.id), data: { ...p.data, werte: werte(p, q.items) } } as Entity<'character'>;
  }
  const w = (bogen?.data as { werte?: Werte | null } | undefined)?.werte ?? null, find = (x: Id) => q.items.get(x);
  const z = q.zettel[id], blatt = z && q.entities.find((e) => e.id === z.id), sheet = blatt ? forPlayers({ ...blatt, visibility: 'players' }, cid, itemOf) : null;
  return ohneLinks<Teile>({
    runde: {
      kampagne: q.campaign?.name ?? 'Runde', untertitel: q.campaign?.data?.subtitle,
      du: { id, name: ich?.name ?? '', characterId: held ? cid : null, bereit: !!ich?.bereit, hand: !!ich?.hand, rechte },
      gruppe: alle.map((t) => { const c = q.characters.find((x) => x.id === t.characterId); return { id: t.id, name: t.name, figur: c?.name, image: c && (faceOf(c) ?? q.bilder.get(c.id)), online: t.online, bereit: t.bereit, hand: !!t.hand }; }),
      frei: q.runde.freieWahl ? q.characters.filter((c) => !c.deletedAt && !taken.has(c.id)).map((c) => ({ id: c.id, name: c.name, text: heldText(c.data), image: faceOf(c) ?? q.bilder.get(c.id) })) : [],
      freieWahl: q.runde.freieWahl,
      umfrage: u ? { id: u.id, frage: u.frage, optionen: u.optionen, meine: u.stimmen[id] ?? null, offen: u.offen, ergebnis: u.offen ? null : zaehle(u) } : null,
    },
    kampf: held ? kampfFuer(held.id, q, combatForPlayers(q.combat)) : null, taten: (q.antraege ?? []).filter((a) => a.von === id).slice(-4).reverse().map(tatFuer),
    buch: held && bogen ? { zauber: zauberFuer(held, w, find), dinge: dingeFuer(bogen.data.inventory, held.id, find) } : null,
    portraet: bildFuer(q.portraets?.[id]),
    buehne, karte, bogen, gestalten: held ? gestaltenFuer(held, folge, q) : null,
    wissen: q.entities.filter((e) => WISSEN.has(e.kind)).sort((a, b) => b.updatedAt - a.updatedAt).map(see).filter((e): e is Entity<any> => !!e).slice(0, 300),
    chat: q.chat.filter((m) => lesbar(m, id)).slice(-100),
    wuerfe: q.rolls.slice(0, 20),
    zettel: sheet ? { id: `${z.id}:${z.at}`, at: z.at, blatt: clean(handoutFuer(sheet, sprachen)) } : null,
    // also overwrites what the server still keeps for a phone that is no remote control any more
    fern: null, fernwerte: null,
  });
}
/** Own turn and own actions. The order comes from the public view, so nobody hidden shows through „gleich“. */
function kampfFuer(cid: Id, q: Quelle, pub: PublicCombat | null): TeilKampf | null {
  const roll = q.vorbereitung?.data.combatants.find((c) => c.entityId === cid);
  if (roll && roll.initiative === null) return { runde: 0, pause: false, dran: false, gleich: false, used: { aktion: false, bonus: false, reaktion: false }, initiative: true };
  const ich = q.combat?.data.combatants.find((c) => c.entityId === cid);
  if (!pub || !ich || ich.dead) return null;
  const live = pub.order.filter((c) => c.state !== 'besiegt' || c.entityId === cid), at = live.findIndex((c) => c.active), dran = !pub.paused && pub.activeId === ich.id, wer = q.stage.showInitiative ? live[at] : undefined;
  return { runde: pub.round, pause: pub.paused, dran, gleich: !dran && at >= 0 && q.stage.showInitiative && live[(at + 1) % live.length]?.id === ich.id, wer: wer?.name, used: { aktion: !!ich.used?.aktion, bonus: !!ich.used?.bonus, reaktion: !!ich.used?.reaktion } };
}
export const heldText = (d: Partial<CharacterData>) => [d.species, (d.classes ?? []).map((c) => `${c.name} ${c.level}`).join(', ')].filter(Boolean).join(', ');
export const zaehle = (u: Umfrage) => u.optionen.map((_, i) => Object.values(u.stimmen).filter((v) => v === i).length);

/** Numbers for the phone, computed from the filtered sheet, so nothing unidentified shines through. */
export interface Werte { ac: number; initiative: number; speed: number; speeds?: Record<string, number>; passive: number; pb: number; d20: number; mods: Record<string, number>; saves: Record<string, { value: number; prof: boolean }>; skills: Record<string, { value: number; prof: number }>; attacks: { id: string; name: string; bonus: number; damage: string; note?: string; type?: string; range?: string }[]; slots: { level: number; max: number }[]; casting: { name: string; dc: number; attack: number }[] }
export function werte(e: Entity<'character'>, items: Map<Id, Entity<any>>): Werte | null {
  try {
    const known = new Map([...items].filter(([, i]) => !i.data?.unidentified)), x = deriveCharacter(e, known);
    const slots = x.slots.map((max, i) => ({ level: i + 1, max })).filter((s) => s.max > 0);
    if (x.pact && !slots.some((s) => s.level === x.pact!.level)) slots.push({ level: x.pact.level, max: x.pact.count });
    return {
      ac: x.ac, initiative: x.initiative, speed: x.speed, speeds: x.speeds, passive: x.passive, pb: x.pb, d20: x.d20, mods: Object.fromEntries(ABILITIES.map((a) => [a.id, x.mods[a.id]])), saves: x.saves, skills: x.skills,
      attacks: x.attacks.slice(0, 12).map((a) => ({ id: a.id, name: a.name, bonus: a.bonus, damage: a.damage, note: a.note, type: a.type, range: a.range })), slots, casting: x.casting.map((c) => ({ name: c.name, dc: c.dc, attack: c.attack })),
    };
  } catch { return null; }
}

/** On a mount its legs count. */
export const aufRoss = (t: Token, d: CharacterData, folge: ReturnType<typeof gefolge>): CharacterData => { const r = t.reitet ? folge.find((f) => f.token?.id === t.reitet) : undefined; return r ? { ...d, gestalt: null, exhaustion: 0, speed: gangVon(r).speed } : d; };
/** Known shapes the rules allow, and the companions with their numbers. */
function gestaltenFuer(held: Entity<'character'>, folge: ReturnType<typeof gefolge>, q: Quelle): Teile['gestalten'] {
  const g = wildGrenzen(held.data), formen = g ? (held.data.formen ?? []).map((id) => q.wesen?.get(id)).filter((m): m is Entity<any> => !!m && !m.deletedAt && !wildNein(m, g)) : [];
  if (!formen.length && !folge.length && !held.data.gestalt) return null;
  return { formen: formen.map((m) => ({ id: m.id, name: m.name, image: faceOf(m) ?? null, text: `${m.data.hp} TP, RK ${m.data.ac}, ${wegText(m.data.speed)}` })), frei: wildFrei(held.data), begleiter: folge.map((f) => companionForOwner({ ...f, tokenId: f.token?.id }, f.block)) };
}

/** Ids of the pictures a projection shows. A device gets these and no others. */
export function bilderIn(teile: Teile): Set<Id> {
  const out = new Set<Id>();
  const walk = (o: any) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') { if (k === 'image' || k === 'face' || k === 'bild' || k === 'assetId' || k === 'picture') out.add(v); } else walk(v); } };
  walk(teile);
  return out;
}

// ------------------------------------------------------------------ wishes
const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null);
/** Wishes that only touch the room. Returns the same object when nothing changes. */
export function reduceRunde(r: Runde, von: string, w: Wunsch, partei: Id[], jetzt = Date.now()): Runde {
  const t = r.teilnehmer[von];
  if (!t) return r;
  const mit = (p: Partial<Teilnehmer>): Runde => ({ ...r, teilnehmer: { ...r.teilnehmer, [von]: { ...t, ...p } } });
  switch (w?.a) {
    case 'bereit': return mit({ bereit: !!w.an });
    case 'hand': return mit({ hand: w.an ? t.hand ?? jetzt : null });
    case 'figur': {
      if (!r.freieWahl) return r;
      if (w.characterId === null) return mit({ characterId: null });
      const other = Object.values(r.teilnehmer).some((x) => x.id !== von && x.characterId === w.characterId);
      return other || !partei.includes(w.characterId) ? r : mit({ characterId: w.characterId });
    }
    case 'stimme': {
      const u = r.umfrage, i = int(w.wahl, 0, 20);
      if (!u?.offen || u.id !== w.umfrage || i === null || i >= u.optionen.length) return r;
      return { ...r, umfrage: { ...u, stimmen: { ...u.stimmen, [von]: i } } };
    }
    default: return r;
  }
}
/** What a player may change on the own sheet, checked and clamped. null = nothing valid in it. */
export function bogenAenderung(c: CharacterData, w: BogenWunsch, slotMax: (level: number) => number = () => 9): Partial<CharacterData> | null {
  const out: Partial<CharacterData> = {};
  const hurt = int(w?.schaden, 0, 999), heal = int(w?.heilung, 0, 999), temp = int(w?.tempHp, 0, 999);
  if (hurt) { const { hp, maxHp, tempHp, gestalt } = treffe({ hp: c.hp, maxHp: c.maxHp, tempHp: c.tempHp ?? 0, gestalt: c.gestalt }, hurt).leib; out.tempHp = tempHp; out.hp = hp; if (c.gestalt) { out.maxHp = maxHp; out.gestalt = gestalt ?? null; } }
  else if (heal) { out.hp = Math.min(c.maxHp, c.hp + heal); if (c.hp <= 0) { out.deathSaves = { success: 0, fail: 0 }; out.conditions = (c.conditions ?? []).filter((x) => x.id !== 'bewusstlos'); } }
  else if (temp !== null) out.tempHp = temp;
  if (w?.platz) { const l = int(w.platz.stufe, 1, 9); if (l !== null) { const n = int(w.platz.used, 0, slotMax(l)); if (n !== null) out.slotsUsed = { ...c.slotsUsed, [l]: n }; } }
  if (w?.ressource) { const r = (c.resources ?? []).find((x) => x.id === w.ressource!.id), n = r ? int(w.ressource.used, 0, r.max) : null; if (r && n !== null) out.resources = c.resources.map((x) => (x.id === r.id ? { ...x, used: n } : x)); }
  if (w?.tod) { const s = int(w.tod.success, 0, 3), f = int(w.tod.fail, 0, 3); if (s !== null && f !== null) out.deathSaves = { success: s, fail: f }; }
  if (w?.konzentration === null) out.concentration = null;
  if (w?.inspirationWeg && c.inspiration) out.inspiration = false;
  if (w?.zustand && typeof w.zustand.id === 'string' && w.zustand.id.length < 40) { const rest = (c.conditions ?? []).filter((x) => x.id !== w.zustand!.id); out.conditions = w.zustand.an ? [...rest, { id: w.zustand.id }] : rest; }
  return Object.keys(out).length ? out : null;
}
