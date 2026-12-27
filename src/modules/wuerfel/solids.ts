/** Pure geometry of the dice: vertices, faces, which label sits where. No three.js, so it can be tested. */
export type V3 = [number, number, number];
export type SolidId = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';
export interface Solid {
  id: SolidId;
  verts: V3[];
  /** vertex indices, counter-clockwise seen from outside */
  faces: number[][];
  normals: V3[];
  centers: V3[];
  /** per face: direction (in the face) that is "up" for its number */
  ups: V3[];
  /** per face: value 1…n. d10: 1…10, printed as 1…9 and 0. d4: value of the vertex, see `vertexValues` */
  values: number[];
}
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(...a);
export const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
const mean = (vs: V3[]): V3 => mul(vs.reduce(add, [0, 0, 0]), 1 / vs.length);

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = (v: V3): V3[] => { const out: V3[] = []; for (const x of v[0] ? [1, -1] : [1]) for (const y of v[1] ? [1, -1] : [1]) for (const z of v[2] ? [1, -1] : [1]) out.push([v[0] * x, v[1] * y, v[2] * z]); return out; };
const cyc = (v: V3): V3[] => [v, [v[2], v[0], v[1]], [v[1], v[2], v[0]]];
const ICO = cyc([0, 1, PHI]).flatMap(signs);
const DODE = [...signs([1, 1, 1]), ...cyc([0, PHI, 1 / PHI]).flatMap(signs)];
const CUBE = signs([1, 1, 1]);
const AXES = cyc([1, 0, 0]).flatMap(signs);
const TETRA: V3[] = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];

/** d10: ten kites. The height of the zigzag follows from the pole height, only then the kites are flat. */
function trapezohedron(): { verts: V3[]; normals: V3[] } {
  const c = Math.cos(Math.PI / 5), h = 1.02, a = h * (1 - c) / (1 + c);
  const ring: V3[] = Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5), i % 2 ? -a : a, Math.sin(i * Math.PI / 5)]);
  const verts: V3[] = [[0, h, 0], [0, -h, 0], ...ring];
  const normals = ring.map((_, i) => {
    // even corners are high: the kite around an odd corner belongs to the top pole
    const p = verts[i % 2 ? 0 : 1], l = ring[(i + 9) % 10], r = ring[(i + 1) % 10];
    const n = unit(cross(sub(l, p), sub(r, p)));
    return dot(n, p) > 0 ? n : mul(n, -1);
  });
  return { verts, normals };
}

