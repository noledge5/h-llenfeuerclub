import type { Id, Pt } from '@/core/types';
import { contours, distanceField } from '@/modules/karteneditor/geo';
import { packTerrain, unpackTerrain } from '@/modules/karteneditor/model';
import { noise2 } from '../art';

/** Who owns which land, and when. Pure. A fine raster lies over the map, each cell belongs to one realm or to nobody (0). */
export interface Realm { k: number; name: string; color: string; factionId?: Id | null; placeId?: Id | null; /** undefined: as well known as the kingdom or faction behind it */ geheim?: boolean }
/** The borders from one moment on, until the next one. */
export interface Stand { id: Id; at: number; name: string; /** the group reads this too */ text?: string; cells: string; /** has not happened yet */ geplant?: boolean; /** happened, but the group is not shown it */ geheim?: boolean; eventId?: Id | null }
export interface Macht { gw: number; gh: number; realms: Realm[]; staende: Stand[]; /** somebody pointed at the water, in cells of the raster */ wasser?: Pt | null }
export const RASTER = 240, MAX_REALMS = 24;
export const PALETTE = ['#b23a2a', '#2c5fa3', '#2f7d4b', '#8a4aa0', '#c4851a', '#1f8586', '#7d4e2a', '#b8447c', '#66701f', '#474a86', '#a35a4a', '#3c6d8c'];

export const pack = packTerrain;
export const unpack = (s: string, m: { gw: number; gh: number }) => unpackTerrain(s, m.gw * m.gh);
export const rasterFor = (w: number, h: number) => ({ gw: RASTER, gh: Math.max(24, Math.min(480, Math.round((RASTER * h) / w))) });
export const byTime = (l: Stand[]) => [...l].sort((a, b) => a.at - b.at);
/** What holds today: the last thing that really happened. */
export const currentStand = (m: Macht | undefined, now: number): Stand | undefined => byTime(m?.staende ?? []).filter((s) => !s.geplant && s.at <= now).pop();
/** May the players look at it? What is only planned stays at home, whatever the switch says. */
export const isPublic = (s: Stand, now: number) => !s.geplant && !s.geheim && s.at <= now;
type Quelle = { id: Id; name: string; visibility: string; data: any; image?: Id | null; deletedAt?: number | null };
/** Name, coat of arms and secrecy of a realm come live from the kingdom and the faction behind it. */
export function realmInfo<T extends Quelle>(r: Realm, find: (id: Id) => T | undefined): { name: string; faction?: T; known: boolean } {
  const get = (id?: Id | null) => { const e = id ? find(id) : undefined; return e?.deletedAt ? undefined : e; }, place = get(r.placeId), faction = get(r.factionId), e = place ?? faction;
  return { name: e?.name ?? r.name, faction, known: r.geheim === undefined ? (e ? e.visibility === 'players' : !r.factionId && !r.placeId) : !r.geheim };
}

// ------------------------------------------------------------------ places in time
export interface PlaceTime { state?: string; stateLog?: { at: number; state: string }[]; /** stands here since; missing = always */ seit?: number | null }
/** Was the place there at that time, and in what shape? The past before the first entry is unknown. */
export function placeAt(d: PlaceTime, at: number, now: number): { da: boolean; state?: string } {
  if (at >= now) return { da: d.seit == null || d.seit <= at, state: d.state };
  const last = [...(d.stateLog ?? [])].sort((a, b) => a.at - b.at).filter((s) => s.at <= at).pop();
  return { da: d.seit == null || d.seit <= at, state: last?.state };
}

// ------------------------------------------------------------------ land and sea, read from the picture
/**
 * `rgb`: the picture at 3 × 3 samples per cell (RGBA). Finds the colour of the sea at the edge of the picture or where
 * somebody pointed, and everything of that colour that hangs together with it. null = the picture shows no clear sea.
 */
