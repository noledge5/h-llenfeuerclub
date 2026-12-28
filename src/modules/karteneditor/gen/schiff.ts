import type { Pt } from '@/core/types';
import { T, type DocWall } from '../model';
import { fbm, makeRng, type Rng } from '../rng';
import { STAMP } from '../render/stamps';
import { Build, type GenResult } from './common';

/**
 * Ships, airships and wagons deck by deck. Every deck of a craft has the same size and the same stairs, so that a map lies exactly
 * above the next one. Local coordinates: x runs from the stern (0) to the bow (length), y = 0 is the keel, port side is negative.
 */
export interface ShipSpec {
  type: string; seed: number;
  /** one entry per gun: balliste, schleuder, kanone, feuerrohr, drehbasse */ guns?: string[]; refits?: string[]; cargo?: { name: string; tons: number }[];
  /** how full the hold is, how whole hull and sails are: 0 … 1 */ load?: number; hull?: number; sail?: number;
  /** guards, loot and a surprise */ danger?: boolean;
}
type Shape = 'schiff' | 'spitz' | 'galeere' | 'kasten';
/** from, to, one room across or two beside a passage, names */
type Section = [number, number, 'voll', string] | [number, number, 'gang', string, string];
interface Plan { title: string; realm: 'see' | 'luft' | 'land'; L: number; B: number; shape: Shape; masts?: number[]; /** end of the raised quarterdeck, start of the raised forecastle */ aft?: number; fore?: number; helm?: number; hatch?: number; spill?: number; boat?: number; /** stairs between the decks */ stairs?: number[]; below: { title: string; rooms: Section[] }[]; /** rowers on deck */ rows?: [number, number]; guns: string[]; horses?: number }
const many = (n: number, t: string) => Array.from({ length: n }, () => t);
export const PLANS: Record<string, Plan> = {
  ruderboot: { title: 'Ruderboot', realm: 'see', L: 5, B: 3, shape: 'spitz', below: [], rows: [1.6, 3.6], guns: [] },
  kielboot: { title: 'Kielboot', realm: 'see', L: 13, B: 5, shape: 'schiff', masts: [8.5], helm: 1.2, stairs: [4.5], below: [{ title: 'Unterdeck', rooms: [[0, 3, 'voll', 'Kajüte'], [3, 13, 'voll', 'Laderaum']] }], guns: ['balliste'] },
  langschiff: { title: 'Langschiff', realm: 'see', L: 22, B: 5, shape: 'spitz', masts: [11.5], helm: 1.8, below: [], rows: [4, 18], guns: ['balliste'] },
  segler: { title: 'Segelschiff', realm: 'see', L: 24, B: 7, shape: 'schiff', masts: [3.5, 9, 16.5], aft: 6, fore: 20, helm: 5.2, hatch: 14.7, spill: 18, stairs: [11.5, 15.5], guns: many(2, 'balliste'), below: [
    { title: 'Zwischendeck', rooms: [[0, 5, 'voll', 'Kapitänskajüte'], [5, 10, 'gang', 'Steuermannskammer', 'Kartenkammer'], [10, 17, 'voll', 'Mannschaftsdeck'], [17, 20, 'gang', 'Kombüse', 'Krankenlager'], [20, 24, 'voll', 'Segellast']] },
    { title: 'Laderaum', rooms: [[0, 4, 'voll', 'Waffenkammer'], [4, 20, 'voll', 'Laderaum'], [20, 24, 'voll', 'Arrestzelle']] }] },
  galeere: { title: 'Galeere', realm: 'see', L: 32, B: 7, shape: 'galeere', masts: [11.5, 20.5], aft: 7, helm: 5.8, hatch: 16, spill: 26, stairs: [8.5, 23.5], guns: many(3, 'balliste'), below: [
    { title: 'Ruderdeck', rooms: [[0, 6, 'voll', 'Kapitänskajüte'], [6, 27, 'voll', 'Ruderdeck'], [27, 32, 'voll', 'Segellast']] },
    { title: 'Laderaum', rooms: [[0, 5, 'voll', 'Waffenkammer'], [5, 10, 'gang', 'Kombüse', 'Krankenlager'], [10, 21, 'voll', 'Laderaum'], [21, 27, 'voll', 'Mannschaftsdeck'], [27, 32, 'voll', 'Kettenlast']] }] },
  kriegsschiff: { title: 'Kriegsschiff', realm: 'see', L: 30, B: 9, shape: 'schiff', masts: [4, 14.5, 21.5], aft: 7, fore: 25, helm: 5.8, hatch: 18, spill: 23.5, boat: 9.5, stairs: [12, 23.5], guns: many(5, 'balliste'), below: [
    { title: 'Geschützdeck', rooms: [[0, 6, 'voll', 'Kapitänskajüte'], [6, 10, 'gang', 'Steuermannskammer', 'Kartenkammer'], [10, 25, 'voll', 'Geschützdeck'], [25, 30, 'voll', 'Segellast']] },
    { title: 'Unterdeck', rooms: [[0, 5, 'voll', 'Waffenkammer'], [5, 10, 'gang', 'Krankenlager', 'Kombüse'], [10, 17, 'voll', 'Mannschaftsdeck'], [17, 25, 'voll', 'Laderaum'], [25, 30, 'voll', 'Arrestzelle']] }] },
  luftschiff: { title: 'Luftschiff', realm: 'luft', L: 18, B: 5, shape: 'spitz', helm: 3.2, stairs: [11.5], guns: many(2, 'balliste'), below: [{ title: 'Gondel', rooms: [[1, 5, 'voll', 'Kajüte'], [5, 13, 'voll', 'Mannschaftsdeck'], [13, 17, 'voll', 'Laderaum']] }] },
  himmelsgaleone: { title: 'Himmelsgaleone', realm: 'luft', L: 28, B: 9, shape: 'schiff', masts: [4, 14.5, 20.5], aft: 7, fore: 23, helm: 5.8, hatch: 17.5, boat: 9.5, stairs: [12, 21.5], guns: many(4, 'balliste'), below: [
    { title: 'Geschützdeck', rooms: [[0, 6, 'voll', 'Kapitänskajüte'], [6, 10, 'gang', 'Kombüse', 'Krankenlager'], [10, 23, 'voll', 'Geschützdeck'], [23, 28, 'voll', 'Segellast']] },
    { title: 'Kielraum', rooms: [[0, 5, 'voll', 'Waffenkammer'], [5, 14, 'voll', 'Laderaum'], [14, 23, 'voll', 'Schwebekammer'], [23, 28, 'voll', 'Arrestzelle']] }] },
  planwagen: { title: 'Planwagen', realm: 'land', L: 4, B: 3, shape: 'kasten', below: [], guns: [], horses: 2 },
  kutsche: { title: 'Reisekutsche', realm: 'land', L: 4, B: 3, shape: 'kasten', below: [], guns: [], horses: 4 },
  kriegswagen: { title: 'Kriegswagen', realm: 'land', L: 7, B: 3, shape: 'kasten', below: [], guns: many(2, 'balliste'), horses: 4 },
};
const NAMES: Record<Plan['realm'], string[]> = {
  see: ['Die Salzige Tante', 'Möwentrotz', 'Die Letzte Rate', 'Sturmbraut', 'Der Nasse Handschlag', 'Königin von Irgendwo', 'Klabauters Liebling'], luft: ['Wolkenschreck', 'Die Leichte Berta', 'Fallwind', 'Der Aufgeblasene Baron', 'Himmelspforte'], land: ['Der Knarrende Karl', 'Rad und Tat', 'Die Lahme Lotte', 'Achsbruch'],
};
/** What a gun deck can take, so that nobody wonders where the seventh cannon went. */
const GUN: Record<string, { t: string; s: number }> = { balliste: { t: 'balliste', s: 0.86 }, schleuder: { t: 'steinschleuder', s: 0.8 }, kanone: { t: 'kanone', s: 1 }, feuerrohr: { t: 'feuerrohr', s: 0.95 }, drehbasse: { t: 'drehbasse', s: 1 } };

