import { emit } from '@/core/bus';
import { DAY } from '@/core/clock';
import { createEntity, db, getSetting, newId, setSetting, updateEntity } from '@/core/db';
import { randomInt, roll } from '@/core/dice';
import { sound } from '@/core/sound';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { changeReputation } from '@/modules/fraktionen/ranks';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { applyFx, applySettlement, buildingType, buildOn, cannotBuild, costOf, defenceOf, fortOf, freshFort, levelOf, missingFor, monthsDue, priceOfMissing, repairOf, RES, settle, type Site, type StrongholdData, type Troop, unitOf, wordOf } from './bau';
import { type Choice, drawEvent, type FortEvent } from './ereignisse';
import { afterBattle, type Battle, fight, foeTactic, makeFoe, regimentsOf, type Tactic } from './schlacht';
import { advise, readHeads } from './stellung';

export type Fort = Entity<'stronghold'>;
/** Both can be switched off on the page. */
export const AUTO_BUILD = 'festungen:bau', AUTO_BILL = 'festungen:abrechnung', AUTO_EVENT = 'festungen:ereignis';
const BEFORE = 'festungen:davor', rnd = () => randomInt(0, 999999) / 1e6;
const load = async <T = Entity<any>>(id?: Id | null) => (id ? ((await db.entities.get(id)) as T | undefined) : undefined);
export const dayOf = (c?: Entity<'campaign'>) => Math.floor((c?.data.time ?? 0) / DAY);
const today = async (f?: Fort) => dayOf(await load<Entity<'campaign'>>(f?.campaignId));
const write = (d: StrongholdData, day: number, text: string): StrongholdData => ({ ...d, chronicle: [{ id: newId(), day, text }, ...(d.chronicle ?? [])].slice(0, 300) });

/** Changes the data; with a text the change can be taken back. */
export async function change(id: Id, f: (d: StrongholdData) => StrongholdData, text?: string, more?: { undo?: () => unknown; version?: boolean }) {
  const old = await load<Fort>(id); if (!old) return; const before = structuredClone(old.data);
  await updateEntity<'stronghold'>(id, (e) => { e.data = f(fortOf(e)); }, more?.version === false ? { version: false } : undefined);
  if (text) toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void updateEntity<'stronghold'>(id, (e) => { e.data = before; }); void more?.undo?.(); } } });
}
export async function found(type: string, campaignId: Id | null, o: Partial<StrongholdData> & { name: string }, day: number) {
  const { name, ...data } = o, d = freshFort(type);
  return createEntity('stronghold', { name, campaignId, visibility: 'dm', tags: [type], data: write({ ...d, settled: day, ...data }, day, data.state === 'angebot' ? `${name} steht zum Verkauf.` : `${name} wird Teil der Geschichte.`) });
}
/** Gold from the purse of the group, all or nothing. */
async function purse(campaignId: Id | null | undefined, amount: number, reason: string): Promise<string | null> {
  if (!campaignId) return 'Diese Festung gehört zu keiner Kampagne.'; let no: string | null = null;
  await updateEntity<'campaign'>(campaignId, (e) => { const n = Math.round(((e.data.gold ?? 0) + amount) * 100) / 100; if (n < 0) no = `In der Gruppenkasse sind nur ${(e.data.gold ?? 0).toLocaleString('de-DE')} GM.`; else e.data.gold = n; });
  if (!no) emit('gold.changed', { amount, reason }, campaignId); return no;
}
export async function buyFort(f: Fort) {
  const price = f.data.price ?? 0, no = await purse(f.campaignId, -price, `Kauf: ${f.name}`); if (no) return no; const day = await today(f); sound.sfx('muenzen');
  await change(f.id, (d) => write({ ...d, state: 'besitz', settled: day }, day, `Für ${price.toLocaleString('de-DE')} GM gekauft.`), `${f.name} gehört jetzt euch.`, { undo: () => purse(f.campaignId, price, `Kauf zurückgenommen: ${f.name}`) }); return null;
}
/** Positive = into the treasury. */
export async function moveGold(f: Fort, amount: number): Promise<string | null> {
  const cur = (await load<Fort>(f.id))?.data.gold ?? 0; if (amount < 0 && cur + amount < 0) return `In der Schatzkammer sind nur ${cur.toLocaleString('de-DE')} GM.`;
  const no = await purse(f.campaignId, -amount, `Schatzkammer: ${f.name}`); if (no) return no; sound.sfx('muenzen');
  await change(f.id, (d) => ({ ...d, gold: Math.round((d.gold + amount) * 100) / 100 }), amount > 0 ? 'In die Schatzkammer gelegt.' : 'Aus der Schatzkammer genommen.', { undo: () => purse(f.campaignId, amount, `Schatzkammer: ${f.name}`) }); return null;
}