export function landFrom(rgb: ArrayLike<number>, gw: number, gh: number, wasser?: Pt | null): Uint8Array | null {
  const n = gw * gh, col = new Float32Array(n * 3), W = gw * 3;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    // the middle brightness of nine: ink lines and little trees do not count
    const s: [number, number][] = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = ((y * 3 + j) * W + x * 3 + i) * 4; s.push([rgb[p] + rgb[p + 1] + rgb[p + 2], p]); }
    const p = s.sort((a, b) => a[0] - b[0])[5][1]; for (let c = 0; c < 3; c++) col[(y * gw + x) * 3 + c] = rgb[p + c];
  }
  const start: number[] = [];
  if (wasser) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = Math.round(wasser[0]) + i, y = Math.round(wasser[1]) + j; if (x >= 0 && y >= 0 && x < gw && y < gh) start.push(y * gw + x); } } else { for (let x = 0; x < gw; x++) start.push(x, (gh - 1) * gw + x); for (let y = 0; y < gh; y++) start.push(y * gw, y * gw + gw - 1); }
  if (!start.length) return null;
  const mid = (ids: number[]) => [0, 1, 2].map((c) => { const v = ids.map((i) => col[i * 3 + c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const sea = mid(start), far = Array.from({ length: n }, (_, i) => i).sort((a, b) => away(b) - away(a)).slice(0, Math.ceil(n * 0.3)), land = mid(far);
  function away(i: number) { return Math.hypot(col[i * 3] - sea[0], col[i * 3 + 1] - sea[1], col[i * 3 + 2] - sea[2]); }
  const ax = [0, 1, 2].map((c) => land[c] - sea[c]), len = Math.hypot(...ax); if (len < 14) return null;
  // position between sea (0) and land (1), then the gap that parts the two best
  const pos = new Float32Array(n); for (let i = 0; i < n; i++) pos[i] = ((col[i * 3] - sea[0]) * ax[0] + (col[i * 3 + 1] - sea[1]) * ax[1] + (col[i * 3 + 2] - sea[2]) * ax[2]) / (len * len);
  const BINS = 80, hist = new Float32Array(BINS), at = (v: number) => Math.max(0, Math.min(BINS - 1, Math.floor(((v + 0.7) / 2.4) * BINS))); let all = 0;
  for (const v of pos) { hist[at(v)]++; all += at(v); }
  let w0 = 0, s0 = 0, best = -1, from = 0, to = 0; for (let b = 0; b < BINS - 1; b++) { w0 += hist[b]; s0 += b * hist[b]; const w1 = n - w0; if (!w0 || !w1) continue; const v = w0 * w1 * (s0 / w0 - (all - s0) / w1) ** 2; if (v > best * 1.0001) { best = v; from = to = b; } else if (v > best * 0.9999) to = b; }
  const cut = ((from + to) / 2 + 1) / BINS * 2.4 - 0.7, wet = (i: number) => pos[i] < cut;
  const out = new Uint8Array(n).fill(1), seen = new Uint8Array(n), begin = new Set(start);
  let water = 0;
  for (let i = 0; i < n; i++) if (!seen[i] && wet(i)) {
    const part = [i]; let edge = false; seen[i] = 1;
    for (let q = 0; q < part.length; q++) { const p = part[q], x = p % gw; if (begin.has(p)) edge = true; for (const o of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) if (o >= 0 && o < n && !seen[o] && wet(o)) { seen[o] = 1; part.push(o); } }
    if ((edge && part.length > 12) || part.length > n * 0.012) { for (const p of part) out[p] = 0; water += part.length; }
  }
  return water < n * 0.02 || water > n * 0.97 ? null : out;
}

// ------------------------------------------------------------------ painting
/** A stroke of the brush in cells of the raster. Changes `cells`, tells whether anything changed. */
export function paint(cells: Uint8Array, gw: number, gh: number, a: Pt, b: Pt, r: number, k: number, land?: Uint8Array | null): boolean {
  let hit = false; const vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy;
  for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); y <= Math.min(gh - 1, Math.ceil(Math.max(a[1], b[1]) + r)); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); x <= Math.min(gw - 1, Math.ceil(Math.max(a[0], b[0]) + r)); x++) {
    const px = x + 0.5 - a[0], py = y + 0.5 - a[1], t = l ? Math.max(0, Math.min(1, (px * vx + py * vy) / l)) : 0, i = y * gw + x;
    if (Math.hypot(px - t * vx, py - t * vy) > r || cells[i] === k || (k && land && !land[i])) continue;
    cells[i] = k; hit = true;
  }
  return hit;
}
/** Everything that hangs together and belongs to the same realm as the cell somebody touched. */
export function fill(cells: Uint8Array, gw: number, gh: number, at: Pt, k: number, land?: Uint8Array | null): number {
  const x0 = Math.floor(at[0]), y0 = Math.floor(at[1]); if (x0 < 0 || y0 < 0 || x0 >= gw || y0 >= gh) return 0;
  const s = y0 * gw + x0, old = cells[s]; if (old === k || (k && land && !land[s])) return 0;
  const todo = [s]; cells[s] = k; let n = 1;
  while (todo.length) { const p = todo.pop()!, x = p % gw; for (const o of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) if (o >= 0 && o < cells.length && cells[o] === old && !(k && land && !land[o])) { cells[o] = k; n++; todo.push(o); } }
  return n;
}
/** Owner of a spot. Harbours stand with one foot in the water, so the neighbourhood counts too. */
export function ownerAt(cells: Uint8Array, gw: number, gh: number, x: number, y: number, reach = 4): number {
  let best = 0, d = Infinity; const cx = Math.floor(x), cy = Math.floor(y);
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const X = cx + i, Y = cy + j, q = i * i + j * j; if (X < 0 || Y < 0 || X >= gw || Y >= gh || q >= d || q > reach * reach) continue; const v = cells[Y * gw + X]; if (v) { best = v; d = q; } else if (!q) d = 7; }
  return best;
}

