import type { Entity, Id, InventoryEntry, ItemData, Rarity } from '@/core/types';

export const RARITIES: { id: Rarity; name: string; color: string }[] = [
  { id: 'gewoehnlich', name: 'Gewöhnlich', color: '#c9c2d6' }, { id: 'ungewoehnlich', name: 'Ungewöhnlich', color: '#74d39a' }, { id: 'selten', name: 'Selten', color: '#8fb6ff' },
  { id: 'sehr-selten', name: 'Sehr selten', color: '#c79bff' }, { id: 'legendaer', name: 'Legendär', color: '#ffab4a' }, { id: 'artefakt', name: 'Artefakt', color: '#ff6f61' },
];
export const rarityOf = (r?: Rarity) => RARITIES.find((x) => x.id === r);
/** Everyday things glow like polished bronze. */
export const glowOf = (d: ItemData) => (d.category === 'quest' ? '#e5bd68' : rarityOf(d.rarity)?.color ?? '#c9a877');
export const CATEGORIES: { id: ItemData['category']; one: string; many: string }[] = [
  { id: 'waffe', one: 'Waffe', many: 'Waffen' }, { id: 'ruestung', one: 'Rüstung', many: 'Rüstungen' }, { id: 'schild', one: 'Schild', many: 'Schilde' }, { id: 'schmuck', one: 'Schmuck', many: 'Schmuck' }, { id: 'trank', one: 'Trank', many: 'Tränke' }, { id: 'schriftrolle', one: 'Schriftrolle', many: 'Schriftrollen' }, { id: 'magisch', one: 'Wundersames', many: 'Wundersames' },
  { id: 'ausruestung', one: 'Ausrüstung', many: 'Ausrüstung' }, { id: 'werkzeug', one: 'Werkzeug', many: 'Werkzeuge' }, { id: 'munition', one: 'Munition', many: 'Munition' }, { id: 'behaelter', one: 'Behälter', many: 'Behälter' }, { id: 'material', one: 'Material', many: 'Material und Edelsteine' }, { id: 'reittier', one: 'Reittier und Fahrzeug', many: 'Reittiere und Fahrzeuge' }, { id: 'quest', one: 'Questgegenstand', many: 'Questgegenstände' },
];
export const categoryName = (c: ItemData['category']) => CATEGORIES.find((x) => x.id === c)?.one ?? 'Ding';
export const SLOTS: [NonNullable<ItemData['slot']>, string][] = [['haupthand', 'Haupthand'], ['nebenhand', 'Nebenhand'], ['beidhaendig', 'Beide Hände'], ['kopf', 'Kopf'], ['hals', 'Hals'], ['ruecken', 'Rücken'], ['koerper', 'Körper'], ['haende', 'Hände'], ['finger', 'Finger'], ['taille', 'Taille'], ['fuesse', 'Füße']];
export const PROPERTIES: [string, string][] = [['finesse', 'Finesse'], ['leicht', 'Leicht'], ['schwer', 'Schwer'], ['vielseitig', 'Vielseitig'], ['zweihaendig', 'Zweihändig'], ['wurfwaffe', 'Wurfwaffe'], ['weitreichend', 'Weitreichend'], ['geschosse', 'Geschosse'], ['laden', 'Laden']];
/** Bonus keys the character sheet adds up. */
export const BONUSES: [string, string][] = [['ac', 'Rüstungsklasse'], ['attack', 'Angriff'], ['damage', 'Schaden'], ['saves', 'Rettungswürfe'], ['spellAttack', 'Zauberangriff'], ['spellDc', 'Zauber-SG'], ['checks', 'Attributswürfe'], ['pb', 'Übungsbonus'], ['darkvision', 'Dunkelsicht (m)'],
  ...([['str', 'Stärke'], ['dex', 'Geschicklichkeit'], ['con', 'Konstitution'], ['int', 'Intelligenz'], ['wis', 'Weisheit'], ['cha', 'Charisma']] as const).flatMap(([a, n]): [string, string][] => [[`ability:${a}`, `${n} mindestens`], [`abilityPlus:${a}`, `${n} plus`]])];
