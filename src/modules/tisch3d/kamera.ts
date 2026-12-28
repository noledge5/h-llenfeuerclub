import type { Pt } from '@/core/types';

/** Where the eye is: a point on the table, turn and tilt around it, distance in cells. Pure. */
export type Blick = 'schraeg' | 'iso' | 'oben' | 'auge';
export interface Rig { x: number; z: number; /** degrees, 0 = from the south, map upright */ turn: number; /** degrees, 90 = straight from above */ tilt: number; /** cells */ dist: number; /** without perspective */ flat: number }
export const FOV = 34;
export const BLICKE: { id: Blick; name: string; tilt: number; turn?: number; flat: number }[] = [{ id: 'schraeg', name: 'Schräg', tilt: 48, flat: 0 }, { id: 'iso', name: 'Isometrisch', tilt: 35.264, turn: 45, flat: 1 }, { id: 'oben', name: 'Von oben', tilt: 89.9, turn: 0, flat: 0 }, { id: 'auge', name: 'Augenhöhe', tilt: 4, flat: 0 }];
const D = Math.PI / 180;
/** Unit vector from the point looked at to the eye. */
export const towards = (r: Pick<Rig, 'turn' | 'tilt'>): [number, number, number] => { const t = r.tilt * D, a = r.turn * D; return [Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)]; };
/** Cells that fit across the window at the point looked at. */
export const across = (r: Rig, aspect: number) => 2 * r.dist * Math.tan((FOV / 2) * D) * aspect;
export const distFor = (cells: number, aspect: number) => cells / (2 * Math.tan((FOV / 2) * D) * aspect);
/** Shortest way around the circle. */
export const mixAngle = (a: number, b: number, k: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
export const mixRig = (a: Rig, b: Rig, k: number): Rig => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, turn: mixAngle(a.turn, b.turn, k), tilt: a.tilt + (b.tilt - a.tilt) * k, dist: a.dist * (b.dist / a.dist) ** k, flat: k < 0.5 ? a.flat : b.flat });
/** Position of a point in the window, -1 to 1 in both directions, or null behind the eye. */
export function project(r: Rig, aspect: number, p: [number, number, number]): Pt | null {
  const n = towards(r), a = r.turn * D, s: [number, number, number] = [Math.cos(a), 0, -Math.sin(a)], u = [n[1] * s[2] - n[2] * s[1], n[2] * s[0] - n[0] * s[2], n[0] * s[1] - n[1] * s[0]];
  const v = [p[0] - r.x, p[1], p[2] - r.z], dot = (q: number[]) => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], depth = r.flat ? r.dist : r.dist - dot(n), k = Math.tan((FOV / 2) * D); if (depth < 0.01) return null;
  return [dot(s) / (depth * k * aspect), dot(u) / (depth * k)];
}
/** The nearest eye that still sees the whole board. `free` = parts of the window covered by controls: left, right, top, bottom. */
export function fitRig(w: number, h: number, high: number, aspect: number, look: Pick<Rig, 'turn' | 'tilt' | 'flat'>, free: [number, number, number, number] = [0.03, 0.03, 0.03, 0.03]): Rig {
  const pts: [number, number, number][] = []; for (const x of [0, w]) for (const z of [0, h]) for (const y of [0, high]) pts.push([x, y, z]);
  const r: Rig = { ...look, x: w / 2, z: h / 2, dist: Math.max(w, h) * 2 }, box = () => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { const q = project(r, aspect, p); if (!q) return null; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return [x0, x1, y0, y1]; };
  const L = -1 + 2 * free[0], R = 1 - 2 * free[1], T = 1 - 2 * free[2], B = -1 + 2 * free[3];
  for (let i = 0; i < 24; i++) {
    const b = box(); if (!b) { r.dist *= 1.6; continue; }
    // size first, then the middle of the picture into the middle of the free window
    r.dist *= Math.max((b[1] - b[0]) / (R - L), (b[3] - b[2]) / (T - B)) ** 0.8;
    const c = box(); if (!c) continue; const half = r.dist * Math.tan((FOV / 2) * D), dx = ((c[0] + c[1]) / 2 - (L + R) / 2) * half * aspect, dy = (((c[2] + c[3]) / 2 - (T + B) / 2) * half) / Math.max(0.25, Math.sin(r.tilt * D)), a = r.turn * D;
    r.x += (dx * Math.cos(a) - dy * Math.sin(a)) * 0.8; r.z += (-dx * Math.sin(a) - dy * Math.cos(a)) * 0.8;
  }
  return r;
}
/** Arrow keys follow the picture: up is always away from the eye. */
export function step(turn: number, dx: number, dy: number): Pt { const q = ((Math.round(turn / 90) % 4) + 4) % 4; let [x, y] = [dx, dy]; for (let i = 0; i < q; i++) [x, y] = [y, -x]; return [x || 0, y || 0]; }
