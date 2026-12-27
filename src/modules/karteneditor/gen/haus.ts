import { rectPts } from '../geo';
import { T } from '../model';
import { fbm, makeRng } from '../rng';
import { Build, gridWalls, spline, type GenResult } from './common';

export interface HausOpts { art?: 'taverne' | 'wohnhaus'; gefahr?: boolean }
export function haus(seed: number, o: HausOpts = {}): GenResult {
  const r = makeRng(seed), inn = o.art !== 'wohnhaus', bw = inn ? r.int(18, 22) : r.int(11, 13), bh = inn ? r.int(12, 14) : r.int(9, 10), w = bw + 9, h = bh + 10, b = new Build('haus', w, h, r), X = 5, Y = 4, back = inn ? 5 : 4, d = b.doc;
  b.paint(T.wald, (x, y) => fbm(x * 0.25, y * 0.25, seed) > 0.58 && !(x > X - 0.6 && x < X + bw + 0.6 && y > Y - 0.6 && y < Y + bh + 0.6));
  const gate = X + r.int(Math.floor(bw * 0.3), Math.floor(bw * 0.6));
  d.paths.push({ id: b.id('p'), kind: 'strasse', width: 2.6, pts: spline([[-1, h - 2.2], [w * 0.3, h - 2.6], [w * 0.7, h - 2], [w + 1, h - 2.4]]) }, { id: b.id('p'), kind: 'weg', width: 1.6, pts: spline([[gate + 0.5, h - 2.6], [gate + 0.7, Y + bh + 1.4], [gate + 0.5, Y + bh + 0.1]]) });
  // back row, front hall, chamber at the side
  const names = inn ? r.shuffle(['Küche', 'Gästezimmer', 'Gästezimmer', 'Vorratskammer']) : r.shuffle(['Küche', 'Schlafkammer']), regions = new Int8Array(w * h), rooms: { n: string; x: number; y: number; w: number; h: number }[] = [];
  let x = X; names.forEach((n, i) => { const left = names.length - i - 1, rw = left ? Math.max(4, Math.min(X + bw - x - left * 4, r.int(Math.floor(bw / names.length) - 1, Math.floor(bw / names.length) + 1))) : X + bw - x; rooms.push({ n, x, y: Y, w: rw, h: back }); x += rw; });
  const side = inn ? 5 : 0; if (side) rooms.push({ n: 'Wirtsstube', x: X + bw - side, y: Y + back, w: side, h: bh - back });
  const hall = { n: inn ? 'Gaststube' : 'Wohnstube', x: X, y: Y + back, w: bw - side, h: bh - back }; rooms.push(hall);
  rooms.forEach((q, i) => { for (let yy = q.y; yy < q.y + q.h; yy++) for (let xx = q.x; xx < q.x + q.w; xx++) regions[yy * w + xx] = i + 1; d.rooms.push({ id: b.id('r'), pts: rectPts(q.x, q.y, q.w, q.h), floor: q.n === 'Küche' || q.n === 'Vorratskammer' ? T.platten : T.dielen, name: q.n, purpose: q.n }); });
  const doors = new Map<string, any>([[`h${gate},${Y + bh}`, 'tuer']]), door: [number, number][] = [[gate + 0.5, Y + bh]];
  for (const q of rooms) { if (q === hall) continue; if (q.n === 'Wirtsstube') { const yy = q.y + (q.h >> 1); doors.set(`v${q.x},${yy}`, 'tuer'); door.push([q.x, yy + 0.5]); } else { let xx = q.x + (q.w >> 1); if (xx >= hall.x + hall.w) { // behind the chamber: through it
        doors.set(`h${xx},${q.y + q.h}`, 'tuer'); } else { doors.set(`h${xx},${q.y + q.h}`, 'tuer'); } door.push([xx + 0.5, q.y + q.h]); xx = q.x + 1; doors.set(`h${xx + (q.w > 5 ? 1 : 0)},${q.y}`, 'fenster'); } }
  for (const yy of [hall.y + 1, hall.y + hall.h - 2]) { doors.set(`v${X},${yy}`, 'fenster'); doors.set(`v${X + bw},${yy}`, 'fenster'); }
  for (let xx = X + 2; xx < X + bw - 1; xx += 4) if (Math.abs(xx - gate) > 1) doors.set(`h${xx},${Y + bh}`, 'fenster');
  gridWalls(b, (px, py) => (px < 0 || py < 0 || px >= w || py >= h ? 0 : regions[py * w + px]), w, h, doors);
  const free = (px: number, py: number, m: number) => door.every((q) => Math.hypot(q[0] - px, q[1] - py) > m + 0.4), used: number[][] = [];
  const put = (t: string, px: number, py: number, rot = 0, rad = 0.6, s = 1) => { if (!free(px, py, rad) || used.some((u) => Math.hypot(u[0] - px, u[1] - py) < u[2] + rad - 0.1)) return false; used.push([px, py, rad]); b.stamp(t, px, py, { r: rot, s }); return true; };
  for (const q of rooms) {
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2, R = q.x + q.w, B = q.y + q.h;
    b.mark('pin', cx, cy, q.n, { hidden: true });
    if (q === hall && inn) {
      if (put('kamin', q.x + 0.55, cy, 270, 0.9)) b.light(q.x + 0.8, cy, { bright: 5, dim: 10 });
      b.stamp('theke', R - 2.8, q.y + 2, { r: 0, s: 0.95 }); used.push([R - 2.8, q.y + 2, 1.7], [R - 1.2, q.y + 2, 1]); for (const k of [-1.2, -0.4, 0.4, 1.2]) b.stamp('hocker', R - 2.8 + k, q.y + 2.9); put('regal', R - 2.8, q.y + 0.4, 0, 0.3);
      for (let ty = q.y + 2.6; ty < B - 1.4; ty += 2.7) for (let tx = q.x + 3; tx < R - 1.4; tx += 3.1) { if (r.chance(0.35)) { if (put('tafel', tx + 0.6, ty, 0, 1.5, 0.78)) continue; } if (put('rundtisch', tx, ty, 0, 1.1)) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.3; b.stamp('stuhl', tx + Math.cos(a) * 0.95, ty + Math.sin(a) * 0.95, { r: (a * 180) / Math.PI + 90 }); } }
      b.light(cx, cy, { bright: 4, dim: 8 }); if (o.gefahr !== false) b.spawn(cx + 1.5, B - 1.5, 'wache', q.n);
    } else if (q === hall) { b.stamp('teppich', cx, cy, { s: 0.9 }); put('tisch', cx, cy, 0, 1.1); for (const k of [-0.5, 0.5]) { b.stamp('stuhl', cx + k, cy - 0.85, { r: 0 }); b.stamp('stuhl', cx + k, cy + 0.85, { r: 180 }); } if (put('kamin', q.x + 0.55, cy, 270, 0.9)) b.light(q.x + 0.8, cy); put('buecherregal', R - 0.45, cy, 90, 0.9); put('truhe', R - 0.7, B - 0.7, 180); }
    else if (q.n === 'Küche') { if (put('herd', cx - 0.6, q.y + 0.6, 0, 1)) b.light(cx - 0.6, q.y + 0.7, { bright: 3, dim: 6 }); put('tisch', cx, cy + 0.6, 0, 0.9, 0.9); put('regal', R - 0.45, cy, 90, 0.8); put('faesser', q.x + 0.9, B - 0.9, 0, 0.7, 0.9); put('sack', R - 0.7, B - 0.6); put('kessel', q.x + 0.8, q.y + 0.8); }
    else if (q.n === 'Vorratskammer') for (let k = 0; k < 14; k++) put(r.pick(['fass', 'kiste', 'sack', 'faesser']), r.range(q.x + 0.7, R - 0.7), r.range(q.y + 0.7, B - 0.7), 0, 0.55);
    else if (q.n === 'Wirtsstube') { put('schreibtisch', cx + 0.4, q.y + 1.2, 0, 0.9); put('buecherregal', R - 0.45, cy + 0.6, 90, 0.8); put('doppelbett', cx + 0.7, B - 1.2, 180, 1); put('truhe', q.x + 0.8, B - 0.7, 180); b.light(cx + 1, q.y + 0.9, { bright: 2, dim: 5 }); if (o.gefahr !== false) b.mark('truhe', q.x + 0.8, q.y + 0.8, 'Geldkassette', { state: 'zu', hidden: true, text: 'Unter der losen Diele. Entdecken SG 14.' }); }
    else { put(q.n === 'Schlafkammer' ? 'doppelbett' : 'bett', q.x + 1.1, q.y + 1.2, 0, 0.9); if (q.w > 4) put('bett', R - 0.8, q.y + 1.2, 0, 0.7); put('schrank', cx, q.y + 0.5, 0, 0.6); put('truhe', R - 0.8, B - 0.7, 180); put('kerzen', q.x + 0.6, B - 0.7, 0, 0.3, 0.8); b.light(cx, cy, { bright: 2, dim: 4 }); }
  }
  // yard
  const out = (t: string, n: number, rad: number, s0 = 0.8, s1 = 1.1) => { for (let k = 0, c = 0; k < 90 && c < n; k++) { const px = r.range(0.5, w - 0.5), py = r.range(0.5, h - 4); if ((px > X - rad - 0.4 && px < X + bw + rad + 0.4 && py > Y - rad - 0.4 && py < Y + bh + rad + 0.4) || Math.abs(px - gate) < 2) continue; if (put(t, px, py, r.int(0, 359), rad, r.range(s0, s1))) c++; } };
  put('karren', X + bw - 2, Y + bh + 1.8, 8, 1.2); put('brunnen', X + 1.6, Y + bh + 1.8, 0, 0.9); put('wegweiser', gate + 2.4, h - 4.1, 0, 0.4); out('baum', 6, 1.2); out('nadelbaum', 3, 0.9); out('busch', 9, 0.5); out('blumen', 5, 0.4); out('fels', 3, 0.5, 0.5, 0.8);
  d.gen = { type: 'haus', seed, opts: o as any };
  return { doc: d, spawns: b.spawns, name: inn ? r.pick(['Zum tanzenden Dachs', 'Der letzte Krug', 'Gasthaus Rabenruh', 'Zur nassen Laterne', 'Der schiefe Zapfhahn', 'Zum einäugigen Kater']) : r.pick(['Haus am Mühlweg', 'Haus der Kräuterfrau', 'Hütte des Köhlers', 'Haus des Schreibers']) };
}
