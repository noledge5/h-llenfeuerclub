import type { MapData, Pt } from '@/core/types';
import { cave } from './gen/cave';
import { mapDataOf } from './karte';

/** A mine with rails, first gallery and shaft as finished map data (without the picture, see `bakeMap` in backen.ts). Pure, for examples and other modules. */
export function mineMap(seed = 1, groesse: 'klein' | 'mittel' | 'gross' = 'mittel'): { data: MapData; rooms: string[]; /** free cells around the middle of a room */ free: (room: string) => Pt[]; /** in front of the entrance */ entrance: Pt } {
  const res = cave(seed, { art: 'mine', groesse, gefahr: false }), d = res.doc, W = d.w * d.res, start = d.marks.find((m) => m.name.endsWith('Eingang'))!;
  const free = (room: string) => {
    const g = d.marks.find((m) => m.name.endsWith(room)), out: Pt[] = []; if (!g) return out;
    for (let k = 1; k < 6 && out.length < 16; k++) for (let x = -k; x <= k; x++) for (let y = -k; y <= k; y++) {
      if (Math.max(Math.abs(x), Math.abs(y)) !== k) continue; const p: Pt = [Math.floor(g.x) + x + 0.5, Math.floor(g.y) + y + 0.5], X = Math.floor(p[0] * d.res), Y = Math.floor(p[1] * d.res);
      if ([-1, 0].every((i) => [-1, 0].every((j) => d.terrain[(Y + j) * W + X + i])) && d.stamps.every((s) => s.t === 'schiene' || Math.hypot(s.x - p[0], s.y - p[1]) > 0.85)) out.push(p);
    }
    return out;
  };
  return { data: mapDataOf(res), rooms: d.marks.map((m) => m.name), free, entrance: [start.x, start.y + 0.2] };
}
