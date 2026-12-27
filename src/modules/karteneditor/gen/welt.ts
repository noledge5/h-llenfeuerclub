import type { Pt } from '@/core/types';
import { dist } from '../geo';
import { T } from '../model';
import { fbm, makeRng } from '../rng';
import { astar } from './dungeon';
import { Build, landName, placeAdj, spline, townName, type GenResult } from './common';

export interface WeltOpts { art?: 'insel' | 'kontinent' | 'region'; hex?: boolean }
/** Height and moisture from noise, rivers run downhill, towns stand where water is near, roads avoid mountains. */
export function welt(seed: number, o: WeltOpts = {}): GenResult {
  const r = makeRng(seed), art = o.art ?? 'insel', w = 56, h = 38, b = new Build('welt', w, h, r), d = b.doc, res = d.res, W = w * res, H = h * res, N = W * H, height = new Float32Array(N), wet = new Float32Array(N), f = art === 'region' ? 0.055 : 0.085;
  const side = r() * 6.283;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / res, y = (j + 0.5) / res, nx = (x / w - 0.5) * 2, ny = (y / h - 0.5) * 2, n = fbm(x * f + 7, y * f + 3, seed, 5), ridge = 1 - Math.abs(fbm(x * f * 0.9 + 40, y * f * 0.9, seed + 77, 4) - 0.5) * 5;
    const fall = art === 'insel' ? 1.12 * Math.pow(Math.max(Math.abs(nx) ** 2.4 + Math.abs(ny) ** 2.4, 0), 0.9) : art === 'kontinent' ? Math.max(0, (nx * Math.cos(side) + ny * Math.sin(side)) * 0.62 + 0.12) + Math.max(0, Math.max(Math.abs(nx), Math.abs(ny)) - 0.84) * 0.5 : Math.max(0, (nx * Math.cos(side) + ny * Math.sin(side)) * 0.6 - 0.26);
    height[j * W + i] = n + 0.24 + Math.max(0, ridge) * 0.14 - fall * 0.72; wet[j * W + i] = fbm(x * 0.1 + 90, y * 0.1 + 20, seed + 5, 4);
  }
  const SEA = 0.47, at = (x: number, y: number) => Math.max(0, Math.min(H - 1, Math.floor(y * res))) * W + Math.max(0, Math.min(W - 1, Math.floor(x * res))), hAt = (x: number, y: number) => height[at(x, y)];
  const landCells: number[] = []; for (let i = 0; i < N; i++) if (height[i] > SEA) landCells.push(height[i]); landCells.sort((x, y) => x - y); const q = (p: number) => landCells[Math.floor(landCells.length * p)] ?? 1, HILL = q(0.7), MOUNT = q(0.84);
  for (let i = 0; i < N; i++) { const y = Math.floor(i / W) / H; if (height[i] <= SEA) { d.terrain[i] = 0; continue; } d.terrain[i] = height[i] > MOUNT ? T.bergland : y < 0.13 + wet[i] * 0.12 ? T.eis : wet[i] > 0.545 ? T.forst : wet[i] > 0.515 && height[i] < SEA + 0.05 ? T.moor : wet[i] < 0.41 && y > 0.45 ? T.wueste : T.land; }
  // rivers: the water is followed backwards from the sea and the rim of the map, so every place has one way down without loops
  const down = new Int32Array(N).fill(-1), level = new Float64Array(N).fill(Infinity), heap: [number, number][] = [];
  const push = (v: number, c: number) => { let n = heap.push([v, c]) - 1; while (n) { const u = (n - 1) >> 1; if (heap[u][0] <= heap[n][0]) break; [heap[u], heap[n]] = [heap[n], heap[u]]; n = u; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let n = 0; ; ) { let k = 2 * n + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[n][0] <= heap[k][0]) break; [heap[k], heap[n]] = [heap[n], heap[k]]; n = k; } } return top; };
  for (let c = 0; c < N; c++) { const x = c % W, y = (c / W) | 0, rim = !x || !y || x === W - 1 || y === H - 1; if (height[c] <= SEA || rim) { level[c] = height[c]; push(height[c], c); } }
  while (heap.length) { const [v, c] = pop(); if (v > level[c]) continue; const x = c % W, y = (c / W) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const X = x + di, Y = y + dj, e = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || level[e] !== Infinity) continue; level[e] = Math.max(v, height[e]) + Math.hypot(di, dj) * (0.001 + 0.002 * fbm(X * 0.35, Y * 0.35, seed + 77)); down[e] = c; push(level[e], e); } }
  const rivers: Pt[][] = [], taken = new Uint8Array(N);
  for (let k = 0; k < 400 && rivers.length < (art === 'region' ? 5 : 7); k++) {
    const i0 = r.int(6, W - 7), j0 = r.int(6, H - 7); if (height[j0 * W + i0] < HILL || rivers.some((l) => dist(l[0], [(i0 + 0.5) / res, (j0 + 0.5) / res]) < 6)) continue;
    const pts: Pt[] = []; for (let c = j0 * W + i0; c >= 0; c = down[c]) { pts.push([((c % W) + 0.5) / res, (((c / W) | 0) + 0.5) / res]); if (height[c] <= SEA || taken[c]) break; }
    if (pts.length < 12) continue; pts.forEach((p) => { taken[at(p[0], p[1])] = 1; }); const thin = pts.filter((_, n) => n % 3 === 0 || n === pts.length - 1); rivers.push(thin); d.paths.push({ id: b.id('p'), kind: 'fluss', width: 0.16, pts: spline(thin, 3) });
  }
  const land = (x: number, y: number) => x > 0 && y > 0 && x < w && y < h && hAt(x, y) > SEA, coast = (x: number, y: number, R = 1.4) => [[R, 0], [-R, 0], [0, R], [0, -R]].some(([a, c]) => !land(x + a, y + c)), nearRiver = (x: number, y: number) => rivers.some((l) => l.some((p) => dist(p, [x, y]) < 1.1));
  // towns
  const towns: { p: Pt; name: string; big: boolean; port: boolean }[] = [], names = new Set<string>(), want = art === 'insel' ? 8 : 11;
  for (let k = 0; k < 4000 && towns.length < want; k++) { const x = r.range(2.5, w - 2.5), y = r.range(2.5, h - 2.5), v = hAt(x, y); if (!land(x, y) || v > HILL || !land(x + 0.8, y) || !land(x - 0.8, y) || !land(x, y + 0.7) || towns.some((t) => dist(t.p, [x, y]) < 6)) continue; const port = coast(x, y), good = port || nearRiver(x, y); if (!good && k < 2500) continue; let name = townName(r, port); while (names.has(name)) name = townName(r, port); names.add(name); towns.push({ p: [x, y], name, big: towns.length < 3, port }); }
  // roads: tree over the towns
  const inTree = new Set([0]); while (towns.length && inTree.size < towns.length) { let best: [number, number] = [0, -1], m = Infinity; for (const i of inTree) for (let j = 0; j < towns.length; j++) if (!inTree.has(j) && dist(towns[i].p, towns[j].p) < m) { m = dist(towns[i].p, towns[j].p); best = [i, j]; } inTree.add(best[1]); const [a, z] = best.map((i) => towns[i].p.map(Math.floor) as Pt), way = astar(a, z, w, h, (x, y) => { const v = hAt(x + 0.5, y + 0.5); return v <= SEA ? 60 : v > MOUNT ? 9 : v > HILL ? 3 : 1; }); if (!way || way.some(([x, y]) => hAt(x + 0.5, y + 0.5) <= SEA && way.length > 4 && !coast(x + 0.5, y + 0.5, 1))) continue; const pts: Pt[] = [towns[best[0]].p, ...way.slice(1, -1).filter((_, i) => i % 2 === 1).map(([x, y]) => [x + 0.5 + r.range(-0.2, 0.2), y + 0.5 + r.range(-0.2, 0.2)] as Pt), towns[best[1]].p]; d.paths.push({ id: b.id('p'), kind: towns[best[0]].big && towns[best[1]].big ? 'strasse' : 'weg', width: 0.1, pts: spline(pts, 3) }); }
  const roads = d.paths.filter((p) => p.kind !== 'fluss');
  // symbols keep clear of towns, names and roads
  const used: number[][] = towns.map((t) => [t.p[0], t.p[1] + 0.3, 1.5]), clear = (x: number, y: number, rad: number) => land(x, y) && land(x + rad * 0.6, y) && land(x - rad * 0.6, y) && x > 1.4 && y > 1.6 && x < w - 1.4 && y < h - 1.2 && used.every((u) => Math.abs(u[0] - x) > (u[2] + rad) * 0.62 || Math.abs(u[1] - y) > (u[2] + rad) * 0.42) && roads.every((l) => l.pts.every((p) => Math.abs(p[0] - x) > rad * 0.7 || Math.abs(p[1] - y) > rad * 0.45)), put = (t: string, x: number, y: number, rad: number, s = 1) => { if (!clear(x, y, rad)) return false; used.push([x, y, rad]); b.stamp(t, x, y, { s, f: r.chance(0.5) }); return true; };
  if (r.chance(0.8)) for (let k = 0; k < 300; k++) { const x = r.range(4, w - 4), y = r.range(4, h - 4); if (hAt(x, y) > q(0.95) && put('vulkan', x, y, 1.3)) break; }
  for (let k = 0; k < 5000; k++) { const x = r.range(1.5, w - 1.5), y = r.range(1.5, h - 1.5), v = hAt(x, y); if (v > q(0.93)) put('berg', x, y, 1.05, r.range(0.85, 1.12)); else if (v > MOUNT) put('gebirge', x, y, 0.85, r.range(0.8, 1.1)); }
  for (let k = 0; k < 900; k++) { const x = r.range(1.5, w - 1.5), y = r.range(1.5, h - 1.5), v = hAt(x, y); if (v > HILL && v <= MOUNT) put('huegel', x, y, 0.95, r.range(0.7, 1)); }
  for (let k = 0; k < 5000; k++) { const x = r.range(1.5, w - 1.5), y = r.range(1.5, h - 1.5), t = d.terrain[at(x, y)]; if (t === T.forst || (t === T.eis && r.chance(0.12))) put(t === T.eis || y < h * 0.34 ? 'tannen' : 'wald', x, y, 0.78, r.range(0.72, 0.95)); else if (t === T.wueste && r.chance(0.02)) put('palmen', x, y, 1.4, 0.8); }
  for (const [t, m] of [['burg', 2], ['ruine', 3], ['weltturm', 1], ['hoehle', 2]] as const) for (let k = 0, n = 0; k < 500 && n < m; k++) { const x = r.range(3, w - 3), y = r.range(3, h - 3); if (hAt(x, y) < MOUNT && put(t, x, y, 1.6, 0.95)) n++; }
  for (const t of towns) { b.stamp(t.big ? 'stadt' : 'weltdorf', t.p[0], t.p[1], { s: t.big ? 1.05 : 0.95 }); b.label(t.name, t.p[0], t.p[1] + (t.big ? 1.15 : 0.92), t.big ? 0.95 : 0.72); }
  // the great names
  const name = landName(r), biggest = (test: (x: number, y: number) => boolean, rx: number, ry: number): Pt | null => { let best: Pt | null = null, m = 0; for (let y = ry + 1.5; y < h - ry - 1.5; y += 1) for (let x = rx + 1.5; x < w - rx - 1.5; x += 1) { let n = 0; for (let a = -rx; a <= rx; a += 1) for (let c = -ry; c <= ry; c += 0.7) if (test(x + a, y + c)) n++; for (const l of d.labels) if (Math.abs(l.x - x) < rx + l.text.length * l.size * 0.22 && Math.abs(l.y - y) < ry + l.size) n = 0; if (n > m) { m = n; best = [x, y]; } } return best; };
  const sea = (x: number, y: number) => !land(x, y), full = (rx: number, ry: number) => (2 * rx + 1) * Math.floor((2 * ry) / 0.7 + 1) * 0.9;
  const spot = (test: (x: number, y: number) => boolean, rx: number, ry: number) => { const p = biggest(test, rx, ry); if (!p) return null; let n = 0; for (let a = -rx; a <= rx; a += 1) for (let c = -ry; c <= ry; c += 0.7) if (test(p[0] + a, p[1] + c)) n++; return n >= full(rx, ry) * 0.92 ? p : null; };
  const rose = spot(sea, 2.5, 2.5); if (rose) { b.stamp('kompass', rose[0], rose[1]); d.labels.push({ id: 'x', x: rose[0], y: rose[1], text: 'xxxxxxxxxx', size: 2.2 }); }
  const s1 = spot(sea, 4, 1); if (s1) b.label(`${placeAdj(r)} See`, s1[0], s1[1], 1.15, { tone: 'hell', r: r.int(-8, 8) });
  const mon = spot(sea, 1.6, 1); if (mon) { b.stamp('ungeheuer', mon[0], mon[1]); d.labels.push({ id: 'x', x: mon[0], y: mon[1], text: 'xxxxxxxx', size: 1.5 }); } const ship = spot(sea, 1.2, 1); if (ship) b.stamp('schiff', ship[0], ship[1]);
  d.labels = d.labels.filter((l) => l.id !== 'x');
  const m = spot((x, y) => land(x, y) && hAt(x, y) > HILL, 2.5, 0.8); if (m) b.label(`${r.pick(['Drachen', 'Nebel', 'Eisen', 'Raben'])}zinnen`, m[0], m[1] + 0.4, 1.05, { tone: 'rot', r: r.int(-10, 10) });
  const big = spot(land, 5, 1); if (big) b.label(name, big[0], big[1], 2.1);
  towns.forEach((t) => b.mark('pin', t.p[0], t.p[1], t.name));
  d.gen = { type: 'welt', seed, opts: o as any };
  return { doc: d, spawns: [], name: art === 'insel' ? `Die Insel ${name}` : art === 'region' ? `Das Land ${name}` : `Reich ${name}` };
}