type Box = [number, number, number, number];
const cut = (a: Box, b: Box) => a[0] < b[2] - 0.05 && b[0] < a[2] - 0.05 && a[1] < b[3] - 0.05 && b[1] < a[3] - 0.05;
/** One craft on one map: knows its outline, turns with it and keeps things from standing in each other. */
class Hull {
  used: Box[] = []; r: Rng;
  constructor(public b: Build, public p: Plan, public ox: number, public oy: number, public dir: 1 | -1 = 1) { this.r = b.r; }
  half = (x: number): number => {
    const t = Math.max(0, Math.min(1, x / this.p.L)), R = this.p.B / 2 - 0.08; let k = 1;
    if (this.p.shape === 'spitz') k = Math.max(0, 1 - Math.abs(2 * t - 1) ** 3.2) ** 0.85;
    else if (this.p.shape === 'schiff') k = t < 0.22 ? 0.72 + 0.28 * Math.sin((t / 0.22) * Math.PI / 2) : t > 0.6 ? Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2.5) ** 0.8 : 1;
    else if (this.p.shape === 'galeere') k = t < 0.16 ? 0.66 + 0.34 * Math.sin((t / 0.16) * Math.PI / 2) : t > 0.74 ? Math.max(0, 1 - ((t - 0.74) / 0.26) ** 2) ** 0.75 : 1;
    return R * k;
  };
  at = (x: number, y: number): Pt => [+(this.ox + (this.dir > 0 ? x : this.p.L - x)).toFixed(3), +(this.oy + this.dir * y).toFixed(3)];
  stamp(t: string, x: number, y: number, r = 0, s = 1) { const [X, Y] = this.at(x, y); return this.b.stamp(t, X, Y, { r: (r + (this.dir > 0 ? 0 : 180) + 360) % 360, s }); }
  wall(a: Pt, b: Pt, kind: DocWall['kind'] = 'wand', o: Partial<DocWall> = {}) { this.b.wall(this.at(...a), this.at(...b), kind, o); }
  mark(type: Parameters<Build['mark']>[0], x: number, y: number, name: string, o: Parameters<Build['mark']>[4] = {}) { this.b.mark(type, ...this.at(x, y), name, o); }
  light(x: number, y: number, bright = 3, dim = 7) { this.stamp('laterne', x, y); this.b.light(...this.at(x, y), { bright, dim, color: '#ffc070' }); }
  spawn(x: number, y: number, role: 'wache' | 'boss' | 'schwarm', room: string) { this.b.spawn(...this.at(x, y), role, room); }
  size(t: string, r: number, s: number): Pt { const d = STAMP.get(t)!, q = Math.round(r / 90) % 2; return q ? [(d.h * s) / 2, (d.w * s) / 2] : [(d.w * s) / 2, (d.h * s) / 2]; }
  keep(x: number, y: number, hx: number, hy: number) { this.used.push([x - hx, y - hy, x + hx, y + hy]); }
  fits(b: Box, room?: Box) { const e = Math.max(Math.abs(b[1]), Math.abs(b[3])); return e <= Math.min(this.half(b[0]), this.half(b[2])) - 0.1 && b[0] > 0.1 && b[2] < this.p.L - 0.1 && (!room || (b[0] >= room[0] + 0.08 && b[2] <= room[2] - 0.08 && b[1] >= room[1] + 0.08 && b[3] <= room[3] - 0.08)) && !this.used.some((u) => cut(b, u)); }
  put(t: string, x: number, y: number, r = 0, s = 1, room?: Box): boolean { const [hx, hy] = this.size(t, r, s), b: Box = [x - hx, y - hy, x + hx, y + hy]; if (!this.fits(b, room)) return false; this.used.push(b); this.stamp(t, x, y, r, s); return true; }
  /** against the planks of one side */
  side(t: string, x: number, k: 1 | -1, room: Box, s = 1, r = k < 0 ? 0 : 180): boolean { const [hx, hy] = this.size(t, r, s), out = Math.min(this.half(x - hx), this.half(x + hx)), lim = k < 0 ? Math.max(room[1], -out) : Math.min(room[3], out); return this.put(t, x, lim - k * (hy + 0.14), r, s, room); }
  /** outline of a stretch, bow and stern included */
  line(x0: number, x1: number, extra: number[] = []): number[] {
    const must = new Set([x0, x1, ...extra.filter((x) => x > x0 && x < x1)]), s = new Set(must); for (let i = 0; i <= 64; i++) { const x = +((i / 64) * this.p.L).toFixed(3); if (x > x0 && x < x1) s.add(x); }
    // straight stretches need no points in between, bends do
    const l = [...s].sort((a, b) => a - b), out: number[] = []; l.forEach((x, i) => { const last = out[out.length - 1] ?? -9, bend = Math.abs(this.half(l[i - 1] ?? x) - this.half(x)) + Math.abs(this.half(l[i + 1] ?? x) - this.half(x)) > 1e-4; if (must.has(x) || (bend && x - last > 0.12)) out.push(x); }); return out;
  }
  area(x0: number, x1: number, top?: number, bottom?: number): Pt[] { const l = this.line(x0, x1); return [...l.map((x) => this.at(x, top ?? -this.half(x))), ...l.reverse().map((x) => this.at(x, bottom ?? this.half(x)))].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.02); }
  room(pts: Pt[], name: string, floor: number = T.dielen, raised = false) { this.b.doc.rooms.push({ id: this.b.id('r'), pts, floor, name, purpose: name, ...(raised ? { raised } : {}) }); }
  /** planks under the whole craft, so that the 3D view knows where the water ends */
  ground() { const poly = (X: number, Y: number) => { const x = this.dir > 0 ? X - this.ox : this.p.L - (X - this.ox), y = Math.abs(Y - this.oy); return x > 0.15 && x < this.p.L - 0.15 && y < this.half(x) - 0.16; }; if (this.p.realm !== 'land') this.b.paint(T.dielen, poly); }
  hullWalls(ports: number[], stern = true) {
    for (const k of [-1, 1] as const) { const mine = ports.filter((p) => Math.sign(p) === k || (k > 0 && Object.is(p, 0))).map(Math.abs), l = this.line(0, this.p.L, mine.flatMap((x) => [x - 0.45, x + 0.45])); for (let i = 1; i < l.length; i++) { const m = (l[i] + l[i - 1]) / 2; this.wall([l[i - 1], k * this.half(l[i - 1])], [l[i], k * this.half(l[i])], mine.some((x) => Math.abs(x - m) < 0.45) ? 'fenster' : 'wand'); } }
    const h = this.half(0); if (h > 0.2) { if (stern && h > 1.4) { this.wall([0, -h], [0, -1]); this.wall([0, -1], [0, 1], 'fenster'); this.wall([0, 1], [0, h]); } else this.wall([0, -h], [0, h]); }
  }
  /** railing: stops feet, not eyes. `gaps` stay open on the port side for planks */
  rail(gaps: number[] = []) {
    const open = (x: number, k: number) => k < 0 && gaps.some((g) => Math.abs(g - x) < 0.5), step = (a: Pt, b: Pt) => { this.wall(a, b, 'fenster', { hide: true }); };
    for (const k of [-1, 1]) {
      const l = this.line(0, this.p.L, gaps.flatMap((g) => [g - 0.5, g + 0.5])); for (let i = 1; i < l.length; i++) if (!open((l[i] + l[i - 1]) / 2, k)) step([l[i - 1], k * this.half(l[i - 1])], [l[i], k * this.half(l[i])]);
      this.posts(l.map((x) => [x, k * this.half(x)] as Pt), (p) => open(p[0], k), k < 0 ? 0 : 180);
    }
    const h = this.half(0); if (h > 0.2) { step([0, -h], [0, h]); this.posts([[0, -h], [0, h]], () => false, 0); }
  }
  /** railing stamps along a line, outer side to the left of the way for r = 0 */
  posts(l: Pt[], skip: (p: Pt) => boolean, turn: number) {
    const len = l.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), n = Math.max(1, Math.round(len)), step = len / n;
    const pos = (d: number): Pt => { let q = d; for (let i = 1; i < l.length; i++) { const s = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (q <= s || i === l.length - 1) { const t = Math.min(1, q / (s || 1)); return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; } q -= s; } return l[0]; };
    for (let i = 0; i < n; i++) { const a = pos(i * step), b = pos((i + 1) * step), m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (skip(m)) continue; this.stamp('reling', m[0], m[1], Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) + turn, Math.min(1.25, step * 1.03)); }
  }
}