// ------------------------------------------------------------------ building
export async function build(f: Fort, type: string, repair = false): Promise<string | null> {
  const d = fortOf(await load(f.id)), b = d.buildings.find((x) => x.type === type), to = repair ? b?.level ?? 1 : levelOf(d, type) + 1;
  if (repair ? !b?.damage : cannotBuild(d, type)) return repair ? 'Hier ist nichts kaputt.' : cannotBuild(d, type); if (d.sites.some((s) => s.type === type)) return 'Daran wird schon gebaut.';
  const need = repair ? repairOf(b!) : costOf(type, to), miss = missingFor(d, need), gold = need.gold + priceOfMissing(miss);
  if (d.gold < gold) return `Es fehlen ${Math.ceil(gold - d.gold).toLocaleString('de-DE')} GM in der Schatzkammer.`;
  const site: Site = { id: newId(), type, to, days: need.days, done: 0, working: true, ...(repair ? { repair: true } : {}) }, day = await today(f), name = wordOf(type, to); sound.sfx('treffer');
  await change(f.id, (x) => { const res = { ...x.res }; for (const r of RES) res[r.id] = Math.max(0, res[r.id] - ((need as any)[r.id] ?? 0)); return write({ ...x, gold: Math.round((x.gold - gold) * 100) / 100, res, sites: [...x.sites, site] }, day, repair ? `Reparatur begonnen: ${name}.` : `Baubeginn: ${name}.`); }, `${repair ? 'Reparatur' : 'Bau'} begonnen: ${name}, ${need.days} Tage.`); return null;
}
export const toggleSite = (id: Id, site: Id) => change(id, (d) => ({ ...d, sites: d.sites.map((s) => (s.id === site ? { ...s, working: !s.working } : s)) }), undefined, { version: false });
/** What is not built yet comes back. */
export async function stopSite(f: Fort, site: Site) {
  const b = f.data.buildings.find((x) => x.type === site.type), c = site.repair && b ? repairOf(b) : costOf(site.type, site.to), left = 1 - site.done / Math.max(1, site.days);
  await change(f.id, (d) => ({ ...d, gold: d.gold + Math.round(c.gold * left), res: { ...d.res, holz: d.res.holz + Math.round(c.holz * left), stein: d.res.stein + Math.round(c.stein * left) }, sites: d.sites.filter((s) => s.id !== site.id) }), 'Baustelle geräumt, der Rest kommt zurück.');
}
export async function workDays(f: Fort, days: number) {
  const day = await today(f), done: Site[] = []; await change(f.id, (d) => { const r = buildOn(d, days); done.push(...r.done); return r.done.reduce((x, s) => write(x, day, s.repair ? `${wordOf(s.type, s.to)} ist repariert.` : `Fertig: ${wordOf(s.type, s.to)}.`), r.data); }, undefined, { version: false });
  if (done.length) { sound.sfx('fanfare'); for (const s of done) emit('note.logged', { text: `${f.name}: ${wordOf(s.type, s.to)} ${s.repair ? 'repariert' : 'fertig'}` }, f.campaignId); } return done;
}
export const harm = async (f: Fort, type: string, damage: number) => { const day = await today(f), was = f.data.buildings.find((b) => b.type === type)?.damage ?? 0; await change(f.id, (d) => { const n = { ...d, buildings: d.buildings.map((b) => (b.type === type ? { ...b, damage: Math.max(0, Math.min(100, Math.round(damage))) } : b)) }; return damage > was ? write(n, day, `${wordOf(type, levelOf(d, type))} beschädigt.`) : n; }); };
export const setLevel = (f: Fort, type: string, level: number) => change(f.id, (d) => ({ ...d, buildings: level <= 0 ? d.buildings.filter((b) => b.type !== type) : d.buildings.some((b) => b.type === type) ? d.buildings.map((b) => (b.type === type ? { ...b, level } : b)) : [...d.buildings, { type, level }] }), level <= 0 ? `${buildingType(type)?.name} abgerissen.` : `${wordOf(type, level)} steht.`);

