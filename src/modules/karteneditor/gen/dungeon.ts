import type { Pt } from '@/core/types';
import { rectPts } from '../geo';
import { T } from '../model';
import { fbm, makeRng, type Rng } from '../rng';
import { Build, gridWalls, TRAPS, type GenResult } from './common';

export interface DungeonOpts { groesse?: 'klein' | 'mittel' | 'gross'; stil?: 'verlies' | 'gruft' | 'tempel'; gefahr?: boolean; wasser?: boolean }
interface R { x: number; y: number; w: number; h: number; purpose: string; doors: Pt[]; depth: number }
const SIZES = { klein: [28, 20, 6], mittel: [40, 28, 11], gross: [56, 40, 20] } as const;
const POOL: Record<string, string[]> = {
  verlies: ['Wachstube', 'Schlafsaal', 'Küche', 'Speisesaal', 'Lager', 'Kerker', 'Waffenkammer', 'Folterkammer', 'Bibliothek', 'Brunnenraum', 'Alchemistenlabor', 'Säulenhalle'],
  gruft: ['Grabkammer', 'Ahnenhalle', 'Schrein', 'Beinhaus', 'Säulenhalle', 'Einbalsamierung', 'Grabkammer', 'Ritualraum', 'Brunnenraum', 'Lager'],
  tempel: ['Schrein', 'Bibliothek', 'Säulenhalle', 'Ritualraum', 'Schlafsaal', 'Speisesaal', 'Brunnenraum', 'Alchemistenlabor', 'Lager', 'Ahnenhalle'],
};
const TITLES = { verlies: ['Das vergessene Verlies', 'Kerker unter dem Turm', 'Die tiefe Festung', 'Rattenloch der Schmuggler'], gruft: ['Gruft der stummen Könige', 'Die Knochengruft', 'Hallen der Asche', 'Das versunkene Grab'], tempel: ['Tempel der schwarzen Sonne', 'Das Heiligtum im Fels', 'Schrein der tausend Augen', 'Der ertrunkene Tempel'] };

