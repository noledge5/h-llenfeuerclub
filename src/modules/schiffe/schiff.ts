import type { Entity, Id, WeatherKind } from '@/core/types';

/**
 * Craft for sea, sky and road. Hull, armour class, damage threshold, speed, crew, load and price of the vessels marked `srd`
 * come from the SRD 5.1 and 5.2 (CC BY 4.0). Everything else here is a house rule.
 */
export type Realm = 'see' | 'luft' | 'land';
export type Rig = 'boot' | 'kiel' | 'drache' | 'segler' | 'krieg' | 'galeere' | 'ballon' | 'himmel' | 'plane' | 'kutsche' | 'panzer';
export interface CraftType { id: string; name: string; realm: Realm; rig: Rig; text: string; hull: number; ac: number; /** hits below this do nothing */ threshold: number; kmh: number; crew: [number, number]; guns: number; cargo: number; price: number; srd?: boolean }
export const CRAFT: CraftType[] = [
  { id: 'ruderboot', name: 'Ruderboot', realm: 'see', rig: 'boot', text: 'Zwei Ruder, ein Loch, ein Eimer', hull: 50, ac: 11, threshold: 0, kmh: 2.4, crew: [1, 4], guns: 0, cargo: 0.2, price: 50, srd: true },
  { id: 'kielboot', name: 'Kielboot', realm: 'see', rig: 'kiel', text: 'Klein, zäh, kommt jeden Fluss hinauf', hull: 100, ac: 15, threshold: 10, kmh: 1.6, crew: [1, 9], guns: 1, cargo: 0.5, price: 3000, srd: true },
  { id: 'langschiff', name: 'Langschiff', realm: 'see', rig: 'drache', text: 'Vierzig Ruder und ein schlechter Ruf', hull: 300, ac: 15, threshold: 15, kmh: 4.8, crew: [40, 150], guns: 2, cargo: 10, price: 10000, srd: true },
  { id: 'segler', name: 'Segelschiff', realm: 'see', rig: 'segler', text: 'Viel Laderaum, viele Ratten', hull: 300, ac: 15, threshold: 15, kmh: 3.2, crew: [20, 60], guns: 4, cargo: 100, price: 10000, srd: true },
  { id: 'galeere', name: 'Galeere', realm: 'see', rig: 'galeere', text: 'Schnell, auch wenn der Wind schläft', hull: 500, ac: 15, threshold: 20, kmh: 6.4, crew: [80, 160], guns: 6, cargo: 150, price: 30000, srd: true },
  { id: 'kriegsschiff', name: 'Kriegsschiff', realm: 'see', rig: 'krieg', text: 'Drei Masten, zwei Decks, keine Geduld', hull: 500, ac: 15, threshold: 20, kmh: 4, crew: [60, 120], guns: 10, cargo: 200, price: 25000, srd: true },
  { id: 'luftschiff', name: 'Luftschiff', realm: 'luft', rig: 'ballon', text: 'Ein Boot, ein Ballon, ein Gebet', hull: 300, ac: 13, threshold: 0, kmh: 12.8, crew: [10, 30], guns: 4, cargo: 1, price: 40000, srd: true },
  { id: 'himmelsgaleone', name: 'Himmelsgaleone', realm: 'luft', rig: 'himmel', text: 'Schwebekristalle im Kiel, Wolken am Bug', hull: 420, ac: 15, threshold: 15, kmh: 9.6, crew: [30, 80], guns: 8, cargo: 40, price: 65000 },
  { id: 'planwagen', name: 'Planwagen', realm: 'land', rig: 'plane', text: 'Knarrt, quietscht, kommt an', hull: 60, ac: 11, threshold: 0, kmh: 4, crew: [1, 6], guns: 0, cargo: 1, price: 85 },
  { id: 'kutsche', name: 'Reisekutsche', realm: 'land', rig: 'kutsche', text: 'Gepolstert, gefedert, leicht zu überfallen', hull: 80, ac: 12, threshold: 0, kmh: 6.5, crew: [2, 8], guns: 1, cargo: 0.4, price: 600 },
  { id: 'kriegswagen', name: 'Kriegswagen', realm: 'land', rig: 'panzer', text: 'Eisenplatten auf vier schlecht gelaunten Rädern', hull: 160, ac: 16, threshold: 8, kmh: 4.8, crew: [6, 16], guns: 3, cargo: 1, price: 4200 },
];
export const craft = (id?: string) => CRAFT.find((c) => c.id === id) ?? CRAFT[3];