interface Placed { /** guns that found their place */ guns: number; /** cells where somebody can stand, nearest to the port side first */ free: Pt[] }
const row = (h: Hull, x: number) => Math.max(1, Math.floor(h.half(x) - 0.9));
/** The open deck. */
function upper(h: Hull, spec: ShipSpec, guns: string[], next?: string, gaps: number[] = []): Placed {
  const { p, r } = h, L = p.L, sail = spec.sail ?? 1, hull = spec.hull ?? 1, has = (x: string) => !!spec.refits?.includes(x); let placed = 0;
  h.ground(); h.room(h.area(0, L), 'Oberdeck'); h.rail(gaps); for (const g of gaps) h.keep(g, -h.half(g) + 0.6, 0.75, 0.9);
  for (const [edge, from, to, name, k] of [[p.aft, 0, p.aft, 'Achterdeck', 1], [p.fore, p.fore, L, 'Back', -1]] as [number | undefined, number, number, string, 1 | -1][]) if (edge !== undefined) {
    h.room(h.area(from, to), name, T.dielen, true); const e = h.half(edge), y = row(h, edge), cuts = [-e, -y - 0.5, -y + 0.5, y - 0.5, y + 0.5, e];
    for (const i of [0, 2, 4]) if (cuts[i + 1] - cuts[i] > 0.15) { h.wall([edge, cuts[i]], [edge, cuts[i + 1]], 'fenster', { hide: true }); h.posts([[edge, cuts[i]], [edge, cuts[i + 1]]], () => false, k > 0 ? 0 : 180); }
    for (const q of [-y, y]) { h.stamp('stiege', edge + k * 0.36, q, k > 0 ? 90 : 270); h.keep(edge, q, 1.2, 0.6); }
  }
  // bow: everything that sticks out
  const boat = p.L < 6; if (!boat && p.shape !== 'kasten') { if (p.masts) h.stamp('bugspriet', L + 1, 0, 90, Math.min(1.15, p.B / 6)); if (has('sporn')) h.stamp('rammsporn', L + 0.35, 0, 90, 1.1); if (has('galion')) h.stamp('galionsfigur', L - 0.1, 0, 90, 1.15); }
  for (const x of p.masts ?? []) { if (sail < 0.5 && x === p.masts![p.masts!.length > 1 ? 1 : 0] || sail < 0.2) { h.stamp('maststumpf', x, 0, r.int(60, 120), p.B / 7); h.keep(x, 0, 0.6, 1); } else { h.stamp('mast', x, 0, 0, p.B / 5.6); h.keep(x, 0, 0.55, 0.55); } }
  if (p.stairs && next) { const x = p.stairs[0]; h.stamp('niedergang', x, 0, 90); h.keep(x + 0.5, 0, 1.6, 0.7); }
  if (p.helm !== undefined) { if (p.B < 6 && p.realm === 'see') h.put('pinne', p.helm, 0, 90, 1); else h.put('steuerrad', p.helm, 0, 90, has('ruder') ? 1.25 : 1); h.keep(p.helm - 0.8, 0, 0.6, 0.5); }
  if (p.hatch) h.put('ladeluke', p.hatch, 0); if (p.spill) h.put('spill', p.spill, 0); if (p.realm === 'luft' && p.B < 6) { h.put('heizkessel', 8, 0); h.b.light(...h.at(8, 0), { bright: 4, dim: 8, color: '#ff9a4a' }); h.stamp('ballonschatten', L / 2, 0, 0, L / 9); }
  // guns: swivels on the rail, the rest along the sides, bow and stern last
  const slots: [number, 1 | -1][] = []; for (let x = (p.aft ?? 2.4) + 1.6; x < (p.fore ?? L - 3) - 0.9; x += 2) for (const k of [-1, 1] as const) slots.push([x, k]);
  for (const x of [(p.aft ?? 4) - 3.6, (p.fore ?? L - 4) + 1.6, 1.2]) for (const k of [-1, 1] as const) slots.push([x, k]);
  const mid = L / 2, order = slots;
  for (const g of guns) { const q = GUN[g] ?? GUN.balliste, want = guns.length > 1 && placed % 2 ? 1 : -1; order.sort((a, b) => Number(b[1] === want) - Number(a[1] === want) || (Math.abs(a[0] - mid) - Math.abs(b[0] - mid)) * (p.rows ? -1 : 1)); const i = order.findIndex(([x, k]) => h.side(q.t, x, k, [0, -9, L, 9], q.s, k < 0 ? 0 : 180)); if (i >= 0) { order.splice(i, 1); placed++; continue; }
    // no regular place left: anywhere along the rail will do
    let ok = false; for (let x = 1; x < L - 1 && !ok; x += 0.5) for (const k of [-1, 1] as const) if (!ok) ok = h.side(q.t, x, k, [0, -9, L, 9], q.s * 0.85, k < 0 ? 0 : 180); if (ok) placed++; }
  if (p.rows) for (let x = p.rows[0]; x <= p.rows[1]; x += boat ? 1.8 : 1.5) { const e = h.half(x); if (boat) h.put('bank', x, 0, 90, 0.8); for (const k of [-1, 1] as const) { if (!boat && !h.side('bank', x, k, [0, -9, L, 9], 0.72, 90)) continue; if (k > 0 || !gaps.length) h.stamp('riemen', x + 0.5, k * (e + 1.15), k < 0 ? 14 : 166, boat ? 0.7 : 0.9); } }
  if (p.boat) h.put('boot', p.boat, 0, 90, 0.95); if (has('enterhaken')) for (const x of [mid - 1, mid + 2]) for (const k of [-1, 1] as const) { h.side('enterhaken', x, k, [0, -9, L, 9], 0.7, 90); }
  if (!boat) { h.side('schiffsanker', L * 0.86, -1, [0, -9, L, 9], 0.8) || h.side('schiffsanker', L * 0.78, 1, [0, -9, L, 9], 0.8); if (p.realm !== 'luft' || p.B > 6) h.light(0.55, 0); for (let i = 0; i < L / 3; i++) h.side(r.pick(['taurolle', 'taurolle', 'fass', 'kiste', 'sack']), r.range(1, L - 2), r.pick([-1, 1] as const), [0, -9, L, 9], 0.75); }
  if (p.rows && !boat) for (let i = 0; i < 6 * (spec.load ?? 0.5) + 1; i++) h.put(r.pick(['kiste', 'fass', 'sack']), r.pick([mid - 2.5, mid - 1.5, mid + 1.5, mid + 2.5, 3.2, L - 3.2]), 0, 0, 0.8);
  scars(h, hull, 5); if (spec.danger && next) for (const x of [L * 0.36, L * 0.6]) h.spawn(Math.floor(x) + 0.5, r.pick([-1, 1]), 'wache', 'Oberdeck');
  return { guns: placed, free: standing(h) };
}
function scars(h: Hull, hull: number, n: number) { const { r, p } = h; for (let i = 0; i < Math.round((1 - hull) * n); i++) { const x = r.range(2, p.L - 3), y = r.range(-0.8, 0.8) * h.half(x), t = r.chance(0.6) ? 'leck' : 'brandfleck', [hx, hy] = h.size(t, 0, 1), b: Box = [x - hx, y - hy, x + hx, y + hy]; if (t === 'leck' && !h.fits(b)) continue; h.stamp(t, x, y, r.int(0, 359), r.range(0.7, 1.1)); if (t === 'leck') h.used.push(b); } }
function standing(h: Hull): Pt[] { const out: { p: Pt; d: number }[] = [], c = h.p.B % 2 ? 0 : 0.5; for (let x = 0.5; x < h.p.L; x++) for (let y = -4 + c; y <= 4; y++) if (h.fits([x - 0.34, y - 0.34, x + 0.34, y + 0.34])) out.push({ p: h.at(x, y), d: y + h.half(x) + Math.abs(x - h.p.L / 2) * 0.22 }); if (out.length < 2) for (const x of [1.2, h.p.L / 2, h.p.L - 1.2]) out.push({ p: h.at(x, 0), d: x }); return out.sort((a, b) => a.d - b.d).map((o) => o.p); }

