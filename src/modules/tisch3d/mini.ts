import * as THREE from 'three';
import { figureLayers } from '@/modules/figuren/schichten';
import type { Look } from '@/modules/spieltisch/zeichnen';
import { sprite } from '@/modules/spieltisch/zeichnen';
import type { Token } from '@/core/types';
import { inflate, pack, type Relief } from './relief';

/** What stands on the base. */
export type MiniSpec =
  | { k: 'figur'; design: Record<string, any> }
  | { k: 'zeichen'; /** one solid silhouette, 288 px wide and high */ svg: string; color: string }
  | { k: 'muenze'; token: Token; /** address of the picture */ url?: string; look: Look }
  | { k: 'modell'; id: string; blob: Blob; name: string };
export const specKey = (s: MiniSpec) => (s.k === 'figur' ? `f${JSON.stringify(s.design)}` : s.k === 'zeichen' ? `z${s.color}${s.svg.length}${s.svg.slice(0, 260)}` : s.k === 'modell' ? `m${s.id}` : `p${s.url ?? ''}|${s.token.name}|${s.token.color ?? ''}|${s.token.side}|${JSON.stringify(s.look)}${s.token.dead ? 't' : ''}`);

/** Finished body: feet at the origin, front towards +z, sized for a creature on one field. */
export interface Body { geometry: THREE.BufferGeometry; map: THREE.Texture | null; metal: number; rough: number; height: number; /** already drawn lying */ lying: boolean; glow: string | null; /** closed parts, for the 3D printer */ solid: boolean }

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild lässt sich nicht lesen')); i.src = src; });
const svgPicture = async (svg: string) => { const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); try { return await picture(u); } finally { URL.revokeObjectURL(u); } };
const canvas = (w: number, h: number, read = false) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: read })!] as const; };
const alphaOf = (g: CanvasRenderingContext2D, w: number, h: number) => { const d = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; return a; };
/** smallest window around everything that is painted */
function trim(a: Uint8Array, w: number, h: number): [number, number, number, number] | null { let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [Math.max(0, x0 - 3), Math.max(0, y0 - 3), Math.min(w, x1 + 4), Math.min(h, y1 + 4)]; }
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** spreads colours over the rim, so that no edge catches the empty ground behind it */
function bleed(g: CanvasRenderingContext2D, src: CanvasImageSource, sx: number, sy: number, w: number, h: number, x: number, y: number) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (const r of [5, 2]) for (let i = 0; i < 6; i++) { const a = i * 1.047; g.drawImage(src, sx, sy, w, h, x + Math.cos(a) * r, y + Math.sin(a) * r, w, h); } g.drawImage(src, sx, sy, w, h, x, y, w, h); g.restore(); }

