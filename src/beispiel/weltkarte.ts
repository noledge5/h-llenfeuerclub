import type { Entity } from '@/core/types';
import { drawWorld, landOf } from '@/modules/welt/art';
import { grow, type Macht, pack, rasterFor, type Seed, type Stand } from '@/modules/welt/wandel/grenzen';
import { date, make } from './basis';

export const LAND_MAP = 'bsp-karte-land';
const W = 64, H = 40, ART = { seed: 354, land: 0.62, rose: true };
/** Needles in cells of the map. Hohenfalk is six days on foot from Rabengrund. */
export const PINS: Record<string, { x: number; y: number }> = {
  'bsp-ort-hohenfalk': { x: 17.5, y: 13.5 }, 'bsp-ort-silberhaven': { x: 42, y: 8.2 }, 'bsp-ort-aschbrueck': { x: 25.5, y: 27.5 }, 'bsp-ort-morwenfurt': { x: 20, y: 35.6 }, 'bsp-ort-rabenhoehen': { x: 45, y: 19.5 }, 'bsp-ort-rabengrund': { x: 40.5, y: 24 },
};
/** Falkenmark and its neighbours from the time before the war to the night that is still to come. */
function macht(): Macht {
  const m = rasterFor(W, H), land = landOf({ w: 1024, h: 640, ...ART }, m.gw, m.gh), at = (x: number, y: number, k: number, power: number): Seed => ({ x: (x / W) * m.gw, y: (y / H) * m.gh, k, macht: power }), pin = (id: string, k: number, power: number) => at(PINS[`bsp-ort-${id}`].x, PINS[`bsp-ort-${id}`].y, k, power);
  const draw = (...s: Seed[]) => pack(grow(m.gw, m.gh, s, land, 11, 0.19)), KRONE = 1, SUED = 2, KULT = 3;
  const heute = [pin('hohenfalk', KRONE, 80), pin('silberhaven', KRONE, 30), pin('rabenhoehen', KRONE, 30), pin('rabengrund', KRONE, 35), pin('morwenfurt', SUED, 62), at(37, 34.5, SUED, 45)];
  const s = (id: string, when: number, name: string, text: string | undefined, cells: string, more: Partial<Stand> = {}): Stand => ({ id: `stand-${id}`, at: when, name, text, cells, ...more });
  return {
    ...m, realms: [{ k: KRONE, name: 'Falkenmark', color: '#2c5fa3', placeId: 'bsp-ort-falkenmark', factionId: 'bsp-fraktion-krone' }, { k: SUED, name: 'Die Südfürsten', color: '#b8661a', factionId: 'bsp-fraktion-suedfuersten' }, { k: KULT, name: 'Kult der Schwarzen Glut', color: '#a3202c', factionId: 'bsp-fraktion-kult' }],
    staende: [
      s('alt', date(120, 1, 1), 'Die alten Grenzen', 'Falkenmark im Norden, die Südfürsten im Süden, und dazwischen das reiche Aschbrück.', draw(pin('hohenfalk', KRONE, 60), pin('aschbrueck', SUED, 40), pin('morwenfurt', SUED, 60))),
      s('krieg', date(148, 2, 4), 'Der Aschenkrieg', 'Die Südfürsten überschreiten die Grenze. Drei Jahre lang gibt keiner nach.', draw(pin('hohenfalk', KRONE, 46), pin('aschbrueck', SUED, 100), pin('morwenfurt', SUED, 80), at(37, 34.5, SUED, 40)), { eventId: 'bsp-ereignis-aschenkrieg' }),
      s('asche', date(151, 8, 19), 'Aschbrück verbrennt', 'Am Ende liegt eine Stadt in Asche, und beide Seiten nennen es einen Sieg.', draw(pin('hohenfalk', KRONE, 80), pin('silberhaven', KRONE, 30), pin('morwenfurt', SUED, 62), at(37, 34.5, SUED, 45), pin('aschbrueck', 0, 14))),
      s('stollen', date(187, 3, 1, 6), 'Der erste Stollen', 'Kupferzwerge gründen Rabengrund, und Falkenmark reicht nun bis in die Rabenhöhen.', draw(...heute, pin('aschbrueck', 0, 14)), { eventId: 'bsp-ereignis-gruendung' }),
      s('mine', date(312, 3, 12, 9), 'Die Mine wird wieder geöffnet', 'Grubenprüferin Valeria kommt mit königlichem Siegel.', draw(...heute, pin('aschbrueck', 0, 14), at(42.6, 22.6, KULT, 0)), { eventId: 'bsp-ereignis-oeffnung' }),
      s('vollmond', date(312, 9, 13, 23, 59), 'Vollmond: Die Drachin erwacht', 'Wenn niemand eingreift, brennt die Nacht bis nach Silberhaven.', draw(pin('hohenfalk', KRONE, 60), pin('morwenfurt', SUED, 62), at(37, 34.5, SUED, 30), pin('aschbrueck', 0, 14), at(42.6, 22.6, KULT, 100)), { eventId: 'bsp-ereignis-vollmond', geplant: true }),
    ],
  };
}
export const worldMap = (): Entity<'map'> => make('map', LAND_MAP, { name: 'Falkenmark und die Länder ringsum', tags: ['Weltkarte'], summary: 'Königreich, Südfürsten und das Land, das niemand mehr will', data: { type: 'welt', w: W, h: H, cell: 32, grid: { type: 'keins', visible: false, unit: 10_000 }, background: {}, macht: macht() } as any });
/** The picture is painted in the browser, like the mine. */
export async function paintWorld(id: string) {
  const { saveAsset } = await import('@/core/assets'), { updateEntity } = await import('@/core/db'), c = document.createElement('canvas'); drawWorld(c, { w: 2048, h: 1280, ...ART });
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.88)); if (!b) return;
  const a = await saveAsset(b, { name: 'Falkenmark', tags: ['weltkarte'], license: 'selbst erzeugt' });
  await updateEntity(id, { data: { background: { assetId: a.id } } }, { version: false });
}