/** A covered deck with its rooms. */
function lower(h: Hull, spec: ShipSpec, plan: Plan['below'][0], guns: string[], up: number, down?: number): number {
  const { r, p } = h, ports: number[] = [], has = (x: string) => !!spec.refits?.includes(x); let placed = 0; h.ground();
  for (const x of [up, down]) if (x !== undefined) { h.stamp('niedergang', x, 0, x === up ? 270 : 90); h.keep(x + (x === up ? 0.5 : 0.5), 0, 1.6, 0.7); }
  for (const s of plan.rooms) if (s[2] === 'gang') { h.keep((s[0] + s[1]) / 2, 0, (s[1] - s[0]) / 2, 0.5); for (const x of [s[0], s[1]]) h.keep(x, 0, 0.9, 0.55); const d = Math.floor((s[0] + s[1]) / 2) + 0.5; h.keep(d, 0, 0.6, 1.2); } else for (const x of [s[0], s[1]]) h.keep(x, 0, 1.05, 0.55);
  // guns first, they decide where the ports are
  const deck = plan.rooms.find((s) => s[3] === 'Geschützdeck'); if (deck) {
    const room: Box = [deck[0], -9, deck[1], 9]; for (let x = deck[0] + 1.2; x < deck[1] - 0.8; x += 1.9) for (const k of [-1, 1] as const) if (guns[placed] !== undefined) { const q = GUN[guns[placed]] ?? GUN.balliste; if (h.side(q.t, x, k, room, q.s, k < 0 ? 0 : 180)) { placed++; ports.push(k * x); } } else if (Math.floor(x) % 3 !== 1) h.side('haengematte', x, k, room, 0.95); else ports.push(k * x);
  }
  if (plan.title === 'Zwischendeck' || plan.title === 'Gondel') for (const s of plan.rooms) if (s[1] - s[0] > 2 && s[0] > 0) for (const k of [-1, 1]) ports.push(k * ((s[0] + s[1]) / 2));
  h.hullWalls(ports, plan.rooms[0][3].includes('ajüte'));
  plan.rooms.forEach((s, i) => {
    const [a, z] = s, last = i === plan.rooms.length - 1; if (!last) bulkhead(h, z);
    if (i === 0 && a > 0) bulkhead(h, a, true); if (last && z < p.L) bulkhead(h, z, true);
    if (s[2] === 'gang') { const d = Math.floor((a + z) / 2); h.room(h.area(a, z, -0.5, 0.5), 'Gang'); for (const [k, name] of [[-1, s[3]], [1, s[4]]] as [1 | -1, string][]) { const y = k * 0.5; h.wall([a, y], [d, y]); h.wall([d, y], [d + 1, y], 'tuer'); h.wall([d + 1, y], [z, y]); h.room(k < 0 ? h.area(a, z, undefined, -0.5) : h.area(a, z, 0.5), name, floorOf(name)); furnish(h, spec, name, [a, k < 0 ? -9 : 0.5, z, k < 0 ? -0.5 : 9], k); } }
    else { h.room(h.area(a, z), s[3], floorOf(s[3])); furnish(h, spec, s[3], [a, -9, z, 9], 0); }
  });
  if (has('geheimfach') && plan === p.below[p.below.length - 1]) { const s = plan.rooms.find((q) => q[3] === 'Laderaum')!, x = s[1] - 1.1, y = Math.floor(h.half(x) - 0.4) - 0.5; h.mark('truhe', x, y, 'Geheimer Laderaum', { state: 'zu', hidden: true, text: 'Hinter einer losen Planke. Entdecken SG 17.' }); }
  scars(h, spec.hull ?? 1, 3); return placed;
}
const floorOf = (n: string) => (n === 'Kombüse' ? T.platten : T.dielen);
function bulkhead(h: Hull, x: number, blind = false) { const e = h.half(x); if (e < 0.3) return; if (blind || e < 0.6) { h.wall([x, -e], [x, e]); return; } h.wall([x, -e], [x, -0.5]); h.wall([x, -0.5], [x, 0.5], 'tuer'); h.wall([x, 0.5], [x, e]); }
function furnish(h: Hull, spec: ShipSpec, n: string, q: Box, k: -1 | 0 | 1) {
  const { r } = h, [a, , z] = q, m = (a + z) / 2, w = z - a, both = (k ? [k] : [-1, 1]) as (1 | -1)[], has = (x: string) => !!spec.refits?.includes(x), Y = k * (h.half(m) + 0.5) / 2;
  h.mark('pin', m, k ? Y : 0, n, { hidden: true }); const lamp = (x = m, y = k ? k * 0.95 : 0.0) => { h.light(x, y); };
  const strew = (list: string[], tries: number, s0 = 0.75, s1 = 0.95) => { let c = 0; for (let i = 0; i < tries; i++) { const x = r.range(a + 0.4, z - 0.4), y = (k ? k : r.pick([-1, 1])) * r.range(0.8, h.half(x)); if (h.put(r.pick(list), x, y, r.pick([0, 90]), r.range(s0, s1), q)) c++; } return c; };
  if (n === 'Kapitänskajüte' || n === 'Kajüte') {
    const big = n[2] === 'p'; if (big) { h.stamp('teppich', a + 2.6, 0, 90, 0.85); h.side('doppelbett', a + 1.15, -1, q, 0.95) || h.side('bett', a + 1, -1, q, 0.9); h.put('schreibtisch', a + 2.75, 0, 270, 0.95, q); h.side('buecherregal', a + 1.4, 1, q, 0.8); h.side('truhe', z - 0.9, -1, q); h.side('schrank', z - 1, 1, q, 0.8); h.side('ruestung', z - 2.3, 1, q, 0.8); }
    else { h.side('bett', a + 1.2, -1, q, 0.8, 90); h.side('truhe', z - 0.8, 1, q, 0.8); h.side('tisch', a + 1.2, 1, q, 0.6); }
    lamp(z - 1.2, big ? 0.9 : 0); if (spec.danger) { h.spawn(m + 0.5, 0, 'boss', n); h.mark('truhe', z - 0.9, -1.2, 'Seekiste des Kapitäns', { state: 'zu', hidden: true, text: 'Verschlossen, SG 15. Darin das Logbuch und die Heuer.' }); }
  } else if (n === 'Steuermannskammer' || n === 'Kartenkammer') { const c = n[0] === 'K'; h.side(c ? 'schreibtisch' : 'bett', a + (c ? 1.2 : 1.3), both[0], q, 0.9, c ? undefined : 90); h.side(c ? 'buecherregal' : 'truhe', z - (c ? 1.2 : 0.8), both[0], q, 0.85); if (c) h.put('schriftrollen', a + 0.7, k * 1.1, 0, 0.8, q); lamp(z - 0.5, k * 1); }
  else if (n === 'Mannschaftsdeck' || n === 'Geschützdeck') {
    if (n[0] === 'M') { for (const s of both) for (let x = a + 0.75; x < z - 0.4; x += 1.05) h.side('haengematte', x, s, q, h.p.B < 6 ? 0.72 : 0.95); h.put('tafel', m, h.p.B < 8 ? 1.1 : -1.4, 0, 0.6, q); }
    for (let i = 0; i < 8; i++) h.put(r.pick(['truhe', 'sack', 'fass']), r.range(a + 1, z - 1), r.pick([-1, 1]) * r.range(0.9, 1.6), 0, 0.6, q); lamp(a + 1.2, 0.95); if (w > 6) lamp(z - 1.2, -0.95); if (spec.danger) for (const x of [m - 1.5, m + 1.5]) h.spawn(Math.floor(x) + 0.5, 1, 'schwarm', n);
  } else if (n === 'Ruderdeck') {
    for (let x = a + 1.4; x < z - 0.8; x += 1.5) for (const s of both) { if (h.side('bank', x, s, q, 1.05, 90)) { h.stamp('riemen', x + 0.55, s * (h.half(x) + 1), s < 0 ? 14 : 166, 0.95); } } lamp(a + 4, 0.3); lamp(m + 2, -0.3); lamp(z - 1, 0.3); for (let i = 0; i < 5; i++) h.put(r.pick(['fass', 'taurolle']), r.range(a + 2, z - 2), 0, 0, 0.7, q);
  } else if (n === 'Kombüse') { const x = a + 1.2; if (h.side('herd', x, both[0], q, 0.85)) h.b.light(...h.at(x, both[0] * (h.half(x) - 0.6)), { bright: 3, dim: 6 }); h.side('faesser', z - 0.9, both[0], q, 0.75) || h.side('fass', z - 0.6, both[0], q, 0.8); h.put('kessel', z - 0.6, k * 1.05, 0, 0.65, q); if (has('kombuese')) { h.put('tisch', a + 1, k * 1.05, 0, 0.6, q); strew(['sack', 'fass', 'kiste'], 20, 0.55, 0.7); } }
  else if (n === 'Krankenlager') { for (let x = a + 0.7; x < z - 0.4; x += 1.1) h.side('bett', x, both[0], q, has('lazarett') ? 0.85 : 0.75); if (has('lazarett')) h.put('labortisch', a + 1, k * 0.95, 0, 0.5, q); lamp(z - 0.5, k * 0.85); }
  else if (n === 'Waffenkammer') { for (const s of both) { h.side('waffenstaender', a + 1.2, s, q, 0.85); h.side(r.pick(['ruestung', 'kiste']), z - 0.8, s, q, 0.8); } h.put('kiste', a + 0.9, 0, 0, 0.8, q); strew(['fass', 'kiste'], 14, 0.6, 0.8); h.mark('pin', a + 1, 0.8, 'Brandgefahr', { hidden: true, text: 'Fässer mit Pech und Pulver. Offenes Feuer: 6W6 Feuerschaden im Raum, Geschicklichkeit SG 14 halbiert.' }); lamp(z - 0.6, 0.8); }
  else if (n === 'Arrestzelle') { h.put('kaefig', a + 1.2, 1.15, 0, 0.8, q); h.put('ketten', a + 1.4, -1.1, 0, 0.75, q); lamp(a + 0.45, -0.75); strew(['taurolle', 'sack'], 8, 0.6, 0.75); }
  else if (n === 'Segellast' || n === 'Kettenlast') { strew(n[0] === 'S' ? ['taurolle', 'sack', 'sack', 'kiste'] : ['taurolle', 'ketten', 'fass'], 26, 0.65, 0.85); lamp(a + 0.6, 0.8); }
  else if (n === 'Schwebekammer') { h.put('schwebekristall', m, 0, 0, 1.7, q); h.b.light(...h.at(m, 0), { bright: 5, dim: 11, color: '#8fdcff', flicker: 'magie' }); h.stamp('runenkreis', m, 0, 0, 1.25); for (const x of [a + 1.6, z - 1.6]) for (const s of both) h.put('schwebekristall', x, s * 2.3, 0, 0.8, q); }
  else if (n === 'Laderaum') {
    const load = spec.load ?? 0.5, room = Math.max(1, w * 2.2), goods = spec.cargo ?? []; h.put('pumpe', a + 1.7, h.p.B > 6 ? -1.4 : -1, 0, 0.8, q);
    let i = 0; for (let x = a + 0.8; x < z - 0.5; x += 1.75) for (const s of both) { if (i++ / room > load) continue; h.side(r.pick(['faesser', 'faesser', 'kiste']), x, s, q, r.range(0.78, 0.92)); }
    strew(['kiste', 'fass', 'sack', 'fass'], Math.round(w * 9 * load), 0.65, 0.95); goods.slice(0, 12).forEach((g, j) => h.mark('pin', a + 1 + ((j * 1.7) % Math.max(1, w - 2)), (j % 2 ? 1 : -1) * Math.min(1.4, h.half(m) - 0.6), `Fracht: ${g.name}`, { hidden: true, text: `${g.tons.toLocaleString('de-DE')} t` }));
    lamp(m + 0.3, 0.9); if (w > 9) lamp(a + 2.2, -0.9); if (spec.danger) { h.spawn(m + 1.5, 0, 'schwarm', n); h.mark('truhe', m + 1.2, 1.2, 'Falsch beschriftete Kiste', { state: 'zu', hidden: true, text: 'Laut Frachtliste Rüben. Laut Geräusch keine Rüben.' }); }
  }
}

