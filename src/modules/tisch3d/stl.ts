/** Closed meshes as a binary STL file, the format every slicer for 3D printers reads. Units are millimetres, z points up. */
export interface Part { pos: ArrayLike<number>; index: ArrayLike<number> }
export function toStl(parts: Part[], /** millimetres per unit */ k: number): ArrayBuffer {
  const n = parts.reduce((s, p) => s + p.index.length / 3, 0), out = new ArrayBuffer(84 + n * 50), v = new DataView(out);
  v.setUint32(80, n, true);
  let o = 84;
  for (const { pos, index } of parts) for (let t = 0; t < index.length; t += 3) {
    // y up becomes z up
    const p = [0, 1, 2].map((c) => { const i = index[t + c] * 3; return [pos[i] * k, -pos[i + 2] * k, pos[i + 1] * k]; });
    const a = p[1].map((x, i) => x - p[0][i]), b = p[2].map((x, i) => x - p[0][i]), nrm = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...nrm) || 1;
    for (const x of [...nrm.map((q) => q / l), ...p[0], ...p[1], ...p[2]]) { v.setFloat32(o, x, true); o += 4; }
    o += 2;
  }
  return out;
}