/** order of depth: [middle of the layer, roundness, swelling], in units of the drawing. Follows the order in which the figure is painted. */
const DEPTH: Record<string, [number, number, number]> = { fluegel: [-36, 10, 0.5], umhang: [-25, 14, 0.6], haarHinten: [-13, 22, 0.7], beine: [-2, 26, 0.8], rumpf: [0, 32, 0.72], armFern: [20, 15, 0.7], kopf: [21, 40, 0.74], armNah: [31, 16, 0.75] };
export const HUMAN = 1.24 / 640;
function geometryOf(parts: { r: Relief; at: (x: number, y: number, z: number) => [number, number, number]; uv: (u: number, v: number) => [number, number] }[]): THREE.BufferGeometry {
  const n = parts.reduce((k, p) => k + p.r.pos.length / 3, 0), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), back = new Float32Array(n), index = new Uint32Array(parts.reduce((k, p) => k + p.r.index.length, 0)); let o = 0, q = 0;
  for (const p of parts) { const m = p.r.pos.length / 3; for (let i = 0; i < m; i++) { pos.set(p.at(p.r.pos[i * 3], p.r.pos[i * 3 + 1], p.r.pos[i * 3 + 2]), (o + i) * 3); uv.set(p.uv(p.r.uv[i * 2], p.r.uv[i * 2 + 1]), (o + i) * 2); back[o + i] = i % 2; } for (const i of p.r.index) index[q++] = i + o; o += m; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('hinten', new THREE.BufferAttribute(back, 1)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeVertexNormals(); return g;
}

async function figure(design: Record<string, any>, /** half thickness at the rim, units of the drawing */ rim = 2.8): Promise<Body> {
  const f = figureLayers(design), [bx, by, bw, bh] = f.box, T = 0.8, M = 0.5, w = Math.round(bw * T), h = Math.round(bh * T), mw = Math.round(bw * M), mh = Math.round(bh * M);
  const pieces: { name: string; c: HTMLCanvasElement; cut: [number, number, number, number]; r: Relief }[] = [];
  for (const l of f.layers) {
    const img = await svgPicture(l.svg), [c, g] = canvas(w, h, true), [, mg] = canvas(mw, mh, true); g.drawImage(img, 0, 0, w, h); mg.drawImage(c, 0, 0, mw, mh);
    const a = alphaOf(mg, mw, mh), t = trim(a, mw, mh); if (!t) continue; const cut = t.map((v, i) => Math.max(0, Math.min(i % 2 ? h : w, Math.round((v / M) * T)))) as [number, number, number, number];
    const [, round, swell] = DEPTH[l.name] ?? [0, 20, 0.7], r = inflate({ w: mw, h: mh, a }, { step: 4, round: round * M, rim: rim * M, swell, back: 0.85 });
    if (r.index.length) pieces.push({ name: l.name, c, cut, r });
  }
  const { size, at } = pack(pieces.map((p) => ({ w: p.cut[2] - p.cut[0], h: p.cut[3] - p.cut[1] })), 8), [atlas, ag] = canvas(size, size, true);
  pieces.forEach((p, i) => bleed(ag, p.c, p.cut[0], p.cut[1], p.cut[2] - p.cut[0], p.cut[3] - p.cut[1], at[i][0], at[i][1]));
  const geometry = geometryOf(pieces.map((p, i) => ({ r: p.r, at: (x, y, z) => [(x / M + bx) * HUMAN, (y / M - by) * HUMAN, (z / M + (DEPTH[p.name]?.[0] ?? 0)) * HUMAN], uv: (u, v) => [(u * w - p.cut[0] + at[i][0]) / size, 1 - ((1 - v) * h - p.cut[1] + at[i][1]) / size] })));
  // feet on the ground
  geometry.computeBoundingBox(); const b = geometry.boundingBox!; geometry.translate(f.lying ? -(b.min.x + b.max.x) / 2 : 0, -b.min.y, 0);
  return { geometry, map: texture(atlas), metal: 0, rough: 0.72, height: b.max.y - b.min.y, lying: f.lying, glow: f.glow, solid: true };
}
const mixHex = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
/** A silhouette cast in coloured metal. */
async function silhouette(svg: string, color: string): Promise<Body> {
  const n = 288, img = await svgPicture(svg), [, g] = canvas(n, n, true); g.drawImage(img, 4, 4, n - 8, n - 8);
  const a = alphaOf(g, n, n), cut = trim(a, n, n) ?? [0, 0, n, n], tall = cut[3] - cut[1], wide = cut[2] - cut[0], k = Math.min(1.22 / tall, 1.12 / wide), r = inflate({ w: n, h: n, a }, { step: 4, round: 15, rim: 5, swell: 1, back: 1 });
  const [c, x] = canvas(64, 256), l = x.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, mixHex(color, '#fff3d8', 0.3)); l.addColorStop(0.45, color); l.addColorStop(1, mixHex(color, '#170d1c', 0.62)); x.fillStyle = l; x.fillRect(0, 0, 64, 256);
  return { geometry: geometryOf([{ r, at: (px, py, z) => [(px - (cut[0] + cut[2]) / 2) * k, (py + cut[3]) * k, z * k], uv: (_, v) => [0.5, (v * n - (n - cut[3])) / tall] }]), map: texture(c), metal: 0.35, rough: 0.42, height: tall * k, lying: false, glow: null, solid: true };
}
/** Picture with an empty ground: cut out and swollen. Everything else becomes a medal like on the flat table. */
async function coin(s: Extract<MiniSpec, { k: 'muenze' }>): Promise<Body> {
  const img = s.url ? await picture(s.url).catch(() => undefined) : undefined;
  if (img && img.naturalHeight >= img.naturalWidth * 0.6) {
    const q = Math.min(1, 420 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * q), h = Math.round(img.naturalHeight * q), [c, g] = canvas(w, h, true); g.drawImage(img, 0, 0, w, h);
    const a = alphaOf(g, w, h), free = a.reduce((n, v) => n + (v < 40 ? 1 : 0), 0) / a.length, cut = trim(a, w, h);
    // round tokens with transparent corners have about a fifth of nothing
    if (cut && free > 0.3 && free < 0.95) { const [at, ag] = canvas(w, h); bleed(ag, c, 0, 0, w, h, 0, 0); const k = Math.min(1.3 / (cut[3] - cut[1]), 1.2 / (cut[2] - cut[0])), r = inflate({ w, h, a }, { step: 3, round: 14, rim: 2, swell: 0.8 }); return { geometry: geometryOf([{ r, at: (x, y, z) => [(x - (cut[0] + cut[2]) / 2) * k, (y + cut[3]) * k, z * k], uv: (u, v) => [u, v] }]), map: texture(at), metal: 0, rough: 0.75, height: (cut[3] - cut[1]) * k, lying: false, glow: null, solid: true }; }
  }
  const face = sprite({ ...s.token, dead: s.token.dead }, 384, img, s.look), n = 512, [c, g] = canvas(n, n + 64), m = face.width, inner = m / 1.4; g.drawImage(face, (m - inner) / 2, (m - inner) / 2, inner, inner, 0, 0, n, n);
  const l = g.createLinearGradient(0, n, n, n); for (const [p, q] of [[0, '#ffe7ae'], [0.3, '#c08a3e'], [0.5, '#7b4b1a'], [0.75, '#d9a65a'], [1, '#6b3f16']] as const) l.addColorStop(p, q); g.fillStyle = l; g.fillRect(0, n, n, 64);
  const R = 0.47, d = 0.045, N = 40, pos: number[] = [], nor: number[] = [], uv: number[] = [], back: number[] = [], V = (n + 64) / n, put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) => { pos.push(x, y + R + 0.03, z); nor.push(nx, ny, nz); uv.push(u, 1 - v / V); back.push(0); };
  for (let i = 0; i < N; i++) { const p = (i / N) * 6.28319, q = ((i + 1) / N) * 6.28319; for (const s2 of [1, -1]) for (const a of s2 > 0 ? [null, p, q] : [null, q, p]) { const x = a === null ? 0 : Math.cos(a), y = a === null ? 0 : Math.sin(a); put(x * R, y * R, s2 * d, 0, 0, s2, 0.5 + x * 0.485 * s2, 0.5 - y * 0.485); } for (const [a, z] of [[p, d], [p, -d], [q, -d], [p, d], [q, -d], [q, d]] as const) put(Math.cos(a) * R, Math.sin(a) * R, z, Math.cos(a), Math.sin(a), 0, (a / 6.29) % 1, 1.06); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute('hinten', new THREE.Float32BufferAttribute(back, 1));
  return { geometry, map: texture(c), metal: 0.1, rough: 0.5, height: 2 * R + 0.03, lying: false, glow: null, solid: false };
}