/** Wagons are too small for decks: one map with road, horses and the load. */
function wagon(h: Hull, spec: ShipSpec): Placed {
  const { p, r } = h, L = p.L, W = p.B / 2 - 0.08, war = spec.type === 'kriegswagen', coach = spec.type === 'kutsche'; let placed = 0; h.ground(); h.room(h.area(0, L), p.title);
  for (const x of L > 6 ? [1, 3.5, 6] : [0.7, L - 0.7]) for (const k of [-1, 1]) h.stamp('wagenrad', x, k * (W + 0.18), 90);
  h.stamp('deichsel', L + 1.2, 0, 90, 0.95); for (let i = 0; i < (p.horses ?? 2); i++) h.stamp('pferd', L + 1.9 + Math.floor(i / 2) * 2.6, i % 2 ? 0.75 : -0.75, 90);
  const box = (x0: number, x1: number, y: number, kind: DocWall['kind'], hide = false) => { h.wall([x0, y], [x1, y], kind, hide ? { hide: true } : {}); };
  if (coach || war) {
    const x1 = coach ? L - 1 : L, d = coach ? 1 : 0; for (const k of [-1, 1]) if (coach) { box(0, d, k * W, 'fenster'); box(d, d + 1, k * W, 'tuer'); box(d + 1, x1, k * W, 'fenster'); }
    h.wall([x1, -W], [x1, W]); if (coach) { h.wall([0, -W], [0, W]); h.put('bank', 0.45, 0, 90, 0.95); h.put('bank', x1 - 0.4, 0, 90, 0.95); h.put('bank', L - 0.45, 0, 90, 0.8); for (const g of (spec.guns ?? p.guns).slice(0, 1)) { const q = GUN[g] ?? GUN.balliste; h.room([h.at(-1.3, -1), h.at(0, -1), h.at(0, 1), h.at(-1.3, 1)], 'Heckplattform'); h.stamp(q.t, -0.7, 0, 270, q.s * 0.75); placed++; } }
    if (war) { const at: [number, 1 | -1][] = []; for (const g of spec.guns ?? p.guns) { const q = GUN[g] ?? GUN.balliste; for (let x = 0.9, ok = false; x < L - 0.6 && !ok; x += 0.4) for (const k of (placed % 2 ? [1, -1] : [-1, 1]) as (1 | -1)[]) if (!ok && h.side(q.t, x, k, [0, -W, L, W], q.s * 0.72, k < 0 ? 0 : 180)) { ok = true; placed++; at.push([x, k]); } }
      for (const k of [-1, 1]) { const cuts = [0, ...at.filter((q) => q[1] === k).flatMap(([x]) => [Math.max(0, x - 0.35), Math.min(L, x + 0.35)]).sort((q, w) => q - w), L]; for (let i = 1; i < cuts.length; i++) if (cuts[i] - cuts[i - 1] > 0.02) box(cuts[i - 1], cuts[i], k * W, i % 2 ? 'wand' : 'fenster'); }
      h.wall([0, -W], [0, -0.5]); h.wall([0, -0.5], [0, 0.5], 'tuer'); h.wall([0, 0.5], [0, W]); }
  } else { for (const k of [-1, 1]) { box(0, L, k * W, 'fenster', true); h.posts([[0, k * W], [L, k * W]], () => false, k < 0 ? 0 : 180); } h.wall([L, -W], [L, W], 'fenster', { hide: true }); h.posts([[L, -W], [L, W]], () => false, 0); h.put('bank', L - 0.6, 0, 90, 0.9); }
  if (!coach) for (let i = 0; i < 4 + 16 * (spec.load ?? 0.5); i++) h.put(r.pick(['kiste', 'sack', 'fass']), r.range(0.5, L - 1.2), r.range(-0.8, 0.8), 0, r.range(0.55, 0.8)); (spec.cargo ?? []).slice(0, 6).forEach((g, j) => h.mark('pin', 0.7 + j * 0.5, 0, `Fracht: ${g.name}`, { hidden: true, text: `${g.tons.toLocaleString('de-DE')} t` }));
  scars(h, spec.hull ?? 1, 2); const free: { p: Pt; d: number }[] = [];
  for (let x = -2.5; x < L + 5; x++) for (const y of [-2, 2, 3, -3]) free.push({ p: h.at(x, y), d: Math.abs(x - L / 2) + Math.abs(y + 3) }); return { guns: placed, free: free.sort((q, w) => q.d - w.d).map((q) => q.p) };
}

