import type { Entity, Id, ItemData } from '@/core/types';

/**
 * Crafting. Everyday things follow the SRD 5.2: half the price in materials, one day per 10 GP, healing potion and
 * spell scrolls by their own table. Magic items, ranks and gathering are house rules of this app and can be changed on every project.
 */
export interface Material { itemId?: Id | null; name: string; qty: number }
export interface RecipeData {
  craft: string; itemId?: Id | null;
  /** what comes out when there is no item for it */
  result?: string; qty: number; materials: Material[];
  /** gold for everything that is not listed */
  gold: number; days: number; dc: number; [k: string]: any;
}
export interface Project { id: Id; recipeId?: Id | null; itemId?: Id | null; name: string; qty: number; craft: string; heroId?: Id | null; days: number; done: number; dc: number; working: boolean; /** ingame day of the start */ since: number; cost: number }
export interface Craft { id: string; name: string; tool: string; skill?: string; own?: boolean }
declare module '@/core/types' { interface DataMap { recipe: RecipeData } }
export type Recipe = Entity<'recipe'>;

export const CRAFTS: Craft[] = [
  { id: 'schmiede', name: 'Schmiedekunst', tool: 'Schmiedewerkzeuge' }, { id: 'alchemie', name: 'Alchemie', tool: 'Alchemistenausrüstung' }, { id: 'kraeuter', name: 'Kräuterkunde', tool: 'Kräuterkundeausrüstung' },
  { id: 'verzauberung', name: 'Verzauberung', tool: 'Arkane Kunde', skill: 'arkane-kunde' }, { id: 'leder', name: 'Lederkunst', tool: 'Ledererwerkzeuge' }, { id: 'holz', name: 'Schreinerei', tool: 'Schreinerwerkzeuge' },
  { id: 'schneider', name: 'Schneiderei', tool: 'Weberwerkzeuge' }, { id: 'juwelier', name: 'Juwelierkunst', tool: 'Juwelierwerkzeuge' }, { id: 'schrift', name: 'Schriftkunst', tool: 'Kalligrafiewerkzeuge' }, { id: 'kochen', name: 'Kochkunst', tool: 'Kochutensilien' },
];
export const craftsOf = (campaign?: Entity<'campaign'>): Craft[] => [...CRAFTS, ...((campaign?.data.crafts ?? []) as Craft[]).map((c) => ({ ...c, own: true }))];

/** Which hands make it. */
export function craftFor(name: string, d: ItemData): string {
  if (/heiltrank|gegengift/i.test(name)) return 'kraeuter';
  if (d.category === 'schriftrolle') return 'schrift';
  if (d.magic && d.category !== 'trank') return 'verzauberung';
  if (d.category === 'trank' || /säure|feuer|öl\b|gift|weihwasser|seife|parfüm|tinte/i.test(name)) return 'alchemie';
  if (d.category === 'schmuck' || /ring|amulett|emblem|reliquie|siegel/i.test(name)) return 'juwelier';
  if (d.category === 'ruestung' && d.armor?.kind === 'leicht') return /gepolstert/i.test(name) ? 'schneider' : 'leder';
  if (/leder|sattel|rucksack|beutel|schlauch|köcher|geschirr|tasche/i.test(name)) return 'leder';
  if (/kleidung|robe|kostüm|decke|zelt|seil|netz|sack|schlafsack/i.test(name)) return 'schneider';
  if (/buch|karte|papier|pergament/i.test(name)) return 'schrift';
  if (/ration|kochen/i.test(name)) return 'kochen';
  if (/bogen|stab|keule|leiter|truhe|fass|stange|laute|flöte|karren|boot|schlitten|korb|pfeile/i.test(name)) return 'holz';
  return 'schmiede';
}
const SCROLL: [number, number][] = [[1, 15], [1, 25], [3, 100], [5, 150], [10, 1000], [25, 1500], [40, 10000], [50, 12500], [60, 15000], [120, 50000]];
const MAGIC_DAYS: Record<string, number> = { gewoehnlich: 4, ungewoehnlich: 8, selten: 40, 'sehr-selten': 100, legendaer: 200 };
/** A recipe by rule for anything with a price. null = cannot be made. */
export function recipeByRule(item: Pick<Entity<'item'>, 'id' | 'name' | 'data'>): RecipeData | null {
  const d = item.data, price = d.price ?? 0;
  if (!(price > 0) || d.rarity === 'artefakt' || d.category === 'material') return null;
  const base = { craft: craftFor(item.name, d), itemId: item.id, qty: 1, materials: [] as Material[] };
  if (d.category === 'schriftrolle') { const g = /zaubertrick/i.test(item.name) ? 0 : Number(/(\d)\. Grad/.exec(item.name)?.[1] ?? NaN); if (SCROLL[g]) return { ...base, days: SCROLL[g][0], gold: SCROLL[g][1], dc: 10 + g }; }
  if (/^heiltrank$/i.test(item.name)) return { ...base, days: 1, gold: 25, dc: 10 };
  if (d.magic) { const days = MAGIC_DAYS[d.rarity ?? 'ungewoehnlich'] ?? 8; return { ...base, days: d.consumable || d.category === 'trank' ? Math.ceil(days / 2) : days, gold: Math.round(price / 2), dc: { gewoehnlich: 10, ungewoehnlich: 13, selten: 16, 'sehr-selten': 19, legendaer: 22 }[d.rarity ?? 'ungewoehnlich'] ?? 13 }; }
  return { ...base, days: Math.max(1, Math.ceil(price / 10)), gold: Math.round(price * 50) / 100, dc: price > 200 ? 15 : price > 25 ? 13 : 10 };
}