function build(id: SolidId, raw: V3[], directions: V3[], size: number): Solid {
  const r = Math.max(...raw.map(len)), verts = raw.map((v) => mul(v, size / r)), normals = directions.map(unit);
  const faces = normals.map((n) => {
    const far = Math.max(...verts.map((v) => dot(v, n)));
    const on = verts.map((_, i) => i).filter((i) => dot(verts[i], n) > far - 1e-6 * size);
    const c = mean(on.map((i) => verts[i])), x = unit(sub(verts[on[0]], c)), y = cross(n, x);
    return on.sort((i, j) => Math.atan2(dot(sub(verts[i], c), y), dot(sub(verts[i], c), x)) - Math.atan2(dot(sub(verts[j], c), y), dot(sub(verts[j], c), x)));
  });
  const centers = faces.map((f) => mean(f.map((i) => verts[i])));
  const ups = faces.map((f, k): V3 => {
    const c = centers[k];
    if (id === 'd6') return unit(sub(mul(add(verts[f[0]], verts[f[1]]), 0.5), c));
    if (id === 'd10') { const pole = f.find((i) => i < 2)!; return unit(sub(verts[pole], c)); }
    return unit(sub(verts[f[0]], c));
  });
  // opposite faces add up to n+1; the pairs alternate so that high numbers are spread around the die
  const n = faces.length, values = new Array<number>(n).fill(0);
  if (id === 'd4') faces.forEach((f, k) => { values[k] = [0, 1, 2, 3].find((v) => !f.includes(v))! + 1; });
  else {
    const order = faces.map((_, i) => i).sort((a, b) => ((a * 7) % n) - ((b * 7) % n) || a - b);
    let low = 1;
    for (const f of order) {
      if (values[f]) continue;
      const g = normals.findIndex((m) => dot(m, normals[f]) < -0.999);
      const flip = low % 2 === 0;
      values[f] = flip ? n + 1 - low : low; values[g] = flip ? low : n + 1 - low; low++;
    }
  }
  return { id, verts, faces, normals, centers, ups, values };
}
const T = trapezohedron();
/** `size` is the circumradius; chosen so that all dice of a set look equally big on the table. */
export const SOLIDS: Record<SolidId, Solid> = {
  d4: build('d4', TETRA, TETRA.map((v) => mul(v, -1)), 0.88),
  d6: build('d6', CUBE, AXES, 0.84),
  d8: build('d8', AXES, CUBE, 0.82),
  d10: build('d10', T.verts, T.normals, 0.8),
  d12: build('d12', DODE, ICO, 0.84),
  d20: build('d20', ICO, DODE, 0.88),
};
/** Which solid rolls for a number of sides, and what is printed on its faces (index = value 1…n of the solid). */
export function solidFor(sides: number): { solid: SolidId; labels?: (top: number, slot: number) => string } {
  if (sides === 4 || sides === 6 || sides === 8 || sides === 10 || sides === 12 || sides === 20) return { solid: `d${sides}` as SolidId };
  if (sides <= 3) return { solid: 'd6', labels: (_t, slot) => String(((slot - 1) % sides) + 1) };
  if (sides === 5) return { solid: 'd10', labels: (_t, slot) => String(((slot - 1) % 5) + 1) };
  // any other die: a d20 whose upper face carries the result
  return { solid: 'd20', labels: (top, slot) => String(((top - 1 + (slot - 1) * Math.max(1, Math.round(sides / 20))) % sides) + 1) };
}

export type Mat3 = [V3, V3, V3];
/** Columns = right, normal, up of a face (or of a d4 corner). */
const frame = (n: V3, up: V3): Mat3 => { const u = unit(sub(up, mul(n, dot(up, n)))); return [cross(n, u), n, u]; };
const compose = (to: Mat3, from: Mat3): Mat3 => [0, 1, 2].map((r) => [0, 1, 2].map((c) => to[0][r] * from[0][c] + to[1][r] * from[1][c] + to[2][r] * from[2][c])) as unknown as Mat3;
export const apply = (m: Mat3, v: V3): V3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];

/**
 * Turns the die inside its own shape so that the face with `value` lies where face `target` is.
 * Always a symmetry of the solid, so nobody sees the turn: only the numbers move.
 * Returns every possible turn (3 for a d20, 4 for a d6 …); the caller takes the one that reads best.
 */
export function relabel(s: Solid, value: number, target: number): Mat3[] {
  if (s.id === 'd4') {
    // the result of a d4 stands at the corner that points up
    const from = value - 1, a = unit(s.verts[from]), b = unit(s.verts[target]);
    const x = [0, 1, 2, 3].filter((i) => i !== from), y = [0, 1, 2, 3].filter((i) => i !== target);
    return y.map((j) => compose(frame(b, s.verts[j]), frame(a, s.verts[x[0]])));
  }
  const from = s.values.indexOf(value), f = s.faces[target], corner = (i: number) => sub(s.verts[i], s.centers[target]);
  if (s.id === 'd10') return [compose(frame(s.normals[target], s.ups[target]), frame(s.normals[from], s.ups[from]))];
  const spots = s.id === 'd6' ? f.map((i, k) => add(corner(i), corner(f[(k + 1) % 4]))) : f.map(corner);
  return spots.map((u) => compose(frame(s.normals[target], u), frame(s.normals[from], s.ups[from])));
}