const planOf = (type: string) => PLANS[type] ?? PLANS.segler;
function sheet(realm: Plan['realm'], w: number, h: number, r: Rng, seed: number): Build {
  const b = new Build(realm === 'land' ? 'natur' : 'haus', w, h, r), d = b.doc; d.base = realm === 'see' ? T.tief : realm === 'luft' ? T.himmel : T.gras; d.res = 4; d.terrain = new Uint8Array(w * 4 * h * 4); d.wallStyle = 'holz';
  if (realm === 'land') {
    const y = h / 2, wide = h > 14 ? 4.6 : 2.7; b.paint(T.erde, (X, Y) => Math.abs(Y - y - Math.sin(X * 0.35 + seed) * 0.25) < wide + (fbm(X * 0.6, Y * 0.6, seed) - 0.5) * 1.4);
    for (let i = 0; i < w * 1.1; i++) { const X = r.range(0.5, w - 0.5), Y = r.pick([-1, 1]) * r.range(Math.max(h * 0.4, wide + 1.3), h * 0.5) + y; b.stamp(r.pick(['busch', 'baum', 'fels', 'blumen', 'nadelbaum', 'busch']), X, Y, { r: r.int(0, 359), s: r.range(0.6, 1) }); }
  }
  return b;
}
/** All decks of one craft. The first result is the open deck, the others hang on it. */
export function shipDecks(spec: ShipSpec): GenResult {
  const p = planOf(spec.type), r = makeRng(spec.seed), land = p.realm === 'land', M = land ? 4 : 3, w = land ? p.L + 14 : p.L + 2 * M + 1, h = p.B + 2 * (land ? 5 : M), oy = p.B / 2 + (land ? 5 : M), ox = M, name = r.pick(NAMES[p.realm]), all = [...(spec.guns ?? p.guns)], titles = [land ? 'Wagen' : p.below.length ? 'Oberdeck' : 'Deck', ...p.below.map((d) => d.title)];
  // swivels and catapults need the open sky, cannons go below when there is a gun deck
  const covered = p.below.findIndex((d) => d.rooms.some((s) => s[3] === 'Geschützdeck')), open = covered < 0 ? all : all.filter((g) => g === 'drehbasse' || g === 'schleuder'), under = covered < 0 ? [] : all.filter((g) => g !== 'drehbasse' && g !== 'schleuder');
  const results: GenResult[] = titles.map((_, i) => ({ doc: null as any, spawns: [], folk: ['Humanoid', 'Untot'], name, stairs: [], view: i ? { ambient: 0.3, vision: true } : { ambient: 1, vision: false } })), hulls: Hull[] = []; let left = under;
  const finish = (i: number, b: Build) => { b.doc.gen = { type: 'schiff', seed: spec.seed, opts: { art: spec.type, deck: i } }; results[i].doc = b.doc; results[i].spawns = b.spawns; };
  p.below.forEach((d, i) => { const b = sheet(p.realm, w, h, makeRng(spec.seed * 7 + i + 1), spec.seed), q = new Hull(b, p, ox, oy), n = lower(q, spec, d, i === covered ? under : [], p.stairs![i], i + 1 < p.below.length ? p.stairs![i + 1] : undefined); if (i === covered) left = under.slice(n); hulls[i + 1] = q; finish(i + 1, b); });
  const b = sheet(p.realm, w, h, makeRng(spec.seed * 7), spec.seed), top = new Hull(b, p, ox, oy); hulls[0] = top; if (land) wagon(top, spec); else upper(top, spec, [...open, ...left], titles[1]); finish(0, b);
  // stairs lie above each other: one mark per deck and direction
  p.below.forEach((_, i) => { const x = p.stairs![i]; for (const [from, to, word] of [[i, i + 1, 'Hinab'], [i + 1, i, 'Hinauf']] as const) { const q = hulls[from]; q.mark('treppe', x, 0, `${word}: ${titles[to]}`); results[from].stairs!.push({ mark: q.b.doc.marks[q.b.doc.marks.length - 1].id, to, at: q.at(x + 1.5, 0) }); } });
  results[0].decks = results.map((res, i) => ({ title: titles[i], res })); return results[0];
}
/** How many of the guns stand on one of the decks. */
export const gunsOn = (res: GenResult) => (res.decks ?? [{ res }]).reduce((n, d) => n + d.res.doc.stamps.filter((s) => Object.values(GUN).some((g) => g.t === s.t)).length, 0);

