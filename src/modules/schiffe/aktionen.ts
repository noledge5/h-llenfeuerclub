import { emit } from '@/core/bus';
import { advanceTime, DAY } from '@/core/clock';
import { createEntity, db, getSetting, newId, setSetting, updateEntity } from '@/core/db';
import { randomInt, roll } from '@/core/dice';
import { sound } from '@/core/sound';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { DEEDS, duel, type Duel, foeOrder, type Foe, afterDuel, lootOf, type Order, partyOf, WON } from './gefecht';
import { afterDeck, type Heads } from './decks';
import { drawTrip, trip, type TripEvent, type Way } from './fahrt';
import { applyShipFx, craft, daysFor, freshShip, gun, kmPerDay, monthsDue, refit, refitCost, repairCost, type Ship, type ShipData, shipOf, wages, yardPerDay } from './schiff';

/** Both can be switched off on the page. */
export const AUTO_SAIL = 'schiffe:fahrt', AUTO_TRIP = 'schiffe:ereignis', AUTO_FOE = 'schiffe:gegner';
const BEFORE = 'schiffe:davor', rnd = () => randomInt(0, 999999) / 1e6, gm = (n: number) => `${Math.abs(n).toLocaleString('de-DE')} GM`;
const load = async <T = Entity<any>>(id?: Id | null) => (id ? ((await db.entities.get(id)) as T | undefined) : undefined);
export const dayOf = (c?: Entity<'campaign'>) => Math.floor((c?.data.time ?? 0) / DAY);
const today = async (s: Ship) => dayOf(await load<Entity<'campaign'>>(s.campaignId));
const write = (d: ShipData, day: number, text: string): ShipData => ({ ...d, log: [{ id: newId(), day, text }, ...(d.log ?? [])].slice(0, 300) });

/** Changes the data; with a text the change can be taken back. */
export async function change(id: Id, f: (d: ShipData) => ShipData, text?: string, undo?: () => unknown) {
  const old = await load<Ship>(id); if (!old) return; const before = structuredClone(old.data);
  await updateEntity<'ship'>(id, (e) => { e.data = f(shipOf(e)); }, text ? undefined : { version: false });
  if (text) toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void updateEntity<'ship'>(id, (e) => { e.data = before; }); void undo?.(); } } });
}
/** Gold from the purse of the group, all or nothing. */
async function purse(campaignId: Id | null | undefined, amount: number, reason: string): Promise<string | null> {
  if (!campaignId) return 'Dieses Schiff gehört zu keiner Kampagne.'; if (!amount) return null; let no: string | null = null;
  await updateEntity<'campaign'>(campaignId, (e) => { const n = Math.round(((e.data.gold ?? 0) + amount) * 100) / 100; if (n < 0) no = `In der Gruppenkasse sind nur ${gm(e.data.gold ?? 0)}.`; else e.data.gold = n; });
  if (!no) emit('gold.changed', { amount, reason }, campaignId); return no;
}
/** Pays first, then changes. Going back returns the money. */
async function pay(s: Ship, amount: number, reason: string, f: (d: ShipData) => ShipData, text: string): Promise<string | null> {
  const no = await purse(s.campaignId, -amount, `${s.name}: ${reason}`); if (no) return no;
  await change(s.id, f, text, () => purse(s.campaignId, amount, `${s.name}: ${reason} zurückgenommen`)); return null;
}

