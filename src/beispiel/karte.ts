import type { Entity } from '@/core/types';
import { monsterToken } from '@/modules/karteneditor/karte';
import { mineMap } from '@/modules/karteneditor/mine';
import { make } from './basis';

export const MINE_MAP = 'bsp-karte-mine';
const mine = mineMap(312);
/** The second wave comes out of the side passage with the lamps. */
export const withPlaces = (rows: Entity<any>[]) => rows.map((e) => (e.id === 'bsp-begegnung-kultisten' ? { ...e, data: { ...e.data, placements: mine.free('Lampenlager').slice(0, 3).map(([x, y], n) => ({ foeId: 'g2', n, x, y })) } } : e));
/** The mine under Rabengrund. The cultists of the encounter already stand in the first gallery, hidden from the players. */
export function maps(monsters: Entity<any>[]): Entity<'map'>[] {
  const data = structuredClone(mine.data), gallery = mine.free('Erster Stollen'), cultist = monsters.find((m) => m.id === 'bsp-monster-kultist')!;
  data.tokens = gallery.slice(0, 6).map(([x, y], i) => monsterToken(cultist, `kultist-${i + 1}`, `${cultist.name} ${i + 1}`, x, y));
  data.music = 'unheimlich';
  // the outline of the shaft comes back as soon as the map is saved in the editor; the example goes without it
  data.zones = [];
  return [make('map', MINE_MAP, { name: 'Mine von Rabengrund', tags: ['Dungeon', 'Nächste Sitzung'], summary: 'Erster Stollen, Kammern und der Förderschacht nach unten', secret: 'Sechs Kultisten warten versteckt im ersten Stollen. Die Verstärkung kommt in Runde 3 aus dem Seitengang.', data, links: [{ to: 'bsp-ort-mine', rel: 'Ort' }, { to: 'bsp-begegnung-kultisten', rel: 'Begegnung' }] })];
}
