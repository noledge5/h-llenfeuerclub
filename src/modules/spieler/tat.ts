import type { Ability, CharacterData, DamageType, Entity, Id, Token } from '@/core/types';
import { forPlayers, healthWord, mayKnow, type PublicCombat } from '@/core/visibility';
import { damageName } from '@/core/rules';
import { PROP_NAMES } from '@/modules/charaktere/regeln';
import { addDice, areaText, casting, componentText, forEdition, german, levelLine } from '@/modules/zauber/logic';
import type { Werte } from './projektion';
import type { TeilKarte } from './typen';

/** Attacks and spells that a player aims from the phone. Pure: the phone shows them, the game master's browser rolls and waits for a yes. */
export interface Wirkung { stufe: number; damage: { dice: string; type?: DamageType }[]; heal?: string }
export interface PublicZauber {
  id: string; name: string; level: number; bereit: boolean; kurz: string; zeile: string; zeit: string; weite: string; dauer: string; teile: string; text: string;
  konzentration: boolean; bonus: boolean; attack?: number; save?: { ability: Ability; dc: number; half: boolean }; /** once per slot level the hero has */ stufen: Wirkung[];
}
/** One deed of a player as the game master's browser keeps it (setting `spieler:antraege`). */
export interface Antrag {
  id: string; at: number; von: string; cid: Id; held: string; name: string; mapId?: Id | null; kampfId?: Id | null; quelle: 'aktion' | 'bonus' | 'reaktion'; spellId?: Id; effect?: string; stufe?: number; /** concentration it began, and what it ended */ konz?: { neu: string; alt: string | null };
  art: 'angriff' | 'rettung' | 'heilung' | 'zauber'; wurf?: number; krit?: 'treffer' | 'patzer'; /** armour class or what else decided, for the game master only */ gruende: string[]; dc?: number; half?: boolean;
  ziele: { key: Id; name: string; /** null = the game master decides */ trifft: boolean | null; info: string }[]; wuerfel: { dice: string; type?: DamageType }[]; teile: { dice: string; typ?: DamageType; wert: number }[];
  stand: 'offen' | 'ja' | 'nein' | 'weg'; ergebnis?: string;
}
/** What the player hears about it. No armour class, no saving throw. */
export interface PublicTat { id: string; at: number; name: string; an: string[]; wurf?: number; krit?: 'treffer' | 'patzer'; trifft?: boolean | null; summe?: number; art: Antrag['art']; stand: Antrag['stand']; ergebnis?: string }
export const summeVon = (a: Pick<Antrag, 'teile'>) => a.teile.reduce((n, t) => n + t.wert, 0);
export const tatFuer = (a: Antrag): PublicTat => ({ id: a.id, at: a.at, name: a.name, an: a.ziele.map((z) => z.name), wurf: a.wurf, krit: a.krit, /* the first guess of the app is for the game master, who has not spoken yet */ trifft: a.art === 'angriff' && a.stand !== 'offen' ? a.ziele[0]?.trifft : undefined, summe: a.teile.length ? summeVon(a) : undefined, art: a.art, stand: a.stand, ergebnis: a.ergebnis });

