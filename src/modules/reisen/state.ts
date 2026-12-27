import { useLiveQuery } from 'dexie-react-hooks';
import { advanceTime, campaignCalendar, DAY, formatDuration, minutesUntil } from '@/core/clock';
import { emit } from '@/core/bus';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity, Id, Weather } from '@/core/types';
import { deriveCharacter, longRest } from '@/modules/charaktere/regeln';
import { weatherEffects } from '../kalender/weather';
import { consume, freshJourney, type JourneyData, kmPerCell, legsOf, needOf, planDay, type Stop, tell, totalKm } from './travel';

export type Journey = Entity<'journey'>;
/** Entries made in the "Neu" menu or by an import may miss fields. */
export const full = (e: Journey): Journey => ({ ...e, data: { ...freshJourney(), ...e.data } });

export function useJourneys() { return useEntities('journey', { scope: 'kampagne', sort: (a, b) => b.updatedAt - a.updatedAt })?.map(full); }

/** Everything the views derive from a journey. */
export function useTravel(j?: Journey) {
  const campaign = useCampaign(), map = useEntity<'map'>(j?.data.mapId);
  const party = useLiveQuery(async () => ((await db.entities.bulkGet(campaign?.data.party ?? [])) as (Entity<'character'> | undefined)[]).filter((x): x is Entity<'character'> => !!x && !x.deletedAt), [String(campaign?.data.party)]) ?? [];
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const scale = map ? kmPerCell(map.data) : null, legs = legsOf(j?.data.stops ?? [], scale);
  const weather: Weather = campaign?.data.weather ?? { kind: 'klar', temperature: 14 }, off = j?.data.off ?? [];
  const fx = off.includes('wetter') ? { ...weatherEffects({ kind: 'klar', temperature: 14 }), travel: [], fight: [] } : weatherEffects(weather);
  const people = Math.max(1, j?.data.people ?? (party.length || campaign?.data.partySize || 4));
  const need = needOf(people, fx.water), today = j?.data.today ?? {};
  const plan = planDay(legs, j?.data.progress ?? 0, j?.data ?? freshJourney(), { factor: fx.speed, lost: off.includes('weg') ? 0 : today.nav?.hours, km: today.km });
  const have = (campaign?.data.vorraete ?? {}) as { nahrung?: number; wasser?: number };
  const supply = consume(have, need, off.includes('suche') ? 0 : today.forage?.found);
  const watchers = (j?.data.watch.length ? j.data.watch.map((id) => party.find((p) => p.id === id)).filter((x): x is Entity<'character'> => !!x) : party);
  return { campaign, cal, map, party, scale, legs, total: totalKm(legs), weather, fx, people, need, plan, have, supply, watchers, off, today };
}
export type Travel = ReturnType<typeof useTravel>;

/** Bonus on Wisdom (Survival), best first. */
export function trackers(party: Entity<'character'>[]) {
  return party.map((c) => { let bonus = 0, wis = 0; try { const d = deriveCharacter(c); bonus = (d.skills.ueberleben?.value ?? d.mods.wis) + d.d20; wis = d.mods.wis; } catch { /* half-made sheet */ } return { id: c.id, name: c.name, bonus, wis }; }).sort((a, b) => b.bonus - a.bonus);
}

/** With a function the change starts from what is stored now, so that quick edits after another never overwrite each other. */
export const patch = (j: Journey, data: Partial<JourneyData> | ((d: JourneyData) => Partial<JourneyData>)) => updateEntity<'journey'>(j.id, (e) => { const d = { ...freshJourney(), ...e.data }; e.data = { ...d, ...(typeof data === 'function' ? data(d) : data) }; });

export async function createJourney(campaign: Entity<'campaign'>): Promise<Journey> {
  const here = campaign.data.locationId ? ((await db.entities.get(campaign.data.locationId)) as Entity<'place'> | undefined) : undefined;
  const atlas = campaign.data.atlasMapId as Id | undefined, pin = here?.data.pin;
  const stops: Stop[] = here ? [{ id: newId(), name: here.name, placeId: here.id, terrain: 'strasse', ...(pin && pin.mapId === atlas ? { x: pin.x, y: pin.y } : {}) }] : [];
  return createEntity('journey', { name: here ? `Aufbruch: ${here.name}` : 'Neue Reise', campaignId: campaign.id, data: { ...freshJourney(), mapId: atlas ?? null, stops } });
}

