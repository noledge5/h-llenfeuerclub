import type { BusEventName } from '@/core/bus';
import { DEFAULT_CALENDAR, formatDuration, gameDate, type GameDate } from '@/core/clock';
import type { IconType } from '@/core/registry';
import { POWERS } from '@/core/homebrew';
import { ABILITIES, abilityName, CONDITIONS, conditionName, DAMAGE_TYPES, damageName, signed } from '@/core/rules';
import type { CalendarData, Entity, Id, Kind } from '@/core/types';
import Bell from '~icons/game-icons/ringing-bell';
import Book from '~icons/game-icons/open-book';
import Broken from '~icons/game-icons/broken-heart';
import Calendar from '~icons/game-icons/aztec-calendar-sun';
import Camp from '~icons/game-icons/campfire';
import Chain from '~icons/game-icons/domino-tiles';
import Chest from '~icons/game-icons/open-chest';
import Clock from '~icons/game-icons/clockwork';
import Coins from '~icons/game-icons/two-coins';
import Convince from '~icons/game-icons/convince';
import Crown from '~icons/game-icons/laurel-crown';
import Curtain from '~icons/game-icons/theater-curtains';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Door from '~icons/game-icons/wooden-door';
import Drops from '~icons/game-icons/dripping-blade';
import Eye from '~icons/game-icons/eyeball';
import Fire from '~icons/game-icons/fire-wave';
import Flag from '~icons/game-icons/flag-objective';
import Foot from '~icons/game-icons/footprint';
import Horn from '~icons/game-icons/trumpet';
import Lock from '~icons/game-icons/padlock-open';
import Moon from '~icons/game-icons/moon';
import Notes from '~icons/game-icons/musical-notes';
import Person from '~icons/game-icons/cowled';
import Place from '~icons/game-icons/village';
import Progress from '~icons/game-icons/progression';
import Quill from '~icons/game-icons/quill-ink';
import Rain from '~icons/game-icons/heavy-rain';
import Shield from '~icons/game-icons/rosa-shield';
import Skull from '~icons/game-icons/death-skull';
import Spell from '~icons/game-icons/magic-swirl';
import Sun from '~icons/game-icons/sunrise';
import Banner from '~icons/game-icons/vertical-banner';
import Swords from '~icons/game-icons/crossed-swords';
import Sword from '~icons/game-icons/broadsword';
import Trap from '~icons/game-icons/wolf-trap';
import Watch from '~icons/game-icons/stopwatch';
import Wolf from '~icons/game-icons/werewolf';
import { faelltUnter, steigtAuf } from './kern';

/** The language of the automations: triggers (Wenn), values (Und), actions (Dann). Pure data, no database. */
export type Namen = (id?: Id | null) => string;
export interface Wahl { value: string; label: string }
export interface Param {
  id: string; label: string;
  typ: 'text' | 'lang' | 'zahl' | 'auswahl' | 'eintrag' | 'schalter' | 'wuerfel' | 'klang' | 'musik' | 'effekt' | 'kartenteil' | 'teile';
  optionen?: Wahl[]; kinds?: Kind[]; teil?: 'tueren' | 'objekte' | 'figuren' | 'zonen';
  /** the thing that triggered the automation may stand here ('$wesen') */
  ausloeser?: string;
  min?: number; max?: number; step?: number;
  /** label of the empty choice */
  leer?: string; hinweis?: string; std?: any; pflicht?: boolean;
  wenn?: (p: Record<string, any>) => boolean;
}
export interface Kontext {
  event: string; payload: any; campaignId: Id | null; campaign?: Entity<'campaign'>; cal: CalendarData;
  /** what the event is about: creature, person, quest, place … */
  wesen?: Entity<any>;
  /** value before the event (trackers) */
  vorher?: number;
  get: (id?: Id | null) => Promise<Entity<any> | undefined>;
}
export interface Beispiel { wesen?: Entity<any>; campaign?: Entity<'campaign'>; karte?: Entity<any>; cal: CalendarData }
export interface AusloeserDef {
  id: string; bus: BusEventName; gruppe: string; label: string; icon: IconType; filter: Param[];
  satz: (f: Record<string, any>, n: Namen) => string;
  match?: (c: Kontext, f: Record<string, any>) => boolean;
  um?: (p: any) => Id | undefined | null;
  umKinds?: Kind[];
  beispiel: (f: Record<string, any>, b: Beispiel) => any;
}

export const istBoss = (p: any, e?: Entity<any>) => !!p?.boss || !!e?.tags?.some((t: string) => /boss|endgegner/i.test(t)) || !!e?.data?.boss || !!e?.data?.legendary?.count;
const leer = (v: any) => v === undefined || v === null || v === '';
const WESEN: Kind[] = ['monster', 'npc', 'character'];
const SEITEN: Wahl[] = [{ value: 'gegner', label: 'Gegner' }, { value: 'held', label: 'Heldinnen und Helden' }, { value: 'verbuendet', label: 'Verbündete' }, { value: 'neutral', label: 'Unbeteiligte' }];
const seite = (s?: string) => ({ gegner: 'ein Gegner', held: 'jemand aus der Gruppe', verbuendet: 'ein Verbündeter', neutral: 'ein Unbeteiligter' })[s ?? ''] ?? 'ein Wesen';
export const WETTER: Wahl[] = [['klar', 'klar'], ['wolkig', 'wolkig'], ['regen', 'Regen'], ['gewitter', 'Gewitter'], ['schnee', 'Schnee'], ['nebel', 'Nebel'], ['sturm', 'Sturm'], ['asche', 'Ascheregen']].map(([value, label]) => ({ value, label }));
export const QUESTSTATUS: Wahl[] = [['geruecht', 'Gerücht'], ['offen', 'offen'], ['aktiv', 'aktiv'], ['erledigt', 'erledigt'], ['gescheitert', 'gescheitert']].map(([value, label]) => ({ value, label }));
export const NPCSTATUS: Wahl[] = [{ value: 'lebt', label: 'lebt' }, { value: 'vermisst', label: 'vermisst' }, { value: 'tot', label: 'tot' }];
const MONDE: Wahl[] = [{ value: 'voll', label: 'Vollmond' }, { value: 'neu', label: 'Neumond' }, { value: 'zunehmend', label: 'zunehmend' }, { value: 'abnehmend', label: 'abnehmend' }];
const ZUSTAENDE: Wahl[] = CONDITIONS.map((c) => ({ value: c.id, label: c.name }));
/** read each time: a campaign may add its own */
const schadensarten = (): Wahl[] => DAMAGE_TYPES.map((d) => ({ value: d.id, label: d.name }));
const kraefte = (): Wahl[] => POWERS.map((p) => ({ value: p.id, label: p.name }));
const kraftName = (id?: string) => POWERS.find((p) => p.id === id)?.name ?? 'eine Kraft';
const aus = (o: Wahl[], v: any) => o.find((x) => x.value === v)?.label ?? String(v ?? '');
/** full or new moon last a night, everything else is waxing or waning */
export function mondphase(d: GameDate, cal: CalendarData): string {
  const cycle = cal.moons[0]?.cycle ?? 28, tag = Math.round(d.moon * cycle) % cycle, voll = Math.round(cycle / 2);
  return tag === voll ? 'voll' : tag === 0 ? 'neu' : tag < voll ? 'zunehmend' : 'abnehmend';
}
const datum = (c: Kontext, time?: number) => gameDate(time ?? c.campaign?.data.time ?? 0, c.cal ?? DEFAULT_CALENDAR);
const wesenPasst = (c: Kontext, f: Record<string, any>) => (leer(f.entityId) || c.wesen?.id === f.entityId || c.payload.entityId === f.entityId) && (leer(f.side) || c.payload.side === f.side || (!c.payload.side && (f.side === 'held') === (c.wesen?.kind === 'character'))) && (!f.boss || istBoss(c.payload, c.wesen));
const wer = (f: Record<string, any>, n: Namen) => (f.entityId ? n(f.entityId) : f.boss ? 'ein Boss' : seite(f.side));
const wesenFilter: Param[] = [
  { id: 'boss', label: 'Nur Bosse', typ: 'schalter' }, { id: 'side', label: 'Seite', typ: 'auswahl', optionen: SEITEN, leer: 'Alle Seiten', wenn: (f) => !f.entityId },
  { id: 'entityId', label: 'Bestimmtes Wesen', typ: 'eintrag', kinds: WESEN, leer: 'Jedes Wesen' },
];
const probe = (b: Beispiel, side = 'gegner') => ({ entityId: b.wesen?.id, name: b.wesen?.name ?? 'Aschenwyrm', side: b.wesen?.kind === 'character' ? 'held' : side });
const hpVon = (e?: Entity<any>) => Number(e?.data?.maxHp ?? e?.data?.hp ?? 100) || 100;

