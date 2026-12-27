import type { Entity, Id, Kind, LoreType, PlaceType } from '@/core/types';

/** Typed facts of the infobox. `ref` points at another entity, `lang` is several lines. */
export interface FieldDef { key: string; label: string; type?: 'text' | 'zahl' | 'lang' | 'ref'; kind?: Kind | Kind[]; hint?: string }
export interface PlaceTypeInfo { id: PlaceType; one: string; many: string; rank: number; child: PlaceType; fields: FieldDef[] }

const f = (key: string, label: string, hint?: string): FieldDef => ({ key, label, hint });
const num = (key: string, label: string): FieldDef => ({ key, label, type: 'zahl' });
const lang = (key: string, label: string, hint?: string): FieldDef => ({ key, label, type: 'lang', hint });
const ref = (key: string, label: string, kind: Kind | Kind[]): FieldDef => ({ key, label, type: 'ref', kind });
const climate = f('climate', 'Klima', 'feucht und kühl'), people = num('population', 'Einwohner'), gov = f('government', 'Regierung', 'Rat der Zünfte'), known = f('knownFor', 'Bekannt für', 'Glocken aus schwarzem Erz'), danger = f('dangers', 'Gefahren', 'Wölfe, Moorlichter');

export const PLACE_TYPES: PlaceTypeInfo[] = [
  { id: 'universum', one: 'Universum', many: 'Universen', rank: 0, child: 'ebene', fields: [f('origin', 'Entstehung'), f('cosmos', 'Aufbau', 'Drei Ringe um einen toten Stern')] },
  { id: 'ebene', one: 'Ebene', many: 'Ebenen', rank: 1, child: 'kontinent', fields: [f('nature', 'Beschaffenheit'), f('access', 'Zugang', 'Spiegel, Träume, Tore'), f('dwellers', 'Bewohner')] },
  { id: 'kontinent', one: 'Kontinent', many: 'Kontinente', rank: 2, child: 'reich', fields: [climate, f('area', 'Ausdehnung', '40 Tagesritte'), f('peoples', 'Völker'), known] },
  { id: 'reich', one: 'Reich', many: 'Reiche', rank: 3, child: 'region', fields: [gov, ref('rulerId', 'Herrscht', 'npc'), ref('capitalId', 'Hauptstadt', 'place'), people, ref('currencyId', 'Währung', 'lore'), climate] },
  { id: 'region', one: 'Region', many: 'Regionen', rank: 4, child: 'dorf', fields: [climate, f('landscape', 'Landschaft', 'Hügel, Heide, alte Mauern'), danger, f('goods', 'Rohstoffe'), known] },
  { id: 'wildnis', one: 'Wildnis', many: 'Wildnisse', rank: 4, child: 'dungeon', fields: [climate, f('landscape', 'Gelände'), danger, f('forage', 'Zu finden', 'Pilze, klares Wasser')] },
  { id: 'gewaesser', one: 'Gewässer', many: 'Gewässer', rank: 4, child: 'geheim', fields: [f('waterKind', 'Art', 'See, Fluss, Meer'), f('depth', 'Tiefe'), danger, known] },
  { id: 'strasse', one: 'Straße', many: 'Straßen', rank: 4, child: 'wahrzeichen', fields: [ref('fromId', 'Von', 'place'), ref('toId', 'Nach', 'place'), num('lengthKm', 'Länge in km'), f('surface', 'Zustand', 'Pflaster, Matsch'), danger] },
  { id: 'stadt', one: 'Stadt', many: 'Städte', rank: 5, child: 'gebaeude', fields: [people, gov, ref('rulerId', 'Regiert', 'npc'), climate, known, f('defence', 'Schutz', 'Mauer, 60 Wachen'), f('trade', 'Handel')] },
  { id: 'dorf', one: 'Dorf', many: 'Dörfer', rank: 5, child: 'gebaeude', fields: [people, gov, climate, known, f('trade', 'Lebt von', 'Schafen und Torf')] },
  { id: 'wahrzeichen', one: 'Wahrzeichen', many: 'Wahrzeichen', rank: 5, child: 'geheim', fields: [f('age', 'Alter'), f('builder', 'Erbaut von'), known] },
  { id: 'gebaeude', one: 'Gebäude', many: 'Gebäude', rank: 6, child: 'geheim', fields: [f('purpose', 'Zweck', 'Taverne, Schmiede, Tempel'), ref('ownerId', 'Gehört', ['npc', 'faction']), f('hours', 'Geöffnet'), f('smell', 'Erster Eindruck', 'Bienenwachs und kalter Rauch')] },
  { id: 'dungeon', one: 'Dungeon', many: 'Dungeons', rank: 6, child: 'geheim', fields: [f('level', 'Empfohlene Stufe', '3 bis 4'), f('builder', 'Erbaut von'), danger, f('treasure', 'Beute')] },
  { id: 'geheim', one: 'Geheimer Ort', many: 'Geheime Orte', rank: 6, child: 'geheim', fields: [f('access', 'Zugang', 'Dritter Stein von links'), f('keeper', 'Wer davon weiß')] },
];
export const placeType = (t?: string): PlaceTypeInfo => PLACE_TYPES.find((x) => x.id === t) ?? PLACE_TYPES[4];