const stufeVon = (d: Pick<CharacterData, 'classes'>) => d.classes.reduce((s, c) => s + c.level, 0) || 1;
/** A library spell, or one of the campaign that this player may read. */
const lesbar = (e: Entity<any>, cid: Id) => !e.campaignId || mayKnow(e, cid);
export function zauberFuer(held: Entity<'character'>, w: Werte | null, find: (id: Id) => Entity<any> | undefined): PublicZauber[] {
  const d = held.data, cast = w?.casting[0], pb = w?.pb ?? 2, dc = cast?.dc ?? 8 + pb, attack = cast?.attack ?? pb, who = { level: stufeVon(d), mod: attack - pb };
  return (d.spells ?? []).map((s, i): PublicZauber => {
    const e = s.spellId ? find(s.spellId) : undefined, p = e && lesbar(e, held.id) ? (forPlayers({ ...e, visibility: 'players' }) as Entity<'spell'>) : null, bereit = !s.level || s.prepared !== false;
    if (!p) return { id: s.spellId ?? `n${i}`, name: s.name, level: s.level, bereit, kurz: '', zeile: s.level ? `${s.level}. Grad` : 'Zaubertrick', zeit: '', weite: '', dauer: '', teile: '', text: '', konzentration: false, bonus: false, stufen: s.level ? (w?.slots ?? []).filter((x) => x.level >= s.level).map((x) => ({ stufe: x.level, damage: [] })) : [{ stufe: 0, damage: [] }] };
    // the scaling rules stay behind with the full entry, only their result travels
    const { data: x, body } = forEdition(e as Entity<'spell'>, d.rules), wirkung = (stufe: number): Wirkung => { const c = casting(x, stufe, who), n = x.cantrip === 'strahlen' ? 1 : c.count; return { stufe, damage: c.damage.map((k) => ({ dice: addDice(k.expr, k.expr, n - 1), type: k.type })), heal: c.heal }; };
    const stufen = x.level ? (w?.slots ?? []).filter((k) => k.level >= x.level).map((k) => wirkung(k.level)) : [wirkung(0)], first = stufen[0] ?? wirkung(x.level);
    return {
      id: s.spellId!, name: s.name, level: x.level, bereit, zeile: levelLine(x), zeit: x.castingTime, weite: x.range, dauer: x.duration, teile: componentText(x.components ?? {}), text: [body, x.higher && `**Auf höheren Graden:** ${x.higher}`].filter(Boolean).join('\n\n'),
      konzentration: !!x.concentration, bonus: /bonus/i.test(x.castingTime), attack: x.attack ? attack : undefined, save: x.save ? { ability: x.save, dc, half: !!x.halfOnSave } : undefined, stufen,
      kurz: [first.damage.length && first.damage.map((k) => `${german(k.dice)}${k.type ? ` ${damageName(k.type)}` : ''}`).join(' + '), first.heal && `heilt ${german(first.heal)}`, x.area && !x.range.includes('(') && areaText(x.area), x.range].filter(Boolean).join(', '),
    };
  }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'de'));
}
const ART: Record<string, string> = { waffe: 'Waffe', ruestung: 'Rüstung', schild: 'Schild', schmuck: 'Schmuck', trank: 'Trank', schriftrolle: 'Schriftrolle', magisch: 'Magisch', werkzeug: 'Werkzeug', munition: 'Munition', reittier: 'Reittier' };
/** What a carried thing is. An unidentified one has no `itemId` in the projected bag and stays a riddle. */
export function dingeFuer(bag: { id: Id; itemId?: Id | null; note?: string }[] | undefined, cid: Id, find: (id: Id) => Entity<any> | undefined): Record<Id, { art?: string; text?: string }> {
  return Object.fromEntries((bag ?? []).flatMap((i) => {
    const e = i.itemId ? find(i.itemId) : undefined, p = e && lesbar(e, cid) ? forPlayers({ ...e, visibility: 'players' }) : null, w = p?.data.weapon;
    const text = [w && `${german(w.damage)} ${damageName(w.type)}${w.properties?.length ? `, ${w.properties.map((x: string) => PROP_NAMES[x] ?? x).join(', ')}` : ''}.`, p?.body, i.note].filter(Boolean).join('\n\n');
    return text || p ? [[i.id, { art: ART[p?.data.category], text: text || undefined }]] : [];
  }));
}

// ------------------------------------------------------------------ targets
export interface Ziel { id: Id; name: string; side: Token['side']; image?: Id | null; stand: string; /** metres, on a map */ m?: number; ich: boolean }
const WORT = (h: number | undefined): string => (h === undefined ? '' : healthWord(h * 100, 100));
/** Metres between two figures, in whole steps from edge to edge. */
export const schritte = (a: Pick<Token, 'x' | 'y' | 'size'>, b: Pick<Token, 'x' | 'y' | 'size'>) => Math.max(1, Math.round(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) - ((a.size || 1) + (b.size || 1)) / 2 + 1));
/** Everybody a player can point at: figures they see on the map, or the visible order of the fight. Foes first, near ones first. */
export function zieleFuer(k: Pick<TeilKarte, 'karte'> | null | undefined, combat: PublicCombat | null | undefined, cid: Id | null | undefined): Ziel[] {
  const rang = (z: Ziel) => (z.side === 'gegner' ? 0 : z.ich ? 2 : 1);
  if (k) {
    const d = k.karte.data, ich = d.tokens.find((t) => cid && t.entityId === cid), unit = d.grid?.unit || 1.5, wort = new Map((combat?.order ?? []).map((c) => [c.tokenId, c.state]));
    return d.tokens.filter((t) => !t.dead).map((t): Ziel => ({ id: t.id, name: t.name, side: t.side, image: t.image, ich: t === ich, stand: wort.get(t.id) ?? WORT(t.side === 'held' ? (t.maxHp ? (t.hp ?? 0) / t.maxHp : undefined) : (t as any).hurt), m: ich && t !== ich ? schritte(ich, t) * unit : undefined })).sort((a, b) => rang(a) - rang(b) || (a.m ?? 0) - (b.m ?? 0));
  }
  return (combat?.order ?? []).filter((c) => c.state !== 'besiegt').map((c): Ziel => ({ id: c.id, name: c.name, side: c.side, image: c.image, ich: !!cid && c.entityId === cid, stand: c.state })).sort((a, b) => rang(a) - rang(b));
}
/** How far a deed goes: the longest number in „6/18 m“ or „36 m“. Without one it is a blow at arm's length. */
export function reichtBis(text: string | undefined, nah = 1.5): number { const n = [...(text ?? '').matchAll(/(\d+(?:,\d+)?)(?=[\d/,\s]*m\b)/g)].map((m) => Number(m[1].replace(',', '.'))); return n.length ? Math.max(...n) : nah; }