export function dungeon(seed: number, o: DungeonOpts = {}): GenResult {
  const r = makeRng(seed), [w, h, want] = SIZES[o.groesse ?? 'mittel'], style = o.stil ?? 'verlies', b = new Build('dungeon', w, h, r);
  const cells = new Int16Array(w * h), at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : cells[y * w + x]);
  // rooms with a gap of at least two cells of rock
  const rooms: R[] = [];
  for (let k = 0; k < 2400 && rooms.length < want; k++) {
    if (k % 600 === 599 && rooms.length < 4) rooms.length = 0;
    const big = rooms.length < 2 && k % 600 < (w < 30 ? 1 : 60), late = k % 600 > 180 ? 2 : 0, rw = big ? r.int(8, 11) : r.int(4, 8 - late), rh = big ? r.int(6, 8) : r.int(4, 6 - (late >> 1)), x = r.int(2, w - rw - 2), y = r.int(2, h - rh - 2);
    if (rooms.some((q) => x < q.x + q.w + 3 && x + rw + 3 > q.x && y < q.y + q.h + 3 && y + rh + 3 > q.y)) continue;
    rooms.push({ x, y, w: rw, h: rh, purpose: '', doors: [], depth: 0 });
  }
  rooms.forEach((q, i) => { for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) cells[y * w + x] = i + 1; });
  // shortest tree plus some loops
  const mid = (q: R): Pt => [q.x + q.w / 2, q.y + q.h / 2], d = (i: number, j: number) => Math.hypot(mid(rooms[i])[0] - mid(rooms[j])[0], mid(rooms[i])[1] - mid(rooms[j])[1]);
  const inTree = new Set([0]), edges: [number, number, boolean][] = [];
  while (inTree.size < rooms.length) { let best: [number, number] = [0, 0], m = Infinity; for (const i of inTree) for (let j = 0; j < rooms.length; j++) if (!inTree.has(j) && d(i, j) < m) { m = d(i, j); best = [i, j]; } inTree.add(best[1]); edges.push([best[0], best[1], false]); }
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) if (!edges.some(([p, q]) => (p === i && q === j) || (p === j && q === i)) && d(i, j) < 15 && r.chance(0.22)) edges.push([i, j, true]);
  // corridors: A* around the rooms, existing corridors are cheap
  const HALL = 1000, doors = new Map<string, any>();
  const exits = (q: R): { out: Pt; key: string; at: Pt }[] => { const l: { out: Pt; key: string; at: Pt }[] = []; for (let x = q.x + 1; x < q.x + q.w - 1; x++) l.push({ out: [x, q.y - 1], key: `h${x},${q.y}`, at: [x + 0.5, q.y] }, { out: [x, q.y + q.h], key: `h${x},${q.y + q.h}`, at: [x + 0.5, q.y + q.h] }); for (let y = q.y + 1; y < q.y + q.h - 1; y++) l.push({ out: [q.x - 1, y], key: `v${q.x},${y}`, at: [q.x, y + 0.5] }, { out: [q.x + q.w, y], key: `v${q.x + q.w},${y}`, at: [q.x + q.w, y + 0.5] }); return l; };
  for (const [i, j, extra] of edges) {
    const A = rooms[i], B = rooms[j], ma = mid(A), mb = mid(B);
    const side = (q: R, to: Pt) => exits(q).filter((e) => e.out[0] > 0 && e.out[1] > 0 && e.out[0] < w - 1 && e.out[1] < h - 1).sort((p, s) => Math.hypot(p.out[0] - to[0], p.out[1] - to[1]) + (doors.has(p.key) ? -3 : 0) - Math.hypot(s.out[0] - to[0], s.out[1] - to[1]) - (doors.has(s.key) ? -3 : 0))[Math.min(1, r.int(0, 2))];
    const from = side(A, mb), to = side(B, ma), path = astar(from.out, to.out, w, h, (x, y) => { const c = at(x, y); if (c > 0 && c < HALL) return Infinity; if (c === HALL) return 0.6; let near = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(x + dx, y + dy); if (n > 0 && n < HALL) near = 2.5; } return 1 + near + (x < 1 || y < 1 || x > w - 2 || y > h - 2 ? 8 : 0); });
    if (!path) continue;
    for (const [x, y] of path) cells[y * w + x] = HALL;
    const kind = extra && r.chance(0.55) ? 'geheimtuer' : r.chance(0.2) ? 'offen' : 'tuer';
    for (const [e, q, k] of [[from, A, kind], [to, B, kind === 'geheimtuer' ? 'offen' : r.chance(0.35) ? 'offen' : 'tuer']] as const) { if (!doors.has(e.key)) { doors.set(e.key, k); q.doors.push(e.at); } }
  }
  // entrance at the rim, boss as far away as possible
  const links = rooms.map(() => [] as number[]); edges.forEach(([i, j]) => { links[i].push(j); links[j].push(i); });
  const start = rooms.map((q, i) => ({ i, v: Math.min(q.x, q.y, w - q.x - q.w, h - q.y - q.h) + (q.w * q.h) / 40 })).sort((p, q) => p.v - q.v)[0]?.i ?? 0;
  const depth = rooms.map(() => -1); depth[start] = 0; const todo = [start]; while (todo.length) { const i = todo.shift()!; for (const j of links[i]) if (depth[j] < 0) { depth[j] = depth[i] + 1; todo.push(j); } }
  const far = Math.max(...depth), boss = rooms.map((q, i) => ({ i, v: depth[i] * 12 + q.w * q.h * 0.6 })).filter((q) => q.i !== start).sort((p, q) => q.v - p.v)[0]?.i ?? start;
  const leaf = rooms.findIndex((_, i) => i !== start && i !== boss && links[i].length === 1);
  let bag = r.shuffle(POOL[style]);
  rooms.forEach((q, i) => { q.depth = depth[i]; q.purpose = i === start ? 'Eingang' : i === boss ? (style === 'gruft' ? 'Gruft des Herrschers' : style === 'tempel' ? 'Allerheiligstes' : 'Thronsaal') : i === leaf ? 'Schatzkammer' : bag.shift() ?? (bag = r.shuffle(POOL[style])).shift()!; });
  // geometry
  const floor = { verlies: T.platten, gruft: T.platten, tempel: T.marmor }[style];
  rooms.forEach((q, i) => b.doc.rooms.push({ id: b.id('r'), pts: rectPts(q.x, q.y, q.w, q.h), floor: ['Schlafsaal', 'Speisesaal', 'Bibliothek', 'Küche'].includes(q.purpose) ? T.dielen : i === boss ? T.marmor : floor, name: q.purpose, purpose: q.purpose }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === HALL) { let n = 1; while (at(x + n, y) === HALL) n++; b.doc.rooms.push({ id: b.id('g'), pts: rectPts(x, y, n, 1), floor: T.platten, purpose: 'gang' }); x += n; }
  gridWalls(b, at, w, h, doors);
  if (o.wasser !== false) for (const q of rooms) if (q.purpose === 'Brunnenraum') { const [cx, cy] = mid(q); b.paint(T.wasser, (x, y) => ((x - cx) / (q.w / 2 - 1.1)) ** 2 + ((y - cy) / (q.h / 2 - 1.1)) ** 2 < 0.85 + fbm(x, y, seed) * 0.4 && x > q.x + 0.8 && x < q.x + q.w - 0.8 && y > q.y + 0.8 && y < q.y + q.h - 0.8); }
  rooms.forEach((q, i) => { furnish(b, r, q, i === boss, style); b.mark('pin', q.x + 0.5, q.y + 0.5, `${i + 1}. ${q.purpose}`, { hidden: true, text: `Raum ${i + 1}, ${q.w * 1.5} × ${q.h * 1.5} m, ${q.doors.length} Zugänge.` }); });
  // torches in corridors
  for (let y = 1; y < h; y++) for (let x = 1; x < w; x++) if (at(x, y) === HALL && !at(x, y - 1) && (x * 7 + y * 13) % 11 === 0 && !b.doc.lights.some((l) => Math.hypot(l.x - x, l.y - y) < 6)) torch(b, x + 0.5, y + 0.22);
  if (o.gefahr !== false) {
    rooms.forEach((q, i) => {
      if (i === start) return;
      const [cx, cy] = mid(q);
      if (i === boss) { b.spawn(cx, cy + 0.6, 'boss', q.purpose); for (let k = 0; k < 2; k++) b.spawn(cx + (k ? 2.5 : -2.5), cy + 1.6, 'wache', q.purpose); b.mark('truhe', q.x + q.w - 0.9, q.y + 0.9, 'Schatztruhe', { state: 'zu', text: 'Verschlossen, SG 15.' }); }
      else if (q.purpose === 'Schatzkammer') { b.mark('truhe', cx, cy, 'Eisenbeschlagene Truhe', { state: 'zu', text: 'Verschlossen, SG 13.' }); const t = r.pick(TRAPS); b.mark('falle', q.doors[0]?.[0] ?? cx, (q.doors[0]?.[1] ?? cy) + 0.01, t[0], { hidden: true, text: t[1] }); }
      else if (r.chance(0.62)) { const n = r.int(1, 4), role = n > 2 ? 'schwarm' : 'wache'; for (let k = 0; k < n; k++) b.spawn(Math.min(q.x + q.w - 0.5, Math.max(q.x + 0.5, Math.floor(cx + r.range(-q.w / 3, q.w / 3)) + 0.5)), Math.min(q.y + q.h - 0.5, Math.max(q.y + 0.5, Math.floor(cy + r.range(-q.h / 3, q.h / 3)) + 0.5)), role, q.purpose); }
      if (['Lager', 'Waffenkammer', 'Schlafsaal'].includes(q.purpose) && r.chance(0.6)) b.mark('truhe', q.x + 0.8, q.y + q.h - 0.8, 'Truhe', { state: 'zu' });
    });
    const halls: Pt[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === HALL) halls.push([x + 0.5, y + 0.5]);
    for (const p of r.shuffle(halls).slice(0, Math.max(2, Math.round(rooms.length / 4)))) { const t = r.pick(TRAPS); b.mark('falle', p[0], p[1], t[0], { hidden: true, text: t[1] }); }
  }
  b.doc.gen = { type: 'dungeon', seed, opts: o as any };
  void far;
  return { doc: b.doc, spawns: b.spawns, name: r.pick(TITLES[style]) };
}

