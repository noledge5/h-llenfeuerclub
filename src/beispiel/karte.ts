import type { Entity } from '@/core/types';
import { monsterToken } from '@/modules/karteneditor/karte';
import { mineMap } from '@/modules/karteneditor/mine';
import { make } from './basis';

export const MINE_MAP = 'bsp-karte-mine';
/** The mine under Rabengrund. The cultists of the encounter already stand in the first gallery, hidden from the players. */
export function maps(monsters: Entity<any>[]): Entity<'map'>[] {
  const { data, gallery } = mineMap(312), cultist = monsters.find((m) => m.id === 'bsp-monster-kultist')!;
  data.tokens = gallery.slice(0, 6).map(([x, y], i) => monsterToken(cultist, `kultist-${i + 1}`, `${cultist.name} ${i + 1}`, x, y));
  data.music = 'unheimlich';
  return [make('map', MINE_MAP, { name: 'Mine von Rabengrund', tags: ['Dungeon', 'Nächste Sitzung'], summary: 'Erster Stollen, Kammern und der Förderschacht nach unten', secret: 'Sechs Kultisten warten versteckt im ersten Stollen. Die Verstärkung kommt in Runde 3 aus dem Seitengang.', data, links: [{ to: 'bsp-ort-mine', rel: 'Ort' }, { to: 'bsp-begegnung-kultisten', rel: 'Begegnung' }] })];
}