export const bonusText = (k: string, v: number) => { const n = BONUSES.find((b) => b[0] === k)?.[1] ?? (k.startsWith('skill:') ? k[6].toUpperCase() + k.slice(7) : k); return /^ability:|darkvision/.test(k) ? `${n} ${v}` : `${n} ${v < 0 ? '−' : '+'}${Math.abs(v)}`; };
const de = (n: number, digits = 2) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });
export const priceText = (gp?: number) => (gp == null ? '' : gp >= 1 || gp === 0 ? `${de(gp)} GM` : gp >= 0.1 ? `${de(gp * 10)} SM` : `${de(gp * 100)} KM`);
export const kgText = (kg: number) => (kg > 0 && kg < 0.1 ? `${de(kg * 1000, 0)} g` : `${de(kg, 1)} kg`);
export const summaryOf = (d: ItemData) => [d.rarity && d.magic !== false ? rarityOf(d.rarity)?.name : '', categoryName(d.category), d.weapon && d.weapon.damage.replace('d', 'W'), d.armor && (d.armor.kind === 'schild' ? `RK +${d.armor.base}` : `RK ${d.armor.base}`)].filter(Boolean).join(', ');

// ------------------------------------------------------------------ inventories
/** Anything that carries things: a hero or the party stash. */
export type Items = Map<Id, Pick<Entity<'item'>, 'name' | 'data'>>;
const dataOf = (e: InventoryEntry, items: Items) => (e.itemId ? items.get(e.itemId)?.data : undefined);
export const isContainer = (e: InventoryEntry, items: Items) => { const d = dataOf(e, items); return d ? d.category === 'behaelter' || (d.category === 'reittier' && !!d.capacity) || !!d.capacity : /rucksack|beutel|tasche|truhe|\bsack\b|kiste|fass/i.test(e.name); };
export const capacityOf = (e: InventoryEntry, items: Items): number | undefined => dataOf(e, items)?.capacity;
export const childrenOf = (list: InventoryEntry[], id: Id | null) => (id ? list.filter((e) => e.parentId === id) : list.filter((e) => !e.parentId || !list.some((x) => x.id === e.parentId)));
/** The entry and everything inside it. */
export function withContents(list: InventoryEntry[], id: Id): InventoryEntry[] {
  const out: InventoryEntry[] = [], seen = new Set<Id>();
  const go = (x: Id) => { if (seen.has(x)) return; seen.add(x); const e = list.find((y) => y.id === x); if (!e) return; out.push(e); list.filter((y) => y.parentId === x).forEach((y) => go(y.id)); };
  go(id);
  return out;
}
const own = (e: InventoryEntry, items: Items) => (e.weight ?? dataOf(e, items)?.weight ?? 0) * (e.qty || 1);
/** Weight of what lies inside. */
export const contentWeight = (list: InventoryEntry[], id: Id, items: Items) => withContents(list, id).slice(1).filter((e) => e.parentId === id).reduce((s, e) => s + loadOf(list, e, items), 0);
/** Weight the bearer feels: extradimensional bags hide their contents, mounts and vehicles carry themselves. */
export function loadOf(list: InventoryEntry[], e: InventoryEntry, items: Items): number {
  const d = dataOf(e, items);
  if (d?.category === 'reittier' && d.capacity) return 0;
  return own(e, items) + (d?.weightless ? 0 : contentWeight(list, e.id, items));
}
export const totalWeight = (list: InventoryEntry[], items: Items) => Math.round(childrenOf(list, null).reduce((s, e) => s + loadOf(list, e, items), 0) * 1000) / 1000;
export const carryCapacity = (str: number) => str * 7.5;