// ------------------------------------------------------------------ harbour
export async function found(type: string, campaignId: Id, o: Partial<ShipData> & { name: string; paid?: boolean }, day: number): Promise<{ id?: Id; no?: string }> {
  const { name, paid, ...data } = o, price = data.price ?? craft(type).price;
  if (paid) { const no = await purse(campaignId, -price, `${name} gekauft`); if (no) return { no }; }
  const e = await createEntity('ship', { name, campaignId, tags: [craft(type).name], data: write({ ...freshShip(type), settled: day, ...data }, day, data.state === 'angebot' ? `${name} steht für ${gm(price)} zum Verkauf.` : `${name} gehört jetzt zur Geschichte.`) });
  return { id: e.id };
}
export const buyShip = async (s: Ship) => { const day = await today(s), price = s.data.price ?? craft(s.data.type).price; return pay(s, price, 'Kaufpreis', (d) => write({ ...d, state: 'besitz', settled: day }, day, `Gekauft für ${gm(price)}.`), `${s.name} gehört euch!`); };
export async function repair(s: Ship) {
  const d = shipOf(s), left = craft(d.type).hull - d.hull - (d.yard ?? 0), day = await today(s), cost = repairCost(d);
  return pay(s, cost, 'Werft', (x) => write({ ...x, sail: 100, yard: (x.yard ?? 0) + left }, day, `In der Werft: ${left} Rumpfpunkte, ${gm(cost)}.`), left ? `Die Werft braucht ${daysFor((d.yard ?? 0) + left, yardPerDay(d))} Tage.` : 'Der Antrieb ist wieder heil.');
}
export const buyGun = async (s: Ship, id: string) => { const g = gun(id), day = await today(s); return pay(s, g.price, g.name, (d) => write({ ...d, guns: d.guns.some((x) => x.id === id) ? d.guns.map((x) => (x.id === id ? { ...x, count: x.count + 1 } : x)) : [...d.guns, { id, count: 1 }] }, day, `Neu an Bord: ${g.name}.`), `${g.name} montiert.`); };
/** Half the price comes back. */
export const sellGun = async (s: Ship, id: string) => { const g = gun(id); return pay(s, -Math.round(g.price / 2), `${g.name} verkauft`, (d) => ({ ...d, guns: d.guns.map((x) => (x.id === id ? { ...x, count: x.count - 1 } : x)).filter((x) => x.count > 0) }), `${g.name} für ${gm(g.price / 2)} verkauft.`); };
export const buyRefit = async (s: Ship, id: string) => { const r = refit(id), day = await today(s); return pay(s, refitCost(shipOf(s), id), r.name, (d) => write({ ...d, refits: [...d.refits, id], mood: Math.min(100, d.mood + (r.mood ?? 0)) }, day, `Umbau: ${r.name}.`), `${r.name} eingebaut.`); };
export const hire = async (s: Ship, n: number) => pay(s, n * 2, 'Handgeld', (d) => ({ ...d, crew: d.crew + n, skill: d.crew ? Math.max(0, Math.round((d.crew * d.skill + n) / (d.crew + n))) : 1 }), `${n} Leute angeheuert.`);
export const fire = (s: Ship, n: number) => change(s.id, (d) => ({ ...d, crew: Math.max(0, d.crew - n), mood: Math.max(0, d.mood - 3) }), `${n} Leute gehen von Bord.`);
export const drill = async (s: Ship) => { const d = shipOf(s), day = await today(s); return pay(s, d.crew * 2 * (d.skill + 1), 'Übungen', (x) => write({ ...x, skill: Math.min(4, x.skill + 1), mood: Math.max(0, x.mood - 4) }, day, 'Harte Übungen, müde Gesichter, bessere Leute.'), 'Die Mannschaft ist besser geworden.'); };
export async function payCrew(s: Ship, honest: boolean): Promise<string | null> {
  const d = shipOf(s), day = await today(s), cost = wages(d), bonus = d.refits.reduce((n, r) => n + (refit(r)?.mood ?? 0), 0), at = Math.min(day, (d.settled ?? day) + 30);
  if (!honest) { await change(s.id, (x) => { const run = Math.round(x.crew * (x.mood < 35 ? 0.2 : 0.05)); return write({ ...x, settled: at, mood: Math.max(0, x.mood - 22), crew: x.crew - run }, day, `Keine Heuer.${run ? ` ${run} Leute sind verschwunden.` : ''}`); }, 'Die Heuer wurde vertagt. Es wird geflüstert.'); return null; }
  return pay(s, cost, 'Heuer', (x) => write({ ...x, settled: at, mood: Math.max(0, Math.min(100, x.mood + 4 + bonus)) }, day, `Heuer gezahlt: ${gm(cost)}.`), 'Die Heuer ist ausgezahlt.');
}
export const addCargo = async (s: Ship, x: { name: string; tons: number; value: number }, paid: boolean) => { const f = (d: ShipData): ShipData => ({ ...d, cargo: [...d.cargo, { id: newId(), ...x }] }); if (paid) return pay(s, x.value, `Fracht: ${x.name}`, f, `${x.name} verladen.`); await change(s.id, f, `${x.name} verladen.`); return null; };
export const sellCargo = async (s: Ship, id: Id, price: number) => { const x = s.data.cargo.find((c) => c.id === id); if (!x) return null; const day = await today(s); return pay(s, -price, `Fracht verkauft: ${x.name}`, (d) => write({ ...d, cargo: d.cargo.filter((c) => c.id !== id) }, day, `Verkauft: ${x.name} für ${gm(price)}.`), `${x.name} verkauft.`); };
export const dropCargo = (s: Ship, id: Id) => change(s.id, (d) => ({ ...d, cargo: d.cargo.filter((c) => c.id !== id) }), 'Über Bord damit.');
export const note = async (s: Ship, text: string) => { const day = await today(s); await change(s.id, (d) => write(d, day, text)); };