// ------------------------------------------------------------------ own models
/** Merges points that fall into the same small box. Miniatures for printing have far more triangles than a table needs. */
export function thin(pos: ArrayLike<number>, color: ArrayLike<number> | null, boxes: number): { pos: Float32Array; color: Float32Array | null } {
  let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i++) { a[i % 3] = Math.min(a[i % 3], pos[i]); b[i % 3] = Math.max(b[i % 3], pos[i]); }
  const s = Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / boxes || 1, sum = new Map<number, [number, number, number, number]>(), n = pos.length / 3, key = new Float64Array(n), S = boxes + 2;
  for (let i = 0; i < n; i++) { const k = Math.floor((pos[i * 3] - a[0]) / s) + S * (Math.floor((pos[i * 3 + 1] - a[1]) / s) + S * Math.floor((pos[i * 3 + 2] - a[2]) / s)); key[i] = k; const o = sum.get(k); if (o) { o[0] += pos[i * 3]; o[1] += pos[i * 3 + 1]; o[2] += pos[i * 3 + 2]; o[3]++; } else sum.set(k, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1]); }
  const out: number[] = [], col: number[] = []; for (let t = 0; t < n; t += 3) { if (key[t] === key[t + 1] || key[t + 1] === key[t + 2] || key[t] === key[t + 2]) continue; for (let c = 0; c < 3; c++) { const o = sum.get(key[t + c])!; out.push(o[0] / o[3], o[1] / o[3], o[2] / o[3]); if (color) col.push(color[(t + c) * 3], color[(t + c) * 3 + 1], color[(t + c) * 3 + 2]); } }
  return { pos: new Float32Array(out), color: color ? new Float32Array(col) : null };
}
const MANY = 60_000;
/** STL or glTF as one body. Colours of a glTF survive as painted corners. */
export async function readModel(blob: Blob, name: string): Promise<Body> {
  const buf = await blob.arrayBuffer(), pos: number[] = [], col: number[] = []; let painted = false;
  if (/\.stl$/i.test(name)) {
    const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js'), g = new STLLoader().parse(buf), p = g.attributes.position;
    // printers have z pointing up
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getZ(i), -p.getY(i)); col.push(1, 1, 1); }
  } else {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), gltf = await new GLTFLoader().parseAsync(buf, ''), v = new THREE.Vector3(); gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial, t = g.attributes.uv, vc = g.attributes.color, base = mat.color ?? new THREE.Color('#fff'), px = mat.map ? pixels(mat.map) : null; painted ||= !!px || !!vc || base.getHex() !== 0xffffff;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if ((m as any).isSkinnedMesh) (m as THREE.SkinnedMesh).applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); const c = base.clone(); if (vc) c.multiply(new THREE.Color(vc.getX(i), vc.getY(i), vc.getZ(i))); if (px && t) c.multiply(px(t.getX(i), t.getY(i))); col.push(c.r, c.g, c.b); }
    });
  }
  if (pos.length < 9) throw new Error('In dieser Datei steckt kein Körper.');
  let P: ArrayLike<number> = pos, C: ArrayLike<number> | null = col; for (let boxes = 190; P.length / 9 > MANY && boxes > 40; boxes -= 30) { const r = thin(pos, col, boxes); P = r.pos; C = r.color; }
  const raw = new THREE.BufferGeometry(); raw.setAttribute('position', new THREE.BufferAttribute(P instanceof Float32Array ? P : new Float32Array(P as number[]), 3)); raw.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C as any), 3));
  const { mergeVertices } = await import('three/examples/jsm/utils/BufferGeometryUtils.js'), geometry = mergeVertices(raw, 1e-4 * size(raw)); geometry.computeVertexNormals();
  geometry.computeBoundingBox(); const b = geometry.boundingBox!, k = Math.min(1.3 / (b.max.y - b.min.y || 1), 1.05 / (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) || 1)), height = (b.max.y - b.min.y) * k; /* the box is measured anew when the geometry moves */ geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geometry.scale(k, k, k);
  geometry.setAttribute('hinten', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1)); geometry.userData.painted = painted;
  return { geometry, map: null, metal: painted ? 0 : 0.25, rough: painted ? 0.7 : 0.5, height, lying: false, glow: null, solid: false };
}
const size = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.getSize(new THREE.Vector3()).length() || 1; };
function pixels(t: THREE.Texture): ((u: number, v: number) => THREE.Color) | null {
  const i = t.image as CanvasImageSource & { width: number; height: number }; if (!i?.width) return null;
  const n = Math.min(512, i.width), h = Math.max(1, Math.round((n * i.height) / i.width)), [, g] = canvas(n, h, true); g.drawImage(i, 0, 0, n, h); const d = g.getImageData(0, 0, n, h).data;
  return (u, v) => { const x = Math.floor((((u % 1) + 1) % 1) * (n - 1)), y = Math.floor((((v % 1) + 1) % 1) * (h - 1)), o = (y * n + x) * 4; return new THREE.Color().setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace); };
}

/** For the 3D printer: the same figure, but no sword thinner than a printer can hold. */
export const printable = (s: MiniSpec): Promise<Body> => (s.k === 'figur' ? figure(s.design, 11) : bodyOf(s));
const bodies = new Map<string, Promise<Body>>();
/** one after the other, with a breath in between, so that the table stays alive while they are cast */
let queue: Promise<unknown> = Promise.resolve();
/** One body for all figures that look the same. The oldest go when nobody has asked for them for long. */
export function bodyOf(s: MiniSpec): Promise<Body> {
  const key = specKey(s), had = bodies.get(key); if (had) { bodies.delete(key); bodies.set(key, had); return had; }
  const make = () => (s.k === 'figur' ? figure(s.design) : s.k === 'zeichen' ? silhouette(s.svg, s.color) : s.k === 'modell' ? readModel(s.blob, s.name) : coin(s)), p = (queue = queue.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, 4))).then(make)) as Promise<Body>;
  bodies.set(key, p); p.catch(() => bodies.delete(key)); if (bodies.size > 90) bodies.delete(bodies.keys().next().value!);
  return p;
}