export const GRUPPEN = ['Kampf', 'Spieltisch', 'Geschichte', 'Personen & Mächte', 'Zeit & Wetter', 'Würfel & Beute'];
export const AUSLOESER: AusloeserDef[] = [
  // Kampf
  { id: 'creature.defeated', bus: 'creature.defeated', gruppe: 'Kampf', label: 'Ein Wesen wird besiegt', icon: Skull, filter: [{ id: 'wichtig', label: 'Nur Bosse und bekannte Personen', typ: 'schalter' }, ...wesenFilter], um: (p) => p.entityId, umKinds: ['monster', 'npc', 'character'],
    satz: (f, n) => `${f.wichtig && !f.entityId ? 'ein Boss oder eine bekannte Person' : wer(f, n)} besiegt wird`, match: (c, f) => (!f.wichtig || istBoss(c.payload, c.wesen) || c.wesen?.kind === 'npc') && wesenPasst(c, f),
    beispiel: (f, b) => ({ ...probe(b, f.side || 'gegner'), boss: !!f.boss || istBoss({}, b.wesen), xp: b.wesen?.data?.xp ?? 1800, cr: b.wesen?.data?.cr ?? 5, mapId: b.karte?.id }) },
  { id: 'creature.hp', bus: 'creature.damaged', gruppe: 'Kampf', label: 'Lebenspunkte fallen unter …', icon: Broken, um: (p) => p.entityId, umKinds: WESEN,
    filter: [{ id: 'percent', label: 'Schwelle in Prozent', typ: 'zahl', min: 1, max: 99, step: 5, std: 50 }, ...wesenFilter],
    satz: (f, n) => `${wer(f, n)} auf ${f.percent ?? 50} % Lebenspunkte fällt`,
    match: (c, f) => { const { hp, amount, maxHp } = c.payload; return maxHp > 0 && faelltUnter(((hp + amount) / maxHp) * 100, (hp / maxHp) * 100, Number(f.percent ?? 50)) && wesenPasst(c, f); },
    beispiel: (f, b) => { const maxHp = hpVon(b.wesen), hp = Math.max(1, Math.floor((maxHp * Number(f.percent ?? 50)) / 100)); return { ...probe(b, f.side || 'gegner'), boss: !!f.boss, hp, maxHp, amount: Math.max(1, Math.round(maxHp / 8)) }; } },
  { id: 'creature.damaged', bus: 'creature.damaged', gruppe: 'Kampf', label: 'Ein Wesen erleidet Schaden', icon: Drops, um: (p) => p.entityId, umKinds: WESEN,
    filter: [{ id: 'type', label: 'Schadensart', typ: 'auswahl', get optionen() { return schadensarten(); }, leer: 'Jede Art' }, { id: 'min', label: 'Mindestens', typ: 'zahl', min: 0, max: 500 }, ...wesenFilter],
    satz: (f, n) => `${wer(f, n)} ${f.min ? `mindestens ${f.min} ` : ''}${f.type ? `${damageName(f.type)}schaden` : 'Schaden'} erleidet`,
    match: (c, f) => (leer(f.type) || c.payload.type === f.type) && c.payload.amount >= Number(f.min || 0) && wesenPasst(c, f),
    beispiel: (f, b) => { const maxHp = hpVon(b.wesen); return { ...probe(b, f.side || 'gegner'), amount: Math.max(12, Number(f.min || 0)), type: f.type || 'feuer', hp: Math.round(maxHp * 0.7), maxHp }; } },
  { id: 'creature.condition', bus: 'creature.condition', gruppe: 'Kampf', label: 'Ein Zustand beginnt oder endet', icon: Chain, um: (p) => p.entityId, umKinds: WESEN,
    filter: [{ id: 'condition', label: 'Zustand', typ: 'auswahl', optionen: ZUSTAENDE, leer: 'Jeder Zustand' }, { id: 'art', label: 'Wann', typ: 'auswahl', optionen: [{ value: 'an', label: 'beginnt' }, { value: 'aus', label: 'endet' }], std: 'an' }],
    satz: (f) => `${f.condition ? `der Zustand „${conditionName(f.condition)}“` : 'ein Zustand'} ${f.art === 'aus' ? 'endet' : 'beginnt'}`,
    match: (c, f) => (leer(f.condition) || c.payload.condition === f.condition) && c.payload.on === (f.art !== 'aus'),
    beispiel: (f, b) => ({ ...probe(b), condition: f.condition || 'vergiftet', on: f.art !== 'aus' }) },
  { id: 'power.changed', bus: 'power.changed', gruppe: 'Kampf', label: 'Eine Kraft wird verbraucht oder kehrt zurück', icon: Spell, um: (p) => p.characterId, umKinds: ['character'],
    filter: [{ id: 'powerId', label: 'Kraft', typ: 'auswahl', get optionen() { return kraefte(); }, leer: 'Jede Kraft' }, { id: 'art', label: 'Wann', typ: 'auswahl', optionen: [{ value: 'verbraucht', label: 'wird verbraucht' }, { value: 'leer', label: 'ist aufgebraucht' }, { value: 'zurueck', label: 'kehrt zurück' }, { value: 'voll', label: 'ist wieder voll' }], std: 'verbraucht' }, { id: 'characterId', label: 'Bei wem', typ: 'eintrag', kinds: ['character'], leer: 'Bei jedem' }],
    satz: (f, n) => `${f.characterId ? `bei ${n(f.characterId)} ` : ''}${f.powerId ? `„${kraftName(f.powerId)}“` : 'eine Kraft'} ${{ leer: 'aufgebraucht ist', zurueck: 'zurückkehrt', voll: 'wieder voll ist' }[f.art as string] ?? 'verbraucht wird'}`,
    match: (c, f) => { const p = c.payload, art = f.art || 'verbraucht'; return (leer(f.powerId) || p.powerId === f.powerId) && (leer(f.characterId) || p.characterId === f.characterId) && (art === 'verbraucht' ? p.delta < 0 : art === 'leer' ? p.delta < 0 && p.left === 0 : art === 'voll' ? p.delta > 0 && p.left === p.max : p.delta > 0); },
    beispiel: (f, b) => { const auf = f.art === 'zurueck' || f.art === 'voll'; return { characterId: f.characterId || b.wesen?.id, name: b.wesen?.name ?? 'Eine Heldin', powerId: f.powerId || 'probe', power: kraftName(f.powerId), left: auf ? 3 : f.art === 'leer' ? 0 : 1, max: 3, delta: auf ? 1 : -1 }; } },
  { id: 'combat.started', bus: 'combat.started', gruppe: 'Kampf', label: 'Ein Kampf beginnt', icon: Swords, um: (p) => p.encounterId, umKinds: ['encounter'],
    filter: [{ id: 'boss', label: 'Nur mit Boss', typ: 'schalter' }, { id: 'encounterId', label: 'Bestimmte Begegnung', typ: 'eintrag', kinds: ['encounter'], leer: 'Jeder Kampf' }],
    satz: (f, n) => (f.encounterId ? `der Kampf „${n(f.encounterId)}“ beginnt` : f.boss ? 'ein Bosskampf beginnt' : 'ein Kampf beginnt'),
    match: (c, f) => (!f.boss || !!c.payload.boss) && (leer(f.encounterId) || c.payload.encounterId === f.encounterId),
    beispiel: (f, b) => ({ combatId: 'probe', encounterId: f.encounterId || b.wesen?.id, boss: !!f.boss, mapId: b.karte?.id }) },
  { id: 'combat.round', bus: 'combat.round', gruppe: 'Kampf', label: 'Eine Kampfrunde beginnt', icon: Watch,
    filter: [{ id: 'round', label: 'Runde', typ: 'zahl', min: 1, max: 99, std: 3 }, { id: 'jede', label: 'Danach immer wieder', typ: 'schalter', hinweis: 'Aus Runde 3 wird: jede dritte Runde' }, { id: 'encounterId', label: 'Bestimmte Begegnung', typ: 'eintrag', kinds: ['encounter'], leer: 'Jeder Kampf' }],
    satz: (f, n) => `${f.encounterId ? `im Kampf „${n(f.encounterId)}“ ` : ''}${f.jede ? `${Number(f.round ?? 3) === 1 ? 'jede' : `jede ${f.round ?? 3}.`} Runde beginnt` : `Runde ${f.round ?? 3} beginnt`}`,
    match: (c, f) => { if (!leer(f.encounterId) && c.payload.encounterId !== f.encounterId) return false; const n = Math.max(1, Number(f.round ?? 3)); return f.jede ? c.payload.round % n === 0 : c.payload.round === n; },
    beispiel: (f) => ({ combatId: 'probe', encounterId: f.encounterId, round: Number(f.round ?? 3) }) },
  { id: 'combat.ended', bus: 'combat.ended', gruppe: 'Kampf', label: 'Ein Kampf endet', icon: Horn,
    filter: [{ id: 'ausgang', label: 'Ausgang', typ: 'auswahl', optionen: [{ value: 'sieg', label: 'Sieg der Gruppe' }, { value: 'niederlage', label: 'Niederlage oder Flucht' }], leer: 'Egal wie' }],
    satz: (f) => (f.ausgang === 'sieg' ? 'die Gruppe einen Kampf gewinnt' : f.ausgang ? 'die Gruppe einen Kampf verliert' : 'ein Kampf endet'),
    match: (c, f) => leer(f.ausgang) || !!c.payload.victory === (f.ausgang === 'sieg'),
    beispiel: (f) => ({ combatId: 'probe', rounds: 4, victory: f.ausgang !== 'niederlage' }) },
  { id: 'spell.cast', bus: 'spell.cast', gruppe: 'Kampf', label: 'Ein Zauber wird gewirkt', icon: Spell, um: (p) => p.spellId, umKinds: ['spell'],
    filter: [{ id: 'spellId', label: 'Bestimmter Zauber', typ: 'eintrag', kinds: ['spell'], leer: 'Jeder Zauber' }],
    satz: (f, n) => (f.spellId ? `„${n(f.spellId)}“ gewirkt wird` : 'ein Zauber gewirkt wird'),
    match: (c, f) => leer(f.spellId) || c.payload.spellId === f.spellId || (!!c.wesen && c.wesen.id === f.spellId),
    beispiel: (f, b) => ({ spellId: f.spellId || b.wesen?.id, name: b.wesen?.name ?? 'Feuerball', effect: b.wesen?.data?.effect, mapId: b.karte?.id, to: [8, 6] }) },
  // Spieltisch
  { id: 'map.entered', bus: 'map.entered', gruppe: 'Spieltisch', label: 'Eine Figur betritt ein Gebiet', icon: Foot, um: (p) => p.mapId, umKinds: ['map'],
    filter: [{ id: 'mapId', label: 'Karte', typ: 'eintrag', kinds: ['map'], leer: 'Jede Karte' }, { id: 'objectId', label: 'In der Nähe von', typ: 'kartenteil', teil: 'objekte', leer: 'Überall auf der Karte', wenn: (f) => !!f.mapId }, { id: 'radius', label: 'Abstand in Feldern', typ: 'zahl', min: 0, max: 30, std: 2, wenn: (f) => !!f.objectId }, { id: 'zoneId', label: 'In der Zone', typ: 'kartenteil', teil: 'zonen', leer: 'Egal', wenn: (f) => !!f.mapId && !f.objectId }, { id: 'nurHelden', label: 'Nur Figuren der Gruppe', typ: 'schalter', std: true }],
    satz: (f, n) => `${f.nurHelden === false ? 'eine Figur' : 'eine Figur der Gruppe'} ${f.objectId ? 'in die Nähe des Objekts kommt' : f.zoneId ? 'die Zone betritt' : f.mapId ? `sich auf „${n(f.mapId)}“ bewegt` : 'ein Gebiet betritt'}`,
    match: (c, f) => {
      const p = c.payload, m = c.wesen?.data;
      if (!leer(f.mapId) && p.mapId !== f.mapId) return false;
      if (f.nurHelden !== false && m && (m.tokens ?? []).find((t: any) => t.id === p.tokenId)?.side !== 'held') return false;
      if (f.objectId) { const o = (m?.objects ?? []).find((x: any) => x.id === f.objectId); return !!o && Math.hypot(o.x - p.x, o.y - p.y) <= Number(f.radius ?? 2) + 0.71; }
      if (f.zoneId) { const z = (m?.zones ?? []).find((x: any) => x.id === f.zoneId); return !!z && imVieleck([p.x, p.y], z.points); }
      return true;
    },
    beispiel: (f, b) => { const m = b.karte?.data ?? b.wesen?.data, o = (m?.objects ?? []).find((x: any) => x.id === f.objectId), z = (m?.zones ?? []).find((x: any) => x.id === f.zoneId), t = (m?.tokens ?? []).find((x: any) => x.side === 'held'); return { mapId: f.mapId || b.wesen?.id || b.karte?.id, tokenId: t?.id ?? 'probe', name: t?.name ?? 'Eine Heldin', x: o?.x ?? mitte(z?.points)[0], y: o?.y ?? mitte(z?.points)[1] }; } },
  { id: 'map.door', bus: 'map.door', gruppe: 'Spieltisch', label: 'Eine Tür geht auf oder zu', icon: Door, um: (p) => p.mapId, umKinds: ['map'],
    filter: [{ id: 'art', label: 'Wann', typ: 'auswahl', optionen: [{ value: 'auf', label: 'wird geöffnet' }, { value: 'zu', label: 'wird geschlossen' }], std: 'auf' }, { id: 'mapId', label: 'Karte', typ: 'eintrag', kinds: ['map'], leer: 'Jede Karte' }, { id: 'wallId', label: 'Bestimmte Tür', typ: 'kartenteil', teil: 'tueren', leer: 'Jede Tür', wenn: (f) => !!f.mapId }],
    satz: (f, n) => `${f.wallId ? 'diese Tür' : 'eine Tür'}${f.mapId ? ` auf „${n(f.mapId)}“` : ''} ${f.art === 'zu' ? 'geschlossen' : 'geöffnet'} wird`,
    match: (c, f) => c.payload.open === (f.art !== 'zu') && (leer(f.mapId) || c.payload.mapId === f.mapId) && (leer(f.wallId) || c.payload.wallId === f.wallId),
    beispiel: (f, b) => ({ mapId: f.mapId || b.wesen?.id || b.karte?.id, wallId: f.wallId || (b.karte?.data?.walls ?? b.wesen?.data?.walls ?? []).find((w: any) => w.kind !== 'wand')?.id, open: f.art !== 'zu' }) },
  { id: 'map.object', bus: 'map.object', gruppe: 'Spieltisch', label: 'Truhe, Falle oder Hebel ändert sich', icon: Trap, um: (p) => p.mapId, umKinds: ['map'],
    filter: [{ id: 'type', label: 'Art', typ: 'auswahl', optionen: [{ value: 'truhe', label: 'Truhe' }, { value: 'falle', label: 'Falle' }, { value: 'hebel', label: 'Hebel' }, { value: 'portal', label: 'Portal' }, { value: 'gegenstand', label: 'Gegenstand' }], leer: 'Alles' }, { id: 'mapId', label: 'Karte', typ: 'eintrag', kinds: ['map'], leer: 'Jede Karte' }, { id: 'objectId', label: 'Bestimmtes Objekt', typ: 'kartenteil', teil: 'objekte', leer: 'Jedes', wenn: (f) => !!f.mapId }, { id: 'state', label: 'Neuer Zustand', typ: 'text', leer: 'egal', hinweis: 'zum Beispiel: offen, ausgelöst, an' }],
    satz: (f) => `${{ truhe: 'eine Truhe', falle: 'eine Falle', hebel: 'ein Hebel', portal: 'ein Portal', gegenstand: 'ein Gegenstand' }[f.type as string] ?? 'ein Objekt'} ${f.state ? `„${f.state}“ ist` : f.type === 'truhe' ? 'geöffnet wird' : f.type === 'falle' ? 'auslöst' : 'sich verändert'}`,
    match: (c, f) => { const o = (c.wesen?.data?.objects ?? []).find((x: any) => x.id === c.payload.objectId); return (leer(f.type) || (o?.type ?? raten(c.payload.name)) === f.type) && (leer(f.mapId) || c.payload.mapId === f.mapId) && (leer(f.objectId) || c.payload.objectId === f.objectId) && (leer(f.state) ? !/^(zu|geschlossen|aus|verschlossen|scharf)$/i.test(c.payload.state ?? '') : String(c.payload.state ?? '').toLowerCase().includes(String(f.state).toLowerCase())); },
    beispiel: (f, b) => { const m = b.karte?.data ?? b.wesen?.data, o = (m?.objects ?? []).find((x: any) => (f.objectId ? x.id === f.objectId : !f.type || x.type === f.type)); return { mapId: f.mapId || b.karte?.id || b.wesen?.id, objectId: o?.id ?? 'probe', name: o?.name ?? (f.type === 'falle' ? 'Falle' : f.type === 'hebel' ? 'Hebel' : 'Truhe'), state: f.state || (f.type === 'falle' ? 'ausgelöst' : 'offen') }; } },
  // Geschichte
  { id: 'scene.started', bus: 'scene.started', gruppe: 'Geschichte', label: 'Eine Szene beginnt', icon: Curtain, um: (p) => p.sceneId, umKinds: ['scene'], filter: [{ id: 'sceneId', label: 'Szene', typ: 'eintrag', kinds: ['scene'], leer: 'Jede Szene' }],
    satz: (f, n) => (f.sceneId ? `die Szene „${n(f.sceneId)}“ beginnt` : 'eine Szene beginnt'), match: (c, f) => leer(f.sceneId) || c.payload.sceneId === f.sceneId, beispiel: (f, b) => ({ sceneId: f.sceneId || b.wesen?.id, name: b.wesen?.name ?? 'Szene' }) },
  { id: 'scene.completed', bus: 'scene.completed', gruppe: 'Geschichte', label: 'Eine Szene ist geschafft', icon: Curtain, um: (p) => p.sceneId, umKinds: ['scene'], filter: [{ id: 'sceneId', label: 'Szene', typ: 'eintrag', kinds: ['scene'], leer: 'Jede Szene' }],
    satz: (f, n) => (f.sceneId ? `die Szene „${n(f.sceneId)}“ geschafft ist` : 'eine Szene geschafft ist'), match: (c, f) => leer(f.sceneId) || c.payload.sceneId === f.sceneId, beispiel: (f, b) => ({ sceneId: f.sceneId || b.wesen?.id, name: b.wesen?.name ?? 'Szene' }) },
  { id: 'quest.completed', bus: 'quest.completed', gruppe: 'Geschichte', label: 'Eine Quest wird abgeschlossen', icon: Flag, um: (p) => p.questId, umKinds: ['quest'], filter: [{ id: 'questId', label: 'Quest', typ: 'eintrag', kinds: ['quest'], leer: 'Jede Quest' }],
    satz: (f, n) => (f.questId ? `die Quest „${n(f.questId)}“ abgeschlossen wird` : 'eine Quest abgeschlossen wird'), match: (c, f) => leer(f.questId) || c.payload.questId === f.questId, beispiel: (f, b) => ({ questId: f.questId || b.wesen?.id, name: b.wesen?.name ?? 'Quest', xp: b.wesen?.data?.reward?.xp, gold: b.wesen?.data?.reward?.gold }) },
  { id: 'quest.updated', bus: 'quest.updated', gruppe: 'Geschichte', label: 'Eine Quest ändert ihren Stand', icon: Flag, um: (p) => p.questId, umKinds: ['quest'], filter: [{ id: 'questId', label: 'Quest', typ: 'eintrag', kinds: ['quest'], leer: 'Jede Quest' }, { id: 'status', label: 'Neuer Stand', typ: 'auswahl', optionen: QUESTSTATUS, leer: 'Egal' }],
    satz: (f, n) => `${f.questId ? `die Quest „${n(f.questId)}“` : 'eine Quest'} ${f.status ? `„${aus(QUESTSTATUS, f.status)}“ wird` : 'sich ändert'}`, match: (c, f) => (leer(f.questId) || c.payload.questId === f.questId) && (leer(f.status) || c.payload.status === f.status), beispiel: (f, b) => ({ questId: f.questId || b.wesen?.id, name: b.wesen?.name ?? 'Quest', status: f.status || 'aktiv' }) },
  { id: 'tracker.value', bus: 'tracker.changed', gruppe: 'Geschichte', label: 'Ein Tracker erreicht einen Wert', icon: Progress, um: (p) => p.trackerId, umKinds: ['tracker'], filter: [{ id: 'trackerId', label: 'Tracker', typ: 'eintrag', kinds: ['tracker'], leer: 'Jeder Tracker' }, { id: 'value', label: 'Ab Wert (leer = voll)', typ: 'zahl', min: 0, max: 9999 }],
    satz: (f, n) => `${f.trackerId ? `„${n(f.trackerId)}“` : 'ein Tracker'} ${leer(f.value) ? 'voll ist' : `${f.value} erreicht`}`,
    match: (c, f) => (leer(f.trackerId) || c.payload.trackerId === f.trackerId) && steigtAuf(c.vorher ?? 0, c.payload.value, leer(f.value) ? c.payload.max : Number(f.value)),
    beispiel: (f, b) => ({ trackerId: f.trackerId || b.wesen?.id, name: b.wesen?.name ?? 'Tracker', max: b.wesen?.data?.max ?? 6, value: leer(f.value) ? b.wesen?.data?.max ?? 6 : Number(f.value) }) },
  { id: 'tracker.reached', bus: 'tracker.reached', gruppe: 'Geschichte', label: 'Ein Tracker überschreitet eine Schwelle', icon: Progress, um: (p) => p.trackerId, umKinds: ['tracker'], filter: [{ id: 'trackerId', label: 'Tracker', typ: 'eintrag', kinds: ['tracker'], leer: 'Jeder Tracker' }],
    satz: (f, n) => `${f.trackerId ? `„${n(f.trackerId)}“` : 'ein Tracker'} eine Schwelle überschreitet`, match: (c, f) => leer(f.trackerId) || c.payload.trackerId === f.trackerId,
    beispiel: (f, b) => { const s = (b.wesen?.data?.thresholds ?? []).find((x: any) => !x.done) ?? b.wesen?.data?.thresholds?.[0]; return { trackerId: f.trackerId || b.wesen?.id, name: b.wesen?.name ?? 'Tracker', at: s?.at ?? 3, text: s?.text || 'Die Schwelle ist erreicht' }; } },
  { id: 'party.moved', bus: 'party.moved', gruppe: 'Geschichte', label: 'Die Gruppe reist an einen Ort', icon: Place, um: (p) => p.placeId, umKinds: ['place'], filter: [{ id: 'placeId', label: 'Ort', typ: 'eintrag', kinds: ['place'], leer: 'Jeder Ort' }],
    satz: (f, n) => `die Gruppe ${f.placeId ? `„${n(f.placeId)}“ erreicht` : 'einen neuen Ort erreicht'}`, match: (c, f) => leer(f.placeId) || c.payload.placeId === f.placeId, beispiel: (f, b) => ({ placeId: f.placeId || b.wesen?.id, name: b.wesen?.name ?? 'Ort' }) },
  { id: 'session.started', bus: 'session.started', gruppe: 'Geschichte', label: 'Die Sitzung beginnt', icon: Bell, filter: [], satz: () => 'die Sitzung beginnt', beispiel: () => ({ sessionId: 'probe', number: 1 }) },
  // Personen und Mächte
  { id: 'npc.status', bus: 'npc.status', gruppe: 'Personen & Mächte', label: 'Eine Person stirbt oder verschwindet', icon: Person, um: (p) => p.npcId, umKinds: ['npc'], filter: [{ id: 'status', label: 'Neuer Zustand', typ: 'auswahl', optionen: NPCSTATUS, std: 'tot', leer: 'Egal' }, { id: 'npcId', label: 'Person', typ: 'eintrag', kinds: ['npc'], leer: 'Jede Person' }],
    satz: (f, n) => `${f.npcId ? n(f.npcId) : 'eine Person'} ${{ tot: 'stirbt', vermisst: 'verschwindet', lebt: 'zurückkehrt' }[f.status as string] ?? 'ihren Zustand ändert'}`, match: (c, f) => (leer(f.npcId) || c.payload.npcId === f.npcId) && (leer(f.status) || c.payload.status === f.status), beispiel: (f, b) => ({ npcId: f.npcId || b.wesen?.id, name: b.wesen?.name ?? 'Eine Person', status: f.status || 'tot' }) },
  { id: 'npc.attitude', bus: 'npc.attitude', gruppe: 'Personen & Mächte', label: 'Die Haltung einer Person kippt', icon: Convince, um: (p) => p.npcId, umKinds: ['npc'], filter: [{ id: 'npcId', label: 'Person', typ: 'eintrag', kinds: ['npc'], leer: 'Jede Person' }, { id: 'richtung', label: 'Richtung', typ: 'auswahl', optionen: [{ value: 'auf', label: 'steigt auf' }, { value: 'unter', label: 'fällt auf' }], std: 'unter' }, { id: 'wert', label: 'Marke (−100 bis 100)', typ: 'zahl', min: -100, max: 100, step: 10, std: -50 }],
    satz: (f, n) => `die Haltung von ${f.npcId ? n(f.npcId) : 'jemandem'} auf ${f.wert ?? -50} ${f.richtung === 'auf' ? 'steigt' : 'fällt'}`,
    match: (c, f) => { const { attitude: a, delta: d } = c.payload, m = Number(f.wert ?? -50); return (leer(f.npcId) || c.payload.npcId === f.npcId) && (f.richtung === 'auf' ? steigtAuf(a - d, a, m) : faelltUnter(a - d, a, m)); },
    beispiel: (f, b) => ({ npcId: f.npcId || b.wesen?.id, name: b.wesen?.name ?? 'Eine Person', attitude: Number(f.wert ?? -50), delta: f.richtung === 'auf' ? 10 : -10 }) },
  { id: 'faction.reputation', bus: 'faction.reputation', gruppe: 'Personen & Mächte', label: 'Der Ruf bei einer Fraktion kippt', icon: Banner, um: (p) => p.factionId, umKinds: ['faction'], filter: [{ id: 'factionId', label: 'Fraktion', typ: 'eintrag', kinds: ['faction'], leer: 'Jede Fraktion' }, { id: 'richtung', label: 'Richtung', typ: 'auswahl', optionen: [{ value: 'auf', label: 'steigt auf' }, { value: 'unter', label: 'fällt auf' }], std: 'unter' }, { id: 'wert', label: 'Marke (−100 bis 100)', typ: 'zahl', min: -100, max: 100, step: 10, std: -30 }],
    satz: (f, n) => `der Ruf bei ${f.factionId ? n(f.factionId) : 'einer Fraktion'} auf ${f.wert ?? -30} ${f.richtung === 'auf' ? 'steigt' : 'fällt'}`,
    match: (c, f) => { const { reputation: a, delta: d } = c.payload, m = Number(f.wert ?? -30); return (leer(f.factionId) || c.payload.factionId === f.factionId) && (f.richtung === 'auf' ? steigtAuf(a - d, a, m) : faelltUnter(a - d, a, m)); },
    beispiel: (f, b) => ({ factionId: f.factionId || b.wesen?.id, name: b.wesen?.name ?? 'Eine Fraktion', reputation: Number(f.wert ?? -30), delta: f.richtung === 'auf' ? 10 : -10 }) },
  // Zeit und Wetter
  { id: 'time.midnight', bus: 'time.day', gruppe: 'Zeit & Wetter', label: 'Mitternacht schlägt', icon: Moon, filter: [{ id: 'mond', label: 'Mond', typ: 'auswahl', optionen: MONDE, leer: 'Jede Nacht' }],
    satz: (f) => `es Mitternacht schlägt${f.mond ? ` und ${{ voll: 'Vollmond ist', neu: 'Neumond ist', zunehmend: 'der Mond zunimmt', abnehmend: 'der Mond abnimmt' }[f.mond as string]}` : ''}`,
    match: (c, f) => leer(f.mond) || mondphase(datum(c, c.payload.time), c.cal) === f.mond,
    beispiel: (f, b) => { const cal = b.cal, start = Math.floor((b.campaign?.data.time ?? 0) / 1440) + 1; let day = start; for (; f.mond && day < start + 60 && mondphase(gameDate(day * 1440, cal), cal) !== f.mond; day++); return { day, time: day * 1440 }; } },
  { id: 'time.clock', bus: 'time.advanced', gruppe: 'Zeit & Wetter', label: 'Eine Uhrzeit ist erreicht', icon: Clock, filter: [{ id: 'stunde', label: 'Stunde', typ: 'zahl', min: 0, max: 23, std: 18 }, { id: 'minute', label: 'Minute', typ: 'zahl', min: 0, max: 59, step: 5, std: 0 }],
    satz: (f) => `es ${f.stunde ?? 18}:${String(f.minute ?? 0).padStart(2, '0')} Uhr wird`,
    match: (c, f) => { const m = Number(f.stunde ?? 18) * 60 + Number(f.minute ?? 0), { oldTime, time } = c.payload; return time > oldTime && Math.floor((time - m) / 1440) > Math.floor((oldTime - m) / 1440); },
    beispiel: (f, b) => { const t = Math.floor((b.campaign?.data.time ?? 0) / 1440) * 1440 + 1440 + Number(f.stunde ?? 18) * 60 + Number(f.minute ?? 0); return { minutes: 10, oldTime: t - 10, time: t }; } },
  { id: 'time.date', bus: 'time.day', gruppe: 'Zeit & Wetter', label: 'Ein Datum ist da', icon: Calendar, filter: [{ id: 'tag', label: 'Tag', typ: 'zahl', min: 1, max: 40, std: 1 }, { id: 'monat', label: 'Monat (Zahl)', typ: 'zahl', min: 1, max: 20, std: 1 }],
    satz: (f) => `der ${f.tag ?? 1}. Tag des ${f.monat ?? 1}. Monats beginnt`, match: (c, f) => { const d = datum(c, c.payload.time); return d.day === Number(f.tag ?? 1) && d.month + 1 === Number(f.monat ?? 1); },
    beispiel: (f, b) => { const start = Math.floor((b.campaign?.data.time ?? 0) / 1440) + 1; for (let day = start; day < start + 500; day++) { const d = gameDate(day * 1440, b.cal); if (d.day === Number(f.tag ?? 1) && d.month + 1 === Number(f.monat ?? 1)) return { day, time: day * 1440 }; } return { day: start, time: start * 1440 }; } },
  { id: 'rest.long', bus: 'rest.long', gruppe: 'Zeit & Wetter', label: 'Die Gruppe rastet lang', icon: Camp, filter: [], satz: () => 'die Gruppe lang rastet', beispiel: (_f, b) => ({ characterIds: b.campaign?.data.party ?? [] }) },
  { id: 'rest.short', bus: 'rest.short', gruppe: 'Zeit & Wetter', label: 'Die Gruppe rastet kurz', icon: Camp, filter: [], satz: () => 'die Gruppe kurz rastet', beispiel: (_f, b) => ({ characterIds: b.campaign?.data.party ?? [] }) },
  { id: 'weather.changed', bus: 'weather.changed', gruppe: 'Zeit & Wetter', label: 'Das Wetter schlägt um', icon: Rain, filter: [{ id: 'kind', label: 'Neues Wetter', typ: 'auswahl', optionen: WETTER, leer: 'Jedes Wetter' }],
    satz: (f) => (f.kind ? `das Wetter umschlägt (${aus(WETTER, f.kind)})` : 'das Wetter umschlägt'), match: (c, f) => leer(f.kind) || c.payload.kind === f.kind, beispiel: (f) => ({ kind: f.kind || 'gewitter', temperature: 9 }) },
  // Würfel und Beute
  { id: 'dice.crit', bus: 'dice.rolled', gruppe: 'Würfel & Beute', label: 'Eine 20 oder eine 1 fällt', icon: Dice, um: (p) => p.characterId, umKinds: ['character'], filter: [{ id: 'crit', label: 'Wurf', typ: 'auswahl', optionen: [{ value: 'treffer', label: 'natürliche 20' }, { value: 'patzer', label: 'natürliche 1' }], std: 'treffer' }],
    satz: (f) => `eine natürliche ${f.crit === 'patzer' ? '1' : '20'} fällt`, match: (c, f) => c.payload.crit === (f.crit || 'treffer') && !c.payload.secret, beispiel: (f, b) => ({ id: 'probe', expr: '1d20', total: f.crit === 'patzer' ? 1 : 20, crit: f.crit || 'treffer', by: b.wesen?.name ?? 'Eine Heldin', dice: [{ sides: 20, value: f.crit === 'patzer' ? 1 : 20 }], characterId: b.wesen?.id }) },
  { id: 'item.gained', bus: 'item.gained', gruppe: 'Würfel & Beute', label: 'Jemand erhält einen Gegenstand', icon: Chest, um: (p) => p.itemId, umKinds: ['item'], filter: [{ id: 'itemId', label: 'Gegenstand', typ: 'eintrag', kinds: ['item'], leer: 'Jeder Gegenstand' }],
    satz: (f, n) => `jemand ${f.itemId ? `„${n(f.itemId)}“` : 'einen Gegenstand'} erhält`, match: (c, f) => leer(f.itemId) || c.payload.itemId === f.itemId, beispiel: (f, b) => ({ itemId: f.itemId || b.wesen?.id, name: b.wesen?.name ?? 'Ein Fund' }) },
  { id: 'character.levelup', bus: 'character.levelup', gruppe: 'Würfel & Beute', label: 'Jemand steigt eine Stufe auf', icon: Crown, um: (p) => p.characterId, umKinds: ['character'], filter: [], satz: () => 'jemand eine Stufe aufsteigt', beispiel: (_f, b) => ({ characterId: b.wesen?.id, name: b.wesen?.name ?? 'Eine Heldin', level: 5 }) },
];
export const ausloeser = (id?: string) => AUSLOESER.find((a) => a.id === id);
const raten = (name = '') => (/truhe|kiste|schatulle/i.test(name) ? 'truhe' : /falle/i.test(name) ? 'falle' : /hebel|schalter/i.test(name) ? 'hebel' : /portal/i.test(name) ? 'portal' : '');
const mitte = (pts?: [number, number][]): [number, number] => (pts?.length ? [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] : [5, 5]);
export function imVieleck([x, y]: [number, number], pts: [number, number][]) {
  let drin = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin; }
  return drin;
}

