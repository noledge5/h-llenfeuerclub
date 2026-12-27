import type { Entity, Id, ItemData } from '@/core/types';

/** Shops and prices. Pure, all money in gold pieces with two digits (1 copper = 0.01). House rules, written for this app. */
export interface Ware {
  id: Id; itemId: Id | null; name: string;
  /** list price of one piece */
  price: number; qty: number;
  /** a full shelf holds this many */
  full?: number;
  /** only the game master sees it until it comes on the counter */
  hidden?: boolean;
  /** pieces bought (+) or sold (-) lately, moves the price */
  demand?: number;
}
export interface Wish { id: Id; ware: Id; qty: number; heroId: Id; name: string; at: number }
export interface Haggle { day: number; /** negative = cheaper */ percent: number; by: string; total: number; stubborn?: boolean }
export interface Bidder { id: Id; name: string; limit: number; npcId?: Id | null }
export interface Auction { ware: Id; name: string; start: number; bid: number; by: { name: string; heroId?: Id; bidder?: Id } | null; /** 0 to 3: going, going, gone */ call: number; bidders: Bidder[]; log: string[] }
export interface ShopData {
  type: string; ownerId?: Id | null; placeId?: Id | null; open?: string;
  /** 1 = list price */
  markup: number;
  /** how much can be haggled off at most, percent */
  discount: number;
  /** share of the list price paid for used goods */
  buys?: number;
  gold: number; stock: Ware[]; greeting?: string;
  haggle?: Haggle | null; restockDays?: number; restocked?: number;
  /** players buy from the phone without asking */
  express?: boolean; wishes?: Wish[]; auction?: Auction | null;
  [k: string]: any;
}
/** Regional prices, written on the place (`place.data.market`). The nearest place upwards counts. */
export interface Market { all: number; cats?: Partial<Record<ItemData['category'], number>>; note?: string }
declare module '@/core/types' { interface DataMap { shop: ShopData } }
export type Shop = Entity<'shop'>;
export type Getter = (id?: Id | null) => Entity<any> | undefined;

type Cat = ItemData['category'];
export interface ShopType { name: string; color: string; cats: Cat[]; names?: RegExp; magic?: boolean; black?: boolean; auction?: boolean; markup?: number; discount?: number; greeting: string }
export const SHOP_TYPES: ShopType[] = [
  { name: 'Gemischtwaren', color: '#c9803c', cats: ['ausruestung', 'behaelter', 'werkzeug', 'munition'], greeting: 'Schaut euch um. Anfassen kostet nichts, fallen lassen schon.' },
  { name: 'Schmiede', color: '#b5523b', cats: ['waffe', 'ruestung', 'schild', 'munition'], greeting: 'Redet lauter, ich höre auf dem Ohr nur noch den Hammer.' },
  { name: 'Alchemie', color: '#5f9e6e', cats: ['trank'], names: /säure|feuer|gegengift|öl|weihwasser|phiole|gift|alchemist|kräuter|heiler/i, magic: true, greeting: 'Das Grüne nicht schütteln. Das andere Grüne schon.' },
  { name: 'Magisches', color: '#7b62c9', cats: ['magisch', 'schriftrolle', 'schmuck'], magic: true, markup: 1.1, greeting: 'Ihr habt es nicht gefunden. Es hat euch gefunden. Der Preis bleibt trotzdem.' },
  { name: 'Kräuter', color: '#7f9a3d', cats: ['material'], names: /kraut|kräuter|blatt|wurzel|pilz|blüte|moos|harz|gewürz|zimt|safran|ingwer|pfeffer|salz|heiler|gegengift/i, greeting: 'Riecht mal. Nein, nicht an mir.' },
  { name: 'Schneiderei', color: '#a85c86', cats: [], names: /kleidung|robe|kostüm|seide|leinen|baumwoll|verkleidung|umhang|weber|decke|zelt/i, greeting: 'Dreht euch einmal. Oh je. Setzt euch, das dauert.' },
  { name: 'Stall und Fuhrwerk', color: '#8d6b45', cats: ['reittier'], greeting: 'Das Braune beißt. Das andere auch, aber freundlicher.' },
  { name: 'Juwelier', color: '#4f86b8', cats: ['schmuck', 'material'], names: /ring|amulett|siegel|lupe|waage/i, greeting: 'Bitte die Handschuhe an. Danke. Und jetzt die Hände, wo ich sie sehe.' },
  { name: 'Bücher und Karten', color: '#6b7a99', cats: ['schriftrolle'], names: /buch|karte|papier|pergament|tinte|feder|schriftrolle|siegelwachs|kalligraf|kartograf/i, greeting: 'Leise bitte. Die Bücher schlafen.' },
  { name: 'Schwarzmarkt', color: '#5d5566', cats: ['waffe', 'magisch', 'trank', 'schmuck'], names: /gift|dieb|einbrecher|fälscher|verkleidung|handschellen/i, magic: true, black: true, markup: 1.4, discount: 25, greeting: 'Ihr wart nie hier. Ich übrigens auch nicht.' },
  { name: 'Auktionshaus', color: '#b8913f', cats: ['magisch', 'schmuck', 'waffe', 'material'], magic: true, auction: true, markup: 1, discount: 0, greeting: 'Wer sich kratzt, hat geboten.' },
  { name: 'Fahrendes Volk', color: '#3f9a96', cats: ['ausruestung', 'schmuck', 'trank', 'werkzeug', 'magisch'], magic: true, discount: 20, greeting: 'Morgen sind wir weg. Der Preis auch.' },
];
export const typeOf = (d?: Pick<ShopData, 'type'>): ShopType => SHOP_TYPES.find((t) => t.name === d?.type) ?? SHOP_TYPES[0];

