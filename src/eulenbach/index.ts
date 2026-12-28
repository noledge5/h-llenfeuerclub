import { db, updateEntity } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import { remapEntities } from '@/modules/kampagnen/kopie';
import { EULENBACH_ID, make, NOW } from './basis';
import { figures } from './figuren';
import { encounters, monsters } from './gegner';
import { adventures, automations, handouts, quests, scenes, sessions, sounds, todos, trackers } from './geschichte';
import { heroes, heroFigure, TEMPLATE_KEY } from './helden';
import { MAP, maps } from './karten';
import { TABLE_RULES } from './texte';
import { events, factions, items, lore, notes, npcs, places } from './welt';

export { EULENBACH_ID } from './basis';

/** What the library of the app offers, so that gear and spells get linked. */
export interface Library { ids: ReadonlySet<string>; items: Entity<'item'>[]; spells: ReadonlySet<string> }
export const EMPTY: Library = { ids: new Set(), items: [], spells: new Set() };
export async function library(): Promise<Library> {
  const [items, spells] = await Promise.all([db.entities.where('kind').equals('item').toArray(), db.entities.where('kind').equals('spell').primaryKeys()]);
  const mine = (items as Entity<'item'>[]).filter((e) => !e.deletedAt && e.campaignId === null);
  return { ids: new Set(mine.map((e) => e.id)), items: mine, spells: new Set(spells as string[]) };
}

const campaign = () => make('campaign', EULENBACH_ID, {
  name: 'Die Laterne von Eulenbach', visibility: 'players', tags: ['Schule', 'Stufe 1'], summary: 'Herbstfest, Nebel und ein leerer Haken im Turm', favorite: true,
  body: 'Herbstferien. Meisterin Kranich schickt fünf Freundinnen der Abenteuerschule mit einem Brief und einem Päckchen nach [[Eulenbach]]. Und dann fehlt die Laterne, die das Dorf seit hundert Jahren vor dem Nebel schützt.',
  data: { subtitle: 'Geteiltes Licht wird nie weniger', rules: '2024', time: NOW, locationId: 'eul-ort-dorf', weather: { kind: 'nebel', temperature: 8, wind: 3, text: 'Kühler Herbstabend, vom Wald zieht Nebel heran' }, party: Object.values(TEMPLATE_KEY).map(([id]) => id), partySize: 5, progress: 0, scenery: 'wald', gold: 0, tableRules: TABLE_RULES.map((r) => `- ${r}`).join('\n') },
  links: [{ to: 'eul-abenteuer', rel: 'Abenteuer' }],
});

/** The whole adventure, linked by fixed ids. Pure, for tests too. */
export function eulenbachEntities(lib: Library = EMPTY, now = Date.now()): Entity<any>[] {
  const foes = monsters(), party = heroes(lib);
  const rows: Entity<any>[] = [campaign(), ...adventures(), ...scenes(), ...quests(), ...trackers(), ...automations(), ...handouts(), ...sessions(), ...todos(), ...places(), ...factions(), ...npcs(), ...lore(), ...events(), ...items(), ...notes(), ...sounds(), ...figures(), ...foes, ...maps(foes), ...encounters(), ...party, ...party.map((h, i) => heroFigure(h, i + 11))];
  return rows.map((e, i) => ({ ...e, createdAt: now - i, updatedAt: now - i * 1000 }));
}

/** Paints maps and figures in the browser. The table works without the pictures if that fails. */
async function paint(campaign: Id, mapIds: Id[]) {
  if (typeof document === 'undefined') return;
  const [{ bakeMap }, { bakeFigure }] = await Promise.all([import('@/modules/karteneditor/backen'), import('@/modules/figuren/bake')]);
  for (const id of mapIds) await bakeMap(id).catch((e) => console.warn('Kartenbild', e));
  const rows = (await db.entities.where('campaignId').equals(campaign).toArray()) as Entity<any>[], picture = new Map<Id, Id>();
  for (const f of rows.filter((e) => e.kind === 'figure')) { const done = await bakeFigure(f.id).catch((e) => void console.warn('Figur', e)); if (done?.data.portraitAsset) picture.set(f.id, done.data.portraitAsset); }
  for (const e of rows) if (e.data.figureId && !e.image && picture.has(e.data.figureId)) await updateEntity(e.id, { image: picture.get(e.data.figureId) }, { version: false });
}
/** A second one gets new ids, so nothing you changed is overwritten. `change` sees the rows before they are written. */
export async function createEulenbach(change?: (rows: Entity<any>[], lib: Library) => Entity<any>[] | Promise<Entity<any>[]>): Promise<Id> {
  const lib = await library(); let rows = eulenbachEntities(lib), id: Id = EULENBACH_ID, mapIds: Id[] = Object.values(MAP);
  if (change) rows = await change(rows, lib);
  if (await db.entities.get(EULENBACH_ID)) { const copy = remapEntities(rows); rows = copy.entities; id = copy.map.get(EULENBACH_ID)!; mapIds = mapIds.map((m) => copy.map.get(m)!); }
  await db.entities.bulkPut(rows);
  await paint(id, mapIds);
  return id;
}
