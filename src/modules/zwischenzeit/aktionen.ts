import { emit } from '@/core/bus';
import { advanceTime, DAY } from '@/core/clock';
import { createEntity, db, deleteEntity, getSetting, newId, restoreEntity, updateEntity } from '@/core/db';
import { randomInt, roll } from '@/core/dice';
import { SKILLS } from '@/core/rules';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { CharacterData, Entity, Id } from '@/core/types';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { showToAll } from '@/modules/handouts/actions';
import { makeName } from '@/modules/personen/names';
import { breakDc, courtDc, crime, freshWarrant, hunterChance, hunterFor, isOpen, judge, type Verdict, type Warrant, type WarrantData, warrantOf } from './recht';
import { activity, applyResult, debt, type Downtime, downtimeOf, lifeCost, open, type Plan, resolve, type Result, totalFx, type Training } from './zeit';

export const AUTO_TROUBLE = 'zwischenzeit:zwischenfaelle', AUTO_HUNT = 'zwischenzeit:jaeger';
type Hero = Entity<'character'>; type Campaign = Entity<'campaign'>;
const load = async <T = Entity<any>>(id?: Id | null) => (id ? ((await db.entities.get(id)) as T | undefined) : undefined), rnd = () => randomInt(0, 999999) / 1e6;
export const dayOf = (c?: Campaign) => Math.floor((c?.data.time ?? 0) / DAY);
export const skillName = (id?: string) => SKILLS.find((s) => s.id === id)?.name ?? '';
const items = async () => new Map((await db.entities.where('kind').equals('item').toArray()).map((e) => [e.id, e]));
export const valueOf = (h: Hero, skill: string, map: Map<Id, any>) => deriveCharacter(h, map).skills[skill as 'athletik']?.value ?? 0;
/** The skill a hero is best at, out of those that help. */
export const bestSkill = (h: Hero, act: string, map: Map<Id, any>) => [...(activity(act)?.skills ?? [])].sort((a, b) => valueOf(h, b, map) - valueOf(h, a, map))[0];

// ------------------------------------------------------------------ plans
const store = (campaignId: Id, f: (d: Downtime) => Downtime) => updateEntity<'campaign'>(campaignId, (e) => { e.data.downtime = f(downtimeOf(e.data)); }, { version: false });
export const setPlan = (campaignId: Id, heroId: Id, p: Partial<Plan> | null) => store(campaignId, (d) => { const old = d.plans.find((x) => x.heroId === heroId), rest = d.plans.filter((x) => x.heroId !== heroId); if (!p) return { ...d, plans: rest }; const n = { ...(old ?? { heroId, activity: 'arbeit' }), ...p } as Plan; if (old && p.activity && p.activity !== old.activity) { n.skill = p.skill; n.trainingId = undefined; n.question = undefined; } return { ...d, plans: [...rest, n] }; });
export const setDays = (campaignId: Id, days: number) => store(campaignId, (d) => ({ ...d, days: Math.max(1, Math.min(365, Math.round(days))) }));
export async function addTraining(h: Hero, t: Omit<Training, 'id' | 'done'>): Promise<Id> { const id = newId(); await updateEntity<'character'>(h.id, (e) => { e.data.training = [...(e.data.training ?? []), { id, done: 0, ...t }]; }); return id; }
export const setTraining = (h: Hero, id: Id, p: Partial<Training> | null) => updateEntity<'character'>(h.id, (e) => { e.data.training = p ? e.data.training.map((t: Training) => (t.id === id ? { ...t, ...p } : t)) : e.data.training.filter((t: Training) => t.id !== id); });