/** Damage dice of ballista, mangonel and cannon are those of the SRD siege equipment. */
export interface GunType { id: string; name: string; dice: [number, number]; /** farthest distance step */ reach: number; hands: number; price: number; fire?: number; crew?: number; sail?: number; text: string }
export const GUNS: GunType[] = [
  { id: 'balliste', name: 'Balliste', dice: [3, 10], reach: 3, hands: 3, price: 400, text: '3W10, trifft weit' },
  { id: 'schleuder', name: 'Steinschleuder', dice: [5, 10], reach: 2, hands: 5, price: 900, sail: 0.5, text: '5W10, zerreißt Segel' },
  { id: 'kanone', name: 'Kanone', dice: [8, 10], reach: 3, hands: 3, price: 3000, text: '8W10, laut und teuer' },
  { id: 'feuerrohr', name: 'Feuerrohr', dice: [4, 8], reach: 1, hands: 2, price: 2200, fire: 0.6, text: '4W8, nur aus der Nähe, setzt in Brand' },
  { id: 'drehbasse', name: 'Drehbasse', dice: [2, 8], reach: 1, hands: 1, price: 500, crew: 1, text: '2W8, fegt das Deck leer' },
];
export const gun = (id: string) => GUNS.find((g) => g.id === id) ?? GUNS[0];

export interface Refit { id: string; name: string; text: string; /** share of the price of the vessel */ share: number; realms?: Realm[]; ac?: number; threshold?: number; speed?: number; ram?: number; mood?: number; board?: number; save?: number; helm?: number }
export const REFITS: Refit[] = [
  { id: 'eisen', name: 'Eisenbänder', text: 'RK +1, Schadensschwelle +5', share: 0.12, ac: 1, threshold: 5 }, { id: 'sporn', name: 'Rammsporn', text: 'Rammen schmerzt fast nur die anderen', share: 0.08, ram: 0.6 },
  { id: 'sturmtuch', name: 'Sturmtuch', text: 'Ein Viertel schneller', share: 0.1, realms: ['see', 'luft'], speed: 1.25 }, { id: 'federn', name: 'Blattfedern', text: 'Ein Viertel schneller', share: 0.2, realms: ['land'], speed: 1.25 },
  { id: 'kombuese', name: 'Richtige Kombüse', text: 'Jeden Monat bessere Laune', share: 0.04, mood: 6 }, { id: 'enterhaken', name: 'Enterhaken und Brücken', text: 'Entern gelingt leichter', share: 0.03, board: 0.25 },
  { id: 'lazarett', name: 'Lazarett', text: 'Nach Gefechten überleben mehr', share: 0.05, save: 0.25 }, { id: 'ruder', name: 'Feines Ruderwerk', text: '+2 auf jedes Manöver', share: 0.09, helm: 2 },
  { id: 'galion', name: 'Galionsfigur', text: 'Die Mannschaft schwört auf sie', share: 0.02, mood: 3 }, { id: 'geheimfach', name: 'Geheime Laderäume', text: 'Was der Zoll nicht sieht, gab es nie', share: 0.03 },
];
export const refit = (id: string) => REFITS.find((r) => r.id === id)!;