// ------------------------------------------------------------------ ranks: practice makes faster
export const RANKS = [{ at: 0, name: 'Lehrling', speed: 1 }, { at: 3, name: 'Geselle', speed: 1.25 }, { at: 10, name: 'Meister', speed: 1.5 }, { at: 25, name: 'Großmeister', speed: 2 }];
export const rankOf = (pieces = 0) => RANKS.filter((r) => pieces >= r.at).at(-1)!;
export const piecesOf = (campaign: Entity<'campaign'> | undefined, heroId?: Id | null, craft?: string): number => (heroId && craft ? campaign?.data.practice?.[heroId]?.[craft] ?? 0 : 0);
export const daysLeft = (p: Project, speed = 1) => Math.max(0, Math.ceil((p.days - p.done) / speed - 1e-9));
/** Nights of work. Never beyond the end. */
export const workOn = (p: Project, days: number, speed = 1): Project => (p.working ? { ...p, done: Math.min(p.days, Math.round((p.done + days * speed) * 100) / 100) } : p);
export const isDone = (p: Project) => p.done >= p.days - 1e-9;
/** How the piece turned out. Failing never destroys the work, it costs time. */
export function finishResult(total: number, natural: number, dc: number): { ok: boolean; masterpiece: boolean; extra: number; text: string } {
  if (natural === 20 || total >= dc + 10) return { ok: true, masterpiece: true, extra: 0, text: 'Ein Meisterstück' };
  if (total >= dc) return { ok: true, masterpiece: false, extra: 0, text: 'Gelungen' };
  return { ok: false, masterpiece: false, extra: natural === 1 ? 0.5 : 0.25, text: natural === 1 ? 'Verdorben: die Hälfte der Arbeit noch einmal' : 'Noch nicht gut genug: ein Viertel der Arbeit noch einmal' };
}

// ------------------------------------------------------------------ materials in the bags
export interface Have { need: Material; have: number }
export function countOf(lists: { itemId?: Id | null; name: string; qty: number }[], m: Material) { return lists.filter((e) => (m.itemId && e.itemId ? e.itemId === m.itemId : e.name.toLowerCase() === m.name.toLowerCase())).reduce((s, e) => s + (e.qty || 1), 0); }
/** Takes materials out of a list. Returns the new list and what is still missing. */
export function takeOut<E extends { id: Id; itemId?: Id | null; name: string; qty: number }>(list: E[], need: Material[]): { list: E[]; missing: Material[] } {
  let out = [...list]; const missing: Material[] = [];
  for (const m of need) { let n = m.qty; out = out.flatMap((e) => { if (n <= 0 || !(m.itemId && e.itemId ? e.itemId === m.itemId : e.name.toLowerCase() === m.name.toLowerCase())) return [e]; const t = Math.min(n, e.qty || 1); n -= t; return (e.qty || 1) > t ? [{ ...e, qty: e.qty - t }] : []; }); if (n > 0) missing.push({ ...m, qty: n }); }
  return { list: out, missing };
}

// ------------------------------------------------------------------ gathering
export const TERRAINS = [{ value: 'wald', label: 'Wald' }, { value: 'grasland', label: 'Grasland' }, { value: 'gebirge', label: 'Gebirge' }, { value: 'sumpf', label: 'Sumpf' }, { value: 'kueste', label: 'Küste' }, { value: 'wueste', label: 'Wüste' }, { value: 'hoehle', label: 'Höhle' }] as const;
export type Terrain = (typeof TERRAINS)[number]['value'];
export interface Growth { terrain: Terrain[]; dc: number }
/** Everything the roll reaches can be found: one kind, a second one from 5 above the easiest, more pieces for a better roll. */
export function gather(total: number, terrain: Terrain, all: Entity<'item'>[], rnd: () => number): { item: Entity<'item'>; qty: number }[] {
  const pool = all.filter((e) => (e.data.growth as Growth | undefined)?.terrain.includes(terrain) && (e.data.growth as Growth).dc <= total);
  if (!pool.length) return [];
  // the better the roll, the more often the rare things turn up
  const pick = (rest: Entity<'item'>[]) => { const w = rest.map((e) => 1 + Math.max(0, (e.data.growth as Growth).dc - 10) * Math.max(0, total - 12) / 20); let n = rnd() * w.reduce((a, b) => a + b, 0); return rest[Math.max(0, w.findIndex((x) => (n -= x) < 0))]; };
  const out: { item: Entity<'item'>; qty: number }[] = [], kinds = total >= Math.min(...pool.map((e) => (e.data.growth as Growth).dc)) + 5 ? 2 : 1;
  for (let i = 0, rest = pool; i < kinds && rest.length; i++) { const item = pick(rest); rest = rest.filter((e) => e !== item); out.push({ item, qty: 1 + Math.floor((total - (item.data.growth as Growth).dc) / 5) }); }
  return out;
}

// ------------------------------------------------------------------ bank
export interface Account { id: Id; name: string; kind: 'guthaben' | 'schuld'; withId?: Id | null; amount: number; /** percent per 30 days */ rate: number; /** ingame day up to which interest is booked */ booked: number; due?: number | null; note?: string; log?: { day: number; text: string; amount: number }[] }
export const MONTH = 30;
/** Interest since the last booking, whole months only, with compound interest. */
export function interestDue(a: Account, day: number): { months: number; amount: number } {
  const months = Math.max(0, Math.floor((day - a.booked) / MONTH));
  return { months, amount: Math.round(a.amount * ((1 + a.rate / 100) ** months - 1) * 100) / 100 };
}