function torch(b: Build, x: number, y: number, rot = 0) { b.stamp('fackel', x, y, { r: rot }); b.light(x, y); }

/** Furniture by purpose. Stamps along walls look into the room, doors stay free. */
function furnish(b: Build, r: Rng, q: R, boss: boolean, style: string) {
  const free = (x: number, y: number, m = 1.1) => q.doors.every((d) => Math.hypot(d[0] - x, d[1] - y) > m + 0.4);
  const { x: X, y: Y, w: W, h: H } = q, cx = X + W / 2, cy = Y + H / 2;
  const used: [number, number, number][] = [];
  const put = (t: string, x: number, y: number, rot = 0, s = 1, rad = 0.7) => { if (!free(x, y, rad) || used.some((u) => Math.hypot(u[0] - x, u[1] - y) < u[2] + rad - 0.15)) return false; used.push([x, y, rad]); b.stamp(t, x, y, { r: rot, s }); return true; };
  const north = (t: string, step: number, off = 0.42, rad = 0.7, s = 1) => { for (let x = X + step / 2 + 0.25; x < X + W - step / 2 + 0.1; x += step) put(t, x, Y + off, 0, s, rad); };
  const south = (t: string, step: number, off = 0.42, rad = 0.7, s = 1) => { for (let x = X + step / 2 + 0.25; x < X + W - step / 2 + 0.1; x += step) put(t, x, Y + H - off, 180, s, rad); };
  const west = (t: string, step: number, off = 0.42, rad = 0.7) => { for (let y = Y + step / 2 + 0.3; y < Y + H - step / 2 + 0.1; y += step) put(t, X + off, y, 270, 1, rad); };
  const corners = (list: string[]) => { for (const [x, y] of r.shuffle([[X + 0.65, Y + 0.65], [X + W - 0.65, Y + 0.65], [X + 0.65, Y + H - 0.65], [X + W - 0.65, Y + H - 0.65]] as Pt[])) if (r.chance(0.7)) put(r.pick(list), x, y, r.int(0, 359), r.range(0.85, 1.1), 0.55); };
  const pillars = () => { if (W < 7 || H < 5) return; for (let x = X + 1.5; x < X + W - 1; x += Math.max(2, (W - 3) / Math.floor((W - 3) / 2))) for (const y of [Y + 1.5, Y + H - 1.5]) if (free(x, y, 0.9) && used.every((u) => Math.hypot(u[0] - x, u[1] - y) > u[2] + 0.35)) { used.push([x, y, 0.5]); b.stamp('saeule', x, y); } };
  // torches first, so that nothing hides them
  for (const [x, y, rot] of [[X + 0.22, cy, 270], [X + W - 0.22, cy, 90], [cx, Y + 0.22, 0]] as [number, number, number][]) if (free(x, y, 0.3) && (W * H > 30 || rot === 0) && (rot !== 0 || !['Schrein', 'Allerheiligstes', 'Thronsaal', 'Bibliothek', 'Gruft des Herrschers'].includes(q.purpose) )) { torch(b, x, y, rot); used.push([x, y, 0.3]); }
  if (boss) {
    b.stamp('teppich', cx, cy + 0.6, { r: 90, s: Math.min(1.5, (H - 2) / 3) });
    if (style === 'verlies') { put('thron', cx, Y + 1.05, 0, 1.25, 0.9); } else if (style === 'gruft') { put('sarkophag', cx, cy - 0.4, 0, 1.4, 1); } else { b.stamp('runenkreis', cx, cy, { s: 1.15 }); put('altar', cx, Y + 1.1, 0, 1.1, 0.9); }
    for (const x of [cx - 1.9, cx + 1.9]) if (put('feuerschale', x, Y + 1.1, 0, 1, 0.5)) b.light(x, Y + 1.1, { bright: 5, dim: 10, color: '#ff9a4d' });
    pillars(); put('statue', X + 0.9, Y + H - 0.9, 0, 1, 0.6); put('statue', X + W - 0.9, Y + H - 0.9, 0, 1, 0.6); return;
  }
  switch (q.purpose) {
    case 'Eingang': b.stamp('treppe', X + 1, cy, { r: 270 }); used.push([X + 1, cy, 1]); corners(['kiste', 'fass', 'geroell']); break;
    case 'Wachstube': put('tisch', cx, cy, 0, 1, 1); for (const s of [-1, 1]) { put('stuhl', cx - 0.5, cy + s * 0.85, s > 0 ? 180 : 0, 1, 0.1); put('stuhl', cx + 0.5, cy + s * 0.85, s > 0 ? 180 : 0, 1, 0.1); } north('waffenstaender', 2.2); corners(['fass', 'kiste']); break;
    case 'Schlafsaal': north('bett', 1.7, 1.05, 0.75); if (H > 4) south('bett', 1.7, 1.05, 0.75); corners(['truhe', 'kerzen']); break;
    case 'Küche': put('herd', cx, Y + 0.55, 0, 1, 0.9) && b.light(cx, Y + 0.6, { bright: 3, dim: 6 }); put('tisch', cx, cy + 0.4, 0, 1, 0.9); west('regal', 2.2); corners(['fass', 'sack', 'kiste', 'fass']); break;
    case 'Speisesaal': for (let k = 0; k < Math.floor((H - 2) / 2.4); k++) { const y = Y + 1.8 + k * 2.4; put('tafel', cx, y, 0, Math.min(1.2, (W - 2) / 3.6), 1); } corners(['fass', 'kerzen']); break;
    case 'Lager': for (let k = 0; k < W * H * 0.4; k++) put(r.pick(['kiste', 'fass', 'fass', 'sack', 'kiste']), X + r.range(0.6, W - 0.6), Y + (r.chance(0.7) ? r.pick([0.6, 1.4, H - 0.6]) : r.range(0.6, H - 0.6)), r.int(-20, 20), r.range(0.85, 1.05), 0.5); break;
    case 'Kerker': north('kaefig', 1.6, 0.8, 0.7); corners(['knochen', 'geroell', 'netz']); put('ketten', cx, Y + H - 0.4, 180, 1, 0.5); break;
    case 'Waffenkammer': north('waffenstaender', 1.9); south('ruestung', 1.5, 0.6, 0.5); put('amboss', cx, cy, 0, 1, 0.6); break;
    case 'Folterkammer': put('kaefig', X + 0.9, Y + 0.9); put('streckbank', cx, cy, 0, 1, 1); if (put('feuerschale', X + W - 1, Y + 1, 0, 0.9, 0.5)) b.light(X + W - 1, Y + 1, { bright: 3, dim: 6, color: '#ff7a3c' }); corners(['knochen', 'ketten', 'blut']); break;
    case 'Bibliothek': north('buecherregal', 2.05, 0.38, 0.9); for (let y = Y + 2; y < Y + H - 1.6; y += 1.8) put('buecherregal', X + W - 1.6, y, 0, 1, 0.8); put('schreibtisch', X + 1.7, cy + 0.6, 0, 1, 0.8); corners(['kerzen', 'schriftrollen']); break;
    case 'Brunnenraum': corners(['pilze', 'geroell', 'statue', 'saeule']); break;
    case 'Alchemistenlabor': put('kessel', cx, cy, 0, 1.1, 0.7) && b.light(cx, cy, { bright: 2, dim: 5, color: '#7be08a', flicker: 'magie' }); north('labortisch', 2.1, 0.5, 0.9); west('regal', 2.2); corners(['schriftrollen', 'kristall', 'fass']); break;
    case 'Säulenhalle': pillars(); put('statue', cx, cy, 0, 1.4, 0.9); corners(['geroell', 'netz']); break;
    case 'Grabkammer': for (let x = X + 1.1; x < X + W - 0.6; x += 1.9) { put('sarkophag', x, Y + 1.2, 0, 1, 0.8); if (H > 5) put('sarkophag', x, Y + H - 1.2, 180, 1, 0.8); } corners(['netz', 'knochen']); break;
    case 'Ahnenhalle': for (let x = X + 1; x < X + W - 0.5; x += 2) { put('statue', x, Y + 0.7, 0, 1, 0.6); put('statue', x, Y + H - 0.7, 180, 1, 0.6); } b.stamp('teppich', cx, cy, { s: Math.min(1.2, (W - 2) / 3) }); break;
    case 'Schrein': put('altar', cx, Y + 1, 0, 1, 0.9); b.stamp('teppich', cx, cy + 0.8, { r: 90, s: 0.75 }); for (const x of [cx - 1.6, cx + 1.6]) if (put('kerzen', x, Y + 1, 0, 1, 0.4)) b.light(x, Y + 1, { bright: 2, dim: 4 }); for (let y = Y + 2.7; y < Y + H - 0.6; y += 0.95) for (const x of [cx - 1.7, cx + 1.7]) if (W > 5) put('bank', x, y, 0, 0.8, 0.3); break;
    case 'Beinhaus': for (let k = 0; k < 9; k++) put(r.pick(['knochen', 'schaedel', 'knochen']), X + r.range(0.7, W - 0.7), Y + r.range(0.7, H - 0.7), r.int(0, 359), 1, 0.5); corners(['netz']); break;
    case 'Einbalsamierung': put('streckbank', cx, cy, 0, 1, 1); north('labortisch', 2.1, 0.5, 0.9); corners(['kerzen', 'fass', 'schaedel']); break;
    case 'Ritualraum': b.stamp('runenkreis', cx, cy, { s: Math.min(1.2, (Math.min(W, H) - 1.2) / 3) }); used.push([cx, cy, 1.4]); b.light(cx, cy, { bright: 2, dim: 6, color: '#a98bff', flicker: 'magie' }); corners(['kerzen', 'schaedel', 'kristall']); break;
    case 'Schatzkammer': put('goldhaufen', cx + 1, cy + 0.6, 0, 1, 0.6); corners(['goldhaufen', 'truhe', 'statue', 'kiste']); break;
  }
}