/** Time goes by for everybody. What came out of it waits for the DM. */
export async function passDays(campaignId: Id, party: Hero[]) {
  const c = await load<Campaign>(campaignId); if (!c) return; const d = downtimeOf(c.data), map = await items(), trouble = await getSetting(AUTO_TROUBLE, true), from = dayOf(c), out: Result[] = [];
  for (const p of d.plans) { const h = party.find((x) => x.id === p.heroId); if (!h) continue; const skill = p.skill ?? bestSkill(h, p.activity, map); out.push(resolve(p, d.days, valueOf(h, skill, map), { d20: randomInt(1, 20), trouble: rnd(), which: rnd() }, { id: newId(), from, trouble })); }
  await store(campaignId, (x) => ({ ...x, plans: [], results: [...x.results, ...out] })); await advanceTime(campaignId, d.days * DAY); sound.sfx('glocke');
}
export const patchResult = (campaignId: Id, id: Id, p: Partial<Result>) => store(campaignId, (d) => ({ ...d, results: d.results.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
export async function dropResult(campaignId: Id, r: Result) { await store(campaignId, (d) => ({ ...d, results: d.results.filter((x) => x.id !== r.id) })); toast('Nichts davon ist passiert.', { action: { label: 'Rückgängig', run: () => void store(campaignId, (d) => ({ ...d, results: [...d.results, r] })) } }); }
const genderOf = (s: string) => (/\w+(erin|sterin|eiberin)\b/.test(s) ? 'weiblich' : /(schüler|meister|Ratsherr|diener|Gläubiger)\b/.test(s) ? 'männlich' : '');
/** Writes the outcome to the hero, makes the contact and the warrant. One tap undoes all of it. */
export async function confirmResult(campaignId: Id, r: Result) {
  if (open(r)) return; const h = await load<Hero>(r.heroId), c = await load<Campaign>(campaignId); if (!h || !c) return dropResult(campaignId, r);
  const before = structuredClone(h.data), fx = totalFx(r), missing = debt(h.data, r), made: Id[] = []; let learned: Training | undefined;
  await updateEntity<'character'>(h.id, (e) => { const n = applyResult(e.data as CharacterData, r, { id: newId(), at: Date.now() }); learned = n.done; e.data = n.d as any; });
  if (fx.contact) { const name = makeName({ gender: genderOf(fx.contact) as any }); made.push((await createEntity('npc', { name: name.full, campaignId, summary: `${fx.contact}. Kennt ${h.name}.`, tags: ['Kontakt'], knownBy: [h.id], data: { species: name.species, gender: name.gender, attitude: /Verärger|Nachtragend|Misstrauisch|Eifersüchtig|Eintreib|Gläubiger/.test(fx.contact) ? -20 : 25, status: 'lebt', placeId: c.data.locationId, memories: [{ id: newId(), time: c.data.time, text: `${h.name}: ${r.text}` }] } })).id); }
  if (fx.crime) made.push((await newWarrant(campaignId, fx.crime, { side: 'gruppe', whoId: h.id, name: h.name, image: h.image, placeId: c.data.locationId })).id);
  await store(campaignId, (d) => ({ ...d, results: d.results.filter((x) => x.id !== r.id) }));
  emit('note.logged', { text: `${h.name}: ${activity(r.activity)?.name ?? 'Haft'}, ${r.days} ${r.days === 1 ? 'Tag' : 'Tage'}. ${r.text}` }, campaignId);
  toast(learned ? `${h.name} hat ausgelernt: ${learned.name}!` : missing ? `${h.name} ist pleite, ${missing.toLocaleString('de-DE')} GM blieben offen.` : `${h.name}: eingetragen.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void updateEntity<'character'>(h.id, (e) => { e.data = before; }); for (const id of made) void deleteEntity(id); void store(campaignId, (d) => ({ ...d, results: [...d.results, r] })); } } }); if (learned) sound.sfx('fanfare');
}

// ------------------------------------------------------------------ law
export async function newWarrant(campaignId: Id, id: string, o: Partial<WarrantData> & { name: string; image?: Id }) { const { name, image, ...data } = o, c = await load<Campaign>(campaignId); return createEntity('warrant', { name, image, campaignId, tags: [crime(id).name], data: { ...freshWarrant(id), day: dayOf(c), ...data } }); }
export async function setWarrant(w: Warrant, p: Partial<WarrantData>, text?: string) { const before = structuredClone(w.data); await updateEntity<'warrant'>(w.id, { data: p }); if (text) toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void updateEntity<'warrant'>(w.id, (e) => { e.data = before; }); } } }); }
export async function trashWarrant(w: Warrant) { await deleteEntity(w.id); toast(`Steckbrief „${w.name}“ abgerissen.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(w.id) } }); }
async function purse(campaignId: Id, amount: number, reason: string): Promise<string | null> { let no: string | null = null; await updateEntity<'campaign'>(campaignId, (e) => { const n = Math.round(((e.data.gold ?? 0) + amount) * 100) / 100; if (n < 0) no = `In der Gruppenkasse sind nur ${(e.data.gold ?? 0).toLocaleString('de-DE')} GM.`; else e.data.gold = n; }); if (!no) emit('gold.changed', { amount, reason }, campaignId); return no; }
/** Fine, bribe or reward through the purse of the group. */
export async function settle(w: Warrant, amount: number, p: Partial<WarrantData>, reason: string, text: string): Promise<string | null> {
  const id = w.campaignId!, before = structuredClone(w.data), no = await purse(id, amount, `${reason}: ${w.name}`); if (no) return no;
  await updateEntity<'warrant'>(w.id, { data: p }); toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void purse(id, -amount, `${reason} zurückgenommen`); void updateEntity<'warrant'>(w.id, (e) => { e.data = before; }); } } }); emit('note.logged', { text: `${w.name}: ${text}` }, id); return null;
}
export async function check(h: Hero, skill: string, label: string): Promise<number> { const v = valueOf(h, skill, await items()); return roll(`1d20${v < 0 ? v : `+${v}`}`, { label, by: h.name, characterId: h.id }).total; }
export async function trial(w: Warrant, h: Hero, skill: string): Promise<Verdict> {
  const d = warrantOf(w), v = judge(await check(h, skill, `Vor Gericht: ${crime(d.crime).name}`), courtDc(d)), r5 = (n: number) => Math.max(1, Math.round(n));
  await setWarrant(w, v.kind === 'frei' ? { state: 'freigesprochen', hunter: null, tried: true } : { fine: r5(d.fine * v.factor), days: r5(d.days * v.factor), tried: true }, v.text); emit('note.logged', { text: `${w.name} vor Gericht: ${v.text}` }, w.campaignId); return v;
}
/** Behind bars: the days go by, the others may do something else meanwhile. */
export async function serve(w: Warrant) { const d = warrantOf(w); await setWarrant(w, { state: 'verbuesst', hunter: null }, `${d.days} ${d.days === 1 ? 'Tag' : 'Tage'} abgesessen. Das Essen war grau.`); if (w.campaignId) await advanceTime(w.campaignId, d.days * DAY); }
export async function breakOut(w: Warrant, h: Hero, skill: string) {
  const d = warrantOf(w), dc = breakDc(d), n = await check(h, skill, 'Ausbruch'), ok = n >= dc;
  if (ok) { const x = await newWarrant(w.campaignId!, 'ausbruch', { side: 'gruppe', whoId: h.id, name: h.name, image: h.image, placeId: d.placeId, fine: d.fine + crime('ausbruch').fine, days: d.days + crime('ausbruch').days, reward: d.reward + crime('ausbruch').reward }); await setWarrant(w, { state: 'vergessen' }); toast(`${h.name} ist frei. Und wird jetzt richtig gesucht.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void deleteEntity(x.id); void updateEntity<'warrant'>(w.id, { data: { state: 'offen' } }); } } }); }
  else await setWarrant(w, { days: Math.round(d.days * 1.25) + 1 }, `Der Löffel ist verbogen, die Haft wird länger. ${n} gegen ${dc}.`);
}
export async function poster(w: Warrant) {
  const d = warrantOf(w), c = crime(d.crime), e = await createEntity('handout', { name: `Steckbrief: ${w.name}`, campaignId: w.campaignId, tags: ['Steckbrief'], data: { form: 'blatt', style: 'steckbrief', font: 'druck', age: 45, damage: 30, title: w.name, subline: d.alive ? 'nur lebendig' : 'tot oder lebendig', text: d.text || `Gesucht wegen ${c.name}${d.line ? `. ${d.line[0].toUpperCase()}${d.line.slice(1)}.` : '.'}`, reward: `${d.reward.toLocaleString('de-DE')} Goldmünzen`, picture: w.image ?? (await load(d.whoId))?.image ?? null } as any });
  await showToAll(e as any);
}

// ------------------------------------------------------------------ bounty hunters
export async function setHunter(w: Warrant) { const d = warrantOf(w), h = hunterFor(d.reward); await updateEntity<'warrant'>(w.id, { data: { hunter: h } }); return h; }
export async function hunterFight(w: Warrant): Promise<Id | undefined> {
  const h = warrantOf(w).hunter; if (!h) return; const e = await createEntity('encounter', { name: h.name, campaignId: w.campaignId, summary: `${h.text} Jagt ${w.name} für ${warrantOf(w).reward} GM.`, tags: ['Kopfgeld'], data: { foes: h.foes.map((f) => ({ id: newId(), monsterId: f.monsterId, count: f.count })) } });
  await setWarrant(w, { hunter: null }, `Begegnung „${h.name}“ liegt bereit.`); return e.id;
}
export async function newDays(campaignId: Id, days: number) {
  if (!(await getSetting(AUTO_HUNT, true))) return; const list = (await db.entities.where('[campaignId+kind]').equals([campaignId, 'warrant']).toArray()) as Warrant[], prey = list.filter((w) => !w.deletedAt && warrantOf(w).side === 'gruppe' && isOpen(warrantOf(w)) && !warrantOf(w).hunter).sort((a, b) => warrantOf(b).reward - warrantOf(a).reward)[0];
  if (!prey || rnd() >= hunterChance(warrantOf(prey).reward, days)) return; const h = await setHunter(prey);
  toast(`${h.name} folgt der Spur von ${prey.name}.`, { action: { label: 'Ansehen', run: () => { location.hash = '#/m/zwischenzeit?ansicht=recht'; } } });
}
export { lifeCost };
