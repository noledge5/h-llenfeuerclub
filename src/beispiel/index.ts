import { db } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import { remapEntities } from '@/modules/kampagnen/kopie';
import { EXAMPLE_ID, make, NOW } from './basis';
import { encounters, heroes, items, monsters, playlists, ships, shops, strongholds, warrants } from './figuren';
import { adventures, handouts, notes, quests, scenes, sessions, todos, trackers } from './geschichte';
import { MINE_MAP, maps, withPlaces } from './karte';
import { LAND_MAP, paintWorld, PINS, worldMap } from './weltkarte';
import { events, factions, lore, npcs, places } from './welt';

export { EXAMPLE_ID } from './basis';

const campaign = () => make('campaign', EXAMPLE_ID, {
  name: 'Die Mine von Rabengrund', tags: ['Beispiel'], summary: 'Ein Priester fehlt, ein Siegel ist weg, und nachts klopft der Berg', favorite: true,
  body: 'Rabengrund liegt im Nebel, und seit neun Nächten klopft es aus der stillgelegten Mine. Die Gruppe folgt drei Spuren, die alle nach unten führen.\n\n**Für Neugierige:** Diese Beispielkampagne zeigt, wie alles zusammenhängt. Öffne [[Ashvarra]] und folge den Verknüpfungen: Quest, Ort, Fraktion, Schatz und Musik.',
  secret: 'Das beste Ende ist kein Sieg im Kampf: Wer der Drachin ihre Schuppe zurückgibt, beendet den Handel in Frieden.',
  data: {
    subtitle: 'Drei Spuren, ein Berg und etwas, das atmet', rules: '2024', time: NOW, locationId: 'bsp-ort-mine', weather: { ...({ day: Math.floor(NOW / 1440), strength: 0.8 } as object), kind: 'nebel', temperature: 7, wind: 4, text: 'Dichter Nebel, kaum neun Meter Sicht' },
    party: ['bsp-held-thora', 'bsp-held-lioba', 'bsp-held-mirabel', 'bsp-held-elian', 'bsp-held-falk'], partySize: 5, atlasMapId: LAND_MAP, progress: 68, scenery: 'glut', gold: 187,
    accounts: [{ id: 'k1', name: 'Vorschuss der Krone', kind: 'schuld', withId: 'bsp-fraktion-krone', amount: 80, rate: 2, booked: Math.floor(NOW / 1440) - 12, due: Math.floor(NOW / 1440) + 18, note: 'Der Schatzmeister schreibt sehr höfliche Briefe', log: [{ day: Math.floor(NOW / 1440) - 12, text: 'Geld geliehen', amount: 80 }] }],
    workshop: [{ id: 'p1', recipeId: 'hf-rezept-klettertrank', itemId: 'srd-ding-trank-des-kletterns', name: 'Trank des Kletterns', qty: 1, craft: 'alchemie', heroId: 'bsp-held-elian', days: 2, done: 1, dc: 13, working: true, since: Math.floor(NOW / 1440) - 1, cost: 8 }],
    tableRules: '- Handys in die Schatzkiste (für Bogen und Regeln erlaubt).\n- Wer dran ist, redet. Alle anderen helfen mit einem Satz.\n- Figuren dürfen scheitern, niemand wird ausgelacht.\n- Wer „Stopp“ sagt, wird sofort gehört.\n- Zitat des Abends kommt ins Protokoll.',
  },
  links: [{ to: 'bsp-abenteuer', rel: 'Abenteuer' }, { to: 'bsp-fraktion-kult', rel: 'Gegner' }],
});

/** Everything of the example, linked by fixed ids. Pure, for tests too. */
export function exampleEntities(now = Date.now()): Entity<any>[] {
  const foes = monsters();
  const rows: Entity<any>[] = [campaign(), ...places().map((p) => (PINS[p.id] ? { ...p, data: { ...p.data, pin: { mapId: LAND_MAP, ...PINS[p.id] } } } : p)), worldMap(), ...factions(), ...npcs(), ...lore(), ...events(), ...adventures(), ...scenes(), ...quests(), ...trackers(), ...handouts(), ...sessions(now), ...todos(now), ...notes(), ...playlists(), ...items(), ...foes, ...maps(foes), ...withPlaces(encounters()), ...shops(), ...strongholds(), ...ships(), ...warrants(), ...heroes()];
  // staggered, so that "last edited" shows a sensible order: the campaign first, then the newest work
  return rows.map((e, i) => ({ ...e, createdAt: now - 45 * 86_400_000 + i * 60_000, updatedAt: now - (i + 1) * 90_000 }));
}

/** Writes the example and returns its campaign id. A second one gets new ids, so nothing you changed is overwritten. */
export async function createExample(): Promise<Id> {
  let rows = exampleEntities();
  let id: Id = EXAMPLE_ID, mine: Id = MINE_MAP, land: Id = LAND_MAP;
  if (await db.entities.get(EXAMPLE_ID)) {
    const copy = remapEntities(rows);
    rows = copy.entities;
    id = copy.map.get(EXAMPLE_ID)!;
    mine = copy.map.get(MINE_MAP)!;
    land = copy.map.get(LAND_MAP)!;
  }
  await db.entities.bulkPut(rows);
  // the picture of the map is painted in the browser; the table works without it if that fails
  if (typeof document !== 'undefined') await import('@/modules/karteneditor/backen').then((m) => m.bakeMap(mine)).then(() => paintWorld(land)).catch((e) => console.warn('Kartenbild', e));
  return id;
}
