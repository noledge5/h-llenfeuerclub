import { drawHead } from './kopf';
import { buildCreature } from './kreatur';
import { drawBase, drawCape, drawEffect, drawEmblem, drawOffhand, drawTail, drawWeapon, drawWings } from './dinge';
import { type Design, KREATUREN, type Pose } from './design';
import { along, ap, at, blob, curve, dark, emptyStack, fur, lerp, light, type M, mix, mul, oval, type P, plus, poly, type Shape, type Stack, tf, tube, unit } from './geo';

interface PoseDef { torso: P; sL: P; sR: P; uL: P; fL: P; uR: P; fR: P; tL: P; cL: P; tR: P; cR: P; head: [number, number, number]; wL: number; wR: number; open?: boolean }
/** Vectors in units of a human of about 575 units: hip to neck, neck to shoulders, upper arm, forearm, thigh, shin. L = main hand (left in the picture). */
const POSES: Record<Pose, PoseDef> = {
  stand: { torso: [3, -176], sL: [-66, 22], sR: [64, 17], uL: [-34, 88], fL: [-20, 76], uR: [34, 90], fR: [12, 74], tL: [-22, 136], cL: [-14, 128], tR: [22, 134], cR: [8, 132], head: [3, -2, -2], wL: -15, wR: 0 },
  angriff: { torso: [20, -168], sL: [-62, 6], sR: [58, 32], uL: [-74, -46], fL: [-6, -86], uR: [70, 48], fR: [62, -14], tL: [-52, 108], cL: [-62, 104], tR: [68, 88], cR: [10, 122], head: [12, 2, 6], wL: 38, wR: 0 },
  zaubern: { torso: [-6, -178], sL: [-64, 16], sR: [64, 20], uL: [-66, 46], fL: [-46, -66], uR: [62, 58], fR: [66, -28], tL: [-36, 130], cL: [-20, 126], tR: [36, 128], cR: [16, 128], head: [2, -2, 4], wL: -8, wR: 0, open: true },
  verteidigung: { torso: [-12, -166], sL: [-64, 24], sR: [60, 12], uL: [-62, 62], fL: [-34, -62], uR: [40, 74], fR: [40, -44], tL: [-50, 112], cL: [-30, 122], tR: [54, 106], cR: [24, 124], head: [8, 4, 4], wL: 22, wR: 0 },
  schleichen: { torso: [40, -146], sL: [-58, 28], sR: [56, 24], uL: [-56, 62], fL: [-40, 56], uR: [44, 66], fR: [52, -18], tL: [-62, 82], cL: [-36, 104], tR: [74, 62], cR: [0, 118], head: [16, 8, 8], wL: -118, wR: 0 },
  gefallen: { torso: [4, -172], sL: [-64, 20], sR: [64, 16], uL: [-58, 64], fL: [-66, 20], uR: [52, 72], fR: [10, 74], tL: [-26, 132], cL: [-34, 118], tR: [40, 122], cR: [-24, 122], head: [-6, 4, -12], wL: -70, wR: 0, open: true },
};
/** height of legs and torso, width of shoulders, thickness, size of the head */
interface Prop { leg: number; tor: number; w: number; m: number; head: number; arm: number }
export const PROPS: Record<string, Prop> = {
  mensch: { leg: 1, tor: 1, w: 1, m: 1, head: 1, arm: 1 }, elf: { leg: 1.08, tor: 0.98, w: 0.9, m: 0.86, head: 0.95, arm: 1.02 },
  zwerg: { leg: 0.62, tor: 0.8, w: 1.14, m: 1.18, head: 1.08, arm: 0.8 }, halbling: { leg: 0.6, tor: 0.68, w: 0.82, m: 0.86, head: 0.98, arm: 0.7 },
  gnom: { leg: 0.54, tor: 0.62, w: 0.76, m: 0.76, head: 1.04, arm: 0.64 }, ork: { leg: 1, tor: 1.04, w: 1.2, m: 1.2, head: 1.04, arm: 1.08 },
  tiefling: { leg: 1.03, tor: 0.99, w: 0.95, m: 0.92, head: 0.97, arm: 1.01 }, drachenbluetig: { leg: 1.02, tor: 1.05, w: 1.15, m: 1.14, head: 1.02, arm: 1.05 },
  goliath: { leg: 1.1, tor: 1.1, w: 1.24, m: 1.24, head: 1, arm: 1.12 }, goblin: { leg: 0.56, tor: 0.62, w: 0.74, m: 0.68, head: 1.02, arm: 0.72 }, skelett: { leg: 1, tor: 0.98, w: 0.92, m: 0.8, head: 0.98, arm: 1 },
};
const BUILD: Record<string, { sh: number; wa: number; hi: number; m: number; belly: number; bust: number }> = {
  schmal: { sh: 0.9, wa: 0.84, hi: 0.9, m: 0.84, belly: 0, bust: 0 }, sportlich: { sh: 1, wa: 0.94, hi: 0.96, m: 0.98, belly: 0, bust: 0 }, kraeftig: { sh: 1.13, wa: 1.05, hi: 1.02, m: 1.16, belly: 0, bust: 0 },
  rund: { sh: 1.05, wa: 1.38, hi: 1.24, m: 1.14, belly: 1, bust: 0 }, kurvig: { sh: 0.91, wa: 0.82, hi: 1.12, m: 0.9, belly: 0, bust: 1 },
};
export interface Built { stack: Stack; head: M; headPos: P; headScale: number; height: number; lying: boolean; chest: P }
export interface Rig { d: Design; S: Stack; hip: P; hL: P; hR: P; neck: P; sL: P; sR: P; eL: P; wL: P; eR: P; wR: P; kL: P; aL: P; kR: P; aR: P; T: (u: number, v: number) => P; m: number; w: number; f: number; pose: PoseDef; lying: boolean; skel: boolean }

