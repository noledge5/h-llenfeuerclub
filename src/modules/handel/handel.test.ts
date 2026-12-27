import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db, draftEntity, newId, updateEntity } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import { srdItems } from '@/modules/gegenstaende/seed';
import { bid, knock, minimum, openAuction, room, roomTurn } from './auktion';
import { buy, finishProject, heroBid, newDays, sell, settle, startProject, wish } from './aktionen';
import { calmDown, changeCoins, conditions, fillShelves, haggleDc, haggleResult, inCopper, nice, offerFor, priceOf, restock, restockDue, SHOP_TYPES, SIZES, type Shop } from './markt';
import { publicShop } from './public';
import { recipeSeeds, stuffItems } from './vorrat';
import { countOf, daysLeft, finishResult, gather, interestDue, recipeByRule, takeOut, workOn, TERRAINS } from './werk';

let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const shop = (data: any = {}): Shop => draftEntity('shop', { id: 'l', name: 'Laden', campaignId: 'c', data: { type: 'Schmiede', markup: 1, discount: 10, gold: 100, stock: [], ...data } });
const find = (...l: any[]) => (id?: Id | null) => l.find((e) => e.id === id);

describe('Preise', () => {
  const dorf = draftEntity('place', { id: 'dorf', name: 'Dorf', data: { parentId: 'reich' } }), reich = draftEntity('place', { id: 'reich', name: 'Reich', data: { market: { all: 1.2, cats: { waffe: 1.5 } } } }), wirt = draftEntity('npc', { id: 'w', name: 'Wanda', data: { attitude: 50, factionId: 'f' } }), gilde = draftEntity('faction', { id: 'f', name: 'Gilde', data: { reputation: -100 } });
  it('Ort, Haltung, Ruf, Feilschen und Nachfrage wirken zusammen und werden begründet', () => {
    const s = shop({ placeId: 'dorf', ownerId: 'w', haggle: { day: 5, percent: -10, by: 'Mira', total: 20 } }), get = find(dorf, reich, wirt, gilde), c = conditions(s, get, 5);
    expect(c.parts.map((p) => p.percent)).toEqual([20, -5, 10, -10]);
    const p = priceOf({ price: 100, demand: 2 }, 'waffe', c); expect(p.price).toBe(nice(100 * 1.2 * 0.95 * 1.1 * 0.9 * 1.5 * 1.08)); expect(p.parts).toHaveLength(6);
    expect(conditions(s, get, 6).parts.some((x) => x.percent === -10)).toBe(false);
  });
  it('Ankauf: Hälfte, Rohstoffe fast voll, Freunde bekommen mehr und nie mehr als verlangt wird', () => {
    const c = conditions(shop(), find(), 1); expect(offerFor(15, 'waffe', shop(), c)).toBe(7.5); expect(offerFor(100, 'material', shop(), c)).toBe(90);
    const s = shop({ ownerId: 'w' }), freund = conditions(s, find(wirt), 1); expect(offerFor(100, 'waffe', s, freund)).toBeGreaterThan(50); expect(offerFor(100, 'material', s, freund)).toBeLessThanOrEqual(priceOf({ price: 100 }, 'material', freund).price);
  });
  it('krumme Preise werden sprechbar', () => { expect(nice(123.4)).toBe(123); expect(nice(12.34)).toBe(12.3); expect(nice(0.001)).toBe(0.01); expect(nice(0)).toBe(0); });
  it('Nachfrage beruhigt sich, Regale füllen sich', () => {
    expect(calmDown(5, 1)).toBe(2); expect(calmDown(-7, 9)).toBe(0); expect(restockDue({ ...shop().data, restockDays: 7, restocked: 10 }, 16)).toBe(0); expect(restockDue({ ...shop().data, restockDays: 7, restocked: 10 }, 17)).toBe(1);
    expect(restock({ ...shop().data, stock: [{ id: '1', itemId: null, name: 'x', price: 1, qty: 1, full: 4, demand: 3 }] }, 9).stock![0]).toMatchObject({ qty: 4, demand: 0 });
  });
  it('Feilschen', () => { expect(haggleDc(100)).toBe(10); expect(haggleDc(-100)).toBe(20); expect(haggleResult(15, 15, 10).percent).toBe(-5); expect(haggleResult(30, 15, 10).percent).toBe(-10); expect(haggleResult(12, 15, 10)).toMatchObject({ percent: 0, stubborn: true }); expect(haggleResult(5, 15, 10).percent).toBe(5); });
  it('der Geldbeutel wechselt richtig', () => {
    expect(changeCoins({ gm: 2, sm: 0, km: 0 }, -0.35)).toEqual({ gm: 1, sm: 6, km: 5 }); expect(changeCoins({ gm: 0, sm: 5, km: 0 }, -1)).toBe(null);
    for (let i = 0; i < 300; i++) { const c = { gm: Math.floor(rnd() * 20), sm: Math.floor(rnd() * 30), km: Math.floor(rnd() * 90), pm: Math.floor(rnd() * 4), em: Math.floor(rnd() * 5) }, pay = Math.floor(rnd() * 3000) / 100, n = changeCoins(c, -pay); if (n) { expect(inCopper(n)).toBe(inCopper(c) - Math.round(pay * 100)); expect(Object.values(n).every((x) => x >= 0 && Number.isInteger(x))).toBe(true); } else expect(inCopper(c)).toBeLessThan(Math.round(pay * 100)); }
  });
});
describe('Regale', async () => {
  const items = [...(await srdItems()), ...stuffItems()];
  for (const t of SHOP_TYPES) for (const s of SIZES) it(`${t.name}, ${s.label}`, () => { const w = fillShelves(t, s.value, items, rnd, newId); expect(w.length).toBeGreaterThan(t.magic && s.value === 'dorf' ? 0 : 2); expect(w.every((x) => x.price > 0 && x.price <= s.max && x.qty > 0)).toBe(true); expect(new Set(w.map((x) => x.itemId)).size).toBe(w.length); });
});
describe('Auktion', () => {
  it('endet immer, niemand überbietet seine Grenze oder sich selbst', () => {
    for (let i = 0; i < 60; i++) { let a = openAuction({ id: 'w', name: 'Ring', price: 400 }, room(400, rnd, newId)), n = 0; while (a.call < 3 && n++ < 200) { const b = a; a = roomTurn(a, rnd); if (a.bid > b.bid) { expect(a.by!.bidder).not.toBe(b.by?.bidder); expect(a.bid).toBeLessThanOrEqual(a.bidders.find((x) => x.id === a.by!.bidder)!.limit); } } expect(a.call).toBe(3); }
  });
  it('ein Gebot setzt die Rufe zurück, zu niedrige und verspätete zählen nicht', () => {
    let a = openAuction({ id: 'w', name: 'Ring', price: 100 }, []); expect(minimum(a)).toBe(40); expect(bid(a, { name: 'Mira', heroId: 'm' }, 39)).toBe(null); a = knock(bid(a, { name: 'Mira', heroId: 'm' }, 40)!); expect(a.call).toBe(1);
    expect(bid(a, { name: 'Mira', heroId: 'm' }, 90)).toBe(null); a = bid(a, { name: 'Tarek', heroId: 't' }, 50)!; expect(a.call).toBe(0); a = knock(knock(knock(a))); expect(a.log[0]).toContain('Zuschlag für Tarek'); expect(bid(a, { name: 'Mira', heroId: 'm' }, 500)).toBe(null); expect(bid(openAuction({ id: 'w', name: 'x', price: 1 }, []), { name: 'M' }, NaN)).toBe(null);
  });
});
describe('Handwerk', async () => {
  const items = await srdItems(), by = (n: string) => items.find((e) => e.name === n)!;
  it('Regel: halber Preis, ein Tag je 10 GM, Schriftrollen und Heiltrank nach Tabelle', () => {
    expect(recipeByRule(by('Langschwert'))).toMatchObject({ gold: 7.5, days: 2, craft: 'schmiede' }); expect(recipeByRule(by('Heiltrank'))).toMatchObject({ gold: 25, days: 1, craft: 'kraeuter' }); expect(recipeByRule(by('Zauberschriftrolle (3. Grad)'))).toMatchObject({ gold: 150, days: 5 }); expect(recipeByRule(by('Diamant'))).toBe(null);
    expect(items.filter((e) => e.data.price && e.data.category !== 'material' && !recipeByRule(e) && e.data.rarity !== 'artefakt')).toEqual([]);
  });
  it('alle mitgelieferten Rezepte zeigen auf Dinge, die es gibt', () => { const ids = new Set([...items, ...stuffItems()].map((e) => e.id)), r = recipeSeeds(); expect(r.length).toBeGreaterThan(15); for (const x of r) { expect(ids.has(x.data.itemId!), x.name).toBe(true); for (const m of x.data.materials) expect(ids.has(m.itemId!) && !!m.name).toBe(true); } });
  it('Zeit und Werkprobe', () => {
    const p = { id: 'p', name: 'x', qty: 1, craft: 'schmiede', days: 10, done: 0, dc: 15, working: true, since: 0, cost: 0 }; expect(workOn(p, 4, 1.5).done).toBe(6); expect(workOn(p, 99).done).toBe(10); expect(workOn({ ...p, working: false }, 4).done).toBe(0); expect(daysLeft({ ...p, done: 4 }, 1.5)).toBe(4);
    expect(finishResult(15, 9, 15).ok).toBe(true); expect(finishResult(12, 20, 15).masterpiece).toBe(true); expect(finishResult(14, 9, 15)).toMatchObject({ ok: false, extra: 0.25 });
  });
  it('Zutaten zählen und nehmen', () => { const bag = [{ id: '1', name: 'Harz', qty: 2 }, { id: '2', itemId: 'h', name: 'Harz', qty: 1 }, { id: '3', name: 'Seil', qty: 1 }]; expect(countOf(bag, { itemId: 'h', name: 'Harz', qty: 1 })).toBe(3); const t = takeOut(bag, [{ itemId: 'h', name: 'Harz', qty: 4 }]); expect(t.list.map((x) => x.name)).toEqual(['Seil']); expect(t.missing).toEqual([{ itemId: 'h', name: 'Harz', qty: 1 }]); });
  it('Sammeln: überall wächst etwas, ein schlechter Wurf bringt nichts', () => { const s = stuffItems(); for (const t of TERRAINS) { expect(gather(5, t.value, s, rnd)).toEqual([]); const f = gather(20, t.value, s, rnd); expect(f.length).toBe(2); expect(f[0].item.id).not.toBe(f[1].item.id); expect(f.every((x) => x.qty >= 1)).toBe(true); } });
  it('Zinsen in ganzen Monaten mit Zinseszins', () => { const a = { id: 'a', name: 'x', kind: 'schuld' as const, amount: 100, rate: 10, booked: 0 }; expect(interestDue(a, 29).months).toBe(0); expect(interestDue(a, 61)).toEqual({ months: 2, amount: 21 }); });
});