export interface Close { time: boolean; supplies: boolean; rest: boolean; moved: boolean }
const NIGHT = 8 * 60, MORNING = 8 * 60;
/** Minutes that closing the day will take. */
export function dayMinutes(t: Travel, j: Journey): number {
  const road = Math.round(t.plan.hours * 60);
  if (t.plan.arrived || road >= DAY) return road;
  const evening = (t.campaign?.data.time ?? 0) + road, wait = minutesUntil(evening, MORNING);
  return road + (wait < NIGHT ? wait + DAY : wait);
}
/** The only place where a travel day has consequences. Every part can be left out, and one tap takes it all back. */
export async function closeDay(j: Journey, t: Travel, o: Close) {
  const c = t.campaign!, before = { journey: structuredClone(j.data), have: c.data.vorraete, place: c.data.locationId ?? null }, minutes = o.time ? dayMinutes(t, j) : 0;
  const goal = j.data.stops[j.data.stops.length - 1], progress = Math.min(t.total, Math.round((j.data.progress + t.plan.km) * 10) / 10);
  const text = tell({ weather: t.weather.text, transport: j.data.transport, plan: t.plan, today: t.today, off: j.data.off, watchers: t.watchers.map((w) => w.name), supply: o.supplies ? t.supply : null, goal: goal?.name });
  await patch(j, { progress, day: j.data.day + 1, status: t.plan.arrived ? 'angekommen' : 'unterwegs', today: {}, startTime: j.data.startTime ?? c.data.time, log: [...j.data.log, { id: newId(), day: j.data.day + 1, time: c.data.time, km: t.plan.km, at: progress, text }] });
  if (o.supplies) await updateEntity<'campaign'>(c.id, { data: { vorraete: { ...(c.data.vorraete ?? {}), nahrung: t.supply.food, wasser: t.supply.water } } });
  const rested = !t.plan.arrived && o.rest ? t.party : [], sheets = rested.map((p) => structuredClone(p.data));
  if (minutes) await advanceTime(c.id, minutes);
  if (rested.length) { for (const p of rested) await updateEntity<'character'>(p.id, (e) => { e.data = longRest(e.data); }); emit('rest.long', { characterIds: rested.map((p) => p.id) }, c.id); }
  const arrivedAt = t.plan.arrived && o.moved && goal?.placeId ? goal : null;
  if (arrivedAt) await moveTo(c, arrivedAt.placeId!, arrivedAt.name);
  toast(t.plan.arrived ? `Angekommen: ${goal.name}.` : `Tag ${j.data.day + 1} ist vorbei${minutes ? `, ${formatDuration(minutes)} sind vergangen` : ''}.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void (async () => {
    const cur = (await db.entities.get(j.id)) as Journey | undefined;
    if (cur?.data.log.length !== j.data.log.length + 1) { toast('Seitdem ging die Reise weiter. Zurücknehmen geht nur mit dem letzten Tag.', { tone: 'warnung' }); return; }
    await updateEntity<'journey'>(j.id, (e) => { e.data = before.journey; });
    if (o.supplies) await updateEntity<'campaign'>(c.id, { data: { vorraete: before.have } });
    if (arrivedAt) await updateEntity<'campaign'>(c.id, { data: { locationId: before.place } });
    for (const [i, p] of rested.entries()) await updateEntity<'character'>(p.id, (e) => { e.data = sheets[i]; });
    if (minutes) await advanceTime(c.id, -minutes);
  })() } });
}
export async function moveTo(c: Entity<'campaign'>, placeId: Id, name: string) {
  await updateEntity<'campaign'>(c.id, { data: { locationId: placeId } }, { version: false });
  await updateEntity(placeId, (e) => { e.data.discovered = true; });
  emit('party.moved', { placeId, name }, c.id);
}
export async function addExhaustion(c: Entity<'character'>) {
  await updateEntity<'character'>(c.id, (e) => { e.data.exhaustion = Math.min(6, (e.data.exhaustion ?? 0) + 1); });
  toast(`${c.name}: 1 Stufe Erschöpfung.`, { tone: 'warnung', action: { label: 'Rückgängig', run: () => void updateEntity<'character'>(c.id, (e) => { e.data.exhaustion = Math.max(0, (e.data.exhaustion ?? 0) - 1); }) } });
}