// ------------------------------------------------------------------ voyage
export async function depart(s: Ship, v: { to: string; placeId?: Id | null; km: number; aboard: boolean }) { const day = await today(s); await change(s.id, (d) => write({ ...d, voyage: { ...v, done: 0, event: null }, placeId: null }, day, `Aufbruch nach ${v.to}, ${v.km} km.`), `Auf nach ${v.to}!`); sound.sfx('horn'); }
/** Lets the time of the campaign pass; newDays() then moves every craft that is under way. */
export async function sailOn(s: Ship, days: number) { if (!s.campaignId) return; const auto = await getSetting(AUTO_SAIL, true); await advanceTime(s.campaignId, days * DAY); if (!auto) await travel(s.id, days); }
export async function travel(id: Id, days: number): Promise<'da' | 'weiter' | null> {
  const s = await load<Ship>(id); if (!s || !s.data.voyage) return null;
  const c = await load<Entity<'campaign'>>(s.campaignId), day = dayOf(c), auto = await getSetting(AUTO_TRIP, true), draw = auto && !s.data.voyage.event && rnd() < 1 - 0.68 ** days; let there = false;
  await change(id, (d) => {
    const v = d.voyage!, done = Math.min(v.km, v.done + kmPerDay(d, c?.data.weather?.kind) * days); there = done >= v.km;
    if (there) return write({ ...d, voyage: null, placeId: v.placeId ?? null }, day, `Angekommen: ${v.to}.`);
    return { ...d, voyage: { ...v, done, event: draw ? { id: drawTrip(d, craft(d.type).realm, rnd).id } : v.event } };
  });
  if (there) {
    const v = s.data.voyage, place = await load(v.placeId);
    if (v.aboard && place && s.campaignId) { await updateEntity<'campaign'>(s.campaignId, (e) => { e.data.locationId = place.id; }); emit('party.moved', { placeId: place.id, name: place.name }, s.campaignId); }
    emit('note.logged', { text: `${s.name} hat ${v.to} erreicht` }, s.campaignId); sound.sfx('glocke');
  }
  return there ? 'da' : 'weiter';
}
export const endVoyage = async (s: Ship) => { const day = await today(s); await change(s.id, (d) => write({ ...d, voyage: null }, day, 'Die Fahrt wurde abgebrochen.'), 'Fahrt abgebrochen.'); };
export const nextTrip = (s: Ship) => change(s.id, (d) => ({ ...d, voyage: d.voyage && { ...d.voyage, event: { id: drawTrip(d, craft(d.type).realm, rnd).id } }, past: d.voyage?.event ? [d.voyage.event.id, ...(d.past ?? [])].slice(0, 12) : d.past }));
export const dropTrip = (s: Ship) => change(s.id, (d) => ({ ...d, voyage: d.voyage && { ...d.voyage, event: null } }));
export async function decide(s: Ship, e: TripEvent, w: Way): Promise<string | null> {
  const day = await today(s), gold = w.fx.gold ?? 0, f = (d: ShipData) => { const n = applyShipFx(d, w.fx); return write({ ...n, voyage: n.voyage && { ...n.voyage, event: null }, past: [e.id, ...(d.past ?? [])].slice(0, 12) }, day, `${/[?!.]$/.test(e.title) ? e.title : `${e.title}:`} ${w.label}. ${w.then}`); };
  if (gold) { const no = await pay(s, -gold, e.title, f, w.then); if (no) return no; } else await change(s.id, f, w.then);
  emit('note.logged', { text: `${s.name}: ${e.title} ${w.label}.` }, s.campaignId); return null;
}