export interface Voyage { to: string; placeId?: Id | null; km: number; done: number; aboard: boolean; event?: { id: string } | null }
export interface ShipData {
  type: string; state: 'besitz' | 'angebot' | 'fremd'; price?: number; motto?: string; color: string; placeId?: Id | null;
  hull: number; sail: number; crew: number; skill: number; mood: number; captainId?: Id | null;
  guns: { id: string; count: number }[]; refits: string[]; cargo: { id: Id; name: string; tons: number; value: number }[];
  /** hull points a dockyard still has to mend, already paid */ yard?: number; settled?: number | null; voyage?: Voyage | null; battle?: any; log: { id: Id; day: number; text: string }[]; past?: string[];
  /** the drawn decks from top to bottom */ decks?: Id[]; /** drawn with guards and loot */ guarded?: boolean; mapId?: Id | null;
  [k: string]: any;
}
declare module '@/core/types' { interface DataMap { ship: ShipData } }
export type Ship = Entity<'ship'>;

export const freshShip = (type: string): ShipData => { const c = craft(type); return { type: c.id, state: 'besitz', color: '#a83a3a', hull: c.hull, sail: 100, crew: Math.round((c.crew[0] + c.crew[1]) / 2.6) || c.crew[0], skill: 1, mood: 65, guns: c.guns ? [{ id: 'balliste', count: Math.ceil(c.guns / 2) }] : [], refits: [], cargo: [], log: [] }; };
/** Also completes entities somebody made elsewhere. */
export const shipOf = (e?: { data: Partial<ShipData> } | null): ShipData => ({ ...freshShip(e?.data.type ?? 'segler'), ...(e?.data ?? {}) }) as ShipData;

const sum = (d: Pick<ShipData, 'refits'>, k: 'ac' | 'threshold' | 'ram' | 'mood' | 'board' | 'save' | 'helm') => d.refits.reduce((n, r) => n + (refit(r)?.[k] ?? 0), 0);
export interface Values { ac: number; threshold: number; kmh: number; maxHull: number; guns: number; hands: number; tons: number; maxTons: number; ram: number; board: number; save: number; helm: number; /** too few people to sail properly */ short: boolean }
export function valuesOf(d: ShipData): Values {
  const c = craft(d.type), hands = d.guns.reduce((n, g) => n + g.count * gun(g.id).hands, 0), short = d.crew < c.crew[0], speed = d.refits.reduce((n, r) => n * (refit(r)?.speed ?? 1), 1), tons = Math.round(d.cargo.reduce((n, x) => n + x.tons, 0) * 100) / 100;
  return { ac: c.ac + sum(d, 'ac'), threshold: c.threshold + sum(d, 'threshold'), kmh: Math.round(c.kmh * speed * (0.25 + 0.75 * (d.sail / 100)) * (short ? 0.6 : 1) * (tons > c.cargo ? 0.6 : 1) * 10) / 10, maxHull: c.hull, guns: d.guns.reduce((n, g) => n + g.count, 0), hands, tons, maxTons: c.cargo, ram: sum(d, 'ram'), board: sum(d, 'board'), save: sum(d, 'save'), helm: sum(d, 'helm'), short };
}

// ------------------------------------------------------------------ sailing
const WIND: Record<Realm, Partial<Record<WeatherKind, number>>> = { see: { klar: 1, wolkig: 1.1, regen: 1, gewitter: 0.7, sturm: 0.4, nebel: 0.5, schnee: 0.8, asche: 0.7 }, luft: { klar: 1, wolkig: 1, regen: 0.8, gewitter: 0.4, sturm: 0.3, nebel: 0.6, schnee: 0.7, asche: 0.5 }, land: { klar: 1, wolkig: 1, regen: 0.8, gewitter: 0.7, sturm: 0.7, nebel: 0.8, schnee: 0.5, asche: 0.8 } };
export const windOf = (realm: Realm, w?: WeatherKind) => WIND[realm][w ?? 'klar'] ?? 1;
/** Ships sail day and night, horses do not. */
export const kmPerDay = (d: ShipData, w?: WeatherKind) => { const r = craft(d.type).realm; return Math.round(valuesOf(d).kmh * (r === 'land' ? 8 : 24) * windOf(r, w)); };
export const daysFor = (km: number, perDay: number) => (perDay > 0 ? Math.max(1, Math.ceil(km / perDay)) : Infinity);