export const r2 = (n: number) => Math.round(n * 100) / 100;
/** Prices people can say aloud: whole gold from 100, silver from 10. */
export const nice = (n: number) => (n <= 0 ? 0 : n >= 100 ? Math.round(n) : n >= 10 ? Math.round(n * 10) / 10 : Math.max(0.01, r2(n)));
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** The nearest place with own prices, going up from the shop. */
export function marketOf(placeId: Id | null | undefined, get: Getter): { market: Market; place: Entity<any> } | null {
  for (let p = get(placeId), n = 0; p && n < 12; p = get(p.data?.parentId), n++) if (p.data?.market) return { market: p.data.market as Market, place: p };
  return null;
}
export interface PricePart { label: string; percent: number }
export interface Conditions { parts: PricePart[]; market: Market | null; day: number }
/** Everything that moves all prices of a shop. `day` = ingame day, haggling lasts one day. */
export function conditions(shop: Shop, get: Getter, day: number): Conditions {
  const d = shop.data, parts: PricePart[] = [], owner = get(d.ownerId), faction = get(owner?.data?.factionId), m = marketOf(d.placeId, get);
  const add = (label: string, percent: number) => { const p = Math.round(percent); if (p) parts.push({ label, percent: p }); };
  add('Aufschlag des Ladens', ((d.markup ?? 1) - 1) * 100);
  if (m) add(`Preise in ${m.place.name}`, ((m.market.all ?? 1) - 1) * 100);
  if (owner) add(`${owner.name} ${(owner.data.attitude ?? 0) > 0 ? 'mag euch' : 'mag euch nicht'}`, -clamp(owner.data.attitude ?? 0, -100, 100) / 10);
  if (faction) add(`Ruf bei ${faction.name}`, -clamp(faction.data.reputation ?? 0, -100, 100) / 10);
  if (d.haggle && d.haggle.day === day) add(`Gefeilscht von ${d.haggle.by}`, d.haggle.percent);
  return { parts, market: m?.market ?? null, day };
}
/** Price of one piece with the reasons. */
export function priceOf(w: Pick<Ware, 'price' | 'demand'>, cat: Cat | undefined, c: Conditions): { price: number; parts: PricePart[] } {
  const parts = [...c.parts], region = cat ? c.market?.cats?.[cat] : undefined, demand = clamp((w.demand ?? 0) * 4, -40, 40);
  if (region && region !== 1) parts.push({ label: region > 1 ? 'Hier knapp' : 'Hier reichlich', percent: Math.round((region - 1) * 100) });
  if (demand) parts.push({ label: demand > 0 ? 'Begehrt' : 'Zu viel davon da', percent: demand });
  return { price: nice(parts.reduce((p, x) => p * (1 + x.percent / 100), w.price)), parts };
}
/** What the shop pays for something: gems, art and materials keep their value (SRD), the rest is used goods. Friends get more, not less. */
export function offerFor(price: number, cat: Cat | undefined, shop: Shop, c: Conditions): number {
  const share = cat === 'material' ? Math.max(0.9, shop.data.buys ?? 0.5) : shop.data.buys ?? 0.5;
  const people = c.parts.filter((p) => /mag euch|^Ruf bei/.test(p.label)).reduce((s, p) => s - p.percent, 0), region = (c.market?.all ?? 1) * (cat ? c.market?.cats?.[cat] ?? 1 : 1);
  return nice(price * clamp(share * (1 + people / 100) * region, 0.05, 1.2));
}

/** Halfway back to normal with every day. */
export const calmDown = (demand = 0, days = 1) => { let x = demand; for (let i = 0; i < Math.min(days, 12); i++) x = Math.trunc(x / 2); return x || 0; };
export const restockDue = (d: ShopData, day: number) => (d.restockDays ? Math.max(0, day - ((d.restocked ?? day) + d.restockDays) + 1) : 0);
export const restock = (d: ShopData, day: number): Partial<ShopData> => ({ restocked: day, stock: d.stock.map((w) => ({ ...w, qty: Math.max(w.qty, w.full ?? w.qty), demand: 0 })) });

