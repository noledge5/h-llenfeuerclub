import type { FogOp, MapData, Pt } from '@/core/types';
import { inside } from './sicht';

/**
 * Fog of war as a list of operations. `v: true` uncovers, `v: false` covers. The last operation at a point wins;
 * a map with fog but without operations is covered completely.
 */
type Fog = MapData['fog'];

const near = (p: Pt, a: Pt, b: Pt, r: number) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= r;
};
export function touches(op: FogOp, x: number, y: number): boolean {
  switch (op.k) {
    case 'alles': return true;
    case 'rechteck': return x >= Math.min(op.a[0], op.b[0]) && x <= Math.max(op.a[0], op.b[0]) && y >= Math.min(op.a[1], op.b[1]) && y <= Math.max(op.a[1], op.b[1]);
    case 'pinsel': return op.points.some((p, i) => near([x, y], p, op.points[i + 1] ?? p, op.r));
    case 'flaeche': return inside(op.points, x, y);
  }
}
export function covered(fog: Fog, x: number, y: number): boolean {
  if (!fog.enabled) return false;
  for (let i = fog.ops.length - 1; i >= 0; i--) if (touches(fog.ops[i], x, y)) return !fog.ops[i].v;
  return true;
}
/** Everything before the last "alles" has no effect any more. */
export function trimOps(ops: FogOp[]): FogOp[] {
  let k = -1;
  ops.forEach((o, i) => { if (o.k === 'alles') k = i; });
  return k > 0 ? ops.slice(k) : ops;
}

export function tracePolygon(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, points: Pt[], close = true) {
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  if (close) c.closePath();
}
/** Paints the covered area opaque. The context is scaled to cells. */
export function paintFog(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, fog: Fog, w: number, h: number) {
  c.save();
  c.fillStyle = c.strokeStyle = '#000';
  c.lineCap = c.lineJoin = 'round';
  c.fillRect(0, 0, w, h);
  for (const op of trimOps(fog.ops)) {
    c.globalCompositeOperation = op.v ? 'destination-out' : 'source-over';
    if (op.k === 'alles') c.fillRect(0, 0, w, h);
    else if (op.k === 'rechteck') c.fillRect(Math.min(op.a[0], op.b[0]), Math.min(op.a[1], op.b[1]), Math.abs(op.a[0] - op.b[0]), Math.abs(op.a[1] - op.b[1]));
    else if (op.k === 'flaeche') { tracePolygon(c, op.points); c.fill(); }
    else if (op.points.length === 1) { c.beginPath(); c.arc(op.points[0][0], op.points[0][1], op.r, 0, 7); c.fill(); }
    else { c.lineWidth = op.r * 2; tracePolygon(c, op.points, false); c.stroke(); }
  }
  c.restore();
}

/** Explored ground: two samples per cell and axis, one bit each, base64. */
export const SAMPLES = 2;
export function readExplored(text: string | undefined, w: number, h: number): Uint8Array {
  const n = Math.ceil(w) * SAMPLES * Math.ceil(h) * SAMPLES, out = new Uint8Array(n);
  if (!text) return out;
  const [size, data] = text.split(':');
  if (size !== `${Math.ceil(w)}x${Math.ceil(h)}` || !data) return out;
  const raw = atob(data);
  for (let i = 0; i < n; i++) out[i] = (raw.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}
export function writeExplored(bits: Uint8Array, w: number, h: number): string {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((b, i) => { if (b) bytes[i >> 3] |= 1 << (i & 7); });
  let raw = '';
  for (const b of bytes) raw += String.fromCharCode(b);
  return `${Math.ceil(w)}x${Math.ceil(h)}:${btoa(raw)}`;
}
/** Adds what is visible now. Returns undefined when nothing new came in. */
export function explore(text: string | undefined, w: number, h: number, visible: (x: number, y: number) => boolean): string | undefined {
  const bits = readExplored(text, w, h), cols = Math.ceil(w) * SAMPLES;
  let changed = false;
  for (let i = 0; i < bits.length; i++) {
    if (bits[i]) continue;
    if (visible(((i % cols) + 0.5) / SAMPLES, (Math.floor(i / cols) + 0.5) / SAMPLES)) { bits[i] = 1; changed = true; }
  }
  return changed ? writeExplored(bits, w, h) : undefined;
}