// ------------------------------------------------------------------ month
export async function bill(f: Fort) {
  const day = await today(f), event = await getSetting(AUTO_EVENT, true);
  await change(f.id, (d) => { const s = settle(d), n = applySettlement(d, s), at = d.settled == null ? day : Math.min(day, d.settled + 30); return write({ ...n, settled: at, event: event && !d.event ? { id: drawEvent(n, rnd).id, day } : d.event }, day, `Monat abgerechnet: ${s.total.gold >= 0 ? '+' : '−'}${Math.abs(s.total.gold).toLocaleString('de-DE')} GM.${s.notes.length ? ` ${s.notes.join(' ')}` : ''}`); }, 'Der Monat ist abgerechnet.'); sound.sfx('muenzen');
}
export const nextEvent = async (f: Fort) => { const day = await today(f); await change(f.id, (d) => ({ ...d, event: { id: drawEvent(d, rnd).id, day }, past: d.event ? [d.event.id, ...(d.past ?? [])].slice(0, 14) : d.past }), undefined, { version: false }); };
export const dropEvent = (f: Fort) => change(f.id, (d) => ({ ...d, event: null }), undefined, { version: false });
const head = (e: FortEvent) => (/[?!]$/.test(e.title) ? e.title : `${e.title}:`);
/** The group has decided. Neighbours who are factions of the campaign feel it in their reputation. */
export async function decide(f: Fort, e: FortEvent, c: Choice) {
  const day = await today(f), linked = c.fx.stance ? f.data.realms.filter((r) => r.factionId).map((r) => r.factionId!) : [];
  await change(f.id, (d) => write({ ...applyFx(d, c.fx), event: null, past: [e.id, ...(d.past ?? [])].slice(0, 14) }, day, `${head(e)} ${c.label}. ${c.then}`), `Entschieden: ${c.label}.`, { undo: () => Promise.all(linked.map((id) => changeReputation(id, -c.fx.stance!, 'Entscheidung zurückgenommen'))) });
  for (const id of linked) await changeReputation(id, c.fx.stance!, `${f.name}: ${e.title}`); emit('note.logged', { text: `${f.name}: ${head(e)} ${c.label}.` }, f.campaignId);
}

// ------------------------------------------------------------------ troops
export async function hire(f: Fort, unit: string, count: number): Promise<string | null> {
  const d = fortOf(await load(f.id)), u = unitOf(unit), cost = u.hire * count; if (u.needs && !levelOf(d, u.needs)) return `Braucht zuerst: ${buildingType(u.needs)?.name}`; if (d.gold < cost) return `Es fehlen ${Math.ceil(cost - d.gold).toLocaleString('de-DE')} GM in der Schatzkammer.`;
  await change(f.id, (x) => { const old = x.troops.find((t) => t.unit === unit && t.skill === 1), t: Troop = { id: newId(), unit, name: u.name, count, skill: unit === 'soeldner' ? 2 : 1 }; return { ...x, gold: Math.round((x.gold - cost) * 100) / 100, troops: old ? x.troops.map((y) => (y === old ? { ...y, count: y.count + count } : y)) : [...x.troops, t] }; }, `${count} × ${u.name} angeworben.`); return null;
}
/** A month of drill costs one gold piece a head and level. */
export async function drill(f: Fort, t: Troop): Promise<string | null> { const cost = Math.ceil(t.count * t.skill * (unitOf(t.unit).might / 2)); if (t.skill >= 4) return 'Besser geht es nicht.'; if (f.data.gold < cost) return `Es fehlen ${Math.ceil(cost - f.data.gold)} GM in der Schatzkammer.`; await change(f.id, (d) => ({ ...d, gold: d.gold - cost, troops: d.troops.map((x) => (x.id === t.id ? { ...x, skill: x.skill + 1 } : x)) }), `${t.name}: besser ausgebildet.`); return null; }
export const drillCost = (t: Troop) => Math.ceil(t.count * t.skill * (unitOf(t.unit).might / 2));