describe('Geschäfte in der Datenbank', () => {
  let c: Entity<'campaign'>, h: Entity<'character'>, s: Shop;
  const get = async <T = any>(id: Id) => (await db.entities.get(id)) as Entity<any> & T;
  beforeEach(async () => {
    await db.entities.clear(); c = await createEntity('campaign', { name: 'K', data: { gold: 20, time: 1440 * 9 } }); h = await createEntity('character', { name: 'Mira', campaignId: c.id, data: { coins: { gm: 60, sm: 0, km: 0 }, inventory: [] } as any });
    const ring = await createEntity('item', { name: 'Ring des Verrats', data: { category: 'schmuck', price: 50, unidentified: { name: 'Matter Ring' } } });
    s = await createEntity('shop', { name: 'Laden', campaignId: c.id, data: { type: 'Juwelier', markup: 1, discount: 10, gold: 30, stock: [{ id: 'r', itemId: ring.id, name: ring.name, price: 50, qty: 1, full: 1 }, { id: 'v', itemId: null, name: 'Verbotenes', price: 1, qty: 5, hidden: true }, { id: 'b', itemId: null, name: 'Brot', price: 0.5, qty: 10 }] } });
  });
  it('kaufen: Geld und Ware wechseln zusammen, sonst passiert nichts', async () => {
    expect(await buy(s.id, 'r', 1, c.id, 50)).toContain('Gruppenkasse'); expect((await get(s.id)).data.stock[0].qty).toBe(1); expect((await get(c.id)).data.gold).toBe(20);
    expect(await buy(s.id, 'r', 1, h.id, 50)).toBe(null); expect((await get(h.id)).data.coins.gm).toBe(10); expect((await get(h.id)).data.inventory[0]).toMatchObject({ unidentified: true, qty: 1 }); expect((await get(s.id)).data).toMatchObject({ gold: 80 }); expect(await buy(s.id, 'r', 1, h.id, 1)).toContain('nur noch 0');
  });
  it('verkaufen: nur, was der Laden bezahlen kann', async () => {
    await updateEntity(c.id, { data: { stash: [{ id: 'x', name: 'Krone', qty: 1 }, { id: 'y', name: 'Brot', qty: 4 }] } }); expect(await sell(s.id, c.id, 'x', 1, 500, 1000)).toContain('nur'); expect((await get(c.id)).data.stash).toHaveLength(2);
    expect(await sell(s.id, c.id, 'y', 3, 0.25, 0.5)).toBe(null); expect((await get(c.id)).data).toMatchObject({ gold: 20.75 }); expect((await get(c.id)).data.stash[1].qty).toBe(1); expect((await get(s.id)).data.stock[2]).toMatchObject({ qty: 13, demand: -1 });
  });
  it('Wünsche vom Handy: nichts Verborgenes, nichts Unbezahlbares, der echte Name bleibt geheim', async () => {
    expect((await wish(s.id, 'v', 1, await get(h.id))).no).toBeTruthy(); expect(await wish(s.id, 'r', 1, await get(h.id))).toEqual({ asked: 'Matter Ring' }); expect((await get(s.id)).data.wishes).toHaveLength(1); expect(await wish(s.id, 'r', 1, await get(h.id))).toEqual({}); expect((await get(s.id)).data.wishes).toHaveLength(0);
    await updateEntity(s.id, { data: { express: true } }); expect(await wish(s.id, 'b', 99, await get(h.id))).toEqual({ bought: '10 × Brot' }); expect((await get(h.id)).data.coins).toMatchObject({ gm: 55 });
    const items = await db.entities.toArray(), p = publicShop(await get(s.id), (id) => items.find((e) => e.id === id), 9)!; expect(p.wares.map((w) => w.name)).toEqual(['Matter Ring']); expect(JSON.stringify(p)).not.toMatch(/Verrat|Verboten|"gold"|limit/);
  });
  it('Auktion: Zuschlag kostet Geld, ein Saalbieter nimmt die Ware mit', async () => {
    await updateEntity(s.id, { data: { auction: { ...openAuction({ id: 'r', name: 'x', price: 50 }, []) } } }); expect(await heroBid(s.id, await get(h.id), 999)).toContain('Geld'); expect(await heroBid(s.id, await get(h.id), 5)).toContain('überboten'); expect(await heroBid(s.id, await get(h.id), 25)).toBe(null);
    expect(await settle(await get(s.id))).toBe(null); expect((await get(h.id)).data.coins.gm).toBe(35); expect((await get(s.id)).data.auction).toBe(null);
  });
  it('Werkstatt: bezahlen, arbeiten lassen, Werkprobe', async () => {
    const r = { craft: 'schmiede', itemId: null, qty: 1, materials: [{ name: 'Eisen', qty: 2 }], gold: 5, days: 3, dc: 1 }; expect(await startProject(await get(c.id), r, 'Dolch', { times: 1, buyMissing: 0 })).toContain('Eisen'); expect((await get(c.id)).data.gold).toBe(20);
    await updateEntity(c.id, { data: { stash: [{ id: 'e', name: 'Eisen', qty: 3 }] } }); expect(await startProject(await get(c.id), r, 'Dolch', { times: 1, buyMissing: 0, heroId: h.id })).toBe(null); expect((await get(c.id)).data).toMatchObject({ gold: 15, stash: [{ qty: 1 }] });
    await newDays(c.id, 2); expect((await get(c.id)).data.workshop[0].done).toBe(2); await newDays(c.id, 5); expect((await get(c.id)).data.workshop[0].done).toBe(3);
    expect((await finishProject(await get(c.id), (await get(c.id)).data.workshop[0], 5)).ok).toBe(true); expect((await get(h.id)).data.inventory[0].name).toBe('Dolch'); expect((await get(c.id)).data).toMatchObject({ workshop: [], practice: { [h.id]: { schmiede: 1 } } });
  });
});