export interface Boarding { res: GenResult; /** where the figures of each side may stand */ ours: Pt[]; theirs: Pt[] }
/** Two craft side by side, the other one turned round, with planks between them. */
export function boarding(a: ShipSpec, e: ShipSpec, seed: number): Boarding {
  const pa = planOf(a.type), pe = planOf(e.type), land = pa.realm === 'land', r = makeRng(seed), gap = land ? 3 : 1, M = land ? 7 : 3, m = land ? 3 : 2, L = Math.max(pa.L, pe.L), w = L + 2 * M, H = pa.B + pe.B + gap + 2 * m, b = sheet(pa.realm, w, H, r, seed);
  const ha = new Hull(b, pa, M + Math.round((L - pa.L) / 2), m + pe.B + gap + pa.B / 2, 1), he = new Hull(b, pe, M + Math.round((L - pe.L) / 2), m + pe.B / 2, -1); let ours: Placed, theirs: Placed; const planks: Pt[] = [];
  if (land) { theirs = wagon(he, e); ours = wagon(ha, a); }
  else {
    // planks where both rails are close to each other
    const busy = (q: Plan, x: number) => [q.aft, q.fore].some((e) => e !== undefined && Math.abs(e - x) < 1.1) || (q.masts ?? []).some((e) => Math.abs(e - x) < 0.9), wide = (x: number) => ha.half(x - ha.ox) / pa.B + he.half(pe.L - (x - he.ox)) / pe.B, all: number[] = [];
    for (let X = Math.max(ha.ox, he.ox) + 0.5; X < Math.min(ha.ox + pa.L, he.ox + pe.L); X++) if (wide(X) > 0.8) all.push(X);
    const calm = all.filter((X) => !busy(pa, X - ha.ox) && !busy(pe, pe.L - (X - he.ox))), pool = calm.length ? calm : all, at: number[] = []; for (const X of [pool[0], pool[pool.length >> 1], pool[pool.length - 1], ...pool]) if (at.length < 3 && at.every((q) => Math.abs(q - X) >= 3)) at.push(X);
    theirs = upper(he, { ...e, danger: false }, e.guns ?? pe.guns, undefined, at.map((X) => pe.L - (X - he.ox))); ours = upper(ha, { ...a, danger: false }, a.guns ?? pa.guns, undefined, at.map((X) => X - ha.ox));
    for (const X of at) { const y0 = he.oy + he.half(pe.L - (X - he.ox)), y1 = ha.oy - ha.half(X - ha.ox); planks.push([X, (y0 + y1) / 2]); b.stamp('planke', X, (y0 + y1) / 2, { r: r.int(-6, 6), s: Math.max(0.75, Math.min(1.1, (y1 - y0 + 1.1) / 3)) }); }
  }
  // whoever boards crowds round the planks
  const near = (list: Pt[]) => { const d = ([x, y]: Pt) => Math.min(...planks.map(([X, Y]) => Math.hypot(x - X, y - Y))); return planks.length ? [...list].sort((p, q) => d(p) - d(q)) : list; };
  b.doc.gen = { type: 'schiff', seed, opts: { art: a.type, deck: 0 } }; return { res: { doc: b.doc, spawns: [], name: land ? 'Rad an Rad' : 'Seite an Seite', view: { ambient: 1, vision: false } }, ours: near(ours.free), theirs: near(theirs.free) };
}
export interface SchiffOpts { art?: string; zustand?: 'heil' | 'zerschossen'; ladung?: 'leer' | 'halb' | 'voll'; gefahr?: boolean }
export const schiff = (seed: number, o: SchiffOpts = {}): GenResult => { const wreck = o.zustand === 'zerschossen'; return shipDecks({ type: o.art ?? 'segler', seed, load: { leer: 0.05, halb: 0.5, voll: 1 }[o.ladung ?? 'halb'], hull: wreck ? 0.2 : 1, sail: wreck ? 0.35 : 1, danger: o.gefahr !== false }); };
