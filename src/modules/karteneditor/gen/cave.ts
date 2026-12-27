import type { Pt } from '@/core/types';
import { dist, toSegment } from '../geo';
import { T } from '../model';
import { fbm, makeRng } from '../rng';
import { Build, spline, TRAPS, type GenResult } from './common';

export interface CaveOpts { groesse?: 'klein' | 'mittel' | 'gross'; art?: 'hoehle' | 'mine' | 'lava'; gefahr?: boolean }
interface Node { p: Pt; r: number; role: string; depth: number }
const SIZE = { klein: [28, 20, 5], mittel: [40, 28, 8], gross: [54, 38, 13] } as const;
const ROLES = { hoehle: ['Pilzgarten', 'Tropfsteinhalle', 'Schlafplatz', 'Knochengrube', 'Kristallkammer', 'Enge', 'Spinnennest'], lava: ['Aschekammer', 'Kristallkammer', 'Knochengrube', 'Glutspalte', 'Schlafplatz', 'Enge'], mine: ['Abbaukammer', 'Lampenlager', 'Werkzeuglager', 'Schlafplatz', 'Eingestürzter Stollen', 'Altarnische', 'Abbaukammer', 'Pilzgarten'] };
const NAMES = { hoehle: ['Die Tropfsteinhöhle', 'Bärengrotte', 'Höhle der Flüsterer', 'Das Wurzelloch'], mine: ['Die alte Silbermine', 'Stollen im Nebel', 'Das Bergwerk am Grat', 'Mine der Neunten Schicht'], lava: ['Die Glutspalte', 'Herz des Berges', 'Aschenschlund'] };