// ---------------------------------------------------------------- values for conditions
export interface WertDef {
  id: string; gruppe: string; label: string; typ: 'zahl' | 'text' | 'auswahl' | 'janein' | 'eintrag'; optionen?: Wahl[];
  /** right side: which entities */ kinds?: Kind[];
  /** left side needs an entity: 'tracker.stand:<id>' */ von?: Kind[];
  /** only with these triggers */ nur?: string[];
  lies: (c: Kontext, e?: Entity<any>) => any;
  /** sentence for yes/no values */ ja?: string; nein?: string;
}
const HP = ['creature.hp', 'creature.damaged'], TOT = ['creature.defeated'];
export const fraktionenVon = (e?: Entity<any>): Id[] => (e ? [e.data?.factionId, ...(e.data?.factionIds ?? [])].filter(Boolean) : []);
export const WERTE: WertDef[] = [
  { id: 'event.percent', gruppe: 'Aus dem Auslöser', label: 'Lebenspunkte in Prozent', typ: 'zahl', nur: HP, lies: (c) => (c.payload.maxHp ? Math.round((c.payload.hp / c.payload.maxHp) * 100) : undefined) },
  { id: 'event.amount', gruppe: 'Aus dem Auslöser', label: 'Schaden', typ: 'zahl', nur: HP, lies: (c) => c.payload.amount },
  { id: 'event.type', gruppe: 'Aus dem Auslöser', label: 'Schadensart', typ: 'auswahl', get optionen() { return schadensarten(); }, nur: HP, lies: (c) => c.payload.type },
  { id: 'event.left', gruppe: 'Aus dem Auslöser', label: 'Verbleibende Anwendungen', typ: 'zahl', nur: ['power.changed'], lies: (c) => c.payload.left },
  { id: 'event.boss', gruppe: 'Aus dem Auslöser', label: 'Es ist ein Boss', typ: 'janein', ja: 'es ein Boss ist', nein: 'es kein Boss ist', nur: [...TOT, ...HP, 'combat.started'], lies: (c) => istBoss(c.payload, c.wesen) },
  { id: 'event.cr', gruppe: 'Aus dem Auslöser', label: 'Herausforderungsgrad', typ: 'zahl', nur: [...TOT, ...HP], lies: (c) => c.payload.cr ?? c.wesen?.data?.cr },
  { id: 'event.round', gruppe: 'Aus dem Auslöser', label: 'Kampfrunde', typ: 'zahl', nur: ['combat.round'], lies: (c) => c.payload.round },
  { id: 'event.total', gruppe: 'Aus dem Auslöser', label: 'Wurfergebnis', typ: 'zahl', nur: ['dice.crit'], lies: (c) => c.payload.total },
  { id: 'event.name', gruppe: 'Aus dem Auslöser', label: 'Name', typ: 'text', lies: (c) => c.payload.name ?? c.wesen?.name },
  { id: 'wesen.fraktion', gruppe: 'Aus dem Auslöser', label: 'Gehört zur Fraktion', typ: 'eintrag', kinds: ['faction'], nur: [...TOT, ...HP, 'npc.status', 'npc.attitude', 'creature.condition', 'quest.completed'], lies: (c) => [...fraktionenVon(c.wesen), ...(c.wesen?.links ?? []).map((l) => l.to)] },
  { id: 'wesen.schlagwort', gruppe: 'Aus dem Auslöser', label: 'Schlagwort', typ: 'text', lies: (c) => c.wesen?.tags ?? [] },
  { id: 'wesen.typ', gruppe: 'Aus dem Auslöser', label: 'Kreaturentyp', typ: 'text', nur: [...TOT, ...HP, 'creature.condition'], lies: (c) => c.wesen?.data?.type ?? c.wesen?.data?.species },
  { id: 'event.ziele', gruppe: 'Aus dem Auslöser', label: 'Alle Ziele erreicht', typ: 'janein', ja: 'alle Ziele erreicht sind', nein: 'noch Ziele offen sind', nur: ['quest.completed', 'quest.updated'], lies: (c) => (c.wesen?.data?.goals ?? []).every((g: any) => g.done || g.optional) },
  { id: 'welt.wetter', gruppe: 'Kampagne', label: 'Wetter', typ: 'auswahl', optionen: WETTER, lies: (c) => c.campaign?.data.weather?.kind },
  { id: 'welt.temperatur', gruppe: 'Kampagne', label: 'Temperatur', typ: 'zahl', lies: (c) => c.campaign?.data.weather?.temperature },
  { id: 'welt.nacht', gruppe: 'Kampagne', label: 'Es ist Nacht', typ: 'janein', ja: 'es Nacht ist', nein: 'es Tag ist', lies: (c) => datum(c).night },
  { id: 'welt.stunde', gruppe: 'Kampagne', label: 'Stunde', typ: 'zahl', lies: (c) => datum(c).hour },
  { id: 'welt.mond', gruppe: 'Kampagne', label: 'Mondphase', typ: 'auswahl', optionen: MONDE, lies: (c) => mondphase(datum(c, c.payload?.time), c.cal) },
  { id: 'welt.jahreszeit', gruppe: 'Kampagne', label: 'Jahreszeit', typ: 'auswahl', optionen: [{ value: 'fruehling', label: 'Frühling' }, { value: 'sommer', label: 'Sommer' }, { value: 'herbst', label: 'Herbst' }, { value: 'winter', label: 'Winter' }], lies: (c) => datum(c).season },
  { id: 'welt.ort', gruppe: 'Kampagne', label: 'Die Gruppe ist in', typ: 'eintrag', kinds: ['place'], lies: (c) => c.campaign?.data.locationId },
  { id: 'welt.gold', gruppe: 'Kampagne', label: 'Gold in der Gruppenkasse', typ: 'zahl', lies: (c) => c.campaign?.data.gold ?? 0 },
  { id: 'zufall', gruppe: 'Kampagne', label: 'Zufall (Wurf auf W100)', typ: 'zahl', lies: () => 1 + Math.floor(Math.random() * 100) },
  { id: 'besitz', gruppe: 'Bestimmter Eintrag', label: 'Die Gruppe besitzt', typ: 'janein', von: ['item'], ja: 'die Gruppe {x} besitzt', nein: 'die Gruppe {x} nicht besitzt', lies: () => undefined },
  { id: 'tracker.stand', gruppe: 'Bestimmter Eintrag', label: 'Stand eines Trackers', typ: 'zahl', von: ['tracker'], lies: (_c, e) => e?.data?.value },
  { id: 'quest.status', gruppe: 'Bestimmter Eintrag', label: 'Stand einer Quest', typ: 'auswahl', optionen: QUESTSTATUS, von: ['quest'], lies: (_c, e) => e?.data?.status },
  { id: 'quest.ziele', gruppe: 'Bestimmter Eintrag', label: 'Alle Ziele einer Quest erreicht', typ: 'janein', von: ['quest'], ja: 'alle Ziele von {x} erreicht sind', nein: 'bei {x} noch Ziele offen sind', lies: (_c, e) => !!e && (e.data?.goals ?? []).every((g: any) => g.done || g.optional) },
  { id: 'npc.status', gruppe: 'Bestimmter Eintrag', label: 'Zustand einer Person', typ: 'auswahl', optionen: NPCSTATUS, von: ['npc'], lies: (_c, e) => e?.data?.status },
  { id: 'npc.haltung', gruppe: 'Bestimmter Eintrag', label: 'Haltung einer Person', typ: 'zahl', von: ['npc'], lies: (_c, e) => e?.data?.attitude },
  { id: 'fraktion.ruf', gruppe: 'Bestimmter Eintrag', label: 'Ruf bei einer Fraktion', typ: 'zahl', von: ['faction'], lies: (_c, e) => e?.data?.reputation },
  { id: 'szene.fertig', gruppe: 'Bestimmter Eintrag', label: 'Szene ist geschafft', typ: 'janein', von: ['scene'], ja: 'die Szene {x} geschafft ist', nein: 'die Szene {x} noch offen ist', lies: (_c, e) => !!e?.data?.done },
];
export const teile = (left: string): [string, Id | undefined] => { const i = left.indexOf(':'); return i < 0 ? [left, undefined] : [left.slice(0, i), left.slice(i + 1)]; };
export const wert = (left: string) => WERTE.find((w) => w.id === teile(left)[0]);
/** 'das Wetter Regen ist', 'der Ruf bei Silberwacht unter -20 liegt' */
export function bedingungSatz(b: { left: string; op: string; right: any }, n: Namen): string {
  const w = wert(b.left), id = teile(b.left)[1], x = id ? `„${n(id)}“` : '…';
  if (!w) return 'eine Bedingung fehlt';
  const r = w.typ === 'auswahl' ? aus(w.optionen ?? [], b.right) || '…' : w.typ === 'eintrag' ? (b.right ? `„${n(b.right)}“` : '…') : leer(b.right) ? '…' : String(b.right).replace('-', '−');
  if (w.typ === 'janein') return ((b.right === false || b.right === 'false') !== (b.op === '!=') ? w.nein! : w.ja!).replace('{x}', x);
  if (w.id === 'zufall') return `der Zufall es will (${b.op === '<=' || b.op === '<' ? `${r} %` : `W100 ${b.op} ${r}`})`;
  if (w.id === 'wesen.fraktion') return `das Wesen ${b.op === '!=' ? 'nicht ' : ''}zu ${r} gehört`;
  if (w.id === 'welt.ort') return `die Gruppe ${b.op === '!=' ? 'nicht ' : ''}in ${r} ist`;
  const was = w.von ? ({ 'tracker.stand': `„${n(id)}“`, 'quest.status': `die Quest ${x}`, 'npc.status': n(id), 'npc.haltung': `die Haltung von ${n(id)}`, 'fraktion.ruf': `der Ruf bei ${n(id)}` } as Record<string, string>)[w.id] ?? x : ({ 'event.percent': 'das Leben (in %)', 'event.amount': 'der Schaden', 'event.left': 'der Rest der Kraft', 'event.type': 'die Schadensart', 'event.cr': 'der Herausforderungsgrad', 'event.round': 'die Runde', 'event.total': 'das Ergebnis', 'event.name': 'der Name', 'wesen.schlagwort': 'das Schlagwort', 'wesen.typ': 'der Kreaturentyp', 'welt.wetter': 'das Wetter', 'welt.temperatur': 'die Temperatur', 'welt.stunde': 'die Stunde', 'welt.mond': 'der Mond', 'welt.jahreszeit': 'die Jahreszeit', 'welt.gold': 'die Gruppenkasse' } as Record<string, string>)[w.id] ?? w.label;
  return b.op === 'enthaelt' ? `${was} ${r} enthält` : `${was} ${{ '=': '', '!=': 'nicht ', '>': 'über ', '<': 'unter ', '>=': 'mindestens ', '<=': 'höchstens ' }[b.op] ?? ''}${r} ist`;
}

