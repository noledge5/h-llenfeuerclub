import { emit } from '@/core/bus';
import { advanceTime, DAY } from '@/core/clock';
import { createEntity, db, getSetting, newId, setSetting, updateEntity } from '@/core/db';
import { randomInt, roll } from '@/core/dice';
import { sound } from '@/core/sound';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id, InventoryEntry } from '@/core/types';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { add, type Items, priceText } from '@/modules/gegenstaende/logic';
import { bid, knock, openAuction, room, roomTurn } from './auktion';
import { type Auction, calmDown, changeCoins, conditions, fillShelves, haggleDc, HAGGLE_SKILLS, haggleResult, inCopper, priceOf, r2, restock, type Shop, type ShopData, type ShopType, type SizeId, SIZES, type Ware } from './markt';
import { wareName } from './public';
import { umfeld } from './umfeld';
import { type Account, finishResult, interestDue, isDone, type Material, piecesOf, type Project, type RecipeData, takeOut, workOn, rankOf } from './werk';

export const rnd = () => randomInt(0, 999999) / 1e6;
const load = async <T = Entity<any>>(id?: Id | null) => (id ? ((await db.entities.get(id)) as T | undefined) : undefined);
export const dayOf = (c?: Entity<'campaign'>) => Math.floor((c?.data.time ?? 0) / DAY);
const NONE: Items = new Map();

// ------------------------------------------------------------------ undo: put the touched entities back as they were
type Snap = Entity<any>[];
const snap = async (...ids: (Id | null | undefined)[]): Promise<Snap> => ((await db.entities.bulkGet([...new Set(ids.filter(Boolean))] as Id[])) as (Entity<any> | undefined)[]).filter((e): e is Entity<any> => !!e).map((e) => structuredClone(e));
/** Only the fields this module changes go back, so a parallel change of hit points survives. */
async function putBack(old: Snap) {
  for (const o of old) await updateEntity(o.id, (e: Entity<any>) => {
    const keys = o.kind === 'campaign' ? ['gold', 'stash', 'workshop', 'practice', 'accounts'] : o.kind === 'character' ? ['coins', 'inventory'] : ['gold', 'stock', 'wishes', 'auction'];
    for (const k of keys) if (o.data[k] === undefined) delete e.data[k]; else e.data[k] = o.data[k];
  });
}
const undoable = (text: string, old: Snap) => toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => void putBack(old) } });

// ------------------------------------------------------------------ money
export const moneyOf = (e?: Entity<any>) => (e?.kind === 'character' ? inCopper(e.data.coins) / 100 : e?.data.gold ?? 0);
/** Inside a running change. false = not enough. */
function moveMoney(e: Entity<any>, gold: number): boolean {
  if (e.kind === 'character') { const c = changeCoins(e.data.coins ?? { gm: 0, sm: 0, km: 0 }, gold); if (!c) return false; e.data.coins = c; return true; }
  const n = r2((e.data.gold ?? 0) + gold); if (n < 0) return false; e.data.gold = n; return true;
}
const bagOf = (e: Entity<any>): InventoryEntry[] => (e.kind === 'campaign' ? e.data.stash : e.data.inventory) ?? [];
const setBag = (e: Entity<any>, l: InventoryEntry[]) => { if (e.kind === 'campaign') e.data.stash = l; else e.data.inventory = l; };
const tell = (campaignId: Id | null, amount: number, reason: string, whose?: Entity<any>) => { if (whose?.kind === 'campaign') emit('gold.changed', { amount, reason }, campaignId); };

// ------------------------------------------------------------------ buying and selling
class No extends Error {}
/** One step for everything, so money and goods never part. Throws away all changes when something does not fit. */
async function deal(run: () => Promise<void>): Promise<string | null> {
  try { await db.transaction('rw', db.entities, db.versions, run); return null; } catch (e) { if (e instanceof No) return e.message; throw e; }
}
const change = async (id: Id, f: (e: Entity<any>) => void) => { const e = await updateEntity(id, f as any); if (!e) throw new No('Etwas davon ist nicht mehr da.'); return e; };