export function astar(a: Pt, z: Pt, w: number, h: number, cost: (x: number, y: number) => number): Pt[] | null {
  const n = w * h, g = new Float64Array(n * 4).fill(Infinity), from = new Int32Array(n * 4).fill(-1), D = [[1, 0], [-1, 0], [0, 1], [0, -1]], open: [number, number][] = [];
  const push = (f: number, s: number) => { let i = open.push([f, s]) - 1; while (i) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
  const pop = () => { const top = open[0], last = open.pop()!; if (open.length) { open[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[i][0] <= open[c][0]) break; [open[c], open[i]] = [open[i], open[c]]; i = c; } } return top; };
  for (let k = 0; k < 4; k++) { g[(a[1] * w + a[0]) * 4 + k] = 0; push(0, (a[1] * w + a[0]) * 4 + k); }
  while (open.length) {
    const [, s] = pop(), c = s >> 2, x = c % w, y = (c / w) | 0;
    if (x === z[0] && y === z[1]) { const out: Pt[] = []; for (let k = s; k >= 0; k = from[k]) { const q = k >> 2, p: Pt = [q % w, (q / w) | 0]; if (!out.length || out[0][0] !== p[0] || out[0][1] !== p[1]) out.unshift(p); } return out; }
    for (let k = 0; k < 4; k++) { const nx = x + D[k][0], ny = y + D[k][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const v = cost(nx, ny); if (v === Infinity) continue; const t = (ny * w + nx) * 4 + k, ng = g[s] + v + (k === (s & 3) ? 0 : 0.7); if (ng < g[t]) { g[t] = ng; from[t] = s; push(ng + (Math.abs(nx - z[0]) + Math.abs(ny - z[1])) * 0.6, t); } }
  }
  return null;
}