// ------------------------------------------------------------------ haggling
export const HAGGLE_SKILLS = [{ id: 'ueberzeugen', name: 'Überzeugen' }, { id: 'taeuschen', name: 'Täuschen' }, { id: 'einschuechtern', name: 'Einschüchtern' }] as const;
/** The friendlier the owner, the easier. */
export const haggleDc = (attitude = 0) => clamp(15 - Math.round(attitude / 20), 10, 20);
/** Success 5 percent and 5 more for every 5 points above, up to what the shop allows. Failing by 5 costs extra. */
export function haggleResult(total: number, dc: number, max: number): { percent: number; stubborn: boolean; text: string } {
  const m = total - dc;
  if (m >= 0) { const p = Math.min(max, 5 + 5 * Math.floor(m / 5)); return { percent: -p, stubborn: false, text: p ? `${p} % Nachlass für heute` : 'Hier gibt es keinen Nachlass' }; }
  if (m <= -5) return { percent: 5, stubborn: true, text: 'Beleidigt: heute 5 % teurer' };
  return { percent: 0, stubborn: true, text: 'Kein Nachlass, der Preis bleibt' };
}

// ------------------------------------------------------------------ purses
export interface Coins { gm: number; sm: number; km: number; pm?: number; em?: number }
export const inCopper = (c?: Partial<Coins>) => (c?.pm ?? 0) * 1000 + (c?.gm ?? 0) * 100 + (c?.em ?? 0) * 50 + (c?.sm ?? 0) * 10 + (c?.km ?? 0);
/** Adds (or with a negative amount pays) gold. Platinum and electrum stay as long as they can. null = not enough. */
export function changeCoins(c: Coins, gold: number): Coins | null {
  let left = Math.round(inCopper(c) + gold * 100);
  if (left < 0) return null;
  const pm = Math.min(c.pm ?? 0, Math.floor(left / 1000)); left -= pm * 1000;
  const em = Math.min(c.em ?? 0, Math.floor(left / 50)); left -= em * 50;
  return { ...c, ...(c.pm !== undefined ? { pm } : {}), ...(c.em !== undefined ? { em } : {}), gm: Math.floor(left / 100), sm: Math.floor((left % 100) / 10), km: left % 10 };
}

// ------------------------------------------------------------------ filling the shelves
export const SIZES = [{ value: 'dorf', label: 'Dorf', max: 60, n: 9, gold: 120 }, { value: 'kleinstadt', label: 'Kleinstadt', max: 500, n: 13, gold: 600 }, { value: 'stadt', label: 'Stadt', max: 4500, n: 18, gold: 4000 }, { value: 'metropole', label: 'Metropole', max: 45000, n: 24, gold: 25000 }] as const;
export type SizeId = (typeof SIZES)[number]['value'];
export function sizeOfPlace(p?: Entity<any>): SizeId { const n = p?.data?.population; return n ? (n < 1500 ? 'dorf' : n < 8000 ? 'kleinstadt' : n < 40000 ? 'stadt' : 'metropole') : p?.data?.type === 'stadt' ? 'stadt' : 'dorf'; }
/** A sensible range out of everything the library knows. */
export function fillShelves(type: ShopType, size: SizeId, items: Entity<'item'>[], rnd: () => number, newId: () => Id): Ware[] {
  const s = SIZES.find((x) => x.value === size)!, fits = items.filter((e) => {
    const d = e.data, p = d.price ?? 0;
    if (!(p > 0) || p > s.max || d.cursed || d.unidentified || (d.magic && !type.magic) || (d.rarity === 'artefakt')) return false;
    if (type.magic && !d.magic && !type.names?.test(e.name) && !['material', 'trank', 'schmuck'].includes(d.category)) return false;
    return type.cats.includes(d.category) ? type.cats.length > 0 && !(type.name === 'Kräuter' && !type.names!.test(e.name)) : !!type.names?.test(e.name);
  });
  // cheap things lie on many counters, dear ones on few
  const pool = fits.map((e) => ({ e, k: rnd() ** (1 / (1 / (1 + Math.log10(1 + (e.data.price ?? 0)))) ) })).sort((a, b) => b.k - a.k).slice(0, s.n).map((x) => x.e).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return pool.map((e) => { const p = e.data.price!, qty = type.auction || p >= 400 ? 1 : p >= 50 ? 1 + Math.floor(rnd() * 2) : p >= 5 || ['waffe', 'ruestung', 'schild', 'werkzeug', 'reittier'].includes(e.data.category) ? 1 + Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 16); return { id: newId(), itemId: e.id, name: e.name, price: p, qty, full: qty }; });
}