// ---------------------------------------------------------------- actions
export interface AktionDef {
  id: string; gruppe: string; label: string; icon: IconType; params: Param[];
  satz: (p: Record<string, any>, n: Namen) => string;
  /** this parameter is editable right in the confirmation window */
  wert?: string;
  /** mood and announcements: gone after a moment, may run without asking. Everything else always waits for a yes. */
  fluechtig?: boolean;
}
export const AKTIONSGRUPPEN = ['Stimmung', 'Spieltisch', 'Belohnung', 'Geschichte', 'Welt', 'Für dich', 'Kettenreaktion'];
export const KETTENTEILE: Wahl[] = [
  { value: 'musik', label: 'Kampfmusik beenden' }, { value: 'beute', label: 'Beute' }, { value: 'ep', label: 'Erfahrungspunkte' }, { value: 'tot', label: 'Als besiegt markieren' }, { value: 'quests', label: 'Quests' },
  { value: 'chronik', label: 'Weltgeschichte' }, { value: 'ruf', label: 'Ruf' }, { value: 'szenen', label: 'Szenen und Ereignisse' }, { value: 'journal', label: 'Spielerjournal' }, { value: 'orte', label: 'Orte in der Nähe' },
];
const belohnung = (l?: { xp?: number; gold?: number }) => { const t = [l?.xp && `${l.xp} EP`, l?.gold && `${l.gold} GM`].filter(Boolean).join(', '); return t ? ` (Belohnung: ${t})` : ''; };
const vz = (v: any) => signed(Number(v ?? 0));
const kurz = (s: any, n = 60) => { const t = String(s ?? '').replace(/\{(\w)(\w*)\}/g, (_a, x: string, y: string) => `[${x.toUpperCase()}${y}]`).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t || '…'; };
const wem = (id: any, n: Namen, sonst: string) => (id === '$wesen' ? 'wer es ausgelöst hat' : id ? n(id) : sonst);
const ziel = (label: string, kinds: Kind[], extra: Partial<Param> = {}): Param => ({ id: 'id', label, typ: 'eintrag', kinds, pflicht: true, ...extra });
export const AKTIONEN: AktionDef[] = [
  { id: 'musik', fluechtig: true, gruppe: 'Stimmung', label: 'Musik wechseln', icon: Notes, wert: 'id', params: [{ id: 'id', label: 'Musik', typ: 'musik', leer: 'Stille', std: 'kampf' }], satz: (p, n) => (p.id ? `Musik „${musikName(p.id, n)}“ spielen` : 'Musik ausblenden') },
  { id: 'klang', fluechtig: true, gruppe: 'Stimmung', label: 'Geräusch abspielen', icon: Bell, params: [{ id: 'sound', label: 'Geräusch', typ: 'klang', std: 'glocke' }], satz: (p) => `Geräusch „${aus(KLAENGE, p.sound)}“ abspielen` },
  { id: 'effekt', fluechtig: true, gruppe: 'Stimmung', label: 'Effekt auf dem Spieltisch', icon: Fire, params: [{ id: 'effect', label: 'Effekt', typ: 'effekt', std: 'explosion' }, { id: 'size', label: 'Größe in Feldern', typ: 'zahl', min: 1, max: 30, std: 4 }], satz: (p, n) => `Effekt „${effektName(p.effect, n)}“ zeigen` },
  { id: 'wetter', gruppe: 'Stimmung', label: 'Wetter setzen', icon: Rain, wert: 'kind', params: [{ id: 'kind', label: 'Wetter', typ: 'auswahl', optionen: WETTER, std: 'gewitter' }, { id: 'temperature', label: 'Temperatur (leer = bleibt)', typ: 'zahl', min: -60, max: 60 }], satz: (p) => `Wetter ändern: ${aus(WETTER, p.kind)}` },
  { id: 'buehne', fluechtig: true, gruppe: 'Stimmung', label: 'Etwas auf dem Spielerbildschirm zeigen', icon: Eye, params: [{ id: 'id', label: 'Handout, Karte, Person, Rätsel, Laden, Festung, Schiff, Szene oder Ort', typ: 'eintrag', kinds: ['handout', 'map', 'npc', 'puzzle', 'shop', 'stronghold', 'ship', 'scene', 'place', 'monster'], leer: 'Nur Text' }, { id: 'title', label: 'Überschrift', typ: 'text' }, { id: 'text', label: 'Text', typ: 'lang' }], satz: (p, n) => `${p.id ? `„${n(p.id)}“` : `„${kurz(p.title || p.text, 40)}“`} auf dem Spielerbildschirm zeigen` },
  // Spieltisch
  { id: 'figur.zeigen', gruppe: 'Spieltisch', label: 'Verborgene Figuren aufdecken', icon: Eye, params: [{ id: 'wo', label: 'Welche', typ: 'auswahl', optionen: [{ value: 'nahe', label: 'Alle nahe beim Auslöser' }, { value: 'alle', label: 'Alle auf der Karte' }, { value: 'eine', label: 'Eine bestimmte Figur' }], std: 'nahe' }, { id: 'radius', label: 'Umkreis in Feldern', typ: 'zahl', min: 1, max: 60, std: 8, wenn: (p) => (p.wo ?? 'nahe') === 'nahe' }, { id: 'mapId', label: 'Karte', typ: 'eintrag', kinds: ['map'], leer: 'Karte des Auslösers', ausloeser: 'Karte des Auslösers' }, { id: 'tokenId', label: 'Figur', typ: 'kartenteil', teil: 'figuren', wenn: (p) => p.wo === 'eine' && !!p.mapId }, { id: 'verstecken', label: 'Stattdessen verbergen', typ: 'schalter' }], satz: (p) => `${p.wo === 'alle' ? 'alle Figuren der Karte' : p.wo === 'eine' ? 'eine Figur' : `Figuren im Umkreis von ${p.radius ?? 8} Feldern`} ${p.verstecken ? 'verbergen' : 'aufdecken'}` },
  { id: 'tuer', gruppe: 'Spieltisch', label: 'Tür öffnen oder schließen', icon: Door, params: [{ id: 'mapId', label: 'Karte', typ: 'eintrag', kinds: ['map'], pflicht: true }, { id: 'wallId', label: 'Tür', typ: 'kartenteil', teil: 'tueren', pflicht: true, wenn: (p) => !!p.mapId }, { id: 'zu', label: 'Schließen statt öffnen', typ: 'schalter' }], satz: (p, n) => `Tür auf „${n(p.mapId)}“ ${p.zu ? 'schließen' : 'öffnen'}` },
  { id: 'rettungswurf', fluechtig: true, gruppe: 'Spieltisch', label: 'Rettungswurf fordern', icon: Shield, wert: 'dc', params: [{ id: 'ability', label: 'Attribut', typ: 'auswahl', optionen: ABILITIES.map((a) => ({ value: a.id, label: a.name })), std: 'dex' }, { id: 'dc', label: 'Schwierigkeit', typ: 'zahl', min: 1, max: 30, std: 13 }, { id: 'wer', label: 'Wer', typ: 'auswahl', optionen: [{ value: 'gruppe', label: 'Die ganze Gruppe' }, { value: 'ausloeser', label: 'Nur wer es ausgelöst hat' }], std: 'gruppe' }, { id: 'wuerfeln', label: 'Die App würfelt', typ: 'schalter', hinweis: 'Aus: Du bekommst eine Ansage, gewürfelt wird am Tisch.' }, { id: 'folge', label: 'Bei Misslingen', typ: 'text', hinweis: 'zum Beispiel: 2W6 Stichschaden, sonst die Hälfte' }], satz: (p) => `Rettungswurf auf ${abilityName(p.ability ?? 'dex')} gegen SG ${p.dc ?? 13} ${p.wuerfeln ? 'würfeln' : 'ansagen'}` },
  { id: 'wuerfeln', fluechtig: true, gruppe: 'Spieltisch', label: 'Würfeln', icon: Dice, wert: 'expr', params: [{ id: 'expr', label: 'Formel', typ: 'wuerfel', std: '2d6' }, { id: 'label', label: 'Wofür', typ: 'text' }, { id: 'secret', label: 'Verdeckt', typ: 'schalter' }], satz: (p) => `${String(p.expr ?? '2d6').replace(/d/g, 'W')} würfeln${p.label ? ` (${kurz(p.label, 30)})` : ''}` },
  { id: 'schaden', gruppe: 'Spieltisch', label: 'Schaden zufügen oder heilen', icon: Drops, wert: 'expr', params: [{ id: 'expr', label: 'Wie viel', typ: 'wuerfel', std: '2d6' }, { id: 'heilen', label: 'Heilung statt Schaden', typ: 'schalter' }, { id: 'type', label: 'Schadensart', typ: 'auswahl', get optionen() { return schadensarten(); }, leer: 'Ohne Art', wenn: (p) => !p.heilen }, { id: 'wer', label: 'Wen', typ: 'auswahl', optionen: [{ value: 'gruppe', label: 'Die ganze Gruppe' }, { value: 'ausloeser', label: 'Wen es betrifft' }], std: 'gruppe' }],
    satz: (p) => `${p.wer === 'ausloeser' ? 'dem Betroffenen' : 'der Gruppe'} ${String(p.expr ?? '2d6').replace(/d/g, 'W')} ${p.heilen ? 'Trefferpunkte heilen' : p.type ? `${damageName(p.type)}schaden zufügen` : 'Schaden zufügen'}` },
  { id: 'kraft', gruppe: 'Spieltisch', label: 'Kraft verbrauchen oder auffüllen', icon: Spell, wert: 'delta', params: [{ id: 'powerId', label: 'Kraft', typ: 'auswahl', get optionen() { return kraefte(); }, leer: 'Bitte wählen', pflicht: true }, { id: 'delta', label: 'Anwendungen dazu (negativ: weg)', typ: 'zahl', min: -98, max: 98, std: 1 }, { id: 'wer', label: 'Wem', typ: 'auswahl', optionen: [{ value: 'gruppe', label: 'Der ganzen Gruppe' }, { value: 'ausloeser', label: 'Wen es betrifft' }], std: 'gruppe' }],
    satz: (p) => `${p.wer === 'ausloeser' ? 'dem Betroffenen' : 'der Gruppe'} ${Math.abs(Number(p.delta ?? 1))} × „${kraftName(p.powerId)}“ ${Number(p.delta ?? 1) < 0 ? 'nehmen' : 'geben'}` },
  { id: 'verwandeln', gruppe: 'Spieltisch', label: 'Jemanden verwandeln', icon: Wolf, params: [ziel('Wen', ['npc', 'character'], { ausloeser: 'Die Person des Auslösers' }), { id: 'monsterId', label: 'Wird zu', typ: 'eintrag', kinds: ['monster'], pflicht: true }], satz: (p, n) => `${wem(p.id, n, 'jemanden')} in „${n(p.monsterId)}“ verwandeln` },
  // Belohnung
  { id: 'ep', gruppe: 'Belohnung', label: 'Erfahrungspunkte geben', icon: Crown, wert: 'xp', params: [{ id: 'xp', label: 'Erfahrungspunkte', typ: 'zahl', min: 0, max: 999999, step: 50, std: 100 }, { id: 'jeder', label: 'Für jeden, nicht aufgeteilt', typ: 'schalter' }], satz: (p) => `${p.xp ?? 0} EP ${p.jeder ? 'an jeden geben' : 'auf die Gruppe verteilen'}` },
  { id: 'gold', gruppe: 'Belohnung', label: 'Gold in die Gruppenkasse', icon: Coins, wert: 'amount', params: [{ id: 'amount', label: 'Goldmünzen', typ: 'zahl', min: -999999, max: 999999, step: 10, std: 50 }], satz: (p) => (Number(p.amount) < 0 ? `${Math.abs(p.amount)} GM aus der Gruppenkasse nehmen` : `${p.amount ?? 0} GM in die Gruppenkasse legen`) },
  { id: 'gegenstand', gruppe: 'Belohnung', label: 'Gegenstand geben', icon: Sword, wert: 'characterId', params: [{ id: 'id', label: 'Gegenstand', typ: 'eintrag', kinds: ['item'], leer: 'Freier Name' }, { id: 'name', label: 'Name', typ: 'text', wenn: (p) => !p.id }, { id: 'qty', label: 'Anzahl', typ: 'zahl', min: 1, max: 999, std: 1 }, { id: 'characterId', label: 'Für', typ: 'eintrag', kinds: ['character'], leer: 'Erste Person der Gruppe' }], satz: (p, n) => `${Number(p.qty) > 1 ? `${p.qty} × ` : ''}„${p.id ? n(p.id) : kurz(p.name, 40)}“ an ${p.characterId ? n(p.characterId) : 'die Gruppe'} geben` },
  { id: 'tabelle', gruppe: 'Belohnung', label: 'Auf einer Zufallstabelle würfeln', icon: Dice, params: [{ id: 'id', label: 'Zufallstabelle', typ: 'eintrag', kinds: ['table'], leer: 'Schatz passend zum Gegner' }], satz: (p, n) => (p.id ? `auf „${n(p.id)}“ würfeln` : 'einen Schatz auswürfeln') },
  // Geschichte
  { id: 'szene.start', gruppe: 'Geschichte', label: 'Szene starten', icon: Curtain, params: [ziel('Szene', ['scene'])], satz: (p, n) => `Szene „${n(p.id)}“ starten` },
  { id: 'szene.fertig', gruppe: 'Geschichte', label: 'Szene abschließen', icon: Curtain, params: [ziel('Szene', ['scene'], { ausloeser: 'Die Szene des Auslösers' })], satz: (p, n) => `Szene ${p.id === '$wesen' ? 'des Auslösers' : `„${n(p.id)}“`} abschließen` },
  { id: 'freischalten', gruppe: 'Geschichte', label: 'Nächste Szene oder Ereignis freischalten', icon: Lock, wert: 'tage', params: [ziel('Szene oder Ereignis', ['scene', 'event']), { id: 'tage', label: 'In wie vielen Tagen (nur Ereignisse)', typ: 'zahl', min: 0, max: 3650, std: 0 }], satz: (p, n) => `„${n(p.id)}“ freischalten${Number(p.tage) > 0 ? ` (in ${p.tage} ${Number(p.tage) === 1 ? 'Tag' : 'Tagen'})` : ''}` },
  { id: 'quest.status', gruppe: 'Geschichte', label: 'Quest auf einen Stand setzen', icon: Flag, wert: 'status', params: [ziel('Quest', ['quest'], { ausloeser: 'Die Quest des Auslösers' }), { id: 'status', label: 'Stand', typ: 'auswahl', optionen: QUESTSTATUS, std: 'aktiv' }], satz: (p, n) => `Quest „${p.id === '$wesen' ? 'des Auslösers' : n(p.id)}“ ${p.status === 'erledigt' ? `abschließen${belohnung(p.lohn)}` : `auf „${aus(QUESTSTATUS, p.status)}“ setzen`}` },
  { id: 'quest.ziel', gruppe: 'Geschichte', label: 'Questziel abhaken', icon: Flag, params: [ziel('Quest', ['quest'], { ausloeser: 'Die Quest des Auslösers' }), { id: 'ziel', label: 'Ziel (Teil des Textes, leer = alle)', typ: 'text' }], satz: (p, n) => `Quest „${p.id === '$wesen' ? 'des Auslösers' : n(p.id)}“: ${p.text || p.ziel ? `Ziel „${kurz(p.text || p.ziel, 46)}“` : 'alle Ziele'} abhaken` },
  { id: 'quest.neu', gruppe: 'Geschichte', label: 'Neue Quest anlegen', icon: Quill, wert: 'name', params: [{ id: 'name', label: 'Titel', typ: 'text', pflicht: true }, { id: 'text', label: 'Beschreibung', typ: 'lang' }, { id: 'status', label: 'Stand', typ: 'auswahl', optionen: QUESTSTATUS, std: 'geruecht' }], satz: (p) => `Quest „${kurz(p.name, 40)}“ anlegen` },
  { id: 'tracker', gruppe: 'Geschichte', label: 'Tracker verändern', icon: Progress, wert: 'wert', params: [ziel('Tracker', ['tracker'], { ausloeser: 'Der Tracker des Auslösers' }), { id: 'modus', label: 'Wie', typ: 'auswahl', optionen: [{ value: 'plus', label: 'ändern um' }, { value: 'setzen', label: 'setzen auf' }], std: 'plus' }, { id: 'wert', label: 'Wert', typ: 'zahl', min: -9999, max: 9999, std: 1 }], satz: (p, n) => `Tracker „${p.id === '$wesen' ? 'des Auslösers' : n(p.id)}“ ${p.modus === 'setzen' ? `auf ${p.wert ?? 0} setzen` : `um ${vz(p.wert ?? 1)} ändern`}` },
  { id: 'notiz', gruppe: 'Geschichte', label: 'Notiz oder Journaleintrag schreiben', icon: Quill, wert: 'text', params: [{ id: 'name', label: 'Titel', typ: 'text', pflicht: true }, { id: 'text', label: 'Text', typ: 'lang' }, { id: 'journal', label: 'Ins Journal der Gruppe (für alle sichtbar)', typ: 'schalter' }], satz: (p) => `${p.journal ? 'Journal' : 'Notiz'}: „${kurz(p.name, 50)}“` },
  // Welt
  { id: 'ruf', gruppe: 'Welt', label: 'Ruf bei einer Fraktion ändern', icon: Banner, wert: 'delta', params: [ziel('Fraktion', ['faction'], { ausloeser: 'Die Fraktion der Person' }), { id: 'delta', label: 'Änderung', typ: 'zahl', min: -100, max: 100, step: 5, std: 10 }], satz: (p, n) => `Ruf bei ${p.id === '$wesen' ? 'ihrer Fraktion' : `„${n(p.id)}“`} um ${vz(p.delta)} ändern` },
  { id: 'haltung', gruppe: 'Welt', label: 'Haltung einer Person ändern', icon: Convince, wert: 'delta', params: [ziel('Person', ['npc'], { ausloeser: 'Die Person des Auslösers' }), { id: 'delta', label: 'Änderung', typ: 'zahl', min: -200, max: 200, step: 5, std: 10 }, { id: 'grund', label: 'Woran sie sich erinnert', typ: 'text' }], satz: (p, n) => `Haltung von ${wem(p.id, n, 'jemandem')} um ${vz(p.delta)} ändern` },
  { id: 'npc.status', gruppe: 'Welt', label: 'Zustand einer Person setzen', icon: Person, wert: 'status', params: [ziel('Person', ['npc'], { ausloeser: 'Die Person des Auslösers' }), { id: 'status', label: 'Zustand', typ: 'auswahl', optionen: NPCSTATUS, std: 'tot' }], satz: (p, n) => `${wem(p.id, n, 'jemanden')}: Zustand „${aus(NPCSTATUS, p.status)}“` },
  { id: 'besiegt', gruppe: 'Welt', label: 'Wesen als besiegt markieren', icon: Skull, params: [ziel('Wesen', ['monster', 'npc'], { ausloeser: 'Das Wesen des Auslösers' })], satz: (p, n) => `${wem(p.id, n, 'das Wesen')} als besiegt markieren` },
  { id: 'chronik', gruppe: 'Welt', label: 'Ereignis in die Weltgeschichte schreiben', icon: Book, wert: 'name', params: [{ id: 'name', label: 'Titel', typ: 'text', pflicht: true }, { id: 'text', label: 'Was geschah', typ: 'lang' }, { id: 'tage', label: 'In wie vielen Tagen (0 = jetzt)', typ: 'zahl', min: 0, max: 3650, std: 0 }], satz: (p) => `Weltgeschichte: „${kurz(p.name, 50)}“${Number(p.tage) > 0 ? ` in ${p.tage} Tagen` : ''}` },
  { id: 'ort', gruppe: 'Welt', label: 'Zustand eines Ortes ändern', icon: Place, wert: 'state', params: [ziel('Ort', ['place'], { ausloeser: 'Der Ort des Auslösers' }), { id: 'state', label: 'Neuer Zustand', typ: 'text', std: 'bedroht' }], satz: (p, n) => `Ort „${p.id === '$wesen' ? 'des Auslösers' : n(p.id)}“: Zustand „${kurz(p.state, 40)}“` },
  { id: 'zeit', gruppe: 'Welt', label: 'Zeit vergehen lassen', icon: Clock, wert: 'minuten', params: [{ id: 'minuten', label: 'Minuten', typ: 'zahl', min: 1, max: 525600, step: 10, std: 60 }], satz: (p) => `${formatDuration(Number(p.minuten ?? 60))} vergehen lassen` },
  { id: 'sichtbar', gruppe: 'Welt', label: 'Eintrag für die Gruppe freigeben', icon: Sun, params: [ziel('Eintrag', ['npc', 'place', 'quest', 'handout', 'faction', 'lore', 'event', 'item', 'monster'], { ausloeser: 'Der Eintrag des Auslösers' })], satz: (p, n) => `${p.id === '$wesen' ? 'den Auslöser' : `„${n(p.id)}“`} für die Gruppe freigeben` },
  // Für dich
  { id: 'meldung', fluechtig: true, gruppe: 'Für dich', label: 'Nachricht an dich', icon: Bell, params: [{ id: 'text', label: 'Text', typ: 'lang', pflicht: true, hinweis: '{name}, {ort}, {datum} und {uhrzeit} werden ersetzt' }], satz: (p) => `Dir sagen: „${kurz(p.text, 64)}“` },
  { id: 'phase', fluechtig: true, gruppe: 'Für dich', label: 'Nächste Boss-Phase ansagen', icon: Swords, params: [{ id: 'text', label: 'Text, falls das Monster keine Phasen hat', typ: 'lang', std: '{name} ist schwer getroffen. Phase 2 beginnt!' }], satz: () => 'die nächste Phase des Bosses ansagen' },
  { id: 'kette', gruppe: 'Kettenreaktion', label: 'Folgen aus den Verknüpfungen sammeln', icon: Chain, params: [{ id: 'teile', label: 'Was gesammelt wird', typ: 'teile', optionen: KETTENTEILE }], satz: () => 'alle Folgen aus den Verknüpfungen vorschlagen' },
];
export const aktion = (id?: string) => AKTIONEN.find((a) => a.id === id);
/** What still has to be chosen before a rule may run. */
export function luecken(d: { trigger: { event: string }; conditions: { left: string; right: any }[]; actions: { type: string; params: Record<string, any> }[] }): string[] {
  const out: string[] = [];
  if (!ausloeser(d.trigger?.event)) out.push('einen Auslöser');
  for (const b of d.conditions ?? []) { const w = wert(b.left); if (!w || (w.von && !teile(b.left)[1]) || (w.typ !== 'janein' && leer(b.right))) out.push(`die Bedingung „${w?.label ?? '…'}“`); }
  if (!d.actions?.length) out.push('mindestens eine Aktion');
  for (const a of d.actions ?? []) { const def = aktion(a.type); if (!def) { out.push('eine Aktion'); continue; } for (const p of def.params) if (p.pflicht && (!p.wenn || p.wenn(a.params ?? {})) && leer(a.params?.[p.id])) out.push(`${p.label} bei „${def.label}“`); }
  return out;
}
export const stdParams = (params: Param[]) => Object.fromEntries(params.filter((p) => p.std !== undefined).map((p) => [p.id, p.std]));