// ------------------------------------------------------------------ battle
export async function startBattle(f: Fort, o: { kind: Battle['kind']; inside: Battle['inside']; foe: string; might: number; name: string; walls: number }) {
  const day = await today(f);
  await change(f.id, (d) => { const troops = d.troops.filter((t) => !t.away), w = o.inside === 'ours' ? defenceOf(d) : o.inside === 'theirs' ? o.walls : 0, b: Battle = { kind: o.kind, round: 0, inside: o.inside, walls: w, wallsStart: w, log: [], deeds: [], ours: { name: f.name, morale: Math.round(45 + d.mood * 0.4), regiments: regimentsOf(troops, newId), tactic: o.inside === 'ours' ? 'halten' : 'angriff', bonus: 0, leader: Math.min(3, troops.filter((t) => t.commanderId).length) }, theirs: { name: o.name || o.foe, morale: 65, regiments: makeFoe(o.foe, o.might, newId), tactic: 'angriff', bonus: 0 } }; b.theirs.tactic = foeTactic(b); return write({ ...d, battle: b, siege: o.inside === 'ours' }, day, `${o.name || o.foe} ${o.inside === 'ours' ? 'steht vor den Mauern' : 'stellt sich zur Schlacht'}.`); }); sound.sfx('schwert');
}
export const AUTO_PLACE = 'festungen:stellung';
/** With figures on the table the heads come from there, and where they stand helps or hurts. */
export async function battleRound(f: Fort, auto: boolean) {
  const ours = randomInt(1, 20), theirs = randomInt(1, 20), now = (await load<Fort>(f.id))?.data.battle as Battle | undefined, table = await load<Entity<'map'>>(now?.mapId), tokens = table && !table.deletedAt ? table.data.tokens : null, count = await getSetting(AUTO_PLACE, true); sound.sfx('treffer');
  await change(f.id, (d) => {
    if (!d.battle) return d; let b = d.battle as Battle; const own = { ours: b.ours.bonus, theirs: b.theirs.bonus };
    if (tokens) { b = readHeads(b, tokens); if (count) { const a = advise(b, tokens); b = { ...b, ours: { ...b.ours, bonus: own.ours + a.ours.bonus }, theirs: { ...b.theirs, bonus: own.theirs + a.theirs.bonus } }; } }
    b = fight(b, { ours, theirs }); if (auto && !b.over) b = { ...b, theirs: { ...b.theirs, tactic: foeTactic(b) } }; return { ...d, battle: b };
  }, undefined, { version: false });
  const b = (await load<Fort>(f.id))?.data.battle as Battle | undefined; if (b && tokens && table) await (await import('./feldtisch')).pushHeads(table.id, b); if (b?.over) sound.sfx(b.over === 'sieg' ? 'fanfare' : 'donner');
}
export const setTactic = (f: Fort, side: 'ours' | 'theirs', tactic: Tactic) => change(f.id, (d) => ({ ...d, battle: { ...d.battle, [side]: { ...d.battle[side], tactic } } }), undefined, { version: false });
export const setBonus = (f: Fort, side: 'ours' | 'theirs', bonus: number) => change(f.id, (d) => ({ ...d, battle: { ...d.battle, [side]: { ...d.battle[side], bonus } } }), undefined, { version: false });
export async function setCount(f: Fort, side: 'ours' | 'theirs', regiment: Id, count: number) {
  await change(f.id, (d) => ({ ...d, battle: { ...d.battle, [side]: { ...d.battle[side], regiments: d.battle[side].regiments.map((r: any) => (r.id === regiment ? { ...r, count: Math.max(0, Math.round(count)), start: Math.max(r.start, Math.round(count)) } : r)) } } }), undefined, { version: false });
  const b = (await load<Fort>(f.id))?.data.battle as Battle | undefined; if (b?.mapId) await (await import('./feldtisch')).pushHeads(b.mapId, b);
}
export const DEEDS = [{ value: 'athletik', label: 'Bresche schlagen (Athletik)' }, { value: 'ueberzeugen', label: 'Mut machen (Überzeugen)' }, { value: 'einschuechtern', label: 'Feinde erschrecken (Einschüchtern)' }, { value: 'arkane-kunde', label: 'Magie lenken (Arkane Kunde)' }, { value: 'heimlichkeit', label: 'Hinter die Linien (Heimlichkeit)' }, { value: 'heilkunde', label: 'Verwundete retten (Heilkunde)' }];
/** One deed per hero and round against 15. */
export async function deed(f: Fort, hero: Entity<'character'>, skill: string, items: Map<Id, any>) {
  const b = deriveCharacter(hero, items as any).skills[skill as 'athletik']?.value ?? 0, r = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `Heldentat: ${DEEDS.find((d) => d.value === skill)?.label}`, by: hero.name, characterId: hero.id }), plus = r.crit === 'treffer' ? 6 : r.total >= 20 ? 4 : r.total >= 15 ? 3 : r.total < 8 ? -2 : 0;
  await change(f.id, (d) => (d.battle ? { ...d, battle: { ...d.battle, deeds: [...(d.battle.deeds ?? []), hero.id], ours: { ...d.battle.ours, bonus: d.battle.ours.bonus + plus, morale: Math.max(0, Math.min(100, d.battle.ours.morale + plus)) }, log: [`${hero.name}: ${r.total}. ${plus > 0 ? `Das bringt ${plus} auf den nächsten Schlag.` : plus < 0 ? 'Das ging nach hinten los.' : 'Beherzt, aber ohne Folgen.'}`, ...d.battle.log] } } : d), undefined, { version: false });
}
export async function endBattle(f: Fort) { const day = await today(f), b = f.data.battle as Battle; await change(f.id, (d) => write(afterBattle(d, b), day, `Schlacht gegen ${b.theirs.name}: ${{ sieg: 'Sieg', niederlage: 'Niederlage', patt: 'unentschieden' }[b.over ?? 'patt']} nach ${b.round} ${b.round === 1 ? 'Runde' : 'Runden'}.`), 'Die Schlacht ist vorbei. Verluste und Schäden sind eingetragen.'); emit('note.logged', { text: `${f.name}: Schlacht gegen ${b.theirs.name}` }, f.campaignId); }
export const cancelBattle = (f: Fort) => change(f.id, (d) => ({ ...d, battle: null, siege: false }), 'Die Schlacht hat nie stattgefunden.');