// ------------------------------------------------------------------ drafts
export interface Seed { x: number; y: number; k: number; /** 0 … 100 */ macht?: number }
/** A first draft: every realm grows from its places over the land, the strong ones faster. Hills and forests bend the borders. */
export function grow(gw: number, gh: number, seeds: Seed[], land: Uint8Array | null, seed = 1, reach = 0.2): Uint8Array {
  const n = gw * gh, out = new Uint8Array(n), cost = new Float32Array(n).fill(Infinity), noise = noise2(seed), heap: [number, number, number][] = [];
  const push = (e: [number, number, number]) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const rough = Float32Array.from({ length: n }, (_, i) => 0.35 + Math.max(0, noise(((i % gw) / gw) * 9, (((i / gw) | 0) / gw) * 9, 4) - 0.3) * 4);
  const speed = new Map(seeds.map((s, i) => [i, 0.55 + (s.macht ?? 40) / 80])), who = new Int16Array(n).fill(-1), max = gw * reach;
  seeds.forEach((s, i) => { const p = Math.min(gh - 1, Math.max(0, Math.floor(s.y))) * gw + Math.min(gw - 1, Math.max(0, Math.floor(s.x))); if (cost[p] > 0) { cost[p] = 0; push([0, p, i]); } });
  while (heap.length) {
    const [c, p, s] = pop(); if (who[p] >= 0) continue; who[p] = s; const x = p % gw, y = (p / gw) | 0;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const X = x + i, Y = y + j, o = Y * gw + X; if (X < 0 || Y < 0 || X >= gw || Y >= gh || who[o] >= 0) continue;
      const next = c + (Math.hypot(i, j) * rough[o] * (land && !land[o] ? 4 : 1)) / speed.get(s)!;
      if (next < cost[o] && next < max) { cost[o] = next; push([next, o, s]); }
    }
  }
  for (let i = 0; i < n; i++) if (who[i] >= 0 && (!land || land[i])) out[i] = seeds[who[i]].k;
  return out;
}
/**
 * A place changes hands, and the land around it goes along: everything nearer to it than to any other place of its old
 * owner. Returns a new raster.
 */
