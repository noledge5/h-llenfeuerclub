import type { MapData, Pt } from '@/core/types';
import { cave } from './gen/cave';
import { mapDataOf } from './karte';

/** A mine with rails, first gallery and shaft as finished map data (without the picture, see `bakeMap`). Pure, for examples and other modules. */
export function mineMap(seed = 1, groesse: 'klein' | 'mittel' | 'gross' = 'mittel'): { data: MapData; /** free places in the first gallery */ gallery: Pt[]; /** in front of the entrance */ entrance: Pt } {
  const res = cave(seed, { art: 'mine', groesse, gefahr: false }), d = res.doc, pin = (t: string) => d.marks.find((m) => m.name.endsWith(t))!, g = pin('Erster Stollen'), start = pin('Eingang'), gallery: Pt[] = [];
  for (let k = 1; k < 6 && gallery.length < 16; k++) for (let x = -k; x <= k; x++) for (let y = -k; y <= k; y++) {
    if (Math.max(Math.abs(x), Math.abs(y)) !== k) continue; const p: Pt = [Math.floor(g.x) + x + 0.5, Math.floor(g.y) + y + 0.5], X = Math.floor(p[0] * d.res), Y = Math.floor(p[1] * d.res), W = d.w * d.res;
    if ([-1, 0].every((i) => [-1, 0].every((j) => d.terrain[(Y + j) * W + X + i])) && d.stamps.every((s) => s.t === 'schiene' || Math.hypot(s.x - p[0], s.y - p[1]) > 0.85)) gallery.push(p);
  }
  return { data: mapDataOf(res), gallery, entrance: [start.x, start.y + 0.2] };
}
export { bakeMap } from './backen';