const scale = (p: P, x: number, y = x): P => [p[0] * x, p[1] * y];
export function buildFigure(d: Design): Built {
  if (KREATUREN.includes(d.spezies)) return buildCreature(d);
  const S = emptyStack(), pr = PROPS[d.spezies] ?? PROPS.mensch, b = BUILD[d.koerper] ?? BUILD.sportlich, q = POSES[d.pose] ?? POSES.stand;
  const g = Math.max(0.8, Math.min(1.25, d.groesse || 1)), skel = d.spezies === 'skelett', lying = d.pose === 'gefallen';
  const leg = pr.leg * g, tor = pr.tor * g, w = pr.w * b.sh * g, m = pr.m * b.m * g, arm = pr.arm * g, f = pr.w * g;
  const hh = 25 * pr.w * b.hi * g;
  const tL = scale(q.tL, (leg + f) / 2, leg), cL = scale(q.cL, (leg + f) / 2, leg), tR = scale(q.tR, (leg + f) / 2, leg), cR = scale(q.cR, (leg + f) / 2, leg);
  const footH = 24 * m;
  const hipY = -Math.max(tL[1] + cL[1], tR[1] + cR[1]) - footH;
  const mid = (tL[0] + cL[0] + tR[0] + cR[0]) / 2;
  const hip: P = [-mid * 0.6, hipY], hL: P = [hip[0] - hh, hipY], hR: P = [hip[0] + hh, hipY];
  const neck = plus(hip, scale(q.torso, tor)), sL = plus(neck, [q.sL[0] * w, q.sL[1] * tor]), sR = plus(neck, [q.sR[0] * w, q.sR[1] * tor]);
  const eL = plus(sL, scale(q.uL, arm)), wL = plus(eL, scale(q.fL, arm)), eR = plus(sR, scale(q.uR, arm)), wR = plus(eR, scale(q.fR, arm));
  const kL = plus(hL, tL), aL = plus(kL, cL), kR = plus(hR, tR), aR = plus(kR, cR);
  const top = unit([sR[0] - sL[0], sR[1] - sL[1]]);
  const T = (u: number, v: number): P => { const c = lerp(hip, neck, v), x = unit(lerp([1, 0], top, Math.max(0, Math.min(1, v)))); return [c[0] + x[0] * u * g * pr.w, c[1] + x[1] * u * g * pr.w]; };
  const R: Rig = { d, S, hip, hL, hR, neck, sL, sR, eL, wL, eR, wR, kL, aL, kR, aR, T, m, w, f, pose: q, lying, skel };

  if (d.umhang !== 'keiner') drawCape(R);
  if (d.fluegel !== 'keine') drawWings(R);
  if (d.schwanz !== 'keiner') drawTail(R);
  legs(R, b);
  torso(R, b);
  arms(R);
  const hs = pr.head * g * 0.98, headPos = plus(neck, [q.head[0] * g + 2, (q.head[1] - 60) * hs + (d.spezies === 'ork' || d.spezies === 'goblin' ? 8 : 0)]);
  const head = at(headPos[0], headPos[1], q.head[2], hs);
  drawHead(R, head);
  drawEffect(R, headPos, hs);

  // lying down: turn everything that belongs to the body
  let out = head, pos = headPos;
  if (lying) {
    const k = Math.min(0.8, 460 / (Math.abs(headPos[1]) + 60 * hs)), t = mul(at(Math.abs(headPos[1]) * k * 0.47, -34, 0), at(0, 0, -86, k));
    for (const l of ['fluegel', 'umhang', 'haarHinten', 'beine', 'rumpf', 'armFern', 'kopf', 'armNah'] as const) S[l] = S[l].map((s) => ({ ...s, d: tf(s.d, t) }));
    out = mul(t, head); pos = ap(t, headPos);
  }
  drawBase(S.sockel, d, lying ? 1.9 : Math.max(0.74, Math.min(1.42, 0.42 + 0.6 * f + Math.max(0, Math.abs(aR[0] - aL[0]) - 110) / 380)));
  return { stack: S, head: out, headPos: pos, headScale: hs, height: -headPos[1] + 56 * hs, lying, chest: T(0, 0.75) };
}

// ------------------------------------------------------------------ legs
const LEG = [27, 29, 25, 19.5, 21, 17.5, 13];
export const bone = (a: P, b: P, w: number) => tube([a, b], [w * 1.5, w * 1.55, w * 0.8, w * 0.7, w * 0.7, w * 0.8, w * 1.5, w * 1.4]);
function legs(R: Rig, b: { hi: number }) {
  const { d, S, m, skel } = R, L = S.beine, bare = d.kleidung === 'felle' || (d.spezies === 'halbling' && d.kleidung !== 'platte');
  const cloth = d.stoff2, robe = d.kleidung === 'robe';
  for (const [h, k, a, side] of [[R.hR, R.kR, R.aR, 1], [R.hL, R.kL, R.aL, -1]] as [P, P, P, number][]) {
    const sp: P[] = [plus(h, [0, -8]), lerp(h, k, 0.5), k, lerp(k, a, 0.5), a];
    if (skel) {
      L.push({ d: bone(h, k, 8.5 * m), c: d.haut }, { d: bone(plus(k, [-4 * m, 4]), plus(a, [-3, 0]), 5.5 * m), c: dark(d.haut, 0.2) }, { d: bone(plus(k, [4 * m, 4]), plus(a, [4, 0]), 6 * m), c: d.haut }, { d: oval(k[0], k[1], 11 * m, 10 * m), c: d.haut });
    } else {
      const inner = tube(sp, LEG.map((v, i) => { const x = v * m * (i < 3 ? 0.5 + b.hi * 0.5 : 1); return side > 0 ? [x * 1.04, x * 0.96] : [x * 0.96, x * 1.04]; }));
      L.push({ d: inner, c: d.kleidung === 'felle' ? d.haut : cloth, s: 9 });
      if (d.kleidung !== 'felle') L.push({ d: curve([lerp(h, k, 0.35), plus(lerp(h, k, 0.7), [side * 5, 0]), plus(k, [side * 9 * m, -4])]), c: dark(cloth, 0.55), k: 'linie', w: 2 }, { d: curve([plus(k, [-side * 14 * m, 6]), plus(k, [0, 11]), plus(k, [side * 12 * m, 5])]), c: dark(cloth, 0.55), k: 'linie', w: 2.2 });
      else L.push({ d: curve([plus(k, [-9 * m, -3]), plus(k, [0, 7]), plus(k, [9 * m, -4])]), c: dark(d.haut, 0.3), k: 'linie', w: 2 });
    }
    if (robe && !R.lying && d.pose === 'stand') { shoe(R, a, side, d.leder); continue; }
    if (d.kleidung === 'platte') greave(R, k, a, side);
    else if (skel && d.kleidung === 'lumpen') foot(R, a, side, d.haut, true);
    else if (d.spezies === 'halbling' || (d.spezies === 'goblin' && d.kleidung === 'lumpen')) foot(R, a, side, d.haut);
    else if (bare) { boot(R, k, a, side, d.leder, true); } else boot(R, k, a, side, d.kleidung === 'kette' ? dark(d.leder, 0.15) : d.leder);
  }
}
/** direction of the foot: outwards and a little to the viewer */
const footM = (R: Rig, a: P, side: number): M => { const kn = side > 0 ? R.kR : R.kL, l = unit([a[0] - kn[0], a[1] - kn[1]]); return at(a[0], a[1], Math.max(-18, Math.min(18, -l[0] * 24)), R.m * side, R.m); };
function shoe(R: Rig, a: P, side: number, c: string) {
  const M = footM(R, a, side), L = R.S.beine;
  L.push({ d: tf('M-14 -14C-16 -2 -16 10 -15 20C-14 26 -8 27 0 27C16 28 34 27 41 23C46 18 40 11 30 7C20 3 15 -4 14 -14Z', M), c, s: 6 }, { d: tf('M-15 20C-14 28 -8 29 0 29C16 30 36 29 43 24C44 20 43 18 42 17C38 21 16 23 0 22C-8 22 -13 22 -15 20Z', M), c: dark(c, 0.62), leicht: true, s: 0 });
}
function foot(R: Rig, a: P, side: number, c: string, bony?: boolean) {
  const M = footM(R, a, side), L = R.S.beine;
  L.push({ d: tf('M-11 -14C-15 0 -17 12 -13 21C-6 27 12 27 26 26C37 26 44 22 41 16C36 8 20 6 12 -14Z', M), c, s: 6 });
  for (const x of [20, 27, 34]) L.push({ d: tf(`M${x} 15C${x + 2} 19 ${x + 2} 22 ${x + 1} 26`, M), c: dark(c, bony ? 0.7 : 0.45), k: 'linie', w: 2 });
  if (R.d.spezies === 'halbling') for (const x of [2, 9, 16]) L.push({ d: tf(`M${x} 4C${x + 2} 8 ${x + 5} 9 ${x + 8} 9`, M), c: R.d.haar, k: 'linie', w: 3 });
}
function boot(R: Rig, k: P, a: P, side: number, c: string, furry?: boolean) {
  const { S, m } = R, L = S.beine, top = lerp(k, a, 0.24), shaft: P[] = [top, lerp(k, a, 0.6), plus(a, [0, 2])];
  shoe(R, a, side, c);
  L.push({ d: tube(shaft, [23.5 * m, 24 * m, 22 * m, 18.5 * m, 16.5 * m]), c, s: 7 });
  const cuff = tube([lerp(k, a, 0.17), lerp(k, a, 0.36)], [25 * m, 27 * m, 25 * m]);
  if (furry) L.push({ d: fur([plus(top, [-25 * m, -8]), plus(top, [25 * m, -10]), plus(top, [26 * m, 16]), plus(top, [0, 20]), plus(top, [-26 * m, 16])], 8 * m, 9 * m), c: mix(R.d.umhangFarbe, '#c9b18a', 0.45), s: 5, tex: 'fell' });
  else L.push({ d: cuff, c: light(c, 0.1), s: 6 });
  const st = lerp(k, a, 0.72);
  L.push({ d: curve([plus(st, [-19 * m, -3]), plus(st, [0, 4]), plus(st, [18 * m, -4])]), c: dark(c, 0.6), k: 'linie', w: 7 * m }, { d: curve([plus(st, [-18 * m, -4]), plus(st, [0, 3]), plus(st, [17 * m, -5])]), c: light(c, 0.12), k: 'linie', w: 3.4 * m }, { d: poly([plus(st, [-4 * m, -4 * m]), plus(st, [5 * m, -3 * m]), plus(st, [5 * m, 7 * m]), plus(st, [-4 * m, 6 * m])]), c: R.d.metall, leicht: true, s: 2, w: 1.6 });
}
function greave(R: Rig, k: P, a: P, side: number) {
  const { S, m, d } = R, L = S.beine, c = d.metall, h = side > 0 ? R.hR : R.hL, M = footM(R, a, side);
  L.push({ d: tube([lerp(h, k, 0.3), lerp(h, k, 0.88)], [30 * m, 30 * m, 25 * m, 22 * m]), c, s: 10 });
  L.push({ d: tf('M-15 -14C-18 0 -18 12 -16 21C-12 28 4 28 18 28C34 28 47 25 46 18C42 8 24 4 15 -14Z', M), c, s: 7 });
  for (const x of [4, 15, 26]) L.push({ d: tf(`M${x - 4} ${2 + x * 0.12}C${x + 4} 8 ${x + 5} 18 ${x + 2} 27`, M), c: dark(c, 0.55), k: 'linie', w: 2 });
  L.push({ d: tube([lerp(k, a, 0.12), lerp(k, a, 0.55), plus(a, [0, 2])], [22 * m, 25 * m, 22 * m, 18 * m, 18 * m]), c, s: 9 }, { d: curve([lerp(k, a, 0.2), plus(lerp(k, a, 0.5), [-side * 2, 0]), lerp(k, a, 0.92)]), c: light(c, 0.55), k: 'linie', w: 2.4 });
  const M2 = at(k[0], k[1], 0, m * side, m);
  L.push({ d: tf('M-22 -10C-16 -26 16 -26 22 -10C34 -6 38 4 28 9C20 24 -14 25 -21 9C-27 2 -26 -6 -22 -10Z', M2), c: light(c, 0.12), s: 7 }, { d: tf('M-18 -4C-8 -10 8 -10 18 -4', M2), c: d.akzent, k: 'linie', w: 3 });
}