export interface LoreTypeInfo { id: LoreType; one: string; many: string; fields: FieldDef[]; hint: string }
export const LORE_TYPES: LoreTypeInfo[] = [
  { id: 'gott', one: 'Gottheit', many: 'Götter', hint: 'Wen ruft man an, wenn es dunkel wird?', fields: [f('domain', 'Herrscht über', 'Glut, Heimkehr'), f('symbol', 'Symbol', 'Flamme in einer Hand'), lang('commandments', 'Gebote', 'Eins je Zeile'), ref('shrineId', 'Heiligtum', 'place'), f('feast', 'Festtag')] },
  { id: 'religion', one: 'Religion', many: 'Religionen', hint: 'Wer betet, wer verdient daran?', fields: [ref('deityId', 'Gottheit', 'lore'), f('belief', 'Kern des Glaubens'), f('rites', 'Riten'), f('clergy', 'Geistliche'), ref('shrineId', 'Heiligtum', 'place')] },
  { id: 'volk', one: 'Volk', many: 'Völker', hint: 'Woran erkennt man sie am Lagerfeuer?', fields: [ref('homeId', 'Heimat', 'place'), f('looks', 'Aussehen'), f('customs', 'Sitten'), ref('languageId', 'Sprache', 'lore'), f('lifespan', 'Lebensspanne')] },
  { id: 'haus', one: 'Haus', many: 'Häuser', hint: 'Familien mit Wappen, Erbe und Streit.', fields: [f('arms', 'Wappen', 'Schwarzer Hirsch auf Silber'), f('motto', 'Wahlspruch'), ref('headId', 'Oberhaupt', 'npc'), ref('seatId', 'Stammsitz', 'place'), f('founded', 'Gegründet')] },
  { id: 'politik', one: 'Politik', many: 'Politik', hint: 'Wer entscheidet, wer würde gern?', fields: [f('form', 'Ordnung', 'Wahlkönigtum'), ref('rulerId', 'An der Macht', ['npc', 'faction']), f('conflict', 'Streitpunkt'), ref('validId', 'Gilt in', 'place')] },
  { id: 'gesetz', one: 'Gesetz', many: 'Gesetze', hint: 'Was bringt die Gruppe in den Kerker?', fields: [ref('validId', 'Gilt in', 'place'), f('penalty', 'Strafe', '10 Goldmünzen oder ein Tag Pranger'), f('since', 'Seit')] },
  { id: 'sprache', one: 'Sprache', many: 'Sprachen', hint: 'Drei Wörter genügen, damit sie echt klingt.', fields: [f('script', 'Schrift', 'Kerben von unten nach oben'), f('speakers', 'Sprecher'), f('sound', 'Klang', 'weich, viele U'), lang('words', 'Wörter', 'Wort = Bedeutung, eins je Zeile')] },
  { id: 'waehrung', one: 'Währung', many: 'Währungen', hint: 'Was liegt im Beutel?', fields: [f('worth', 'Wert', '1 Krone = 1 Goldmünze'), f('material', 'Material'), f('coinage', 'Prägung'), ref('validId', 'Gilt in', 'place')] },
  { id: 'krieg', one: 'Krieg', many: 'Kriege', hint: 'Wer kämpfte, wer spricht nicht mehr davon?', fields: [f('parties', 'Parteien'), f('period', 'Zeitraum'), f('outcome', 'Ausgang'), ref('siteId', 'Schauplatz', 'place')] },
  { id: 'legende', one: 'Legende', many: 'Legenden', hint: 'Was erzählt man sich am Tresen?', fields: [f('toldBy', 'Erzählt von'), ref('siteId', 'Spielt in', 'place'), f('moral', 'Moral')] },
  { id: 'prophezeiung', one: 'Prophezeiung', many: 'Prophezeiungen', hint: 'Der Wortlaut ist alles.', fields: [lang('wording', 'Wortlaut'), f('seer', 'Ausgesprochen von'), f('fulfilled', 'Erfüllt', 'offen, teilweise, erfüllt')] },
  { id: 'magie', one: 'Magie', many: 'Magie', hint: 'Woher kommt sie, was kostet sie?', fields: [f('source', 'Quelle'), f('price', 'Preis'), f('law', 'Gesetz der Magie'), f('spread', 'Verbreitung')] },
  { id: 'sonstiges', one: 'Eintrag', many: 'Sonstiges', hint: 'Alles, was in keine Schublade passt.', fields: [] },
];
export const loreType = (t?: string): LoreTypeInfo => LORE_TYPES.find((x) => x.id === t) ?? LORE_TYPES[LORE_TYPES.length - 1];

