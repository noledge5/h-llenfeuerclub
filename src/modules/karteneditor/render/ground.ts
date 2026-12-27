import type { Pt } from '@/core/types';
import { contours, distanceField, lerp } from '../geo';
import { T, TERRAINS, type Doc } from '../model';
import { hash2, noise2 } from '../rng';
import { INK, linePath, makeCanvas, polyPath, ringPath, stains, wobble, type Ctx } from './drawkit';
import { texture } from './textures';

export interface Region { x0: number; y0: number; x1: number; y1: number }
const M = 6;
const ORDER = [T.land, T.wueste, T.moor, T.forst, T.bergland, T.eis, T.fels, T.hoehle, T.erde, T.sand, T.gras, T.wald, T.acker, T.schnee, T.platten, T.marmor, T.dielen, T.pflaster, T.sumpf, T.wasser, T.tief, T.lava, T.abgrund, T.meer] as number[];
const HARD = new Set<number>(TERRAINS.filter((t) => t.hard).map((t) => t.id));

/** Everything below the objects: ground, hatching, floors, water, paths, walls. Draws only `region` (cells); every stroke depends on its place, so pieces fit together. */
export function renderGround(ctx: Ctx, d: Doc, cell: number, region: Region = { x0: 0, y0: 0, x1: d.w, y1: d.h }) {
  const k = cell, x0 = Math.max(0, region.x0), y0 = Math.max(0, region.y0), x1 = Math.min(d.w, region.x1), y1 = Math.min(d.h, region.y1);
  if (x1 <= x0 || y1 <= y0) return;
  const show = (l: keyof Doc['layers']) => !d.layers[l]?.hidden;
  ctx.save(); ctx.beginPath(); ctx.rect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k); ctx.clip(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const pat = (id: number) => ctx.createPattern(texture(id, k), 'repeat')!;
  ctx.fillStyle = pat(d.base); ctx.fillRect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
  // sampling window with a margin, so that distances at the border are right
  const mx = Math.max(0, Math.floor(x0) - 3), my = Math.max(0, Math.floor(y0) - 3), W = (Math.min(d.w, Math.ceil(x1) + 3) - mx) * M + 1, H = (Math.min(d.h, Math.ceil(y1) + 3) - my) * M + 1;
  const TW = d.w * d.res, TH = d.h * d.res;
  const field = (test: (id: number) => boolean, rough: number) => {
    const f = new Float32Array(W * H), at = (x: number, y: number) => (test(d.terrain[Math.max(0, Math.min(TH - 1, y)) * TW + Math.max(0, Math.min(TW - 1, x))]) ? 1 : 0);
    for (let j = 0; j < H; j++) { const wy = my + j / M, sy = wy * d.res - 0.5, iy = Math.floor(sy), v = sy - iy; for (let i = 0; i < W; i++) { const wx = mx + i / M, sx = wx * d.res - 0.5, ix = Math.floor(sx), u = sx - ix; const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), e = at(ix + 1, iy + 1); const s = a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; f[j * W + i] = s <= 0 ? 0 : s >= 1 ? 1 : s + (noise2(wx * 2.3, wy * 2.3, 7) - 0.5) * rough; } }
    return f;
  };
  const rings = (f: Float32Array, level = 0.5) => contours(pad(f), W + 2, H + 2, level).map((r) => r.map(([x, y]) => [mx + (x - 1) / M, my + (y - 1) / M] as Pt));
  const pad = (f: Float32Array) => { const o = new Float32Array((W + 2) * (H + 2)); for (let j = 0; j < H; j++) o.set(f.subarray(j * W, (j + 1) * W), (j + 1) * (W + 2) + 1); return o; };
  const path = (rs: Pt[][]) => { const p = new Path2D(); for (const r of rs) ringPath(p, thin(r), k); return p; };
  const used = new Set<number>(); for (const t of d.terrain) if (t) used.add(t);
  const world = d.theme === 'welt', rooms = show('raeume') ? d.rooms : [];

  // ---- world: coast with ripples
  let landRings: Pt[][] = [];
  if (world && show('gelaende')) {
    const land = field((t) => t !== 0 && t !== T.meer, 0.55); landRings = rings(land); const lp = path(landRings), dist = distanceField((i) => land[i] > 0.5, W, H);
    ctx.save(); ctx.strokeStyle = 'rgba(66,96,92,.16)'; for (const s of [2.2, 1.5, 0.8]) { ctx.lineWidth = s * k; ctx.stroke(lp); } ctx.restore();
    [[0.34, 0.6, 0.04], [0.72, 0.42, 0.033], [1.2, 0.28, 0.028], [1.8, 0.17, 0.024]].forEach(([lv, a, lw]) => { ctx.strokeStyle = `rgba(44,66,66,${a})`; ctx.lineWidth = lw * k; ctx.stroke(path(rings(neg(dist), -lv * M))); });
    ctx.fillStyle = pat(T.land); ctx.fill(lp);
  }
  // ---- rock: wash and cross-hatching around everything that is open
  const open = d.base === T.fels && (rooms.length || used.size) ? openField() : null;
  function openField() {
    const [c, x] = makeCanvas(W, H); x.fillStyle = '#000'; for (const r of rooms) { x.beginPath(); r.pts.forEach(([px, py], i) => (i ? x.lineTo((px - mx) * M + 0.5, (py - my) * M + 0.5) : x.moveTo((px - mx) * M + 0.5, (py - my) * M + 0.5))); x.fill(); }
    const px = x.getImageData(0, 0, c.width, c.height).data, f = show('gelaende') ? field((t) => t !== 0 && t !== T.fels, 0.34) : new Float32Array(W * H), cave = f.slice();
    for (let i = 0; i < f.length; i++) f[i] = Math.max(f[i], px[i * 4 + 3] / 255);
    return { f, cave };
  }
  if (open) {
    const dist = distanceField((i) => open.f[i] > 0.5, W, H), dAt = (x: number, y: number) => { const i = Math.round((x - mx) * M), j = Math.round((y - my) * M); return i < 0 || j < 0 || i >= W || j >= H ? 9 : dist[j * W + i] / M; };
    const all = path(rings(open.f));
    ctx.strokeStyle = 'rgba(74,48,24,.17)'; for (const s of [2.3, 1.7, 1.1]) { ctx.lineWidth = s * k; ctx.stroke(all); }
    const step = 0.36, rock = 'rgba(186,160,115,.93)';
    for (let j = Math.floor((y0 - 1) / step); j < (y1 + 1) / step; j++) for (let i = Math.floor((x0 - 1) / step); i < (x1 + 1) / step; i++) {
      const px = (i + hash2(i, j, 1)) * step, py = (j + hash2(i, j, 2)) * step, e = dAt(px, py);
      if (e < 0.02 || e > 0.62 + hash2(i, j, 3) * 0.34) continue;
      const a = hash2(i, j, 4) * Math.PI, ux = Math.cos(a), uy = Math.sin(a), L = 0.2 + hash2(i, j, 5) * 0.09, gap = 0.092;
      ctx.beginPath(); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (px + ux * L * s - uy * gap * 1.9 * t) * k, Y = (py + uy * L * s + ux * gap * 1.9 * t) * k; s === -1 && t === -1 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); } ctx.fillStyle = rock; ctx.fill();
      ctx.beginPath(); for (let n = -1.5; n <= 1.5; n++) { const o = n * gap, l1 = L * (0.8 + hash2(i, j, 10 + n * 2) * 0.35), l2 = L * (0.8 + hash2(i, j, 20 + n * 2) * 0.35); ctx.moveTo((px - ux * l1 - uy * o) * k, (py - uy * l1 + ux * o) * k); ctx.lineTo((px + ux * l2 - uy * o) * k, (py + uy * l2 + ux * o) * k); } ctx.strokeStyle = 'rgba(38,24,14,.82)'; ctx.lineWidth = Math.max(0.7, 0.026 * k); ctx.stroke();
    }
  }
  // ---- rooms
  const roomPath = new Path2D();
  for (const r of rooms) { ctx.beginPath(); polyPath(ctx, r.pts, k); ctx.fillStyle = pat(r.floor); ctx.fill(); polyPath(roomPath, r.pts, k); }
  // ---- painted ground
  if (show('gelaende')) for (const id of ORDER) {
    if (!used.has(id) || (world && id === T.land)) continue;
    const hard = HARD.has(id), f = field((t) => t === id, hard ? 0.34 : 1.05);
    if (id === T.fels) { const p = path(rings(f)); ctx.fillStyle = pat(id); ctx.fill(p); ctx.strokeStyle = INK; ctx.lineWidth = 0.07 * k; ctx.stroke(p); continue; }
    if (!hard) { ctx.save(); if (world) ctx.clip(path(landRings)); soft(f, id); ctx.restore(); continue; }
    const rs = rings(f), p = path(rs), dist = distanceField((i) => f[i] <= 0.5, W, H);
    const wet = id === T.wasser || id === T.tief || id === T.sumpf;
    if (wet) { ctx.strokeStyle = 'rgba(92,66,36,.30)'; ctx.lineWidth = 0.42 * k; ctx.stroke(p); ctx.strokeStyle = 'rgba(214,190,140,.55)'; ctx.lineWidth = 0.22 * k; ctx.stroke(p); }
    if (id === T.lava) { ctx.save(); ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 0.7 * k; ctx.strokeStyle = 'rgba(255,130,40,.75)'; ctx.lineWidth = 0.16 * k; ctx.stroke(p); ctx.stroke(p); ctx.restore(); ctx.strokeStyle = '#3a1a10'; ctx.lineWidth = 0.3 * k; ctx.stroke(p); }
    ctx.fillStyle = pat(id); ctx.fill(p);
    ctx.save(); ctx.clip(p);
    if (wet) { ctx.strokeStyle = 'rgba(16,40,46,.16)'; for (const s of [1.1, 0.7, 0.35]) { ctx.lineWidth = s * k; ctx.stroke(p); } [[0.2, 0.55], [0.44, 0.36], [0.78, 0.22]].forEach(([lv, a]) => { ctx.strokeStyle = `rgba(226,240,226,${a})`; ctx.lineWidth = Math.max(0.7, 0.03 * k); ctx.stroke(path(rings(dist, lv * M))); }); }
    if (id === T.abgrund) { ctx.strokeStyle = 'rgba(150,120,86,.30)'; for (const s of [1.5, 0.95, 0.45]) { ctx.lineWidth = s * k; ctx.stroke(p); } ctx.beginPath(); for (const r of rs) for (let i = 0; i < r.length; i += 2) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = 0.3 + hash2(Math.round(a[0] * 9), Math.round(a[1] * 9)) * 0.55, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; for (const s of [1, -1]) { ctx.moveTo(a[0] * k, a[1] * k); ctx.lineTo((a[0] + nx * n * s) * k, (a[1] + ny * n * s) * k); } } ctx.strokeStyle = 'rgba(8,5,4,.85)'; ctx.lineWidth = 0.03 * k; ctx.stroke(); }
    if (id === T.lava) { ctx.strokeStyle = 'rgba(48,16,8,.5)'; ctx.lineWidth = 0.4 * k; ctx.stroke(p); ctx.strokeStyle = 'rgba(255,214,110,.7)'; ctx.lineWidth = 0.05 * k; ctx.stroke(path(rings(dist, 0.3 * M))); }
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 0.055 * k); ctx.stroke(p);
  }
  function soft(f: Float32Array, id: number) {
    const [mc, mctx] = makeCanvas(W, H), im = mctx.createImageData(W, H); let any = false;
    for (let i = 0; i < f.length; i++) { const v = Math.max(0, Math.min(1, (f[i] - 0.34) / 0.32)); if (v) { im.data[i * 4 + 3] = v * v * (3 - 2 * v) * 255; any = true; } }
    if (!any) return; mctx.putImageData(im, 0, 0);
    const ow = Math.ceil((x1 - x0) * k) + 2, oh = Math.ceil((y1 - y0) * k) + 2, [oc, o] = makeCanvas(ow, oh), ox = Math.floor(x0 * k), oy = Math.floor(y0 * k);
    o.translate(-ox, -oy); o.fillStyle = o.createPattern(texture(id, k), 'repeat')!; o.fillRect(ox, oy, ow, oh); o.globalCompositeOperation = 'destination-in'; o.imageSmoothingQuality = 'high'; o.drawImage(mc, (mx - 0.5 / M) * k, (my - 0.5 / M) * k, (W * k) / M, (H * k) / M);
    ctx.drawImage(oc, ox, oy);
  }
  // ---- cave rim
  if (open && show('gelaende')) {
    const rs = rings(open.cave).filter((r) => r.length > 4), p = path(rs), out = new Path2D(); out.rect((x0 - 4) * k, (y0 - 4) * k, (x1 - x0 + 8) * k, (y1 - y0 + 8) * k); out.addPath(roomPath);
    ctx.save(); if (rooms.length) ctx.clip(out, 'evenodd');
    ctx.save(); ctx.clip(p); ctx.strokeStyle = 'rgba(40,24,12,.15)'; for (const s of [1.5, 1, 0.5]) { ctx.lineWidth = s * k; ctx.stroke(p); } ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.13 * k; ctx.stroke(p); ctx.lineWidth = 0.06 * k; ctx.beginPath(); for (const r of rs) for (let i = 0; i < r.length; i += 3) { const a = r[i], h = hash2(Math.round(a[0] * 7), Math.round(a[1] * 7), 3); if (h > 0.45) continue; const b = r[(i + 2) % r.length]; ctx.moveTo(a[0] * k, a[1] * k); ctx.lineTo(b[0] * k + (h - 0.2) * 0.2 * k, b[1] * k + (h - 0.2) * 0.2 * k); } ctx.stroke();
    ctx.restore();
  }
  // ---- paths and rivers
  if (show('raeume')) for (const kind of ['grenze', 'weg', 'strasse', 'bach', 'fluss'] as const) for (const p of d.paths) { if (p.kind !== kind) continue; world ? worldPath(ctx, p.pts, p.kind, p.width, k) : groundPath(ctx, p.pts, p.kind, p.width, k, pat); }
  if (world && landRings.length) {
    const lp = path(landRings); ctx.save(); ctx.clip(lp); ctx.strokeStyle = 'rgba(110,72,34,.13)'; for (const s of [1.6, 1, 0.5]) { ctx.lineWidth = s * k; ctx.stroke(lp); } ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.075 * k; ctx.stroke(lp);
  }
  // ---- large stains, then walls
  { const st = stains(Math.ceil(x1 - x0) + 2, Math.ceil(y1 - y0) + 2, 11, Math.floor(x0) - 1, Math.floor(y0) - 1, d.base === T.fels || world); ctx.globalAlpha = 0.62; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(st, (Math.floor(x0) - 1) * k, (Math.floor(y0) - 1) * k, (st.width / 3) * k, (st.height / 3) * k); ctx.globalAlpha = 1; }
  if (show('waende')) walls(ctx, d, k, roomPath);
  if (world) frame(ctx, d, k);
  ctx.restore();
}
const neg = (f: Float32Array) => f.map((v) => -v);
const thin = (r: Pt[]) => (r.length > 24 ? r.filter((_, i) => i % 2 === 0) : r);