// ------------------------------------------------------------------ torso and clothes
function torso(R: Rig, b: { wa: number; hi: number; belly: number; bust: number; sh: number }) {
  const { d, S, T, skel } = R, L = S.rumpf, wa = b.wa, hi = b.hi, sw = b.sh;
  const line = (p: P[], c: string, w = 2.2) => L.push({ d: curve(p), c, k: 'linie', w });
  // half outline from the neck down, mirrored; `e` widens it for clothes
  const side = (s: number, e: number): P[] => [T(s * (17 + e * 0.3), 1.03), T(s * (36 + e * 0.5), 0.985), T(s * (60 * sw + e), 0.93), T(s * (63 * sw + e), 0.8), T(s * (52 * sw + e + b.bust * 2), 0.64), T(s * ((40 + b.belly * 5) * wa + e), 0.36), T(s * (46 * hi + e + b.belly * 4), 0.1), T(s * (47 * hi + e), -0.06)];
  const outline = (e: number, low: P[] = [T(0, -0.13)]) => blob([...side(-1, e), ...low, ...side(1, e).reverse()], 0.92);
  const chest = (c: string) => {
    if (b.bust) { line([T(-46, 0.66), T(-34, 0.56), T(-14, 0.56), T(-3, 0.63)], c, 2.6); line([T(5, 0.63), T(16, 0.56), T(36, 0.56), T(46, 0.66)], c, 2.6); }
    else { line([T(-48 * sw, 0.7), T(-32, 0.605), T(-10, 0.61), T(2, 0.66)], c, 2.6); line([T(2, 0.66), T(14, 0.61), T(36, 0.605), T(50 * sw, 0.7)], c, 2.6); }
  };
  const hemAt = (v: number, out: number): P[] => [plus(lerp(R.hL, R.kL, v), [-out, 0]), plus(lerp(R.hL, R.kL, v), [8, 6]), plus(lerp(lerp(R.hL, R.kL, v), lerp(R.hR, R.kR, v), 0.5), [0, 10]), plus(lerp(R.hR, R.kR, v), [-6, 5]), plus(lerp(R.hR, R.kR, v), [out, -2])];
  const skirt = (c: string, v: number, out: number, o: Partial<Shape> = {}) => {
    const hem = hemAt(v, out), d2 = blob([T(-43 * wa, 0.36), T(-50 * hi, 0.06), ...hem, T(50 * hi, 0.06), T(43 * wa, 0.36), T(0, 0.39)], 0.8);
    L.push({ d: d2, c, s: 12, ...o });
    if (!o.tex) for (const [i, u] of [[0, -30], [1, -9], [3, 12], [4, 32]] as [number, number][]) line([T(u, 0.26), lerp(T(u * 1.15, 0.05), hem[i], 0.45), plus(hem[i], [i === 0 ? 14 : i === 4 ? -12 : 0, -7])], dark(c, 0.5), 2.4);
    return hem;
  };
  const trim = (hem: P[], c: string, w = 5) => { L.push({ d: curve(hem.map((p) => plus(p, [0, -3]))), c: dark(c, 0.45), k: 'linie', w: w + 3 }, { d: curve(hem.map((p) => plus(p, [0, -3]))), c, k: 'linie', w }); };
  const belt = (c: string, v = 0.3, h = 0.075) => {
    const e = 5, w = (x: number) => (40 + b.belly * 7) * wa + e + (0.36 - x) * 22;
    L.push({ d: poly([T(-w(v + h), v + h), T(0, v + h - 0.035), T(w(v + h), v + h), T(w(v), v), T(0, v - 0.035), T(-w(v), v)]), c, s: 4 });
    const p = T(2, v + h / 2 - 0.035); L.push({ d: poly([plus(p, [-10, -10]), plus(p, [10, -10]), plus(p, [10, 10]), plus(p, [-10, 10])]), c: d.akzent, s: 3, w: 2.2 }, { d: poly([plus(p, [-4.5, -4.5]), plus(p, [4.5, -4.5]), plus(p, [4.5, 4.5]), plus(p, [-4.5, 4.5])]), c: dark(c, 0.5), k: 'flach' });
  };
  const neckHole = (c = d.haut, deep = 0.9) => L.push({ d: blob([T(-20, 1.03), T(0, deep), T(22, 1.03), T(0, 1.07)], 0.9), c: skel ? '#1a1220' : dark(c, 0.12), s: 7 });

  if (skel) ribs(R);
  else L.push({ d: outline(0), c: d.haut, s: 13 });

  switch (d.kleidung) {
    case 'felle': {
      chest(dark(d.haut, 0.42)); line([T(2, 0.6), T(1, 0.45), T(1, 0.32)], dark(d.haut, 0.42), 2.4); for (const v of [0.5, 0.42]) { line([T(-19, v), T(-9, v - 0.015), T(-3, v)], dark(d.haut, 0.36), 2); line([T(6, v), T(12, v - 0.015), T(21, v)], dark(d.haut, 0.36), 2); }
      const h = skirt(d.stoff, 0.62, 34 * R.m); void h;
      L.push({ d: fur([T(-52 * hi, 0.12), T(0, 0.2), T(52 * hi, 0.12), ...hemAt(0.4, 36 * R.m).reverse()], 10, 13, 3), c: mix(d.umhangFarbe, '#a08663', 0.5), s: 10, tex: 'fell' });
      belt(d.leder, 0.17, 0.1); break;
    }
    case 'robe': {
      L.push({ d: outline(7), c: d.stoff, s: 13 });
      const gy = R.lying ? 0 : -6, l = Math.min(R.aL[0], hipX(R) - 40 * R.f) - 34 * R.f, r = Math.max(R.aR[0], hipX(R) + 40 * R.f) + 32 * R.f, base = Math.max(R.aL[1], R.aR[1]) + 12 * R.m + gy, mid = (l + r) / 2;
      const hem: P[] = [[l, base - 6], [l + (r - l) * 0.2, base + 7], [mid - 14, base + 1], [mid + 18, base + 9], [r - (r - l) * 0.16, base + 3], [r, base - 8]];
      L.push({ d: blob([T(-42 * wa, 0.37), T(-56 * hi, 0.05), lerp(T(-60 * hi, 0), hem[0], 0.55), ...hem, lerp(T(60 * hi, 0), hem[5], 0.55), T(56 * hi, 0.05), T(42 * wa, 0.37), T(0, 0.4)], 0.86), c: d.stoff, s: 20 });
      // inner panel and folds
      L.push({ d: blob([T(-8, 0.32), lerp(T(-13, 0), hem[2], 0.55), plus(hem[2], [-12, -6]), plus(hem[3], [6, -4]), lerp(T(16, 0), hem[3], 0.55), T(12, 0.32)], 0.7), c: d.stoff2, s: 8 });
      for (const [i, u] of [[0, -36], [1, -24], [4, 26], [5, 38]] as [number, number][]) line([T(u, 0.24), lerp(T(u * 1.25, 0), hem[i], 0.5), plus(hem[i], [i < 3 ? 12 : -12, -9])], dark(d.stoff, 0.5), 3);
      trim(hem, d.akzent, 6);
      line([T(-20, 1), T(-9, 0.7), T(-8, 0.38)], dark(d.stoff, 0.55), 3); L.push({ d: curve([T(20, 1.02), T(5, 0.74), T(4, 0.36)]), c: dark(d.akzent, 0.4), k: 'linie', w: 9 }, { d: curve([T(20, 1.02), T(5, 0.74), T(4, 0.36)]), c: d.akzent, k: 'linie', w: 5.5 }, { d: curve([T(-20, 1.02), T(-6, 0.78), T(2, 0.62)]), c: dark(d.akzent, 0.4), k: 'linie', w: 9 }, { d: curve([T(-20, 1.02), T(-6, 0.78), T(2, 0.62)]), c: d.akzent, k: 'linie', w: 5.5 });
      if (b.bust) chest(dark(d.stoff, 0.5));
      belt(d.leder, 0.31, 0.08); neckHole(d.haut, 0.86);
      const e = T(-10, 0.3); L.push({ d: tube([e, plus(e, [-4, 38]), plus(e, [-9, 74])], [6, 7, 8, 9]), c: d.leder, s: 3 }); break;
    }
    case 'platte': {
      const h = skirt(d.stoff, 0.55, 30 * R.m); trim(h, d.akzent, 5);
      const c = d.metall;
      L.push({ d: outline(6, [T(30 * hi, 0.1), T(0, 0.06), T(-30 * hi, 0.1)].reverse()), c: dark(c, 0.35), s: 10 });
      // tassets
      for (const s of [-1, 1]) for (const i of [2, 1, 0]) L.push({ d: poly([T(s * 6, 0.24 - i * 0.085), T(s * (50 * hi + 5 + i * 2), 0.27 - i * 0.085), T(s * (56 * hi + 5 + i * 3), 0.13 - i * 0.085), T(s * 10, 0.09 - i * 0.085)]), c, s: 6 });
      L.push({ d: blob([T(-24, 1.0), T(-44, 0.96), T(-60 * sw, 0.84), T(-58 * sw - b.bust * 2, 0.66), T(-46 * wa - 6, 0.4), T(-44 * wa - 6, 0.31), T(0, 0.25), T(44 * wa + 6, 0.31), T(46 * wa + 6, 0.4), T(58 * sw + b.bust * 2, 0.66), T(60 * sw, 0.84), T(44, 0.96), T(24, 1.0), T(0, 0.93)], 0.85), c, s: 16 });
      L.push({ d: poly([T(2, 0.92), T(10, 0.6), T(3, 0.28), T(-4, 0.6)]), c: light(c, 0.45), k: 'flach', o: 0.75 });
      line([T(-55 * sw, 0.62), T(-28, 0.54), T(2, 0.58), T(32, 0.54), T(56 * sw, 0.62)], dark(c, 0.5), 2.6);
      L.push({ d: curve([T(-46, 0.955), T(-24, 0.9), T(2, 0.85), T(28, 0.9), T(47, 0.955)]), c: dark(d.akzent, 0.45), k: 'linie', w: 8 }, { d: curve([T(-46, 0.955), T(-24, 0.9), T(2, 0.85), T(28, 0.9), T(47, 0.955)]), c: d.akzent, k: 'linie', w: 4.6 });
      for (const [u, v] of [[-44, 0.42], [46, 0.42], [-34, 0.34], [36, 0.34]]) L.push({ d: oval(...T(u * wa, v), 3), c: d.akzent, leicht: true, s: 1, w: 1.4 });
      belt(d.leder, 0.24, 0.07);
      L.push({ d: blob([T(-25, 1.02), T(-20, 0.93), T(2, 0.89), T(25, 0.93), T(29, 1.02), T(22, 1.1), T(0, 1.06), T(-18, 1.1)], 0.9), c: light(c, 0.1), s: 6 });
      if (d.wappen !== 'keins') drawEmblem(L, d.wappen, at(...T(2, 0.71), 0, 0.42 * R.f), d.akzent); break;
    }
    case 'kette': {
      const c = mix(d.metall, '#4a4658', 0.35);
      skirt(c, 0.64, 33 * R.m, { tex: 'kette' }); L.push({ d: outline(6), c, s: 13, tex: 'kette' });
      // tabard
      const h = hemAt(0.84, 14 * R.m), tl = plus(h[1], [-10 * R.m, 0]), tr = plus(h[3], [12 * R.m, 0]);
      L.push({ d: blob([T(-33, 0.99), T(-36, 0.7), T(-30 * wa, 0.36), T(-34, 0.05), tl, lerp(tl, tr, 0.5), tr, T(34, 0.05), T(30 * wa, 0.36), T(37, 0.7), T(34, 0.99), T(0, 0.9)], 0.7), c: d.stoff, s: 13 });
      L.push({ d: curve([T(-27, 0.97), T(-30, 0.7), T(-24 * wa, 0.36), T(-28, 0.05), plus(tl, [6, -6])]), c: d.akzent, k: 'linie', w: 4 }, { d: curve([T(28, 0.97), T(31, 0.7), T(24 * wa, 0.36), T(28, 0.05), plus(tr, [-6, -6])]), c: d.akzent, k: 'linie', w: 4 });
      line([T(-12, 0.24), lerp(T(-12, 0), tl, 0.5), plus(tl, [18, -8])], dark(d.stoff, 0.5), 2.6); line([T(14, 0.24), lerp(T(14, 0), tr, 0.5), plus(tr, [-18, -8])], dark(d.stoff, 0.5), 2.6);
      if (b.bust) chest(dark(d.stoff, 0.45));
      if (d.wappen !== 'keins') drawEmblem(L, d.wappen, at(...T(2, 0.67), 0, 0.62 * R.f), d.akzent);
      belt(d.leder); L.push({ d: blob([T(-26, 1.05), T(-32, 0.97), T(0, 0.88), T(34, 0.97), T(28, 1.05), T(0, 1.1)], 0.9), c, s: 6, tex: 'kette' }); break;
    }
    case 'leder': {
      const h = skirt(d.stoff, 0.5, 30 * R.m); trim(h, d.akzent, 4);
      for (const s of [-1, 1]) for (const [u, x] of [[36, 1], [14, 0]] as [number, number][]) { const top = T(s * u * hi, 0.24), low = plus(lerp(s < 0 ? R.hL : R.hR, s < 0 ? R.kL : R.kR, 0.42), [s * (x ? 22 : -6) * R.m, 0]); L.push({ d: poly([plus(top, [-12 * R.f, 0]), plus(top, [12 * R.f, 0]), plus(low, [12 * R.f, -4]), plus(low, [0, 7]), plus(low, [-12 * R.f, -4])]), c: d.leder, s: 5 }, { d: oval(low[0], low[1] - 7, 2.4), c: d.metall, k: 'flach' }); }
      L.push({ d: outline(0), c: d.stoff, s: 11 });
      L.push({ d: blob([T(-30, 0.97), T(-44 * sw, 0.9), T(-52 * sw, 0.72), T(-49 * sw - b.bust * 2, 0.6), T(-41 * wa - 4, 0.36), T(-46 * hi - 3, 0.16), T(0, 0.1), T(46 * hi + 3, 0.16), T(41 * wa + 4, 0.36), T(49 * sw + b.bust * 2, 0.6), T(52 * sw, 0.72), T(44 * sw, 0.9), T(30, 0.97), T(12, 0.8), T(0, 0.72), T(-10, 0.8)], 0.85), c: d.leder, s: 14 });
      chest(dark(d.leder, 0.55)); for (const v of [0.62, 0.54, 0.46, 0.4]) { L.push({ d: `M${T(-7, v + 0.02).join(' ')}L${T(9, v - 0.02).join(' ')}`, c: d.akzent, k: 'linie', w: 2.4 }, { d: `M${T(9, v + 0.02).join(' ')}L${T(-7, v - 0.02).join(' ')}`, c: d.akzent, k: 'linie', w: 2.4 }); }
      line([T(-40 * sw, 0.86), T(-44 * sw, 0.7), T(-36 * wa, 0.4)], light(d.leder, 0.25), 1.8); line([T(40 * sw, 0.86), T(44 * sw, 0.7), T(36 * wa, 0.4)], light(d.leder, 0.12), 1.8);
      belt(dark(d.leder, 0.2)); neckHole(d.haut, 0.84); break;
    }
    case 'schuerze': {
      const h = skirt(d.stoff, 0.46, 30 * R.m); void h; L.push({ d: outline(5), c: d.stoff, s: 13 });
      const a = hemAt(0.86, 22 * R.m); L.push({ d: blob([T(-28, 0.86), T(-34 * wa, 0.42), T(-44 * hi, 0.12), a[0], a[2], a[4], T(44 * hi, 0.12), T(34 * wa, 0.42), T(30, 0.86)], 0.72), c: mix(d.akzent, '#cbb48a', 0.12), s: 14 });
      line([T(-26, 0.86), T(-20, 1.03)], dark(d.akzent, 0.3), 6); line([T(28, 0.86), T(22, 1.03)], dark(d.akzent, 0.3), 6); line([T(-18, 0.2), lerp(T(-20, 0), a[1], 0.6)], dark(d.akzent, 0.35), 2.4); line([T(20, 0.2), lerp(T(22, 0), a[3], 0.6)], dark(d.akzent, 0.35), 2.4);
      L.push({ d: blob([T(-16, 0.24), T(18, 0.24), T(16, 0.06), T(-14, 0.06)], 0.5), c: mix(d.akzent, '#cbb48a', 0.25), s: 5 }); line([T(-44 * wa, 0.36), T(0, 0.32), T(44 * wa, 0.36)], dark(d.akzent, 0.4), 4); neckHole(d.haut, 0.93); break;
    }
    case 'lumpen': {
      L.push({ d: fur([T(-46 * hi, 0.3), T(0, 0.34), T(46 * hi, 0.3), ...hemAt(0.6, 26 * R.m).reverse()], 9, 17, 5), c: d.stoff, s: 10 });
      L.push({ d: fur([T(-34, 0.99), T(-10, 0.86), T(14, 0.8), T(30, 0.72), T(44 * wa, 0.44), T(40 * wa, 0.3), T(-40 * wa, 0.28), T(-48 * wa, 0.5), T(-54 * sw, 0.74)], 6, 15, 2), c: mix(d.stoff, d.stoff2, 0.25), s: 9 });
      line([T(-20, 0.8), T(-10, 0.6), T(-16, 0.42)], dark(d.stoff, 0.5), 2.4); L.push({ d: poly([T(-4, 0.62), T(14, 0.6), T(12, 0.48), T(-6, 0.5)]), c: d.stoff2, s: 3, w: 2 });
      line([T(-42 * wa, 0.31), T(0, 0.27), T(42 * wa, 0.31)], '#b59a6a', 6); line([T(6, 0.28), T(9, 0.18), T(5, 0.08)], '#b59a6a', 4); break;
    }
    case 'wams': {
      const h = skirt(d.stoff, 0.44, 32 * R.m); trim(h, d.akzent, 5); L.push({ d: outline(4), c: d.stoff, s: 13 });
      L.push({ d: blob([T(-13, 0.98), T(-12, 0.65), T(-9, 0.36), T(10, 0.36), T(14, 0.65), T(17, 0.98)], 0.6), c: mix(d.akzent, '#efe5cd', 0.7), s: 5 });
      for (const s of [-1, 1]) L.push({ d: curve([T(s * 14 + 2, 0.98), T(s * 13 + 1, 0.65), T(s * 10, 0.36)]), c: d.akzent, k: 'linie', w: 4.5 });
      for (const v of [0.84, 0.72, 0.6, 0.48]) L.push({ d: `M${T(-13, v).join(' ')}L${T(15, v).join(' ')}`, c: d.akzent, k: 'linie', w: 2.6 }, { d: oval(...T(-13, v), 3.4), c: d.akzent, leicht: true, s: 1, w: 1.3 }, { d: oval(...T(15, v), 3.4), c: d.akzent, leicht: true, s: 1, w: 1.3 });
      for (const u of [-36, 38]) line([T(u * sw, 0.86), T(u * 0.92, 0.6), T(u * wa * 0.8, 0.38)], dark(d.stoff, 0.45), 2.4);
      belt(d.leder); L.push({ d: blob([T(-24, 1.0), T(-32, 1.07), T(-20, 1.12), T(0, 1.05), T(22, 1.12), T(35, 1.07), T(27, 1.0), T(2, 0.93)], 0.8), c: '#efe5cd', s: 5 }); break;
    }
    default: {
      const h = skirt(d.stoff, 0.6, 33 * R.m); trim(h, d.akzent, 6); L.push({ d: outline(4), c: d.stoff, s: 13 });
      if (b.bust) chest(dark(d.stoff, 0.45)); line([T(-46 * sw, 0.72), T(-30, 0.52), T(-34 * wa, 0.4)], dark(d.stoff, 0.45), 2.6); line([T(44 * sw, 0.7), T(26, 0.5), T(30 * wa, 0.4)], dark(d.stoff, 0.45), 2.6);
      neckHole(d.haut, 0.82); L.push({ d: curve([T(-21, 1.03), T(-11, 0.9), T(1, 0.815), T(13, 0.9), T(23, 1.03)]), c: dark(d.akzent, 0.4), k: 'linie', w: 8.5 }, { d: curve([T(-21, 1.03), T(-11, 0.9), T(1, 0.815), T(13, 0.9), T(23, 1.03)]), c: d.akzent, k: 'linie', w: 5 });
      belt(d.leder);
    }
  }
  if (d.verwundet) for (const [u, v, r] of [[-20, 0.62, 1], [24, 0.46, 0.8]]) { const p = T(u, v), M = at(p[0], p[1], -28, r * R.f); L.push({ d: tf('M-24 -4C-10 -9 8 -8 26 1C10 3 -8 5 -24 -4Z', M), c: '#5c0b14', k: 'flach' }, { d: tf('M-18 -3C-8 -6 6 -5 18 0C6 1 -8 2 -18 -3Z', M), c: '#c22531', k: 'flach' }, { d: tf('M2 1C4 12 2 20 5 30C8 22 7 10 9 2Z', M), c: '#8f1420', k: 'flach' }); }
  accessories(R, b);
  // neck
  const c = R.T(0, 1), nw = (d.koerper === 'kraeftig' ? 21 : d.koerper === 'schmal' || b.bust ? 14.5 : 17) * R.f;
  const nk = skel ? bone(plus(c, [0, 6]), plus(c, [3, -40]), 6) : tube([plus(c, [0, 8]), plus(c, [3 * R.f, -18 * R.f]), plus(c, [6 * R.f, -42 * R.f])], [nw * 1.35, nw * 1.02, nw * 0.95, nw]);
  L.splice(1, 0, { d: nk, c: skel ? d.haut : dark(d.haut, 0.1), s: 8 });
}
const hipX = (R: Rig) => R.hip[0];
function ribs(R: Rig) {
  const { S, T, d } = R, L = S.rumpf, c = d.haut;
  L.push({ d: blob([T(-20, 1), T(-46, 0.9), T(-48, 0.66), T(-30, 0.46), T(0, 0.42), T(30, 0.46), T(48, 0.66), T(46, 0.9), T(20, 1)]), c: '#1b1322', s: 4 }, { d: bone(T(0, 0.98), T(0, 0.08), 7), c: dark(c, 0.15) });
  for (let i = 0; i < 5; i++) { const v = 0.92 - i * 0.095, w = 46 - Math.abs(i - 1.5) * 4; for (const s of [-1, 1]) L.push({ d: tube([T(s * 4, v), T(s * w * 0.7, v + 0.012), T(s * w, v - 0.06), T(s * w * 0.55, v - 0.13)], [4.5, 5.5, 5, 3.5, 2]), c, s: 3, w: 2 }); }
  L.push({ d: tube([T(-52, 0.96), T(-10, 0.97), T(12, 0.97), T(52, 0.96)], [6, 4, 4, 6]), c, s: 3 }, { d: blob([T(-44, 0.16), T(-34, 0.02), T(-10, -0.06), T(0, -0.02), T(10, -0.06), T(34, 0.02), T(44, 0.16), T(16, 0.11), T(0, 0.14), T(-16, 0.11)]), c, s: 7 });
}
function accessories(R: Rig, b: { wa: number; hi: number }) {
  const { d, S, T } = R, L = S.rumpf, z = d.zubehoer;
  if (z.includes('gurt') || z.includes('koecher')) {
    L.push({ d: tube([T(50, 0.94), T(8, 0.66), T(-42 * b.wa, 0.36)], [6.5, 6.5, 6.5, 6.5]), c: dark(d.leder, 0.1), s: 3 }); const p = T(12, 0.68); L.push({ d: poly([plus(p, [-8, -8]), plus(p, [6, -10]), plus(p, [9, 6]), plus(p, [-5, 8])]), c: d.metall, s: 2, w: 2 });
  }
  if (z.includes('beutel')) { const p = T(-38 * b.hi, 0.14); L.push({ d: blob([plus(p, [-13, -8]), plus(p, [0, -12]), plus(p, [13, -8]), plus(p, [17, 12]), plus(p, [0, 23]), plus(p, [-17, 12])]), c: d.leder, s: 6 }, { d: curve([plus(p, [-13, -4]), plus(p, [0, 0]), plus(p, [13, -4])]), c: d.akzent, k: 'linie', w: 3.4 }); }
  if (z.includes('amulett')) { const p = T(2, 0.74); L.push({ d: curve([T(-22, 1.0), T(-12, 0.84), p, T(16, 0.84), T(24, 1.0)]), c: dark(d.akzent, 0.4), k: 'linie', w: 5 }, { d: curve([T(-22, 1.0), T(-12, 0.84), p, T(16, 0.84), T(24, 1.0)]), c: d.akzent, k: 'linie', w: 2.4 }, { d: poly([plus(p, [0, -11]), plus(p, [10, 1]), plus(p, [0, 15]), plus(p, [-10, 1])]), c: d.effektFarbe, s: 4 }, { d: poly([plus(p, [-3, -3]), plus(p, [1, -6]), plus(p, [0, 4])]), c: '#ffffff', k: 'flach', o: 0.75 }); }
  if (z.includes('rucksack')) for (const s of [-1, 1]) L.push({ d: tube([T(s * 38, 0.98), T(s * 40, 0.8), T(s * 44, 0.6)], [6, 6, 6]), c: d.leder, s: 3 });
  if (z.includes('rucksack')) S.haarHinten.push({ d: blob([T(-62, 1.02), T(62, 1.02), T(70, 0.5), T(56, 0.3), T(-56, 0.3), T(-70, 0.5)], 0.7), c: d.leder, s: 10 }, { d: tube([T(-60, 1.06), T(60, 1.06)], [13, 15, 15, 13]), c: d.stoff2, s: 6 });
  if (z.includes('koecher')) { const a = T(62, 0.98), M = at(a[0], a[1], 24, R.f); for (const x of [-9, -1, 7]) S.haarHinten.push({ d: tf(`M${x} 6L${x} -44`, M), c: '#c9a878', k: 'linie', w: 3.4 }, { d: tf(`M${x} -52L${x + 6} -44L${x + 6} -28L${x} -22L${x - 6} -28L${x - 6} -44Z`, M), c: x < 0 ? '#e9e4dc' : d.akzent, s: 3, w: 2 }); S.haarHinten.push({ d: tf('M-15 -8L15 -8L12 96L-11 96Z', M), c: d.leder, s: 6 }, { d: tf('M-16 -10L16 -10L15 2L-15 2Z', M), c: d.akzent, s: 3 }); }
}

