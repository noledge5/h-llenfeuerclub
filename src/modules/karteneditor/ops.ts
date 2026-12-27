import type { Pt, Wall } from '@/core/types';
import { cutSegment, dist, inPoly, lerp, minusSegment, nearPoly, rectPts, toSegment } from './geo';
import { eid, type Doc, type DocWall, type LayerId, type Stamp } from './model';
import { STAMP } from './render/stamps';

const r2 = (p: Pt): Pt => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
const long = (a: Pt, b: Pt) => dist(a, b) > 0.05;
/** A floor with walls. Where it meets another room the wall between them opens, shared walls are not doubled. */
export function addRoom(d: Doc, pts: Pt[], floor: number, withWalls = true, purpose?: string): Doc {
  const walls = d.walls.flatMap((w): DocWall[] => { if (w.hide) return [w]; const parts = cutSegment(w.a, w.b, pts).filter(([a, b]) => long(a, b)); return parts.length === 1 && dist(parts[0][0], w.a) + dist(parts[0][1], w.b) < 0.02 ? [w] : w.kind !== 'wand' ? [] : parts.map(([a, b]) => ({ ...w, id: eid(), a: r2(a), b: r2(b) })); });
  if (withWalls) for (let i = 0; i < pts.length; i++) {
    let parts: [Pt, Pt][] = [[pts[i], pts[(i + 1) % pts.length]]];
    for (const r of d.rooms) parts = parts.flatMap(([a, b]) => cutSegment(a, b, r.pts));
    for (const w of d.walls) if (!w.hide) parts = parts.flatMap(([a, b]) => minusSegment(a, b, w.a, w.b));
    for (const [a, b] of parts) if (long(a, b)) walls.push({ id: eid(), a: r2(a), b: r2(b), kind: 'wand' });
  }
  return { ...d, rooms: [...d.rooms, { id: eid(), pts: pts.map(r2), floor, purpose }], walls };
}
/** corridor through cell middles, straight pieces, `width` cells wide */
export function addCorridor(d: Doc, way: Pt[], width: number, floor: number): Doc {
  let out = d; const h = width / 2;
  for (let i = 0; i < way.length - 1; i++) { const [a, b] = [way[i], way[i + 1]]; out = addRoom(out, rectPts(Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.abs(a[0] - b[0]) + width, Math.abs(a[1] - b[1]) + width), floor, true, 'gang'); }
  return out;
}
export function removeRoom(d: Doc, id: string): Doc {
  const room = d.rooms.find((r) => r.id === id); if (!room) return d; const rest = d.rooms.filter((r) => r.id !== id);
  return { ...d, rooms: rest, walls: d.walls.filter((w) => { const m = lerp(w.a, w.b, 0.5); return w.hide || nearPoly(m, room.pts) > 0.05 || rest.some((r) => nearPoly(m, r.pts) < 0.05); }) };
}
/** Cuts a piece of one cell out of the nearest wall and puts a door there. 'offen' leaves the gap. */
export function placeDoor(d: Doc, p: Pt, kind: Wall['kind'] | 'offen', width = 1): Doc | null {
  let best: DocWall | null = null, m = 0.75, at = 0;
  for (const w of d.walls) { if (w.hide) continue; const s = toSegment(p, w.a, w.b); if (s.d < m) { m = s.d; best = w; at = s.t; } }
  if (!best) return null; const w = best, rest = d.walls.filter((x) => x !== w);
  if (w.kind !== 'wand') return { ...d, walls: kind === 'offen' ? rest : [...rest, { ...w, kind, open: kind === 'tuer' || kind === 'geheimtuer' ? false : undefined }] };
  const l = dist(w.a, w.b), len = Math.min(width, l), ax = Math.abs(w.a[0] - w.b[0]) < 0.01 ? 1 : 0, straight = Math.abs(w.a[0] - w.b[0]) < 0.01 || Math.abs(w.a[1] - w.b[1]) < 0.01;
  // on straight walls the door sits exactly between two grid lines
  let from = at * l - len / 2; if (straight && Number.isInteger(width)) { const dir = Math.sign(w.b[ax] - w.a[ax]) || 1, here = w.a[ax] + dir * at * l, cell = Math.floor(here), lo = dir > 0 ? cell : cell + 1; from = Math.abs(lo - w.a[ax]) * (dir * (lo - w.a[ax]) < 0 ? -1 : 1); }
  from = Math.max(0, Math.min(l - len, from)); const s = lerp(w.a, w.b, from / l), e = lerp(w.a, w.b, (from + len) / l);
  if (long(w.a, s)) rest.push({ ...w, id: eid(), a: w.a, b: r2(s) }); if (long(e, w.b)) rest.push({ ...w, id: eid(), a: r2(e), b: w.b });
  if (kind !== 'offen') rest.push({ id: eid(), a: r2(s), b: r2(e), kind, ...(kind === 'tuer' || kind === 'geheimtuer' ? { open: false } : {}) });
  return { ...d, walls: rest };
}
/** round brush on the terrain samples; returns a changed copy */
export function brush(d: Doc, t: Uint8Array, a: Pt, b: Pt, radius: number, id: number) {
  const W = d.w * d.res, H = d.h * d.res, R = Math.max(0.36, radius), x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R) * d.res)), x1 = Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + R) * d.res)), y0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R) * d.res)), y1 = Math.min(H - 1, Math.ceil((Math.max(a[1], b[1]) + R) * d.res));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (toSegment([(x + 0.5) / d.res, (y + 0.5) / d.res], a, b).d <= R) t[y * W + x] = id;
}

