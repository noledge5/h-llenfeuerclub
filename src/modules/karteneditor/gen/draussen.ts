import type { Pt } from '@/core/types';
import { dist, inPoly, nearPoly } from '../geo';
import { T } from '../model';
import { fbm, makeRng, type Rng } from '../rng';
import { Build, spline, townName, type GenResult } from './common';

export interface WaldOpts { art?: 'lichtung' | 'schnee' | 'sumpf'; fluss?: boolean; gefahr?: boolean }
export function wald(seed: number, o: WaldOpts = {}): GenResult {
  const r = makeRng(seed), w = 40, h = 28, art = o.art ?? 'lichtung', b = new Build('natur', w, h, r), d = b.doc, c: Pt = [w * r.range(0.4, 0.6), h * r.range(0.42, 0.58)];
  if (art === 'schnee') d.base = T.schnee;
  const path = spline([[-1, h * r.range(0.3, 0.75)], [w * 0.22, h * r.range(0.35, 0.7)], [c[0] - 1, c[1] + 2.4], [w * 0.76, h * r.range(0.3, 0.7)], [w + 1, h * r.range(0.25, 0.75)]], 8), withRiver = o.fluss !== false, rx = w * (c[0] < w / 2 ? r.range(0.72, 0.82) : r.range(0.18, 0.28));
  const river = spline([[rx + r.range(-3, 3), -1], [rx + r.range(-2, 2), h * 0.3], [rx + r.range(-2, 2), h * 0.62], [rx + r.range(-4, 4), h + 1]], 8);
  const away = (p: Pt, l: Pt[]) => nearPoly(p, l, true), clearing = (x: number, y: number) => Math.hypot((x - c[0]) / 8.2, (y - c[1]) / 6) - (fbm(x * 0.25, y * 0.25, seed + 5) - 0.5) * 0.7;
  b.paint(T.wald, (x, y) => clearing(x, y) > 1 && (art !== 'schnee' || fbm(x * 0.2, y * 0.2, seed + 8) > 0.55)); if (art !== 'schnee') b.paint(T.erde, (x, y) => Math.hypot(x - c[0], y - c[1]) < 1.4 + fbm(x, y, seed) * 1.2);
  if (art === 'sumpf') b.paint(T.sumpf, (x, y) => fbm(x * 0.2, y * 0.2, seed + 21) > 0.56 && away([x, y], path) > 1.4 && Math.hypot(x - c[0], y - c[1]) > 4);
  d.paths.push({ id: b.id('p'), kind: 'weg', width: 1.7, pts: path }); if (withRiver) { d.paths.push({ id: b.id('p'), kind: 'fluss', width: 2.6, pts: river }); let m = 0, best = Infinity; path.forEach((p, i) => { const e = away(p, river); if (e < best) { best = e; m = i; } }); const a = path[Math.max(0, m - 1)], z = path[Math.min(path.length - 1, m + 1)]; b.stamp('bruecke', path[m][0], path[m][1], { r: (Math.atan2(z[1] - a[1], z[0] - a[0]) * 180) / Math.PI + 90, s: 1.15 }); }
  const used: number[][] = [], put = (t: string, x: number, y: number, rad: number, s = 1, rot?: number) => { if (away([x, y], path) < 1 + rad * 0.55 || (withRiver && away([x, y], river) < 1.5 + rad * 0.5) || used.some((u) => Math.hypot(u[0] - x, u[1] - y) < (u[2] + rad) * 0.86)) return false; used.push([x, y, rad]); b.stamp(t, x, y, { r: rot ?? r.int(0, 359), s }); return true; };
  used.push([c[0], c[1], 1.6]); b.stamp('lagerfeuer', c[0], c[1]); b.light(c[0], c[1], { bright: 6, dim: 12 }); for (const a of [0.6, 2.7, 4.9]) put('stamm', c[0] + Math.cos(a) * 2.6, c[1] + Math.sin(a) * 2.1, 1, 0.8, (a * 180) / Math.PI + 90); put('zelt', c[0] - 4, c[1] - 2.6, 1.5, 1, 25); put('zelt', c[0] + 3.4, c[1] - 3.2, 1.4, 1, 110);
  const trees = art === 'schnee' ? ['nadelbaum', 'nadelbaum', 'kahlbaum'] : art === 'sumpf' ? ['kahlbaum', 'baum', 'kahlbaum'] : ['baum', 'baum', 'nadelbaum', 'herbstbaum'];
  for (let k = 0; k < 1500; k++) { const x = r.range(-0.3, w + 0.3), y = r.range(-0.3, h + 0.3), e = clearing(x, y); if (e < 1.02) continue; const s = r.range(0.75, 1.3); if (put(r.pick(trees), x, y, 1.02 * s, s)) b.doc.walls.push(); }
  for (let k = 0; k < 260; k++) put(r.pick(['busch', 'fels', 'busch', 'stumpf', 'blumen', art === 'sumpf' ? 'schilf' : 'busch']), r.range(0, w), r.range(0, h), 0.55, r.range(0.6, 1.1)); for (let k = 0; k < 5; k++) put('felsen', r.range(2, w - 2), r.range(2, h - 2), 1.1, r.range(0.7, 1.1));
  if (withRiver) for (let k = 0; k < 26; k++) { const p = r.pick(river), q: Pt = [p[0] + r.pick([-1.5, 1.5]) + r.range(-0.2, 0.2), p[1] + r.range(-0.4, 0.4)], s = r.range(0.6, 0.9); if (away(q, path) > 1.9) b.stamp('schilf', q[0], q[1], { s }); }
  if (o.gefahr !== false) { b.spawn(c[0] - 2.5, c[1] + 0.5, 'boss', 'Lager'); for (const a of [0.4, 1.7, 3.8, 5.5]) b.spawn(Math.floor(c[0] + Math.cos(a) * 3.6) + 0.5, Math.floor(c[1] + Math.sin(a) * 3) + 0.5, 'wache', 'Lager'); b.mark('truhe', c[0] - 2.4, c[1] - 2.6, 'Reisekiste', { state: 'zu' }); }
  d.gen = { type: 'wald', seed, opts: o as any };
  return { doc: d, spawns: b.spawns, name: r.pick({ lichtung: ['Lichtung am alten Weg', 'Räuberlager im Forst', 'Die Hirschlichtung'], schnee: ['Winterlager', 'Verschneite Lichtung'], sumpf: ['Lager im Moor', 'Nebelsumpf'] }[art]) };
}

