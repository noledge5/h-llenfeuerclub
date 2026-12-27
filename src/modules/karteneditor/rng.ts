/** Seeded random numbers and noise. Same seed, same map. */
export interface Rng { (): number; int(a: number, b: number): number; range(a: number, b: number): number; pick<T>(list: readonly T[]): T; chance(p: number): boolean; shuffle<T>(list: readonly T[]): T[] }
export function makeRng(seed: number): Rng {
  let a = (Math.imul(seed >>> 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  const r = (() => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }) as Rng;
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.chance = (p) => r() < p;
  r.shuffle = (list) => { const c = [...list]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
  return r;
}
/** 0..1 from two integers, so that a drawing only depends on its place, never on the order. */
export const hash2 = (x: number, y: number, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hashText = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
const ease = (t: number) => t * t * (3 - 2 * t);
export function noise2(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), v = ease(y - yi);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, s = 0, oct = 4) { let sum = 0, amp = 0.5, n = 0; for (let i = 0; i < oct; i++) { sum += amp * noise2(x, y, s + i * 17); n += amp; amp /= 2; x *= 2.03; y *= 2.03; } return sum / n; }
export const freshSeed = () => 1 + Math.floor(Math.random() * 999_999);