function groundPath(ctx: Ctx, pts: Pt[], kind: string, w: number, k: number, pat: (id: number) => CanvasPattern) {
  const wet = kind === 'bach' || kind === 'fluss', edge = (off: number): Path2D => { const p = new Path2D(), L: Pt[] = [], R: Pt[] = []; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, n1 = noise2(pts[i][0] * 1.6, pts[i][1] * 1.6, 3) - 0.5, n2 = noise2(pts[i][0] * 1.6 + 50, pts[i][1] * 1.6, 4) - 0.5, h1 = w / 2 * (1 + n1 * 0.55) + off, h2 = w / 2 * (1 + n2 * 0.55) + off; L.push([pts[i][0] + nx * h1, pts[i][1] + ny * h1]); R.push([pts[i][0] - nx * h2, pts[i][1] - ny * h2]); } linePath(p, L, k); const back = R.reverse(); p.lineTo(back[0][0] * k, back[0][1] * k); for (let i = 1; i < back.length - 1; i++) p.quadraticCurveTo(back[i][0] * k, back[i][1] * k, (back[i][0] + back[i + 1][0]) / 2 * k, (back[i][1] + back[i + 1][1]) / 2 * k); p.closePath(); return p; };
  const e = edge(0);
  if (wet) {
    ctx.fillStyle = 'rgba(92,66,36,.28)'; ctx.fill(edge(0.32)); ctx.fillStyle = pat(T.sand); ctx.fill(edge(0.17)); ctx.fillStyle = pat(T.wasser); ctx.fill(e);
    ctx.save(); ctx.clip(e); ctx.strokeStyle = 'rgba(16,40,46,.16)'; for (const s of [0.9, 0.55, 0.28]) { ctx.lineWidth = s * k; ctx.stroke(e); } ctx.strokeStyle = 'rgba(226,240,226,.45)'; ctx.lineWidth = Math.max(0.7, 0.03 * k); ctx.stroke(edge(-0.2)); if (w > 1.6) { ctx.strokeStyle = 'rgba(226,240,226,.25)'; ctx.stroke(edge(-0.48)); }
    ctx.beginPath(); for (let i = 2; i < pts.length - 3; i += 4) { const o = (hash2(i, 5) - 0.5) * w * 0.5; ctx.moveTo((pts[i][0] + o) * k, (pts[i][1] + o) * k); ctx.lineTo((pts[i + 2][0] + o) * k, (pts[i + 2][1] + o) * k); } ctx.strokeStyle = 'rgba(235,246,236,.4)'; ctx.lineWidth = Math.max(0.7, 0.028 * k); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 0.05 * k); ctx.stroke(e); return;
  }
  ctx.fillStyle = 'rgba(80,56,28,.26)'; ctx.fill(edge(0.2)); ctx.fillStyle = pat(kind === 'strasse' ? T.pflaster : T.erde); ctx.fill(e);
  ctx.save(); ctx.setLineDash([0.5 * k, 0.22 * k, 0.12 * k, 0.3 * k]); ctx.strokeStyle = 'rgba(48,30,16,.62)'; ctx.lineWidth = Math.max(0.8, 0.035 * k); ctx.stroke(e); ctx.setLineDash([1.1 * k, 0.8 * k]); ctx.strokeStyle = 'rgba(70,46,22,.28)'; ctx.lineWidth = 0.09 * k; if (kind === 'weg') { ctx.stroke(edge(-w * 0.27)); } ctx.restore();
}
function worldPath(ctx: Ctx, pts: Pt[], kind: string, w: number, k: number) {
  if (kind === 'fluss' || kind === 'bach') { for (let i = 0; i < pts.length - 1; i++) { const t = i / pts.length, lw = w * (0.35 + 0.85 * t); ctx.beginPath(); ctx.moveTo(pts[i][0] * k, pts[i][1] * k); ctx.lineTo(pts[i + 1][0] * k, pts[i + 1][1] * k); ctx.strokeStyle = 'rgba(38,58,60,.9)'; ctx.lineWidth = (lw + 0.05) * k; ctx.stroke(); } for (let i = 0; i < pts.length - 1; i++) { const lw = w * (0.35 + (0.85 * i) / pts.length); ctx.beginPath(); ctx.moveTo(pts[i][0] * k, pts[i][1] * k); ctx.lineTo(pts[i + 1][0] * k, pts[i + 1][1] * k); ctx.strokeStyle = '#8fb0a6'; ctx.lineWidth = lw * k; ctx.stroke(); } return; }
  ctx.save(); ctx.beginPath(); linePath(ctx, pts, k); if (kind === 'grenze') { ctx.setLineDash([0.32 * k, 0.16 * k, 0.05 * k, 0.16 * k]); ctx.strokeStyle = 'rgba(150,40,34,.75)'; ctx.lineWidth = 0.07 * k; } else { ctx.setLineDash(kind === 'weg' ? [0.16 * k, 0.17 * k] : [0.34 * k, 0.14 * k]); ctx.strokeStyle = 'rgba(96,54,26,.9)'; ctx.lineWidth = (kind === 'weg' ? 0.05 : 0.07) * k; } ctx.stroke(); ctx.restore();
}
function walls(ctx: Ctx, d: Doc, k: number, roomPath: Path2D) {
  const list = d.walls.filter((w) => !w.hide && w.kind !== 'gelaende'); if (!list.length) return;
  const wood = d.wallStyle === 'holz', solid = list.filter((w) => w.kind === 'wand' || w.kind === 'geheimtuer'), holes = list.filter((w) => w.kind === 'tuer' || w.kind === 'fenster');
  const p = new Path2D(), all = new Path2D(); for (const w of solid) { wobble(p, w.a, w.b, k); wobble(all, w.a, w.b, k); } for (const w of holes) wobble(all, w.a, w.b, k);
  // soft shade inside
  ctx.save(); if (d.rooms.length) ctx.clip(roomPath); ctx.strokeStyle = 'rgba(34,18,8,.13)'; for (const s of [1.5, 1, 0.62]) { ctx.lineWidth = s * k; ctx.stroke(all); } ctx.restore();
  ctx.lineCap = 'square'; ctx.strokeStyle = INK; ctx.lineWidth = 0.3 * k; ctx.stroke(p); ctx.strokeStyle = wood ? '#7a5130' : '#8b7f6d'; ctx.lineWidth = 0.19 * k; ctx.stroke(p); ctx.strokeStyle = wood ? 'rgba(214,160,100,.4)' : 'rgba(240,228,200,.42)'; ctx.lineWidth = 0.05 * k; ctx.stroke(p);
  ctx.beginPath(); for (const w of solid) { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), ux = (w.b[0] - w.a[0]) / (l || 1), uy = (w.b[1] - w.a[1]) / (l || 1), st = wood ? 1.5 : 0.42; for (let t = st / 2; t < l; t += st) { const q = t + (hash2(Math.round((w.a[0] + ux * t) * 10), Math.round((w.a[1] + uy * t) * 10)) - 0.5) * 0.18, x = w.a[0] + ux * q, y = w.a[1] + uy * q; ctx.moveTo((x - uy * 0.09) * k, (y + ux * 0.09) * k); ctx.lineTo((x + uy * 0.09) * k, (y - ux * 0.09) * k); } } ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(36,23,16,.8)'; ctx.lineWidth = Math.max(0.8, 0.03 * k); ctx.stroke();
  for (const w of holes) {
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), m = lerp(w.a, w.b, 0.5); ctx.save(); ctx.translate(m[0] * k, m[1] * k); ctx.rotate(Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0])); const L = l * k, u = k; ctx.lineJoin = 'round';
    if (w.kind === 'fenster') { ctx.fillStyle = INK; ctx.fillRect(-L / 2, -0.15 * u, L, 0.3 * u); ctx.fillStyle = wood ? '#7a5130' : '#8b7f6d'; ctx.fillRect(-L / 2, -0.1 * u, L, 0.2 * u); ctx.fillStyle = '#cfe3dc'; ctx.strokeStyle = INK; ctx.lineWidth = 0.03 * u; ctx.beginPath(); ctx.rect(-L * 0.4, -0.055 * u, L * 0.8, 0.11 * u); ctx.fill(); ctx.stroke(); }
    else {
      ctx.fillStyle = '#6f6455'; ctx.fillRect(-L / 2, -0.12 * u, L, 0.24 * u); ctx.fillStyle = 'rgba(30,16,8,.35)'; ctx.fillRect(-L / 2, -0.12 * u, L, 0.24 * u);
      ctx.beginPath(); ctx.rect(-L * 0.4, -0.085 * u, L * 0.8, 0.17 * u); ctx.fillStyle = '#9a6234'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * u; ctx.stroke(); ctx.beginPath(); for (const t of [-0.2, 0, 0.2]) { ctx.moveTo(t * L, -0.085 * u); ctx.lineTo(t * L, 0.085 * u); } ctx.lineWidth = 0.02 * u; ctx.stroke(); ctx.fillStyle = '#e0b25a'; ctx.beginPath(); ctx.arc(L * 0.3, 0, 0.035 * u, 0, 7); ctx.fill();
      ctx.fillStyle = wood ? '#5d3c22' : '#a39783'; ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * u; for (const s of [-1, 1]) { ctx.beginPath(); ctx.rect(s * L * 0.5 - 0.1 * u, -0.19 * u, 0.2 * u, 0.38 * u); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.lineCap = 'round';
}
function frame(ctx: Ctx, d: Doc, k: number) {
  const W = d.w * k, H = d.h * k, o = 0.28 * k, i = 0.72 * k; ctx.save();
  ctx.fillStyle = '#e3cd9b'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(i, i, W - 2 * i, H - 2 * i); ctx.fill('evenodd');
  ctx.strokeStyle = INK; ctx.lineWidth = 0.055 * k; ctx.strokeRect(o, o, W - 2 * o, H - 2 * o); ctx.lineWidth = 0.09 * k; ctx.strokeRect(i, i, W - 2 * i, H - 2 * i);
  ctx.fillStyle = 'rgba(70,40,20,.85)'; const b = 0.12 * k, n = Math.round(d.w / 2), m = Math.round(d.h / 2), sx = (W - 2 * i) / n, sy = (H - 2 * i) / m, g = (o + i) / 2 - b / 2;
  for (let q = 0; q < n; q += 2) { ctx.fillRect(i + q * sx, g, sx, b); ctx.fillRect(i + q * sx, H - g - b, sx, b); } for (let q = 0; q < m; q += 2) { ctx.fillRect(g, i + q * sy, b, sy); ctx.fillRect(W - g - b, i + q * sy, b, sy); }
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72); v.addColorStop(0, 'rgba(90,50,16,0)'); v.addColorStop(1, 'rgba(84,46,14,.34)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); ctx.restore();
}