/** Buys for the group's purse (campaign id) or for a hero. Returns the reason when it does not work. */
export async function buy(shopId: Id, wareId: Id, qty: number, buyer: Id, each: number, o: { quiet?: boolean; wishId?: Id } = {}): Promise<string | null> {
  const old = await snap(shopId, buyer), shop = old.find((e) => e.id === shopId) as Shop | undefined, who = old.find((e) => e.id === buyer), total = r2(each * qty);
  const w = shop?.data.stock.find((x) => x.id === wareId), item = await load<Entity<'item'>>(w?.itemId);
  if (!shop || !who || !w) return 'Die Ware ist nicht mehr da.';
  const why = await deal(async () => {
    await change(shopId, (e) => {
      const x = (e.data.stock as Ware[]).find((y) => y.id === wareId);
      if (!x || x.qty < qty) throw new No(`Davon ${x?.qty === 1 ? 'ist nur noch 1' : `sind nur noch ${x?.qty ?? 0}`} da.`);
      x.qty -= qty; x.demand = (x.demand ?? 0) + (x.price >= 5 ? qty : Math.ceil(qty / 5)); e.data.gold = r2((e.data.gold ?? 0) + total);
      if (o.wishId) e.data.wishes = (e.data.wishes ?? []).filter((y: any) => y.id !== o.wishId);
    });
    await change(buyer, (e) => {
      if (!moveMoney(e, -total)) throw new No(`${e.kind === 'character' ? e.name : 'Die Gruppenkasse'} hat nur ${priceText(moneyOf(e)) || '0 GM'}, nötig sind ${priceText(total)}.`);
      setBag(e, add(bagOf(e), { id: newId(), itemId: w.itemId, name: w.name, qty, parentId: null, ...(item?.data.unidentified ? { unidentified: true } : {}) }, NONE));
    });
  });
  if (why) return why;
  sound.sfx('muenzen');
  tell(shop.campaignId, -total, `${w.name} bei ${shop.name}`, who);
  emit('item.gained', { itemId: w.itemId ?? undefined, name: item?.data.unidentified ? item.data.unidentified.name || 'Unbekannter Gegenstand' : w.name, ...(who.kind === 'character' ? { characterId: who.id } : {}) }, shop.campaignId);
  if (!o.quiet) undoable(`${qty > 1 ? `${qty} × ` : ''}${w.name} für ${priceText(total)} gekauft.`, old);
  return null;
}
export async function sell(shopId: Id, seller: Id, entryId: Id, qty: number, each: number, listPrice: number): Promise<string | null> {
  const old = await snap(shopId, seller), shop = old.find((e) => e.id === shopId) as Shop | undefined, who = old.find((e) => e.id === seller), total = r2(each * qty), x = who && bagOf(who).find((e) => e.id === entryId);
  if (!shop || !who || !x) return 'Das Stück ist nicht mehr da.';
  const why = await deal(async () => {
    await change(seller, (e) => {
      const l = bagOf(e), y = l.find((z) => z.id === entryId); if (!y || y.qty < qty) throw new No('So viele Stücke sind nicht mehr da.');
      if (l.some((z) => z.parentId === entryId)) throw new No(`${y.name} ist nicht leer. Pack es zuerst aus.`);
      setBag(e, y.qty > qty ? l.map((z) => (z === y ? { ...y, qty: y.qty - qty } : z)) : l.filter((z) => z !== y)); moveMoney(e, total);
    });
    await change(shopId, (e) => {
      if ((e.data.gold ?? 0) < total) throw new No(`${shop.name} hat nur ${priceText(e.data.gold ?? 0) || '0 GM'} in der Kasse.`);
      e.data.gold = r2(e.data.gold - total);
      const s = e.data.stock as Ware[], same = s.find((z) => (x.itemId ? z.itemId === x.itemId : z.name === x.name) && !z.hidden), n = listPrice >= 5 ? qty : Math.ceil(qty / 5);
      if (same) { same.qty += qty; same.demand = (same.demand ?? 0) - n; } else s.push({ id: newId(), itemId: x.itemId ?? null, name: x.name, price: listPrice, qty, full: 0, demand: -n });
    });
  });
  if (why) return why;
  sound.sfx('muenzen'); tell(shop.campaignId, total, `${x.name} an ${shop.name} verkauft`, who);
  undoable(`${qty > 1 ? `${qty} × ` : ''}${x.name} für ${priceText(total)} verkauft.`, old);
  return null;
}
/** A die roll of the hero against the owner. Counts for one ingame day. */
export async function haggle(shop: Shop, hero: Entity<'character'>, skill: (typeof HAGGLE_SKILLS)[number]['id'], day: number, items: Items) {
  const owner = await load(shop.data.ownerId), dc = haggleDc(owner?.data.attitude ?? 0), b = deriveCharacter(hero, items as any).skills[skill]?.value ?? 0, name = HAGGLE_SKILLS.find((s) => s.id === skill)!.name;
  const r = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${name}: ${shop.name}`, by: hero.name, characterId: hero.id }), res = haggleResult(r.total, dc, shop.data.discount ?? 10);
  await updateEntity<'shop'>(shop.id, { data: { haggle: { day, percent: res.percent, by: hero.name, total: r.total, stubborn: res.stubborn } } });
  return { ...res, total: r.total, dc };
}
export async function makeShop(type: ShopType, size: SizeId, campaignId: Id | null, items: Entity<'item'>[], o: Partial<ShopData> & { name: string }, day = 0) {
  const { name, ...data } = o;
  return createEntity('shop', { name, campaignId, visibility: 'dm', tags: [type.name], data: { type: type.name, markup: type.markup ?? 1, discount: type.discount ?? 10, buys: 0.5, gold: SIZES.find((s) => s.value === size)!.gold, restockDays: 7, restocked: day, greeting: type.greeting, stock: fillShelves(type, size, items, rnd, newId), ...data } });
}
export const refill = (shop: Shop, day: number) => updateEntity<'shop'>(shop.id, { data: restock(shop.data, day) });

// ------------------------------------------------------------------ the shop on the stage, wishes from the phones
const BEFORE = 'handel:davor';
export async function showShop(id: Id) {
  const now = await getSetting<StageState>('stage', STAGE_DEFAULT); if (now.mode !== 'laden') await setSetting(BEFORE, now);
  await setStage({ mode: 'laden', entityId: id, assetId: null, title: undefined, text: undefined, camera: null });
}
export async function hideShop() {
  if ((await getSetting<StageState>('stage', STAGE_DEFAULT)).mode !== 'laden') return;
  await setStage({ mode: 'titel', entityId: null, assetId: null, title: undefined, text: undefined, ...(await getSetting<StageState | null>(BEFORE, null)) });
}
/** A player taps a ware: a second tap takes the wish back. Returns a text for the player when it is refused. */
export async function wish(shopId: Id, wareId: unknown, qty: unknown, hero: Entity<'character'>): Promise<{ no?: string; bought?: string; asked?: string }> {
  const shop = await load<Shop>(shopId), w = shop?.data.stock.find((x) => x.id === wareId && !x.hidden && x.qty > 0), n = Math.max(1, Math.min(w?.qty ?? 1, Math.round(Number(qty) || 1)));
  if (!shop || shop.kind !== 'shop' || !w) return { no: 'Das ist gerade ausverkauft.' };
  if (shop.data.auction?.ware === w.id) return { no: 'Darauf wird gerade geboten.' };
  const mine = shop.data.wishes?.find((x) => x.heroId === hero.id && x.ware === w.id);
  if (mine) { await updateEntity<'shop'>(shopId, (e) => { e.data.wishes = e.data.wishes?.filter((x) => x.id !== mine.id); }, { version: false }); return {}; }
  const get = await umfeld(shop), c = await load<Entity<'campaign'>>(shop.campaignId), { price } = priceOf(w, get(w.itemId)?.data.category, conditions(shop, get, dayOf(c)));
  if (moneyOf(hero) < price * n) return { no: `Dafür reicht dein Geld nicht: ${priceText(price * n)}.` };
  if (shop.data.express) { const no = await buy(shopId, w.id, n, hero.id, price, { quiet: true }); return no ? { no } : { bought: `${n > 1 ? `${n} × ` : ''}${wareName(w, get)}` }; }
  await updateEntity<'shop'>(shopId, (e) => { e.data.wishes = [...(e.data.wishes ?? []), { id: newId(), ware: w.id, qty: n, heroId: hero.id, name: hero.name, at: Date.now() }].slice(-40); }, { version: false });
  return { asked: `${n > 1 ? `${n} × ` : ''}${wareName(w, get)}` };
}
export const refuseWish = (shopId: Id, id: Id) => updateEntity<'shop'>(shopId, (e) => { e.data.wishes = e.data.wishes?.filter((x) => x.id !== id); }, { version: false });

// ------------------------------------------------------------------ auction
const setAuction = (id: Id, f: (a: Auction) => Auction | null) => { let done: Auction | null = null; return updateEntity<'shop'>(id, (e) => { if (!e.data.auction) return; done = f(e.data.auction); if (done) e.data.auction = done; }, { version: false }).then(() => { if (done?.call) sound.sfx('glocke'); return done; }); };
export const startAuction = (shop: Shop, w: Ware) => updateEntity<'shop'>(shop.id, { data: { auction: openAuction(w, room(w.price, rnd, newId)) } });
export const roomBids = (id: Id) => setAuction(id, (a) => roomTurn(a, rnd));
export const hammer = (id: Id) => setAuction(id, knock);
export async function heroBid(id: Id, hero: Entity<'character'>, amount: number): Promise<string | null> {
  if (moneyOf(hero) < amount) return 'So viel Geld hast du nicht dabei.';
  let why: string | null = 'Das Gebot ist schon überboten.';
  await setAuction(id, (a) => { const b = bid(a, { name: hero.name, heroId: hero.id }, amount); if (b) why = null; else if (a.by?.heroId === hero.id) why = 'Du hast schon das höchste Gebot.'; return b; });
  return why;
}
/** After the third call: goods against money, or into strange hands. */
export async function settle(shop: Shop): Promise<string | null> {
  const a = shop.data.auction; if (!a) return null;
  if (a.by?.heroId) { const no = await buy(shop.id, a.ware, 1, a.by.heroId, a.bid); if (no) return no; }
  else if (a.by) await updateEntity<'shop'>(shop.id, (e) => { const w = e.data.stock.find((x) => x.id === a.ware); if (w) w.qty = Math.max(0, w.qty - 1); e.data.gold = r2((e.data.gold ?? 0) + a.bid); });
  await updateEntity<'shop'>(shop.id, { data: { auction: null } });
  if (a.by) emit('note.logged', { text: `${a.name} geht für ${priceText(a.bid)} an ${a.by.name}.` }, shop.campaignId);
  return null;
}
export const stopAuction = (id: Id) => updateEntity<'shop'>(id, { data: { auction: null } });

// ------------------------------------------------------------------ workshop
export const projectsOf = (c?: Entity<'campaign'>): Project[] => c?.data.workshop ?? [];
const setProjects = (id: Id, f: (l: Project[]) => Project[]) => updateEntity<'campaign'>(id, (c) => { c.data.workshop = f(c.data.workshop ?? []); });
/** Pays and takes the materials out of the group stash and the bag of the hero, then the work begins. */
export async function startProject(campaign: Entity<'campaign'>, r: RecipeData, name: string, o: { recipeId?: Id; heroId?: Id | null; times: number; buyMissing: number }): Promise<string | null> {
  const old = await snap(campaign.id, o.heroId), need: Material[] = r.materials.map((m) => ({ ...m, qty: m.qty * o.times })), gold = r2(r.gold * o.times + o.buyMissing);
  const why = await deal(async () => {
    let rest = need;
    if (o.heroId) await change(o.heroId, (e) => { const t = takeOut(bagOf(e), rest); rest = t.missing; setBag(e, t.list); });
    await change(campaign.id, (e) => {
      const t = takeOut(bagOf(e), rest); if (t.missing.length && !o.buyMissing) throw new No(`Es fehlt: ${t.missing.map((m) => `${m.qty} × ${m.name}`).join(', ')}.`);
      setBag(e, t.list); if (!moveMoney(e, -gold)) throw new No(`In der Gruppenkasse fehlen ${priceText(r2(gold - moneyOf(e)))}.`);
      e.data.workshop = [...(e.data.workshop ?? []), { id: newId(), recipeId: o.recipeId ?? null, itemId: r.itemId ?? null, name, qty: r.qty * o.times, craft: r.craft, heroId: o.heroId ?? null, days: r.days * o.times, done: 0, dc: r.dc, working: true, since: dayOf(e as any), cost: gold } satisfies Project];
    });
  });
  if (why) return why;
  if (gold) tell(campaign.id, -gold, `Werkstatt: ${name}`, campaign);
  undoable(`„${name}“ liegt auf der Werkbank.`, old);
  return null;
}
export const patchProject = (c: Id, id: Id, p: Partial<Project>) => setProjects(c, (l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
export const dropProject = async (c: Entity<'campaign'>, p: Project) => { const old = await snap(c.id); await setProjects(c.id, (l) => l.filter((x) => x.id !== p.id)); undoable(`„${p.name}“ ist abgebrochen.`, old); };
/** The last step is a check. The result goes into the bag of the maker or into the stash. */
export async function finishProject(c: Entity<'campaign'>, p: Project, bonus: number, by?: string): Promise<{ text: string; ok: boolean; total: number }> {
  const old = await snap(c.id, p.heroId), r = roll(`1d20${bonus < 0 ? bonus : `+${bonus}`}`, { label: `Werkprobe: ${p.name}`, by, characterId: p.heroId ?? undefined }), res = finishResult(r.total, r.dice[0].value, p.dc);
  if (!res.ok) { await patchProject(c.id, p.id, { done: Math.max(0, p.days * (1 - res.extra)) }); return { text: res.text, ok: false, total: r.total }; }
  await deal(async () => {
    const entry: InventoryEntry = { id: newId(), itemId: p.itemId ?? null, name: p.name, qty: p.qty, parentId: null, ...(res.masterpiece ? { note: `Meisterstück${by ? ` von ${by}` : ''}` } : {}) };
    await change(p.heroId ?? c.id, (e) => setBag(e, add(bagOf(e), entry, NONE)));
    await change(c.id, (e) => { e.data.workshop = projectsOf(e as any).filter((x) => x.id !== p.id); if (p.heroId) { const mine = ((e.data.practice ??= {})[p.heroId] ??= {}); mine[p.craft] = (mine[p.craft] ?? 0) + 1; } });
  });
  emit('item.gained', { itemId: p.itemId ?? undefined, name: p.name, ...(p.heroId ? { characterId: p.heroId } : {}) }, c.id);
  sound.sfx(res.masterpiece ? 'fanfare' : 'schwert');
  undoable(`${res.text}: ${p.qty > 1 ? `${p.qty} × ` : ''}${p.name}.`, old);
  return { text: res.text, ok: true, total: r.total };
}
export async function stow(campaignId: Id, finds: { item: Entity<'item'>; qty: number }[], hours: number) {
  await change(campaignId, (e) => setBag(e, finds.reduce((l, f) => add(l, { id: newId(), itemId: f.item.id, name: f.item.name, qty: f.qty, parentId: null }, NONE), bagOf(e))));
  if (hours) await advanceTime(campaignId, hours * 60);
  toast(`${finds.map((f) => `${f.qty} × ${f.item.name}`).join(', ')} liegt in der Truhe der Gruppe.`, { tone: 'gut' });
}

// ------------------------------------------------------------------ bank
export const accountsOf = (c?: Entity<'campaign'>): Account[] => c?.data.accounts ?? [];
export const setAccounts = (id: Id, f: (l: Account[]) => Account[]) => updateEntity<'campaign'>(id, (c) => { c.data.accounts = f(c.data.accounts ?? []); });
/** amount > 0: money comes into the purse of the group. */
export async function transfer(c: Entity<'campaign'>, a: Account, amount: number, text: string): Promise<string | null> {
  const old = await snap(c.id), day = dayOf(c), why = await deal(async () => { await change(c.id, (e) => {
    const x = accountsOf(e as any).find((y) => y.id === a.id); if (!x) throw new No('Das Konto gibt es nicht mehr.');
    const n = r2(x.amount + (x.kind === 'guthaben' ? -amount : amount));
    if (n < 0) throw new No(x.kind === 'guthaben' ? 'So viel liegt nicht auf dem Konto.' : 'So viel schuldet ihr gar nicht.');
    if (!moveMoney(e, amount)) throw new No('So viel ist nicht in der Gruppenkasse.');
    x.amount = n; x.log = [{ day, text, amount }, ...(x.log ?? [])].slice(0, 60);
  }); });
  if (why) return why;
  sound.sfx('muenzen'); tell(c.id, amount, `${text}: ${a.name}`, c); undoable(`${text}: ${priceText(Math.abs(amount))}.`, old); return null;
}
export const bookInterest = (c: Entity<'campaign'>, id: Id) => setAccounts(c.id, (l) => l.map((a) => { if (a.id !== id) return a; const day = dayOf(c), { months, amount } = interestDue(a, day); return months ? { ...a, amount: r2(a.amount + amount), booked: a.booked + months * 30, log: [{ day, text: `Zinsen für ${months} ${months === 1 ? 'Monat' : 'Monate'}`, amount }, ...(a.log ?? [])] } : a; }));

// ------------------------------------------------------------------ the days go by. Two switches, both can be turned off.
export const AUTO_WORK = 'handel:arbeit', AUTO_CALM = 'handel:preise';
export async function newDays(campaignId: Id, days: number) {
  const c = await load<Entity<'campaign'>>(campaignId); if (!c) return;
  if (projectsOf(c).some((p) => p.working && !isDone(p)) && (await getSetting(AUTO_WORK, true))) {
    const ready: string[] = [];
    await setProjects(campaignId, (l) => l.map((p) => { const n = workOn(p, days, rankOf(piecesOf(c, p.heroId, p.craft)).speed); if (isDone(n) && !isDone(p)) ready.push(p.name); return n; }));
    if (ready.length) toast(`In der Werkstatt bereit zur Werkprobe: ${ready.join(', ')}.`, { action: { label: 'Ansehen', run: () => { location.hash = '#/m/handel?ansicht=werkstatt'; } } });
  }
  if (await getSetting(AUTO_CALM, true)) for (const s of (await db.entities.where('[campaignId+kind]').equals([campaignId, 'shop']).toArray()) as Shop[]) if (!s.deletedAt && s.data.stock?.some((w) => w.demand)) await updateEntity<'shop'>(s.id, (e) => { for (const w of e.data.stock) w.demand = calmDown(w.demand, days); }, { version: false });
}