export interface OrtOpts { groesse?: 'dorf' | 'stadt'; wasser?: boolean }
type Box = { x: number; y: number; w: number; h: number; a: number };
const corners = (q: Box, pad = 0): Pt[] => { const c = Math.cos(q.a), s = Math.sin(q.a), W = q.w / 2 + pad, H = q.h / 2 + pad; return [[-W, -H], [W, -H], [W, H], [-W, H]].map(([x, y]) => [q.x + x * c - y * s, q.y + x * s + y * c] as Pt); };
const apart = (p: Pt[], q: Pt[]) => [p, q].some((m) => m.some((a, i) => { const b = m[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0], pr = (z: Pt[]) => z.map((v) => v[0] * nx + v[1] * ny), P = pr(p), Q = pr(q); return Math.max(...P) < Math.min(...Q) || Math.max(...Q) < Math.min(...P); }));

/** Village or walled town: streets first, then houses along them, facing the street. */
export function ort(seed: number, o: OrtOpts = {}): GenResult {
  const r = makeRng(seed), town = o.groesse === 'stadt', w = town ? 72 : 46, h = town ? 54 : 34, b = new Build('natur', w, h, r), d = b.doc, ra = r() < 0.5, moved = town && o.wasser !== false, c: Pt = [w * (moved && ra ? 0.57 : r.range(0.46, 0.54)), h * (moved && !ra ? 0.44 : r.range(0.46, 0.54))], arms = town ? r.int(5, 6) : r.int(3, 4), turn = r() * 6.283;
  const RX = w * (moved && ra ? 0.37 : 0.4), RY = h * (moved && !ra ? 0.36 : 0.4), rim = (a: number, k = 1): Pt => [c[0] + Math.cos(a) * RX * k, c[1] + Math.sin(a) * RY * k], streets: { pts: Pt[]; w: number }[] = [], angles: number[] = [];
  for (let i = 0; i < arms; i++) { const a = turn + (i / arms) * 6.283 + r.range(-0.15, 0.15); angles.push(a); const e: Pt = [c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * h]; streets.push({ pts: spline([c, rim(a + r.range(-0.1, 0.1), 0.5), rim(a, 1), e], 7), w: town ? 2.4 : 1.9 }); }
  if (town) for (const k of [0.42, 0.72]) { const q: Pt[] = []; for (let i = 0; i <= 14; i++) q.push(rim(turn + (i / 14) * 6.283, k * (1 + (i % 14 ? r.range(-0.05, 0.05) : 0)))); streets.push({ pts: spline(q, 4), w: 1.7 }); }
  const withRiver = o.wasser !== false, river = ra ? spline([[w * 0.14, -1], [w * 0.1, h * 0.4], [w * 0.16, h * 0.7], [w * 0.08, h + 1]], 8) : spline([[-1, h * 0.9], [w * 0.35, h * 0.93], [w * 0.7, h * 0.88], [w + 1, h * 0.94]], 8);
  if (withRiver) d.paths.push({ id: b.id('p'), kind: 'fluss', width: town ? 4 : 3, pts: river });
  for (const s of streets) d.paths.push({ id: b.id('p'), kind: town ? 'strasse' : 'weg', width: s.w, pts: town ? s.pts : s.pts.filter((p) => Math.hypot((p[0] - c[0]) / 3.8, (p[1] - c[1]) / 3.4) > 0.62) });
  if (withRiver) for (const s of streets) for (let i = 0; i < s.pts.length - 1; i++) for (let k = 0; k < river.length - 1; k++) {
    const p = s.pts[i], q = s.pts[i + 1], x = cross(p, q, river[k], river[k + 1]); if (x === null) continue;
    b.stamp('bruecke', p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x, { r: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI + 90, s: town ? 1.6 : 1.3 });
  }
  b.paint(T.pflaster, (x, y) => Math.hypot((x - c[0]) / (town ? 5.4 : 3.8), (y - c[1]) / (town ? 4.6 : 3.4)) < 1 + (fbm(x, y, seed) - 0.5) * 0.15);
  const wall: Pt[] = []; if (town) for (let i = 0; i < 12; i++) wall.push(rim(turn + ((i + 0.5) / 12) * 6.283, 1 + r.range(-0.03, 0.03)));
  if (town) wall.forEach((p, i) => { const q = wall[(i + 1) % 12]; let cuts = [0, 1]; for (const s of streets.slice(0, arms)) for (let k = 0; k < s.pts.length - 1; k++) { const x = cross(p, q, s.pts[k], s.pts[k + 1]); if (x !== null) cuts = [...cuts, Math.max(0, x - 1.5 / dist(p, q)), Math.min(1, x + 1.5 / dist(p, q))]; } cuts.sort((x, y) => x - y); for (let k = 0; k < cuts.length - 1; k += 1) if (k % 2 === 0) { const a = cuts[k], z = cuts[k + 1]; if (z - a > 0.03) b.wall([p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a], [p[0] + (q[0] - p[0]) * z, p[1] + (q[1] - p[1]) * z]); } b.stamp('rundturm', p[0], p[1], { s: 0.85 }); });
  const boxes: { q: Box; c: Pt[] }[] = [], tower = town ? wall.map((p) => ({ x: p[0], y: p[1] })) : [];
  const fits = (q: Box, gap = 0.45, streetGap = 0.35) => { const p = corners(q, gap); if (p.some(([x, y]) => x < 0.5 || y < 0.5 || x > w - 0.5 || y > h - 0.5)) return false; if (town && (p.some((v) => !inPoly(v, wall) || nearPoly(v, wall) < 0.9) || tower.some((t) => Math.hypot(t.x - q.x, t.y - q.y) < 3.4))) return false; const mid = [...p, ...p.map((v, i) => [(v[0] + p[(i + 1) % 4][0]) / 2, (v[1] + p[(i + 1) % 4][1]) / 2] as Pt), [q.x, q.y] as Pt]; if (Math.hypot((q.x - c[0]) / (town ? 6 : 4.6), (q.y - c[1]) / (town ? 5.2 : 4.2)) < 1.12) return false; if (withRiver && mid.some((v) => nearPoly(v, river, true) < (town ? 2.5 : 2))) return false; if (streets.some((s) => mid.some((v) => nearPoly(v, s.pts, true) < s.w / 2 + streetGap))) return false; return boxes.every((e) => apart(p, e.c)); };
  const build = (t: string, q: Box, s: number, rot = 0) => { boxes.push({ q, c: corners(q, 0) }); b.stamp(t, q.x, q.y, { r: (q.a * 180) / Math.PI + rot, s }); const p = corners(q, -0.25); p.forEach((v, i) => b.wall([+v[0].toFixed(2), +v[1].toFixed(2)], p[(i + 1) % 4].map((n) => +n.toFixed(2)) as Pt, 'wand', { hide: true })); };
  // church and hall near the square, then the rest
  const kinds: [string, number, number][] = [['haus', 4, 3], ['haus2', 4, 3], ['haus3', 3, 3], ['haus', 4, 3]]; let church = false, big = false;
  for (let pass = 0; pass < (town ? 3 : 2); pass++) for (const s of streets) for (let i = 1; i < s.pts.length - 1; i++) for (const sd of [-1, 1]) for (const step of [0, 0.5]) {
    const a = s.pts[i], z = s.pts[i + 1], ang = Math.atan2(z[1] - a[1], z[0] - a[0]), px = a[0] + (z[0] - a[0]) * step, py = a[1] + (z[1] - a[1]) * step, far = dist([px, py], c) / Math.min(RX, RY); if (!town && (far > 1.5 || (pass && r.chance(0.35)))) continue;
    const at = (hh: number) => { const off = s.w / 2 + 0.55 + hh / 2 + pass * 3.9 + r.range(0, 0.35); return [px - Math.sin(ang) * off * sd, py + Math.cos(ang) * off * sd] as Pt; };
    if (!church) { const p = at(6.9), q = { x: p[0], y: p[1], w: 4.1, h: 7, a: ang }; if (fits(q)) { build('kirche', q, 1, sd > 0 ? 180 : 0); church = true; continue; } }
    if (!big) { const p = at(4), q = { x: p[0], y: p[1], w: 7, h: 4, a: ang }; if (fits(q)) { build('halle', q, 1); big = true; continue; } }
    const k = r.pick(kinds), sc = r.range(town ? 0.82 : 0.9, 1.08), p = at(k[2] * sc), q = { x: p[0], y: p[1], w: k[1] * sc, h: k[2] * sc, a: ang + (town ? 0 : r.range(-0.12, 0.12)) }; if (fits(q, town ? 0.12 : 0.45)) build(k[0], q, sc);
  }
  b.stamp('brunnen', c[0], c[1], { s: 1.1 }); for (let i = 0; i < (town ? 7 : 3); i++) { const a = i * (6.283 / (town ? 7 : 3)) + 0.4; b.stamp('stand', c[0] + Math.cos(a) * (town ? 3.9 : 2.7), c[1] + Math.sin(a) * (town ? 3.3 : 2.4), { r: r.int(-12, 12), s: 0.85 }); }
  // fields around, then trees
  for (let k = 0, n = 0; k < 160 && n < (town ? 7 : 5); k++) { const q = { x: r.range(4, w - 4), y: r.range(4, h - 4), w: r.range(6, 9), h: r.range(4, 6), a: 0 }; const p = corners(q, 0.8); if (p.some(([x, y]) => x < 0 || y < 0 || x > w || y > h) || (town && (inPoly([q.x, q.y], wall) || p.some((v) => inPoly(v, wall) || nearPoly(v, wall) < 1.5))) || boxes.some((e) => !apart(p, e.c)) || streets.some((s) => s.pts.some((v) => inPoly(v, p) || nearPoly(v, p) < 0.8)) || (withRiver && river.some((v) => inPoly(v, p) || nearPoly(v, p) < 2))) continue; n++; boxes.push({ q, c: corners(q) }); b.paint(T.acker, (x, y) => Math.abs(x - q.x) < q.w / 2 && Math.abs(y - q.y) < q.h / 2); for (let x = q.x - q.w / 2 + 1; x < q.x + q.w / 2; x += 2) { b.stamp('zaun', x, q.y - q.h / 2 - 0.2); b.stamp('zaun', x, q.y + q.h / 2 + 0.2); } if (r.chance(0.5)) b.stamp('heu', q.x + 1, q.y, { r: 12 }); if (n === 1 && !town) b.stamp('muehle', q.x - q.w / 2 + 1.2, q.y - q.h / 2 - 1.2, { s: 0.9 }); }
  plant(b, r, w, h, seed, (x, y, rad) => (withRiver && nearPoly([x, y], river, true) < 2.2 + rad * 0.4) || streets.some((s) => nearPoly([x, y], s.pts, true) < s.w / 2 + rad * 0.8) || boxes.some((e) => inPoly([x, y], corners(e.q, rad * 0.9))) || Math.hypot(x - c[0], y - c[1]) < 5.4 || (town && nearPoly([x, y], wall) < 1.6), town ? (x, y) => inPoly([x, y], wall) : () => false);
  const name = townName(r); d.gen = { type: 'ort', seed, opts: o as any };
  return { doc: d, spawns: [], name };
}
function cross(a: Pt, b: Pt, c: Pt, d: Pt): number | null { const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-9) return null; const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null; }
function plant(b: Build, r: Rng, w: number, h: number, seed: number, blocked: (x: number, y: number, rad: number) => boolean, sparse: (x: number, y: number) => boolean) {
  const used: number[][] = [];
  for (let k = 0; k < w * h * 0.7; k++) { const x = r.range(0, w), y = r.range(0, h), dense = fbm(x * 0.12, y * 0.12, seed + 31), tree = !sparse(x, y) && dense > 0.5, s = r.range(0.7, 1.15), rad = (tree ? 1.05 : 0.5) * s; if (!tree && r.chance(0.72)) continue; if (blocked(x, y, rad) || used.some((u) => Math.hypot(u[0] - x, u[1] - y) < (u[2] + rad) * 0.85)) continue; used.push([x, y, rad]); b.stamp(tree ? r.pick(['baum', 'baum', 'nadelbaum']) : r.pick(['busch', 'blumen', 'busch', 'baum']), x, y, { r: r.int(0, 359), s: tree ? s : s * 0.7 }); }
}