export const STATES = [
  { id: 'bluehend', name: 'Blühend', color: '#74d39a' }, { id: 'friedlich', name: 'Friedlich', color: '#a5d6a0' }, { id: 'angespannt', name: 'Angespannt', color: '#e5bd68' },
  { id: 'bedroht', name: 'Bedroht', color: '#ff9f5a' }, { id: 'besetzt', name: 'Besetzt', color: '#e07bb0' }, { id: 'verwuestet', name: 'Verwüstet', color: '#f0785c' }, { id: 'zerstoert', name: 'Zerstört', color: '#c9a0a8' },
];
export const stateInfo = (id?: string) => STATES.find((s) => s.id === id);
export interface StateLog { id: Id; at: number; state: string; text?: string }

// ------------------------------------------------------------------ tree
type P = Pick<Entity, 'id' | 'name'> & { data: { type?: string; parentId?: Id | null } };
export interface TreeNode<T extends P = P> { place: T; children: TreeNode<T>[]; depth: number }

/** Places without parent, with a missing parent or in a loop become roots, so nothing ever disappears. */
export function buildTree<T extends P>(places: T[]): TreeNode<T>[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const kids = new Map<Id | null, T[]>();
  const isRoot = (p: T) => { const seen = new Set<Id>([p.id]); let at = p.data.parentId ?? null; if (!at || !byId.has(at)) return true; while (at && byId.has(at)) { if (at === p.id) return [...seen].sort()[0] === p.id; if (seen.has(at)) return false; seen.add(at); at = byId.get(at)!.data.parentId ?? null; } return false; };
  for (const p of places) { const k = isRoot(p) ? null : p.data.parentId!; kids.set(k, [...(kids.get(k) ?? []), p]); }
  const order = (a: T, b: T) => placeType(a.data.type).rank - placeType(b.data.type).rank || a.name.localeCompare(b.name, 'de');
  const grow = (k: Id | null, depth: number, path: Set<Id>): TreeNode<T>[] => (kids.get(k) ?? []).filter((p) => !path.has(p.id)).sort(order).map((p) => ({ place: p, depth, children: grow(p.id, depth + 1, new Set([...path, p.id])) }));
  return grow(null, 0, new Set());
}
export function ancestors<T extends P>(places: T[], id?: Id | null): T[] {
  const byId = new Map(places.map((p) => [p.id, p])), out: T[] = [], seen = new Set<Id>();
  let at = id ? byId.get(id)?.data.parentId : null;
  while (at && byId.has(at) && !seen.has(at)) { seen.add(at); out.unshift(byId.get(at)!); at = byId.get(at)!.data.parentId; }
  return out;
}
export function descendants(places: P[], id: Id): Set<Id> {
  const out = new Set<Id>(); let front = [id];
  while (front.length) { const next = places.filter((p) => p.data.parentId && front.includes(p.data.parentId) && !out.has(p.id) && p.id !== id).map((p) => p.id); next.forEach((x) => out.add(x)); front = next; }
  return out;
}
/** A place may go anywhere except into itself or its own children. null = top level. */
export const canMove = (places: P[], id: Id, target: Id | null) => target === null || (target !== id && places.some((p) => p.id === target) && !descendants(places, id).has(target));