export interface Hit { layer: LayerId; id: string }
const open = (d: Doc, l: LayerId) => !d.layers[l]?.hidden && !d.layers[l]?.locked;
export function insideStamp(s: Stamp, p: Pt, pad = 0) { const t = STAMP.get(s.t); if (!t) return false; const a = (-s.r * Math.PI) / 180, x = p[0] - s.x, y = p[1] - s.y, X = x * Math.cos(a) - y * Math.sin(a), Y = x * Math.sin(a) + y * Math.cos(a); return Math.abs(X) <= (t.w * s.s) / 2 + pad && Math.abs(Y) <= (t.h * s.s) / 2 + pad; }
/** topmost thing under a point */
export function hitTest(d: Doc, p: Pt, tol = 0.3, rooms = true): Hit | null {
  if (open(d, 'marken')) for (const m of d.marks) if (dist([m.x, m.y], p) < 0.45 + tol / 2) return { layer: 'marken', id: m.id };
  if (open(d, 'schrift')) for (const l of [...d.labels].reverse()) if (Math.abs(p[1] - l.y) < l.size * 0.6 && Math.abs(p[0] - l.x) < l.text.length * l.size * 0.22 + 0.2) return { layer: 'schrift', id: l.id };
  if (open(d, 'licht')) for (const l of d.lights) if (dist([l.x, l.y], p) < 0.28 + tol / 3) return { layer: 'licht', id: l.id };
  if (open(d, 'waende')) for (const w of d.walls) if (w.kind !== 'wand' && toSegment(p, w.a, w.b).d < tol) return { layer: 'waende', id: w.id };
  if (open(d, 'objekte')) { const z = (s: Stamp) => { const t = STAMP.get(s.t); return t?.flat ? 0 : t?.high ? 2 : 1; }, l = d.stamps.filter((s) => insideStamp(s, p)).sort((a, b) => z(a) - z(b)); if (l.length) return { layer: 'objekte', id: l[l.length - 1].id }; }
  if (open(d, 'waende')) for (const w of d.walls) if (!w.hide && toSegment(p, w.a, w.b).d < tol) return { layer: 'waende', id: w.id };
  if (open(d, 'raeume')) { for (const l of d.paths) if (nearPoly(p, l.pts, true) < Math.max(l.width / 2, tol)) return { layer: 'raeume', id: l.id }; if (rooms) for (const r of [...d.rooms].reverse()) if (inPoly(p, r.pts)) return { layer: 'raeume', id: r.id }; }
  return null;
}
export const LISTS = { objekte: 'stamps', licht: 'lights', schrift: 'labels', marken: 'marks', waende: 'walls' } as const;
export function removeHit(d: Doc, h: Hit): Doc { if (h.layer === 'raeume') return d.paths.some((p) => p.id === h.id) ? { ...d, paths: d.paths.filter((p) => p.id !== h.id) } : removeRoom(d, h.id); if (h.layer === 'gelaende') return d; const k = LISTS[h.layer]; return { ...d, [k]: (d[k] as { id: string }[]).filter((x) => x.id !== h.id) }; }
export const patchHit = (d: Doc, h: Hit, patch: any): Doc => { const k = h.layer === 'raeume' ? (d.paths.some((p) => p.id === h.id) ? 'paths' : 'rooms') : h.layer === 'gelaende' ? null : LISTS[h.layer]; return k ? { ...d, [k]: (d[k] as any[]).map((x) => (x.id === h.id ? { ...x, ...patch } : x)) } : d; };
export const findHit = (d: Doc, h: Hit | null): any => { if (!h || h.layer === 'gelaende') return undefined; const l: any[] = h.layer === 'raeume' ? [...d.paths, ...d.rooms] : d[LISTS[h.layer]]; return l.find((x) => x.id === h.id); };
/** What was changed on the table since the last visit comes back into the layers. */
export function takeOver(d: Doc, now: { walls: Wall[]; lights: Doc['lights']; objects?: Doc['marks'] }, own: { walls: Wall[] }): Doc {
  const known = new Set(own.walls.map((w) => w.id)), there = new Set(now.walls.map((w) => w.id));
  return { ...d, walls: [...d.walls.filter((w) => there.has(w.id)).map((w) => { const t = now.walls.find((x) => x.id === w.id)!; return { ...w, kind: t.kind, open: t.open, locked: t.locked }; }), ...now.walls.filter((w) => !known.has(w.id) && !w.id.startsWith('fels-')).map((w) => ({ ...w, hide: true }))], lights: now.lights.filter((l) => !l.tokenId), marks: now.objects ?? [] };
}