/** Chambers joined by dug passages, so that every one of them can be reached. */
export function cave(seed: number, o: CaveOpts = {}): GenResult {
  const art = o.art ?? 'hoehle', r = makeRng(seed), [w, h, n] = SIZE[o.groesse ?? 'mittel'], b = new Build('hoehle', w, h, r), nodes: Node[] = [], d = b.doc;
  nodes.push({ p: [3.2, r.range(h * 0.35, h * 0.7)], r: 2.4, role: 'Eingang', depth: 0 });
  for (let k = 0; k < 800 && nodes.length < n; k++) { const R = r.range(2.2, nodes.length < 3 ? 5 : 3.6), p: Pt = [r.range(R + 2, w - R - 2), r.range(R + 1.5, h - R - 1.5)]; if (nodes.every((q) => dist(q.p, p) > q.r + R + 2.1)) nodes.push({ p, r: R, role: '', depth: 0 }); }
  const edges: [number, number][] = [], inTree = new Set([0]);
  while (inTree.size < nodes.length) { let best: [number, number] = [0, 0], m = Infinity; for (const i of inTree) for (let j = 0; j < nodes.length; j++) if (!inTree.has(j) && dist(nodes[i].p, nodes[j].p) - nodes[i].r - nodes[j].r < m) { m = dist(nodes[i].p, nodes[j].p) - nodes[i].r - nodes[j].r; best = [i, j]; } inTree.add(best[1]); nodes[best[1]].depth = nodes[best[0]].depth + 1; edges.push(best); }
  for (let i = 1; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (dist(nodes[i].p, nodes[j].p) < 13 && r.chance(0.2) && !edges.some((e) => e.includes(i) && e.includes(j))) edges.push([i, j]);
  const straight = art === 'mine', ways = edges.map(([i, j]) => { const a = nodes[i].p, z = nodes[j].p, l = dist(a, z), nx = (z[1] - a[1]) / l, ny = -(z[0] - a[0]) / l, k = straight ? 0.6 : 2.4; return spline([a, [a[0] + (z[0] - a[0]) * 0.35 + nx * r.range(-k, k), a[1] + (z[1] - a[1]) * 0.35 + ny * r.range(-k, k)], [a[0] + (z[0] - a[0]) * 0.7 + nx * r.range(-k, k), a[1] + (z[1] - a[1]) * 0.7 + ny * r.range(-k, k)], z], 5).map(([x, y]): Pt => [Math.max(2, Math.min(w - 2.2, x)), Math.max(2.2, Math.min(h - 2.2, y))]); });
  const width = straight ? 1.15 : 1.05, near = (p: Pt, way: Pt[]) => { let m = Infinity; for (let i = 0; i < way.length - 1; i++) m = Math.min(m, toSegment(p, way[i], way[i + 1]).d); return m; };
  // chambers and passages far away are skipped before any noise is computed
  const boxes = ways.map((l) => [Math.min(...l.map((p) => p[0])) - 2, Math.min(...l.map((p) => p[1])) - 2, Math.max(...l.map((p) => p[0])) + 2, Math.max(...l.map((p) => p[1])) + 2]);
  const inside = (x: number, y: number, pad = 0) => nodes.some((q) => { if (Math.abs(x - q.p[0]) > q.r * 1.25 || Math.abs(y - q.p[1]) > q.r * 1.25) return false; const a = Math.atan2(y - q.p[1], x - q.p[0]); return dist([x, y], q.p) < q.r * (straight ? 0.92 : 0.78) + fbm(q.p[0] + Math.cos(a) * 1.7, q.p[1] + Math.sin(a) * 1.7, seed) * q.r * (straight ? 0.16 : 0.44) - pad; }) || ways.some((l, i) => { const e = boxes[i]; if (x < e[0] || y < e[1] || x > e[2] || y > e[3]) return false; const m = near([x, y], l); return m < 1.6 && m < Math.max(0.85, width + (straight ? 0 : (fbm(x * 0.5, y * 0.5, seed + 3) - 0.5) * 1)) - pad; });
  b.paint(T.hoehle, (x, y) => x > 0.6 && y > 0.8 && x < w - 0.8 && y < h - 0.8 && inside(x, y));
  // way out to the rim
  b.paint(T.hoehle, (x, y) => x < nodes[0].p[0] && Math.abs(y - nodes[0].p[1]) < 1.35 + (fbm(x, y, seed) - 0.5) * 0.4);
  const deep = nodes.reduce((m, q, i) => (q.depth * 3 + q.r > nodes[m].depth * 3 + nodes[m].r && i ? i : m), Math.min(1, nodes.length - 1)), first = edges[0]?.[1] ?? 1;
  const bag = r.shuffle(ROLES[art]); nodes.forEach((q, i) => { if (i) q.role = i === deep ? (art === 'mine' ? 'Förderschacht' : art === 'lava' ? 'Lavasee' : 'Unterirdischer See') : i === first && art === 'mine' ? 'Erster Stollen' : bag.shift() ?? r.pick(ROLES[art]); });
  const lake = nodes[deep], liquid = art === 'mine' ? T.abgrund : art === 'lava' ? T.lava : T.wasser;
  b.paint(liquid, (x, y) => inside(x, y, 0.8) && dist([x, y], [lake.p[0] + 0.5, lake.p[1]]) < lake.r * 0.5 + fbm(x * 0.7, y * 0.7, seed + 9) * lake.r * (art === 'mine' ? 0.12 : 0.42));
  if (art === 'lava') { const l = spline([[w * 0.45, -1], [w * 0.5 + r.range(-4, 4), h * 0.35], [w * 0.55 + r.range(-4, 4), h * 0.7], [w * 0.5, h + 1]], 6); b.paint(T.lava, (x, y) => near([x, y], l) < 0.75 + fbm(x, y, seed + 2) * 0.5 && !ways.some((q) => near([x, y], q) < 0.8)); }
  const ground = (x: number, y: number) => { const X = Math.floor(x * d.res), Y = Math.floor(y * d.res); return X >= 0 && Y >= 0 && X < w * d.res && Y < h * d.res ? d.terrain[Y * w * d.res + X] : 0; };
  const dry = (x: number, y: number) => ground(x, y) === T.hoehle, taken: [number, number, number][] = [];
  const put = (t: string, x: number, y: number, rad = 0.6, o2: { r?: number; s?: number } = {}) => { if (!dry(x, y) || taken.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + rad)) return false; taken.push([x, y, rad]); b.stamp(t, x, y, { r: r.int(0, 359), ...o2 }); return true; };
  const ring = (q: Node, t: string[], count: number, k = 0.72, rad = 0.55, free = true) => { for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + r() * 0.7; put(r.pick(t), q.p[0] + Math.cos(a) * q.r * k, q.p[1] + Math.sin(a) * q.r * k, rad, free ? { s: r.range(0.8, 1.15) } : { r: 0 }); } };
  if (straight) {
    // rails on the main way from the entrance to the shaft, beams across the passages
    const back = new Map(edges.slice(0, nodes.length - 1).map(([i, j], k) => [j, { i, k }])); let at = deep;
    while (back.has(at)) { const { i, k } = back.get(at)!, l = ways[k]; let run = 0; for (let s = 0; s < l.length - 1; s++) { const len = dist(l[s], l[s + 1]), a = (Math.atan2(l[s + 1][1] - l[s][1], l[s + 1][0] - l[s][0]) * 180) / Math.PI + 90; while (run < len) { const t = run / len, x = l[s][0] + (l[s + 1][0] - l[s][0]) * t, y = l[s][1] + (l[s + 1][1] - l[s][1]) * t; if (dry(x, y)) b.stamp('schiene', x, y, { r: a, s: 0.72 }); run += 1.36; } run -= len; } at = i; }
    for (const l of ways) for (let s = 3; s < l.length - 3; s += 5) { const a = (Math.atan2(l[s + 1][1] - l[s][1], l[s + 1][0] - l[s][0]) * 180) / Math.PI + 90; if (nodes.every((q) => dist(q.p, l[s]) > q.r)) b.stamp('stuetze', l[s][0], l[s][1], { r: a, s: 0.98 }); }
  }
  nodes.forEach((q, i) => {
    const [x, y] = q.p;
    if (i === 0) { ring(q, art === 'mine' ? ['kiste', 'fass', 'geroell'] : ['geroell', 'fels', 'pilze'], 5); if (put('fackel', x, y - q.r * 0.86, 0.3, { r: 0 }) || true) b.light(x, y - q.r * 0.8); }
    else switch (q.role) {
      case 'Erster Stollen': put('lore', x + 1.1, y + 0.2, 0.8, { r: 80 }); ring(q, ['fass', 'kiste', 'faesser', 'fass'], 6, 0.76, 0.6); b.stamp('fackel', x - q.r * 0.6, y - q.r * 0.6, { r: 0 }); b.light(x - q.r * 0.6, y - q.r * 0.55); b.light(x + q.r * 0.65, y + q.r * 0.5); b.stamp('fackel', x + q.r * 0.65, y + q.r * 0.55, { r: 180 }); break;
      case 'Förderschacht': put('steg', x + 0.5, y - q.r * 0.62, 0.8, { r: 0, s: 0.75 }); ring(q, ['kiste', 'geroell', 'ketten'], 5, 0.86); b.light(x - q.r * 0.7, y, { color: '#ff8a4a', bright: 3, dim: 9 }); b.stamp('feuerschale', x - q.r * 0.76, y); break;
      case 'Lampenlager': ring(q, ['fass', 'faesser', 'kiste', 'fass'], 7, 0.62, 0.6); break;
      case 'Werkzeuglager': put('amboss', x, y, 0.6, { r: 0 }); ring(q, ['waffenstaender', 'kiste', 'sack', 'fass'], 6, 0.68, 0.7); b.stamp('kerzen', x + 0.9, y + 0.5); b.light(x + 0.9, y + 0.5, { bright: 2, dim: 5 }); break;
      case 'Abbaukammer': ring(q, ['erzader', 'erzader', 'geroell'], 8, 0.84, 0.5); put('lore', x, y, 0.8); break;
      case 'Eingestürzter Stollen': ring(q, ['geroell', 'felsen', 'geroell'], 8, 0.55, 0.7); put('knochen', x, y); break;
      case 'Altarnische': put('altar', x, y - q.r * 0.5, 0.9, { r: 0 }); b.stamp('runenkreis', x, y + 0.5, { s: Math.min(1, q.r / 3) }); b.light(x, y, { color: '#ff7a4a', bright: 2, dim: 6 }); ring(q, ['schaedel', 'kerzen', 'geroell'], 5, 0.8); break;
      case 'Schlafplatz': if (put('lagerfeuer', x, y, 0.8)) b.light(x, y, { bright: 5, dim: 9 }); ring(q, ['sack', 'kiste', 'fass', 'knochen'], 5, 0.7); break;
      case 'Pilzgarten': ring(q, ['pilze'], 8, 0.6, 0.45); b.light(x, y, { color: '#73d6b0', bright: 2, dim: 6, flicker: 'magie' }); break;
      case 'Kristallkammer': ring(q, ['kristall', 'kristall', 'stalagmiten'], 7, 0.7, 0.5); b.light(x, y, { color: '#9f8bff', bright: 3, dim: 7, flicker: 'magie' }); break;
      case 'Knochengrube': ring(q, ['knochen', 'schaedel', 'knochen'], 7, 0.5, 0.45); break;
      case 'Spinnennest': ring(q, ['netz', 'netz', 'knochen'], 6, 0.66, 0.6); break;
      case 'Tropfsteinhalle': case 'Unterirdischer See': case 'Lavasee': ring(q, ['stalagmiten', 'stalagmiten', 'geroell', 'fels'], 9, 0.86, 0.45); break;
      default: ring(q, ['geroell', 'stalagmiten', 'fels'], 5, 0.75, 0.5);
    }
    b.mark('pin', x, y - 0.2, `${i + 1}. ${q.role}`, { hidden: true });
    if (o.gefahr === false || !i) return;
    const spot = (): Pt => { for (let k = 0; k < 30; k++) { const a = r() * 6.283, l = r() * q.r * 0.75, p: Pt = [Math.floor(x + Math.cos(a) * l) + 0.5, Math.floor(y + Math.sin(a) * l) + 0.5]; if (dry(...p) && !b.spawns.some((s) => Math.hypot(s.x - p[0], s.y - p[1]) < 0.9)) return p; } return [x, y]; };
    if (i === deep) b.spawn(...spot(), 'boss', q.role); else if (r.chance(0.6) || q.role === 'Erster Stollen') for (let k = r.int(1, 4); k > 0; k--) b.spawn(...spot(), 'wache', q.role);
    if (i === deep || r.chance(0.2)) { const p = spot(); b.mark('truhe', p[0], p[1], 'Truhe', { state: 'zu' }); }
  });
  if (o.gefahr !== false) for (const l of r.shuffle(ways).slice(0, 2)) { const p = l[l.length >> 1], t = r.pick(TRAPS); b.mark('falle', p[0], p[1], t[0], { hidden: true, text: t[1] }); }
  for (let k = 0; k < w * h * 0.05; k++) put(r.pick(['geroell', 'stalagmiten', 'pilze', 'knochen']), r.range(1, w - 1), r.range(1, h - 1), 1.5, { s: r.range(0.5, 0.8) });
  d.gen = { type: 'hoehle', seed, opts: o as any };
  return { doc: d, spawns: b.spawns, name: r.pick(NAMES[art]) };
}