// ------------------------------------------------------------------ texts and links
const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
export const mentions = (text?: string): string[] => [...new Set([...(text ?? '').matchAll(LINK)].map((m) => m[1].trim()).filter(Boolean))];
const texts = (e: Entity<any>) => [e.body, e.secret, e.kind === 'scene' ? e.data.readAloud : '', e.kind === 'handout' ? e.data.text : ''].filter(Boolean).join('\n');
/** [[Name]] in texts for which `known` (lower case) has no entry: red links, most wanted first. */
export function missingLinks(all: Entity<any>[], known: Set<string>): { name: string; from: Entity<any>[] }[] {
  const out = new Map<string, { name: string; from: Entity<any>[] }>();
  for (const e of all) for (const name of mentions(texts(e))) {
    const key = name.toLowerCase();
    if (known.has(key)) continue;
    if (!out.has(key)) out.set(key, { name, from: [] });
    out.get(key)!.from.push(e);
  }
  return [...out.values()].sort((a, b) => b.from.length - a.from.length || a.name.localeCompare(b.name, 'de'));
}
/** Text for players: links to entries they do not know become plain words. */
export const playerText = (text: string | undefined, known: Set<string>) => (text ?? '').replace(LINK, (_, name: string, shown?: string) => (known.has(name.trim().toLowerCase()) ? `**${shown ?? name}**` : (shown ?? name)));

export interface Gap { id: string; one: string; many: string; rows: Entity<any>[] }
export function findGaps(all: Entity<any>[]): Gap[] {
  const places = all.filter((e) => e.kind === 'place'), of = (k: Kind) => all.filter((e) => e.kind === k);
  const ids = new Set(places.map((p) => p.id));
  const list: Gap[] = [
    { id: 'orte-text', one: 'Ort ohne Beschreibung', many: 'Orte ohne Beschreibung', rows: places.filter((p) => !p.body?.trim()) },
    { id: 'orte-bild', one: 'Ort ohne Bild', many: 'Orte ohne Bild', rows: places.filter((p) => !p.image && placeType(p.data.type).rank >= 3) },
    { id: 'orte-lose', one: 'Ort hängt in der Luft', many: 'Orte hängen in der Luft', rows: places.length > 1 ? places.filter((p) => placeType(p.data.type).rank >= 4 && !(p.data.parentId && ids.has(p.data.parentId))) : [] },
    { id: 'lore-text', one: 'Wissenseintrag ohne Text', many: 'Wissenseinträge ohne Text', rows: of('lore').filter((e) => !e.body?.trim()) },
    { id: 'npc-ort', one: 'Person ohne Ort', many: 'Personen ohne Ort', rows: of('npc').filter((e) => !e.data.placeId && e.data.status !== 'tot') },
    { id: 'quest-ort', one: 'Quest ohne Schauplatz', many: 'Quests ohne Schauplatz', rows: of('quest').filter((e) => !e.data.placeId && e.data.status !== 'erledigt') },
  ];
  return list.filter((g) => g.rows.length);
}
/** "Wort = Bedeutung" per line */
export const wordList = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.search(/[=:]/); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, '']; });
export const thousands = (n: number) => n.toLocaleString('de-DE');
/** stable number from a string, for drawings that belong to one world */
export function seedOf(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