export function takeOver(cells: Uint8Array, gw: number, gh: number, places: Pt[], at: number, k: number, land?: Uint8Array | null, seed = 7): Uint8Array {
  const out = cells.slice(), [px, py] = places[at], old = ownerAt(cells, gw, gh, px, py), noise = noise2(seed), R = gw * (old ? 0.17 : 0.1);
  if (old === k) return out;
  const rivals = places.filter((p, i) => i !== at && Math.hypot(p[0] - px, p[1] - py) > 1.5 && ownerAt(cells, gw, gh, p[0], p[1]) === old);
  const mine = (i: number) => {
    const x = (i % gw) + 0.5, y = ((i / gw) | 0) + 0.5; if (cells[i] !== old || (land && !land[i])) return false;
    const u = x + (noise(x / 26, y / 26, 3) - 0.44) * 26, v = y + (noise(x / 26 + 90, y / 26, 3) - 0.44) * 26, d = Math.hypot(u - px, v - py), near = Math.hypot(x - px, y - py) < 4.5;
    return near || (d < R && rivals.every((r) => Math.hypot(u - r[0], v - r[1]) > d));
  };
  // only what hangs together with the place itself
  const todo: number[] = [], seen = new Uint8Array(cells.length);
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = Math.floor(px) + i, y = Math.floor(py) + j, p = y * gw + x; if (x >= 0 && y >= 0 && x < gw && y < gh && Math.hypot(i, j) < 4.5 && mine(p)) { seen[p] = 1; todo.push(p); } }
  while (todo.length) { const p = todo.pop()!, x = p % gw; out[p] = k; for (const o of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) if (o >= 0 && o < cells.length && !seen[o] && mine(o)) { seen[o] = 1; todo.push(o); } }
  return out;
}
/** Share of the land per realm, 0 … 1 */
export function shares(cells: Uint8Array, land?: Uint8Array | null): Map<number, number> {
  const out = new Map<number, number>(); let n = 0;
  for (let i = 0; i < cells.length; i++) { if (land && !land[i] && !cells[i]) continue; n++; if (cells[i]) out.set(cells[i], (out.get(cells[i]) ?? 0) + 1); }
  for (const [k, v] of out) out.set(k, v / n);
  return out;
}
/** Which realms share a border. A number of cells for each pair, both ways. */
export function neighbours(cells: Uint8Array, gw: number, gh: number): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>(), add = (a: number, b: number) => { const m = out.get(a) ?? new Map<number, number>(); m.set(b, (m.get(b) ?? 0) + 1); out.set(a, m); };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const a = cells[y * gw + x]; for (const o of [x < gw - 2 ? y * gw + x + 2 : -1, y < gh - 2 ? (y + 2) * gw + x : -1]) if (o >= 0 && cells[o] !== a) { add(a, cells[o]); add(cells[o], a); } }
  return out;
}