// ------------------------------------------------------------------ duel
export async function startDuel(s: Ship, foe: Foe, o: { name: string; range: number; crew: number }) {
  const mine = shipOf(s), theirs: ShipData = { ...freshShip(foe.type), color: foe.color, crew: o.crew, skill: foe.skill, guns: foe.guns, refits: foe.refits ?? [], mood: 70 }, day = await today(s), b: Duel = { round: 0, range: o.range, ours: partyOf(s.name, mine), theirs: partyOf(o.name || foe.name, theirs), log: [], deeds: [] };
  b.theirs.order = foeOrder(b); b.ours.order = b.ours.guns.some((g) => gun(g.id).reach >= o.range) ? 'breitseite' : 'naehern';
  await change(s.id, (d) => write({ ...d, battle: b }, day, `Gefecht mit: ${b.theirs.name}.`)); sound.sfx('horn');
}
const patch = (s: Ship, f: (b: Duel) => Duel) => change(s.id, (d) => (d.battle ? { ...d, battle: f(d.battle as Duel) } : d));
export const setOrder = (s: Ship, k: 'ours' | 'theirs', order: Order) => patch(s, (b) => ({ ...b, [k]: { ...b[k], order } }));
export const setParty = (s: Ship, k: 'ours' | 'theirs', p: Partial<Duel['ours']>) => patch(s, (b) => ({ ...b, [k]: { ...b[k], ...p } }));
export const setRange = (s: Ship, range: number) => patch(s, (b) => ({ ...b, range }));
export async function round(s: Ship, auto: boolean) {
  const dice = { ours: randomInt(1, 20), theirs: randomInt(1, 20), die: (n: number) => randomInt(1, n) }; let b: Duel | undefined;
  await patch(s, (x) => { b = duel(x, dice); if (auto && !b.over) b = { ...b, theirs: { ...b.theirs, order: foeOrder(b) } }; return b; });
  if (!b) return; if (b.mapId) await (await import('./deckkarten')).pushCrew(b); if (b.flash?.crash) sound.sfx('treffer'); else if (b.flash?.ours || b.flash?.theirs) sound.sfx('explosion');
  if (b.over) sound.sfx([...WON, 'entkommen'].includes(b.over) ? 'fanfare' : 'donner');
}
/** The fight on deck was played on the table: its result counts for the battle. */
export async function fromDeck(s: Ship, h: Heads) { let b: Duel | undefined; await change(s.id, (d) => (d.battle ? { ...d, battle: (b = afterDeck(d.battle as Duel, h)) } : d), 'Das Gefecht kennt jetzt den Stand an Deck.'); if (b?.over) sound.sfx(WON.includes(b.over) ? 'fanfare' : 'donner'); }
/** One deed per hero and round against 15. */
export async function deed(s: Ship, hero: Entity<'character'>, skill: string, items: Map<Id, any>) {
  const v = deriveCharacter(hero, items as any).skills[skill as 'athletik']?.value ?? 0, r = roll(`1d20${v < 0 ? v : `+${v}`}`, { label: `Heldentat: ${DEEDS.find((d) => d.value === skill)?.label}`, by: hero.name, characterId: hero.id }), plus = r.crit === 'treffer' ? 6 : r.total >= 20 ? 4 : r.total >= 15 ? 3 : r.total < 8 ? -2 : 0;
  await patch(s, (b) => ({ ...b, deeds: [...b.deeds, hero.id], ours: { ...b.ours, bonus: b.ours.bonus + plus, morale: Math.max(0, Math.min(100, b.ours.morale + plus)) }, log: [`${hero.name}: ${r.total}. ${plus > 0 ? `Das bringt ${plus} auf das nächste Manöver.` : plus < 0 ? 'Das ging daneben, und zwar laut.' : 'Beherzt, aber ohne Folgen.'}`, ...b.log] }));
}
const ENDS: Record<string, string> = { sieg: 'Versenkt', gekapert: 'Gekapert', entkommen: 'Entkommen', niederlage: 'Untergegangen', geentert: 'In fremder Hand', verloren: 'Der Feind ist entwischt' };
export async function endDuel(s: Ship, o: { loot: number; prize: boolean }) {
  const b = s.data.battle as Duel, day = await today(s), before = structuredClone(s.data); let prize: Id | undefined;
  await change(s.id, (d) => write(afterDuel(d, b), day, `Gefecht mit ${b.theirs.name}: ${ENDS[b.over ?? ''] ?? 'abgebrochen'} nach ${b.round} ${b.round === 1 ? 'Runde' : 'Runden'}.${o.loot ? ` Beute: ${gm(o.loot)}.` : ''}`));
  if (o.loot) await purse(s.campaignId, o.loot, `Beute: ${b.theirs.name}`);
  if (o.prize) prize = (await createEntity('ship', { name: b.theirs.name, campaignId: s.campaignId, tags: [craft(b.theirs.type).name, 'Prise'], data: write({ ...freshShip(b.theirs.type), color: b.theirs.color, hull: Math.max(1, b.theirs.hull), sail: Math.round(b.theirs.sail), crew: 0, skill: 0, mood: 50, guns: b.theirs.guns, settled: day }, day, `Von ${s.name} gekapert.`) })).id;
  toast('Das Gefecht ist vorbei. Schäden und Verluste sind eingetragen.', { tone: 'gut', action: { label: 'Rückgängig', run: () => { void updateEntity<'ship'>(s.id, (e) => { e.data = before; }); if (o.loot) void purse(s.campaignId, -o.loot, 'Beute zurückgenommen'); if (prize) void db.entities.update(prize, { deletedAt: Date.now() }); } } });
  emit('note.logged', { text: `${s.name} gegen ${b.theirs.name}: ${ENDS[b.over ?? ''] ?? 'abgebrochen'}` }, s.campaignId);
}
export const cancelDuel = (s: Ship) => change(s.id, (d) => ({ ...d, battle: null }), 'Das Gefecht hat nie stattgefunden.');
export { lootOf };

