import type { WeatherKind } from '@/core/types';

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const css = (c: RGB) => `rgb(${c.map((x) => Math.round(x)).join(' ')})`;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((x, i) => x + (b[i] - x) * t) as RGB;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const P = { nightTop: rgb('#050718'), nightLow: rgb('#1b2150'), dayTop: rgb('#2f74b8'), dayLow: rgb('#bfe1f0'), glowTop: rgb('#5a2f6e'), glowLow: rgb('#ff8a45'), grey: rgb('#6d7480'), ring: rgb('#2c6b9a'), ringNight: rgb('#12173a'), ringGlow: rgb('#a94a24') };
const DULL: Record<WeatherKind, number> = { klar: 0, wolkig: .3, regen: .62, gewitter: .75, schnee: .5, nebel: .6, sturm: .65, asche: .72 };

export function light(minute: number, rise: number, set: number) {
  const ramp = (a: number, b: number) => clamp((minute - a) / (b - a));
  const day = ramp(rise - 60, rise + 60) * (1 - ramp(set - 60, set + 60));
  const near = Math.min(Math.abs(minute - rise), Math.abs(minute - set));
  return { day, glow: Math.exp(-((near / 62) ** 2)) };
}
/** Colours of the sky, for the picture and for the hour ring. */
export function skyColors(minute: number, rise: number, set: number, weather: WeatherKind = 'klar') {
  const { day, glow } = light(minute, rise, set), dull = DULL[weather] ?? 0;
  const grey = mix(rgb('#12141f'), P.grey, day);
  const top = mix(mix(mix(P.nightTop, P.dayTop, day), P.glowTop, glow * .6), grey, dull), low = mix(mix(mix(P.nightLow, P.dayLow, day), P.glowLow, glow * .9), grey, dull);
  return { top: css(top), low: css(low), ring: css(mix(mix(P.ringNight, P.ring, day), P.ringGlow, glow)), day, glow, tint: (hex: string, k = 1) => css(mix(mix(rgb('#080a18'), rgb(hex), .16 + .84 * day), low, .16 * k)) };
}
/** Degrees on the hour ring: midnight at the bottom, noon at the top, the sun runs clockwise. */
export const hourAngle = (minute: number) => (minute / 1440) * 360 + 90;
export const at = (r: number, deg: number): [number, number] => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
const n = (x: number) => Math.round(x * 100) / 100;
/** Ring segment between two radii. */
export function segment(r0: number, r1: number, a: number, b: number) {
  const big = b - a > 180 ? 1 : 0, [x0, y0] = at(r1, a), [x1, y1] = at(r1, b), [x2, y2] = at(r0, b), [x3, y3] = at(r0, a);
  return `M${n(x0)} ${n(y0)}A${r1} ${r1} 0 ${big} 1 ${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}A${r0} ${r0} 0 ${big} 0 ${n(x3)} ${n(y3)}Z`;
}
export const arc = (r: number, a: number, b: number) => { const [x0, y0] = at(r, a), [x1, y1] = at(r, b); return `M${n(x0)} ${n(y0)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${n(x1)} ${n(y1)}`; };
/** Lit part of a moon. phase 0 new … 0.5 full. Waxing moons are lit on the right. */
export function moonPath(r: number, phase: number) {
  const p = ((phase % 1) + 1) % 1, rx = n(Math.abs(Math.cos(2 * Math.PI * p)) * r), waxing = p < .5, thin = waxing ? p < .25 : p > .75;
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${rx} ${r} 0 0 ${waxing ? (thin ? 0 : 1) : thin ? 1 : 0} 0 ${-r}Z`;
}
/** Where something stands in the picture that rises at `rise` and sets at `set`; null = below the horizon. */
export function skyPosition(minute: number, rise: number, set: number): { x: number; y: number } | null {
  const m = ((minute % 1440) + 1440) % 1440, t = (m - rise) / (set - rise);
  return t < -.04 || t > 1.04 ? null : { x: -Math.cos(Math.PI * t), y: -Math.sin(Math.PI * t) };
}