// ------------------------------------------------------------------ what could happen
export interface Zug { /** who wins, 0 = nobody */ von: number; /** who loses, 0 = nobody */ an: number; place: number; art: 'angriff' | 'beitritt' | 'aufstand' | 'landnahme'; name: string; text: string }
export interface Kraft { k: number; name: string; macht: number; /** view of others, -100 … 100 */ zu: (k: number) => number }
const pick = <T,>(l: T[], r: () => number) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
/** Moves that fit the borders, the power and the feuds of the realms, best first with some luck. Nothing happens by itself. */
/** Names with an article inside a sentence: an die Südfürsten, an den Kult. */
export const an4 = (name: string) => name.replace(/^(Der|Die|Das) /, (_, a: string) => `${a === 'Der' ? 'den' : a.toLowerCase()} `);
export function whatIf(cells: Uint8Array, gw: number, gh: number, places: { x: number; y: number; name: string; capital?: boolean }[], kraft: Kraft[], r: () => number): Zug[] {
  const near = neighbours(cells, gw, gh), of = (k: number) => kraft.find((x) => x.k === k), out: { z: Zug; w: number }[] = [];
  places.forEach((p, i) => {
    const an = ownerAt(cells, gw, gh, p.x, p.y), b = of(an);
    for (const a of kraft) {
      if (a.k === an || (!near.get(a.k)?.get(an) && an)) continue;
      // how far is it to the border?
      let d = Infinity; for (let j = -36; j <= 36; j += 2) for (let q = -36; q <= 36; q += 2) { const x = Math.floor(p.x) + q, y = Math.floor(p.y) + j; if (x >= 0 && y >= 0 && x < gw && y < gh && cells[y * gw + x] === a.k) d = Math.min(d, Math.hypot(q, j)); }
      if (d > 36) continue;
      const feud = b ? -Math.min(a.zu(an), b.zu(a.k)) : 0, w = (1.4 - d / 36) * (p.capital ? 0.25 : 1) * (0.4 + r());
      if (!b) out.push({ w: w * 0.8, z: { von: a.k, an, place: i, art: 'landnahme', name: `${p.name} geht an ${an4(a.name)}`, text: pick(['Über den Dächern weht ein neues Banner. Niemand widerspricht laut.', `Erst kamen Händler, dann Wachen, dann Steuern. Am Ende ging ${p.name} an ${an4(a.name)}.`], r) } });
      else if (feud < -25) out.push({ w: w * (0.35 + a.macht / 200), z: { von: a.k, an, place: i, art: 'beitritt', name: `${p.name} wechselt die Seite`, text: pick([`Ohne einen Schwertstreich geht ${p.name} an ${an4(a.name)}. Im Vertrag steht warum, aber wer liest schon Verträge.`, `Eine Hochzeit, eine Mitgift: ${p.name} geht an ${an4(a.name)}.`], r) } });
      else out.push({ w: w * (0.5 + Math.max(0, feud) / 70) * (0.5 + a.macht / Math.max(20, b.macht)), z: { von: a.k, an, place: i, art: 'angriff', name: `${p.name} fällt`, text: pick(['Im Morgengrauen überschreiten Truppen die Grenze. Am Abend weht über dem Ort ein fremdes Banner.', `Drei Tage Belagerung, dann öffnet jemand von innen das Tor: ${p.name} fällt an ${an4(a.name)}.`, `Die Besatzung zieht ab, um Schlimmeres zu verhindern. ${p.name} geht an ${an4(a.name)}.`], r) } });
    }
    if (b && !p.capital) out.push({ w: 0.28 * (0.3 + r()) * (1.3 - b.macht / 100), z: { von: 0, an, place: i, art: 'aufstand', name: `Aufstand in ${p.name}`, text: pick([`Zu viele Abgaben, ein zu kalter Winter: ${p.name} jagt die Vögte davon und regiert sich selbst.`, `Das Zollhaus brennt, und niemand löscht. ${p.name} zahlt keine Abgaben mehr an ${an4(b.name)}.`], r) } });
  });
  return out.sort((a, b) => b.w - a.w).map((x) => x.z);
}