/** ids of the built-in sound engine, see src/core/sound.ts */
export const MUSIK: Wahl[] = [['dorf', 'Dorf'], ['reise', 'Reise'], ['staunen', 'Staunen'], ['geheimnis', 'Geheimnis'], ['unheimlich', 'Unheimlich'], ['kampf', 'Kampf'], ['boss', 'Boss'], ['sieg', 'Sieg'], ['ruhe', 'Ruhe']].map(([value, label]) => ({ value, label }));
export const KLAENGE: Wahl[] = [['glocke', 'Glocke'], ['donner', 'Donner'], ['bruellen', 'Gebrüll'], ['fanfare', 'Fanfare'], ['herzschlag', 'Herzschlag'], ['tuer', 'Tür'], ['truhe', 'Truhe'], ['falle', 'Falle'], ['muenzen', 'Münzen'], ['feuerball', 'Feuerball'], ['blitz', 'Blitz'], ['eis', 'Eis'], ['heilung', 'Heilung'], ['teleport', 'Teleport'], ['magie', 'Magie'], ['schwert', 'Schwert'], ['pfeil', 'Pfeil'], ['treffer', 'Treffer'], ['schritte', 'Schritte'], ['wuerfel', 'Würfel']].map(([value, label]) => ({ value, label }));
export const EFFEKTE: Wahl[] = [['explosion', 'Explosion'], ['feuerball', 'Feuerball'], ['blitz', 'Blitz'], ['kettenblitz', 'Kettenblitz'], ['eissturm', 'Eissturm'], ['donnerwelle', 'Donnerwelle'], ['tornado', 'Tornado'], ['heilung', 'Heilung'], ['segen', 'Segen'], ['strahlendes-leuchten', 'Strahlendes Leuchten'], ['runenkreis', 'Runenkreis'], ['portal', 'Portal'], ['beschwoerung', 'Beschwörung'], ['nekromantie', 'Nekromantie'], ['verdunkelung', 'Verdunkelung'], ['giftwolke', 'Giftwolke'], ['ranken', 'Ranken'], ['erdbeben', 'Erdbeben'], ['rauch', 'Rauch']].map(([value, label]) => ({ value, label }));
const musikName = (id: string, n: Namen) => MUSIK.find((m) => m.value === id.replace('eingebaut:', ''))?.label ?? n(id);
const effektName = (id: string, n: Namen) => EFFEKTE.find((m) => m.value === id)?.label ?? n(id);
export const aktionSatz = (a: { type: string; params: Record<string, any> }, n: Namen) => aktion(a.type)?.satz(a.params ?? {}, n) ?? 'unbekannte Aktion';
export const grossAnfang = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function satz(d: { trigger: { event: string; filter?: any }; conditions: any[]; actions: any[] }, n: Namen) {
  const t = ausloeser(d.trigger?.event), und = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} und ${x[x.length - 1]}`);
  return { wenn: t ? t.satz(d.trigger.filter ?? {}, n) : '…', und: und((d.conditions ?? []).map((b) => bedingungSatz(b, n))), dann: und((d.actions ?? []).map((a) => aktionSatz(a, n))) };
}