// ------------------------------------------------------------------ stage and time
export async function showShip(id: Id) { const now = await getSetting<StageState>('stage', STAGE_DEFAULT); if (now.mode !== 'schiff') await setSetting(BEFORE, now); await setStage({ mode: 'schiff', entityId: id, assetId: null, title: undefined, text: undefined, camera: null }); }
export async function hideShip() { if ((await getSetting<StageState>('stage', STAGE_DEFAULT)).mode !== 'schiff') return; await setStage({ mode: 'titel', entityId: null, assetId: null, title: undefined, text: undefined, ...(await getSetting<StageState | null>(BEFORE, null)) }); }
export async function newDays(campaignId: Id, days: number) {
  const auto = await getSetting(AUTO_SAIL, true), day = dayOf(await load<Entity<'campaign'>>(campaignId));
  for (const s of (await db.entities.where('[campaignId+kind]').equals([campaignId, 'ship']).toArray()) as Ship[]) {
    if (s.deletedAt) continue; const d = shipOf(s), see = { label: 'Ansehen', run: () => { location.hash = `#/m/schiffe/${s.id}`; } };
    if (d.yard) { const n = Math.min(d.yard, yardPerDay(d) * days), done = n >= d.yard; await change(s.id, (x) => { const y = { ...x, hull: Math.min(craft(x.type).hull, x.hull + n), yard: Math.max(0, (x.yard ?? 0) - n) }; return done ? write(y, day, 'Die Werft ist fertig.') : y; }); if (done) toast(`${s.name}: Die Werft ist fertig.`, { tone: 'gut', action: see }); }
    if (auto && d.voyage && !d.battle) { const to = d.voyage.to, had = !!d.voyage.event, r = await travel(s.id, days), e = (await load<Ship>(s.id))?.data.voyage?.event; if (r === 'da') toast(`${s.name} hat ${to} erreicht.`, { tone: 'gut', action: see }); else if (e && !had) toast(`${s.name}: ${trip(e.id)?.title}`, { action: see }); }
    if (monthsDue(d, day) > monthsDue(d, day - days)) toast(`${s.name}: Die Heuer ist fällig.`, { action: see });
  }
}