// ------------------------------------------------------------------ stage and time
export async function showFort(id: Id) { const now = await getSetting<StageState>('stage', STAGE_DEFAULT); if (now.mode !== 'festung') await setSetting(BEFORE, now); await setStage({ mode: 'festung', entityId: id, assetId: null, title: undefined, text: undefined, camera: null }); }
export async function hideFort() { if ((await getSetting<StageState>('stage', STAGE_DEFAULT)).mode !== 'festung') return; await setStage({ mode: 'titel', entityId: null, assetId: null, title: undefined, text: undefined, ...(await getSetting<StageState | null>(BEFORE, null)) }); }
export async function newDays(campaignId: Id, days: number) {
  const auto = await getSetting(AUTO_BUILD, true), tell = await getSetting(AUTO_BILL, true), c = await load<Entity<'campaign'>>(campaignId), day = dayOf(c);
  for (const f of (await db.entities.where('[campaignId+kind]').equals([campaignId, 'stronghold']).toArray()) as Fort[]) {
    if (f.deletedAt || !f.data.buildings) continue; const see = { label: 'Ansehen', run: () => { location.hash = `#/m/festungen/${f.id}`; } };
    if (auto && f.data.sites?.some((s) => s.working)) for (const s of await workDays(f, days)) toast(`${f.name}: ${wordOf(s.type, s.to)} ${s.repair ? 'ist repariert' : 'steht'}.`, { tone: 'gut', action: see });
    if (tell && monthsDue(f.data, day) > monthsDue(f.data, day - days)) toast(`${f.name}: Ein Monat ist um. Zeit für die Abrechnung.`, { action: see });
  }
}