// ------------------------------------------------------------------ arms and hands
const ARM = [17, 20, 17.5, 14, 15.5, 12.5, 9.2];
function arms(R: Rig) {
  const { d, S, m, skel, pose } = R;
  const k = d.kleidung;
  for (const [L, s, e, w, side] of [[S.armFern, R.sR, R.eR, R.wR, 1], [S.armNah, R.sL, R.eL, R.wL, -1]] as [Shape[], P, P, P, number][]) {
    const sp: P[] = [s, lerp(s, e, 0.5), e, lerp(e, w, 0.5), w], f = R.f, main = side < 0, held = main ? d.rechts : d.links;
    const dir = unit([w[0] - e[0], w[1] - e[1]]), rot = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI - 90, H = at(w[0], w[1], rot, m * 1.06 * side * -1, m * 1.06);
    const grip = plus(w, dir, 15 * m);
    if (skel) L.push({ d: bone(s, e, 6.5), c: d.haut }, { d: bone(plus(e, [-3, 0]), plus(w, [-3, 0]), 4.4), c: dark(d.haut, 0.2) }, { d: bone(plus(e, [3, 0]), plus(w, [3, 0]), 4.4), c: d.haut });
    else {
      L.push({ d: tube(sp, ARM.map((v) => v * m)), c: d.haut, s: 8 });
      if (k === 'felle' || k === 'lumpen' || k === 'tunika') L.push({ d: curve([plus(lerp(s, e, 0.52), [side * 12 * m, 0]), lerp(s, e, 0.62), plus(lerp(s, e, 0.8), [-side * 4 * m, 0])]), c: dark(d.haut, 0.35), k: 'linie', w: 2 });
    }
    const sleeve = (c: string, to: number, wd: number[], o: Partial<Shape> = {}) => { const q = along([s, lerp(s, e, 0.5), e, lerp(e, w, 0.5), w], 21).slice(0, Math.round(20 * to) + 1); L.push({ d: tube(q.length > 5 ? [q[0], q[Math.floor(q.length / 4)], q[Math.floor(q.length / 2)], q[Math.floor((q.length * 3) / 4)], q[q.length - 1]] : q, wd.map((x) => x * m)), c, s: 8, ...o }); return q[q.length - 1]; };
    const cuffAt = (t: number, wd: number, c: string, h = 0.1) => { const a = lerp(e, w, t), z = lerp(e, w, t + h); L.push({ d: tube([a, z], [wd * m, wd * m * 1.04, wd * m]), c, s: 3, w: 2.4 }); };
    const bracer = (c: string) => { L.push({ d: tube([lerp(e, w, 0.28), lerp(e, w, 0.62), lerp(e, w, 0.96)], [18.5 * m, 17.5 * m, 14.5 * m, 13 * m]), c, s: 6 }); for (const t of [0.42, 0.7]) { const p = lerp(e, w, t), n: P = [-dir[1], dir[0]]; L.push({ d: `M${plus(p, n, 16 * m).join(' ')}L${plus(p, n, -16 * m).join(' ')}`, c: dark(c, 0.55), k: 'linie', w: 3 }); } };
    let glove = d.haut;
    if (k === 'tunika') { sleeve(d.stoff, 0.36, [21, 25, 25, 24, 25]); bracer(d.leder); }
    else if (k === 'wams') { sleeve(mix(d.akzent, '#efe5cd', 0.7), 0.94, [18, 20, 19, 18, 17, 14, 15]); sleeve(d.stoff, 0.42, [22, 30, 30, 26, 20]); for (const o of [-0.4, 0.2]) L.push({ d: curve([plus(s, [o * 30 * m, 4]), plus(lerp(s, e, 0.4), [o * 46 * m, 0]), plus(lerp(s, e, 0.76), [o * 20 * m, 0])]), c: d.akzent, k: 'linie', w: 4 }); cuffAt(0.84, 16.5, '#efe5cd', 0.14); }
    else if (k === 'schuerze') { sleeve(d.stoff, 0.52, [20, 24, 23, 21, 22, 23]); }
    else if (k === 'leder') { sleeve(d.stoff, 0.86, [18, 21.5, 20, 17, 18, 16, 14]); bracer(d.leder); L.push({ d: blob([plus(s, [-side * 24 * f, -14 * f]), plus(s, [side * 6 * f, -21 * f]), plus(s, [side * 25 * f, -2]), plus(s, [side * 27 * f, 26 * f]), plus(s, [side * 2 * f, 32 * f]), plus(s, [-side * 18 * f, 18 * f])]), c: d.leder, s: 8 }, { d: curve([plus(s, [-side * 16 * f, 8 * f]), plus(s, [side * 4 * f, 16 * f]), plus(s, [side * 25 * f, 11 * f])]), c: dark(d.leder, 0.55), k: 'linie', w: 2.6 }); glove = d.leder; }
    else if (k === 'kette') { const c = mix(d.metall, '#4a4658', 0.35); sleeve(c, 0.6, [20, 25, 24, 21, 22, 23], { tex: 'kette' }); bracer(d.leder); glove = d.leder; }
    else if (k === 'robe') {
      const q = along([s, e, w], 9), n: P = [0, 1], big = 34 * m, down = Math.max(0.35, Math.abs(dir[0]));
      L.push({ d: blob([plus(s, [-side * 18 * m, -14 * m]), plus(s, [side * 14 * m, -20 * m]), plus(s, [side * 24 * m, 6 * m]), plus(q[4], [side * 22 * m, -8 * m]), plus(lerp(e, w, 0.6), [side * 14 * m * (1 - down) - dir[1] * 6, -16 * m]), plus(lerp(e, w, 0.86), n, -15 * m * down), plus(lerp(e, w, 0.92), n, big * down + 10 * m), plus(lerp(e, w, 0.62), n, big * down + 22 * m), plus(lerp(e, w, 0.1), [-side * 12 * m, 24 * m]), plus(q[2], [-side * 21 * m, 8 * m])], 0.85), c: d.stoff, s: 10 });
      L.push({ d: curve([plus(lerp(e, w, 0.87), n, -14 * m * down), plus(lerp(e, w, 0.95), n, 10 * m), plus(lerp(e, w, 0.91), n, big * down + 8 * m)]), c: dark(d.akzent, 0.4), k: 'linie', w: 8.5 }, { d: curve([plus(lerp(e, w, 0.87), n, -14 * m * down), plus(lerp(e, w, 0.95), n, 10 * m), plus(lerp(e, w, 0.91), n, big * down + 8 * m)]), c: d.akzent, k: 'linie', w: 5 });
      L.push({ d: curve([plus(s, [side * 6 * m, 16 * m]), plus(e, [0, -10 * m]), plus(lerp(e, w, 0.5), n, 14 * m)]), c: dark(d.stoff, 0.5), k: 'linie', w: 2.6 });
    } else if (k === 'platte') {
      const c = d.metall; sleeve(dark(c, 0.5), 0.95, [17, 19, 17, 15, 16, 14]);
      L.push({ d: tube([lerp(s, e, 0.42), lerp(s, e, 0.92)], [20 * m, 20 * m, 17 * m]), c, s: 7 }, { d: tube([lerp(e, w, 0.14), lerp(e, w, 0.6), lerp(e, w, 0.98)], [18 * m, 19.5 * m, 17 * m, 18 * m]), c, s: 7 });
      L.push({ d: oval(e[0], e[1], 16 * m, 15.5 * m), c: light(c, 0.15), s: 6 }, { d: oval(e[0] - 2, e[1] - 2, 4 * m), c: d.akzent, k: 'flach' });
      for (const i of [2, 1, 0]) { const o = i * 13 * f, x = 1 + i * 0.02; L.push({ d: blob([plus(s, [-side * 26 * f, -6 * f + o]), plus(s, [-side * 10 * f, (i ? -14 : -30) * f + o]), plus(s, [side * 16 * f, (i ? -14 : -29) * f + o]), plus(s, [side * 33 * f * x, -4 * f + o]), plus(s, [side * 34 * f * x, 15 * f + o]), plus(s, [side * 4 * f, 22 * f + o]), plus(s, [-side * 21 * f, 13 * f + o])], 0.95), c, s: 9 }); }
      L.push({ d: curve([plus(s, [-side * 20 * f, 11 * f]), plus(s, [side * 5 * f, 19 * f]), plus(s, [side * 32 * f, 12 * f])]), c: d.akzent, k: 'linie', w: 4.4 }); glove = light(c, 0.05);
    } else if (k === 'felle' ) { bracer(d.leder); }
    else if (k === 'lumpen') { L.push({ d: tube([lerp(e, w, 0.35), lerp(e, w, 0.9)], [15 * m, 15 * m, 13 * m]), c: '#c9b99a', s: 4 }); for (const t of [0.5, 0.64, 0.78]) { const p = lerp(e, w, t), n: P = [-dir[1], dir[0]]; L.push({ d: `M${plus(p, n, 14 * m).join(' ')}L${plus(plus(p, n, -14 * m), dir, 6).join(' ')}`, c: '#7d6c50', k: 'linie', w: 2 }); } }
    if (d.zubehoer.includes('schulterplatte') && k !== 'platte' && main) { L.push({ d: blob([plus(s, [26 * f, -8 * f]), plus(s, [8 * f, -30 * f]), plus(s, [-20 * f, -28 * f]), plus(s, [-36 * f, -2 * f]), plus(s, [-34 * f, 20 * f]), plus(s, [-4 * f, 24 * f]), plus(s, [22 * f, 14 * f])]), c: d.metall, s: 9 }, { d: curve([plus(s, [20 * f, 11 * f]), plus(s, [-5 * f, 20 * f]), plus(s, [-33 * f, 15 * f])]), c: d.akzent, k: 'linie', w: 4 }); for (const x of [-22, -6, 9]) L.push({ d: poly([plus(s, [(x - 6) * f, -25 * f]), plus(s, [(x - 2) * f, -46 * f]), plus(s, [(x + 7) * f, -26 * f])]), c: '#d8cfb8', s: 3, w: 2.2 }); }
    // weapon below the fingers
    if (main) { if (d.rechts !== 'nichts' && !d.bewusstlos) drawWeapon(R, L, grip, d.rechts, d.rechts === 'stab' || d.rechts === 'speer' ? (d.pose === 'stand' ? 0 : pose.wL * 0.6) : pose.wL); }
    const shield = held === 'schild' || held === 'rundschild';
    if (!main && held !== 'nichts' && !shield && !d.bewusstlos) drawOffhand(R, L, grip, held);
    hand(L, H, glove, held !== 'nichts' && !d.bewusstlos ? 'faust' : pose.open ? 'offen' : 'ruhe', skel || k === 'platte');
    if (!main && shield) drawOffhand(R, d.bewusstlos ? S.umhang : L, plus(lerp(e, w, 0.62), [6 * f, 0]), held);
  }
}
/** Local: wrist at 0,0, fingers towards +y, thumb towards the body (+x). */
function hand(L: Shape[], H: M, c: string, kind: 'faust' | 'offen' | 'ruhe', hard: boolean) {
  const ln = (d: string, w = 2) => L.push({ d: tf(d, H), c: dark(c, hard ? 0.62 : 0.46), k: 'linie', w });
  if (kind === 'faust') {
    L.push({ d: tf('M-9 -5C-14 1 -17 8 -17 15C-17 24 -12 29 -4 30C4 31 13 29 16 22C18 15 15 4 9 -5Z', H), c, s: 6 });
    ln('M-8 13C-9 19 -9 24 -7 29'); ln('M0 13C0 19 0 25 1 30'); ln('M8 12C8 18 8 24 9 28'); ln('M-15 12C-8 9 6 9 14 11', 1.8);
    L.push({ d: tf('M7 -2C15 1 20 7 19 14C18 20 10 22 3 20C-1 18 0 13 5 13C8 13 9 12 8 8Z', H), c: light(c, 0.06), s: 4, leicht: true, w: 2.2 });
  } else if (kind === 'offen') {
    L.push({ d: tf('M-8 -5C-12 4 -14 12 -14 18C-18 28 -21 36 -19 40C-16 43 -13 38 -10 30C-10 38 -10 46 -7 48C-3 49 -2 42 -2 32C0 40 3 48 6 47C10 46 8 38 6 29C9 34 14 41 17 39C20 36 15 28 12 20C16 17 22 15 25 11C26 7 22 5 18 7C14 9 12 5 9 -5Z', H), c, s: 6 });
    ln('M-9 21C-3 24 4 23 10 19'); ln('M-4 12C2 15 7 13 11 9', 1.6);
  } else {
    L.push({ d: tf('M-8 -5C-13 4 -15 14 -13 24C-12 34 -7 41 -1 42C6 43 10 36 11 26C12 14 12 4 9 -5Z', H), c, s: 6 });
    ln('M-5 22C-6 29 -5 35 -3 41'); ln('M3 22C3 29 3 35 4 40');
    L.push({ d: tf('M8 0C15 4 18 12 17 22C16 27 11 27 9 21C8 16 6 12 5 8Z', H), c: light(c, 0.05), s: 4, leicht: true, w: 2.2 });
  }
}