// ------------------------------------------------------------------ money
export const hullPrice = (d: ShipData) => Math.max(0.5, craft(d.type).price / craft(d.type).hull / 2);
export const sailPrice = (d: ShipData) => craft(d.type).price * 0.001;
/** Everything mended at once by a dockyard. */
export const repairCost = (d: ShipData) => Math.ceil((craft(d.type).hull - d.hull - (d.yard ?? 0)) * hullPrice(d) * 0.4 + (100 - d.sail) * sailPrice(d) * 0.3);
export const yardPerDay = (d: ShipData) => Math.max(4, Math.round(craft(d.type).hull / 25));
export const refitCost = (d: ShipData, id: string) => Math.ceil((craft(d.type).price * refit(id).share) / 5) * 5;
/** Six gold pieces a head and month, good people want more. */
export const wages = (d: ShipData) => Math.round(d.crew * 6 * (0.75 + d.skill * 0.25));
export const monthsDue = (d: ShipData, day: number) => (d.state !== 'besitz' || d.settled == null ? 0 : Math.max(0, Math.floor((day - d.settled) / 30)));
export const SKILL = ['Landratten', 'Brauchbar', 'Eingespielt', 'Gefürchtet', 'Legendär'];
export const moodWord = (m: number) => (m >= 80 ? 'Sie singen' : m >= 60 ? 'Zufrieden' : m >= 40 ? 'Murrend' : m >= 20 ? 'Gereizt' : 'Kurz vor der Meuterei');

/** What a decision on the way does. Percent for hull and sails. */
export interface ShipFx { hull?: number; sail?: number; mood?: number; crew?: number; gold?: number; km?: number; days?: number; cargo?: number }
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export function applyShipFx(d: ShipData, fx: ShipFx): ShipData {
  const c = craft(d.type);
  return { ...d, hull: clamp(Math.round(d.hull + ((fx.hull ?? 0) * c.hull) / 100), 1, c.hull), sail: clamp(d.sail + (fx.sail ?? 0), 0, 100), mood: clamp(d.mood + (fx.mood ?? 0), 0, 100), crew: Math.max(0, d.crew + Math.round(fx.crew ?? 0)), cargo: fx.cargo ? d.cargo.map((x) => ({ ...x, tons: Math.max(0, Math.round(x.tons * (1 + fx.cargo! / 100) * 100) / 100) })).filter((x) => x.tons > 0) : d.cargo,
    voyage: d.voyage && fx.km ? { ...d.voyage, done: clamp(d.voyage.done + fx.km, 0, d.voyage.km) } : d.voyage };
}
const sg = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
export const fxWords = (fx: ShipFx, realm: Realm): string[] => [fx.hull && `Rumpf ${sg(fx.hull)} %`, fx.sail && `${DRIVE[realm]} ${sg(fx.sail)} %`, fx.mood && `Stimmung ${sg(fx.mood)}`, fx.crew && `Leute ${sg(fx.crew)}`, fx.gold && `${sg(fx.gold)} GM`, fx.cargo && `Fracht ${sg(fx.cargo)} %`, fx.km && `${sg(fx.km)} km`, fx.days && `${fx.days} ${fx.days === 1 ? 'Tag' : 'Tage'}`].filter(Boolean) as string[];
export const DRIVE: Record<Realm, string> = { see: 'Segel', luft: 'Auftrieb', land: 'Gespann' };
export const CREW: Record<Realm, string> = { see: 'Mannschaft', luft: 'Mannschaft', land: 'Begleitung' };