// ------------------------------------------------------------------ from raster to lines
/** Signed distance to the border for every realm, positive inside. Two of these can be mixed, so borders walk instead of jump. */
export type Fields = Map<number, Float32Array>;
const FAR = 26;
function soften(f: Float32Array, w: number, h: number) { const t = new Float32Array(f.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (f[y * w + Math.max(0, x - 1)] + 2 * f[i] + f[y * w + Math.min(w - 1, x + 1)]) / 4; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; f[i] = (t[Math.max(0, y - 1) * w + x] + 2 * t[i] + t[Math.min(h - 1, y + 1) * w + x]) / 4; } }
export function fieldsOf(cells: Uint8Array, gw: number, gh: number): Fields {
  const out: Fields = new Map(), ks = new Set(cells);
  for (const k of ks) {
    const f = new Float32Array(cells.length);
    if (ks.size === 1) f.fill(FAR);
    else { const inside = distanceField((i) => cells[i] !== k, gw, gh), outside = distanceField((i) => cells[i] === k, gw, gh); for (let i = 0; i < f.length; i++) f[i] = Math.max(-FAR, Math.min(FAR, cells[i] === k ? inside[i] - 0.5 : 0.5 - outside[i])); soften(f, gw, gh); soften(f, gw, gh); }
    out.set(k, f);
  }
  return out;
}
export function mixFields(a: Fields, b: Fields, t: number): Fields {
  const out: Fields = new Map();
  for (const k of new Set([...a.keys(), ...b.keys()])) { const x = a.get(k), y = b.get(k), f = new Float32Array((x ?? y)!.length); for (let i = 0; i < f.length; i++) f[i] = (x ? x[i] : -FAR) * (1 - t) + (y ? y[i] : -FAR) * t; out.set(k, f); }
  return out;
}
/** SVG path of every realm in cells of the raster. Neighbours share exactly the same line. */
export function pathsOf(F: Fields, gw: number, gh: number): Map<number, string> {
  const ks = [...F.keys()], n = gw * gh, top = new Float32Array(n).fill(-1e9), next = new Float32Array(n).fill(-1e9), who = new Int16Array(n), out = new Map<number, string>();
  for (const k of ks) { const f = F.get(k)!; for (let i = 0; i < n; i++) if (f[i] > top[i]) { next[i] = top[i]; top[i] = f[i]; who[i] = k; } else if (f[i] > next[i]) next[i] = f[i]; }
  const w = gw + 2, h = gh + 2, X = (v: number) => Math.round(Math.max(0, Math.min(gw, v - 0.5)) * 100) / 100, Y = (v: number) => Math.round(Math.max(0, Math.min(gh, v - 0.5)) * 100) / 100;
  for (const k of ks) {
    if (!k) continue; const f = F.get(k)!, g = new Float32Array(w * h).fill(-0.4); let any = false;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x, v = who[i] === k ? (any = true, top[i] - Math.max(next[i], -FAR)) : f[i] - top[i]; g[(y + 1) * w + x + 1] = v; }
    if (any) out.set(k, contours(g, w, h, 0).filter((r) => r.length > 5).map((r) => `M${r.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L')}Z`).join(''));
  }
  return out;
}
/** Where the name of a realm fits: broad land without needles. Size in cells. */
export function labelSpot(f: Float32Array | undefined, gw: number, gh: number, letters: number, avoid: Pt[] = []): { x: number; y: number; size: number } | null {
  if (!f) return null; let best: { x: number; y: number; size: number } | null = null, score = 1.4;
  for (let y = 3; y < gh - 3; y += 2) for (let x = 0; x < gw; x++) {
    if (f[y * gw + x] <= 1) continue; let e = x; while (e < gw && f[y * gw + e] > 1) e++;
    // two steps through a broad run, so that a name can move out of the way of a needle
    for (const q of [0.5, 0.36, 0.64]) {
      const L = e - x, m = Math.floor(x + L * q), room = 2 * Math.min(m - x, e - m), size = Math.min(9, (room * 1.55) / Math.max(5, letters), f[y * gw + m] * 0.85), half = (size * letters) / 3.4;
      const free = avoid.some(([a, b]) => Math.abs(a - m) < half + 3 && b - y > -size * 0.9 - 2 && b - y < size + 9) ? 0.45 : 1;
      if (size * free > score) { score = size * free; best = { x: m, y, size }; }
    }
    x = e;
  }
  return best;
}