/** Why something cannot go there, or null. */
export function refuse(from: InventoryEntry[], to: InventoryEntry[], id: Id, target: Id | null, items: Items, qty?: number): string | null {
  const e = from.find((x) => x.id === id);
  if (!e) return 'Der Gegenstand ist nicht mehr da.';
  if (!target) return null;
  if (from === to && withContents(from, id).some((x) => x.id === target)) return 'Ein Behälter passt nicht in sich selbst.';
  const box = to.find((x) => x.id === target);
  if (!box || !isContainer(box, items)) return 'Dort passt nichts hinein.';
  const cap = capacityOf(box, items), part = qty ? { ...e, qty } : e, load = loadOf(from, part, items);
  if (cap !== undefined && (e.parentId === target && from === to ? 0 : load) + contentWeight(to, target, items) > cap + 1e-9) return `Zu schwer: ${box.name} fasst ${kgText(cap)}.`;
  return null;
}
const same = (a: InventoryEntry, b: InventoryEntry) => a.name === b.name && (a.itemId ?? null) === (b.itemId ?? null) && !!a.unidentified === !!b.unidentified && !a.equipped && !b.equipped && !a.attuned && !b.attuned && !a.chargesUsed && !b.chargesUsed && (a.note ?? '') === (b.note ?? '');
/** Moves an entry (or part of a stack) with its contents. Both lists come back new; from === to is one list. */
export function move(from: InventoryEntry[], to: InventoryEntry[], id: Id, target: Id | null, items: Items, newId: () => Id, qty?: number): { from: InventoryEntry[]; to: InventoryEntry[] } {
  const one = from === to, e = from.find((x) => x.id === id);
  if (!e) return { from, to };
  const part = qty !== undefined && qty > 0 && qty < e.qty, box = isContainer(e, items);
  const pack = part ? [{ ...e, id: newId(), qty: qty! }] : withContents(from, id);
  const rest = part ? from.map((x) => (x.id === id ? { ...x, qty: x.qty - qty! } : x)) : from.filter((x) => !pack.some((y) => y.id === x.id));
  const base = one ? rest : to, head = { ...pack[0], parentId: target, ...(one && !part && !target ? {} : { equipped: false }), ...(one ? {} : { attuned: false }) };
  const twin = !box && !(one && part) ? base.find((x) => x.id !== head.id && (x.parentId ?? null) === target && !isContainer(x, items) && same(x, head)) : undefined;
  const next = twin ? base.map((x) => (x === twin ? { ...x, qty: x.qty + head.qty } : x)) : [...base, head, ...pack.slice(1)];
  return one ? { from: next, to: next } : { from: rest, to: next };
}
/** Adds to a stack of the same thing or opens a new one. */
export function add(list: InventoryEntry[], e: InventoryEntry, items: Items): InventoryEntry[] {
  const twin = !isContainer(e, items) ? list.find((x) => !x.parentId && !e.parentId && same(x, e)) : undefined;
  return twin ? list.map((x) => (x === twin ? { ...x, qty: x.qty + e.qty } : x)) : [...list, e];
}
/** Removing a container leaves its contents outside. */
export const remove = (list: InventoryEntry[], id: Id) => { const up = list.find((e) => e.id === id)?.parentId ?? null; return list.filter((e) => e.id !== id).map((e) => (e.parentId === id ? { ...e, parentId: up } : e)); };
/** Packs unpack into their parts. */
export const unpack = (e: InventoryEntry, d: ItemData | undefined, newId: () => Id): InventoryEntry[] => ((d?.contents ?? []) as { itemId?: Id; name: string; qty: number }[]).map((c) => ({ id: newId(), itemId: c.itemId ?? null, name: c.name, qty: c.qty * (e.qty || 1), parentId: e.parentId ?? null }));

const UNKNOWN: Partial<Record<ItemData['category'], string>> = { waffe: 'Seltsame Waffe', ruestung: 'Seltsame Rüstung', schild: 'Seltsamer Schild', trank: 'Unbekannter Trank', schriftrolle: 'Rätselhafte Schriftrolle', schmuck: 'Fremdartiges Schmuckstück' };
export const unknownName = (d?: ItemData) => d?.unidentified?.name || (d?.slot === 'finger' ? 'Unbekannter Ring' : (d && UNKNOWN[d.category]) || 'Rätselhafter Gegenstand');
export const shownName = (e: InventoryEntry, items: Items) => (e.unidentified ? unknownName(dataOf(e, items)) : e.name);
/** Even shares in gold, the rest stays in the purse. */
export function shareGold(gold: number, heads: number): { each: number; rest: number } { if (!heads) return { each: 0, rest: gold }; const each = Math.floor(gold / heads); return { each, rest: Math.round((gold - each * heads) * 100) / 100 }; }
