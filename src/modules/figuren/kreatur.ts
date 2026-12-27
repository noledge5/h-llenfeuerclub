import type { Design } from './design';
import { drawBase, drawEffect, drawWings } from './dinge';
import { ap, at, blob, dark, emptyStack, fur, light, mix, oval, type P, type Shape, tf, tube } from './geo';
import { dragon, horns } from './kopf';
import type { Built, Rig } from './koerper';

/** Animals and beasts, seen from the side and looking to the right. Same light, same base as the people. */
export function buildCreature(d: Design): Built {
  const S = emptyStack(), g = Math.max(0.8, Math.min(1.25, d.groesse || 1)), c = d.haut, far = dark(c, 0.3), down = d.pose === 'gefallen';
  const B = S.beine, R = S.rumpf, K = S.kopf, N = S.armNah, U = S.umhang;
  const ln = (L: Shape[], p: string, col: string, w = 2.6) => L.push({ d: p, c: col, k: 'linie', w }), flat = (L: Shape[], p: string, col: string, o = 1) => L.push({ d: p, c: col, k: 'flach', o });
  let head: P = [0, 0], hs = 1, base = 1.4;
  if (d.spezies === 'wolf') {
    const pale = mix(c, '#efe5d2', 0.5), leg = (L: Shape[], sp: P[], w: number[], col: string) => { const f = sp[sp.length - 1]; L.push({ d: tube(sp, w), c: col, s: 8 }, { d: blob([[f[0] - 17, f[1] - 14], [f[0] + 10, f[1] - 17], [f[0] + 31, f[1] - 3], [f[0] + 30, f[1] + 9], [f[0] - 14, f[1] + 10]]), c: col, s: 5 }); for (const x of [10, 19]) ln(L, `M${f[0] + x} ${f[1] - 4}L${f[0] + x + 2} ${f[1] + 9}`, dark(col, 0.6)); };
    U.push({ d: fur([[-104, -196], [-158, -188], [-206, -140], [-224, -78], [-208, -52], [-176, -84], [-146, -126], [-106, -146]], 14, 20, 3), c, s: 12, tex: 'fell' });
    leg(U, [[-66, -160], [-46, -104], [-84, -58], [-70, -14]], [34, 30, 18, 12, 11, 12], far); leg(U, [[100, -170], [112, -100], [104, -50], [112, -14]], [28, 22, 14, 12, 11, 12], far);
    B.push({ d: fur([[-122, -196], [-60, -220], [10, -222], [76, -252], [122, -206], [112, -136], [40, -108], [-40, -128], [-92, -112], [-134, -144]], 10, 17, 5), c, s: 18, tex: 'fell' });
    flat(B, 'M-30 -126C10 -112 60 -108 104 -138C92 -116 50 -104 20 -110C0 -112 -20 -118 -30 -126Z', pale, 0.8);
    leg(R, [[-96, -164], [-78, -104], [-122, -60], [-106, -6]], [46, 44, 25, 14, 12, 13], c); leg(R, [[72, -168], [78, -104], [68, -52], [76, -6]], [34, 27, 17, 13, 12, 13], c); ln(R, 'M-128 -150C-110 -122 -86 -116 -66 -126', dark(c, 0.5));
    R.push({ d: fur([[44, -248], [92, -308], [150, -322], [176, -268], [142, -206], [104, -162], [66, -172]], 15, 19, 8), c: dark(c, 0.1), s: 16, tex: 'fell' });
    const H = at(150, -298, 4, 1.12), t = (p: string) => tf(p, H);
    K.push({ d: t('M4 -34L12 -80C26 -66 32 -50 30 -28Z'), c: far, s: 4 }, { d: t('M-40 -4C-44 -36 -14 -48 12 -42C28 -40 38 -28 50 -18C66 -10 86 -8 94 2C98 12 92 20 82 21C64 25 48 28 32 32C12 44 -16 42 -30 28C-38 18 -40 8 -40 -4Z'), c, s: 11 });
    K.push({ d: t('M92 10C70 18 48 18 26 14C10 14 -8 20 -22 34C-8 44 14 42 32 32C48 28 64 25 82 21C88 20 92 16 92 10Z'), c: pale, s: 6, leicht: true, w: 2.2 }, { d: t('M-28 -28L-32 -86C-12 -74 2 -56 6 -38Z'), c, s: 6 }); flat(K, t('M-22 -34L-24 -70C-12 -60 -4 -50 -2 -40Z'), dark(mix(c, '#8d3553', 0.3), 0.4));
    ln(K, t('M90 11C70 18 48 18 24 13'), '#160c18', 3.6); for (const x of [40, 74]) flat(K, t(`M${x} 15L${x + 8} 14L${x + 4} 25Z`), '#f4ecdf'); K.push({ d: t('M78 -8C86 -12 96 -8 98 0C96 8 86 8 80 2Z'), c: '#231a28', s: 2, w: 2.4 });
    if (down || d.bewusstlos) ln(K, t('M18 -14C26 -10 34 -10 40 -14'), '#160c18', 3.6); else { flat(K, t('M14 -20C24 -26 36 -20 42 -11C32 -8 20 -9 14 -20Z'), '#160c18'); flat(K, t('M18 -18C25 -22 33 -18 37 -13C30 -11 23 -12 18 -18Z'), light(d.augen, 0.25)); flat(K, t(oval(28, -16, 2.6, 3.4)), '#160c18'); }
    ln(K, t('M8 -28C18 -32 30 -28 42 -18'), dark(c, 0.55), 3.4); ln(K, t('M-26 14C-14 18 -8 22 -4 30M-30 2C-20 4 -14 8 -8 12'), dark(c, 0.5)); head = [170, -296]; hs = 1.02; base = 1.42;
  } else if (d.spezies === 'spinne') {
    const legs = (L: Shape[], s: number, list: [number, number, number, number, number][], col: string) => { for (const [kx, ky, fx, fy, w] of list) { L.push({ d: tube([[s * 34, -112], [s * kx * 0.55, ky * 0.86], [s * kx, ky]], [w, w * 0.82, w * 0.9]), c: col, s: 5 }, { d: tube([[s * kx, ky], [s * (kx + fx) * 0.54, (ky + fy) * 0.42], [s * fx, fy]], [w * 0.95, w * 0.74, w * 0.5, 1.5]), c: col, s: 5 }, { d: oval(s * kx, ky, w * 0.92), c: light(col, 0.12), s: 4, w: 2.4 }); for (const t of [0.3, 0.6]) ln(L, `M${s * (kx + (fx - kx) * t)} ${ky + (fy - ky) * t}l${s * 11} -5`, dark(col, 0.6), 2.4); } };
    legs(U, 1, [[96, -262, 150, -30, 12], [150, -216, 214, -12, 13]], far); legs(U, -1, [[96, -262, 150, -30, 12], [150, -216, 214, -12, 13]], far);
    B.push({ d: fur([[-6, -290], [70, -272], [104, -206], [78, -142], [0, -120], [-86, -142], [-112, -206], [-78, -272]], 7, 17, 4), c, s: 22, tex: 'fell' }); flat(B, 'M0 -274C22 -254 20 -238 8 -222C26 -206 26 -184 0 -166C-26 -184 -26 -206 -8 -222C-20 -238 -22 -254 0 -274Z', d.stoff, 0.95); for (const s of [-1, 1]) flat(B, `M${s * 42} -250C${s * 62} -236 ${s * 66} -216 ${s * 56} -200C${s * 46} -214 ${s * 40} -232 ${s * 42} -250Z`, d.stoff, 0.7);
    legs(R, -1, [[166, -158, 196, 14, 15], [104, -176, 116, 30, 15]], c); legs(R, 1, [[166, -158, 196, 14, 15], [104, -176, 116, 30, 15]], c);
    K.push({ d: fur([[0, -178], [50, -160], [64, -114], [44, -72], [0, -58], [-44, -72], [-64, -114], [-50, -160]], 6, 14, 7), c: light(c, 0.05), s: 12, tex: 'fell' });
    for (const s of [-1, 1]) { K.push({ d: tube([[s * 20, -76], [s * 27, -48], [s * 10, -20]], [14, 13, 8, 1]), c: dark(c, 0.2), s: 5 }); flat(K, `M${s * 21} -44C${s * 26} -34 ${s * 18} -24 ${s * 10} -18C${s * 12} -28 ${s * 14} -36 ${s * 21} -44Z`, '#efe3c4'); }
    for (const [x, y, r] of [[-15, -110, 11], [15, -110, 11], [-37, -122, 7], [37, -122, 7], [-12, -134, 6], [12, -134, 6], [-29, -141, 5], [29, -141, 5]]) { flat(K, oval(x, y, r + 3), '#160c18'); flat(K, oval(x, y, r), down ? dark(d.augen, 0.4) : d.augen); flat(K, oval(x - r * 0.3, y - r * 0.35, r * 0.32), '#fff', 0.9); }
    head = [0, -122]; hs = 1.12; base = 1.62;
  } else {
    const belly = light(mix(c, '#f0d9a0', 0.45), 0.08), claw = (L: Shape[], x: number, y: number, col: string) => { L.push({ d: blob([[x - 24, y - 20], [x + 10, y - 24], [x + 42, y - 6], [x + 42, y + 8], [x - 20, y + 9]]), c: col, s: 6 }); for (const k of [6, 22, 38]) L.push({ d: `M${x + k - 5} ${y - 3}C${x + k + 7} ${y - 6} ${x + k + 16} ${y + 3} ${x + k + 17} ${y + 12}C${x + k + 8} ${y + 10} ${x + k} ${y + 9} ${x + k - 5} ${y + 9}Z`, c: d.hornFarbe, s: 2, w: 2.4 }); };
    drawWings({ d: { ...d, fluegel: 'leder', pose: 'stand' }, S, T: (u: number) => [u * 0.5 + 6, -262], f: 1.42 } as unknown as Rig);
    const tail: P[] = [[-60, -86], [-150, -44], [-222, -74], [-226, -150], [-184, -196]]; U.push({ d: 'M-196 -176C-222 -208 -214 -238 -182 -262C-160 -236 -152 -208 -172 -184Z', c: d.fluegelFarbe, s: 7 }, { d: tube(tail, [48, 44, 34, 25, 18, 12, 7]), c, s: 14, tex: 'schuppen' });
    claw(U, 122, -16, far); U.push({ d: tube([[74, -190], [120, -122], [104, -64], [122, -26]], [30, 26, 20, 17, 18]), c: far, s: 7 });
    B.push({ d: blob([[-112, -100], [-84, -186], [-10, -262], [56, -282], [106, -214], [98, -130], [40, -64], [-60, -46]]), c, s: 24, tex: 'schuppen' });
    B.push({ d: blob([[72, -262], [108, -210], [98, -128], [46, -66], [6, -62], [44, -110], [62, -180]]), c: belly, s: 9 }); for (const y of [-226, -196, -166, -136, -106]) ln(B, `M${64 - Math.max(0, y + 160) * 0.3} ${y}C${84 - Math.max(0, y + 160) * 0.3} ${y + 9} ${98 - Math.max(0, y + 150) * 0.5} ${y + 6} ${108 - Math.max(0, y + 160) * 0.55} ${y - 2}`, dark(belly, 0.42), 2.8);
    for (const [x, y] of [[-86, -190], [-52, -226], [-12, -262], [16, -304], [28, -350], [22, -398], [26, -440]]) U.push({ d: tf('M-14 8L-26 -26L14 -6Z', at(x, y, -18, 1.1)), c: d.hornFarbe, s: 4 });
    R.push({ d: tube([[34, -236], [68, -312], [52, -394], [74, -470]], [66, 52, 42, 36, 33, 34]), c, s: 15, tex: 'schuppen' }, { d: tube([[84, -238], [104, -310], [82, -392], [98, -452]], [20, 21, 18, 15, 12]), c: belly, s: 6, leicht: true, w: 2.4 }); for (const [x, y] of [[86, -262], [90, -290], [90, -318], [82, -346], [72, -374], [70, -402]]) ln(R, `M${x} ${y}C${x + 12} ${y + 8} ${x + 24} ${y + 6} ${x + 32} ${y - 1}`, dark(belly, 0.42), 2.6);
    claw(N, -34, 0, c); N.push({ d: tube([[-66, -110], [-92, -52], [-38, -12]], [40, 34, 24, 20]), c, s: 9 }, { d: oval(-56, -112, 60, 64), c, s: 16, tex: 'schuppen' }); claw(N, 62, 4, c); N.push({ d: tube([[50, -196], [82, -122], [56, -62], [66, -6]], [40, 33, 25, 20, 21]), c, s: 9, tex: 'schuppen' });
    head = [96, -500]; hs = 1.24; base = 1.46;
    const H = at(head[0], head[1], 6, hs), add = (p: string, col: string, o: Partial<Shape> = {}, to = K) => { to.push({ d: tf(p, H), c: col, ...o }); }, l2 = (p: string, col: string, w = 2.2, to = K) => ln(to, tf(p, H), col, w * hs), f2 = (p: string, col: string, o = 1) => flat(K, tf(p, H), col, o);
    horns(d.hoerner === 'keine' ? 'geschwungen' : d.hoerner, d.hornFarbe, add, l2, S.haarHinten, true); dragon({ ...d, bewusstlos: d.bewusstlos || down }, add, l2, f2); horns(d.hoerner === 'keine' ? 'geschwungen' : d.hoerner, d.hornFarbe, add, l2, K, false);
  }
  drawEffect({ d, S, f: 1.3, lying: false } as unknown as Rig, [0, Math.min(-300, head[1])], 1);
  // size; a beaten spider lies on its back, the others sink down
  const flip = down && d.spezies === 'spinne', M = down ? at(0, flip ? -280 * g : 0, 0, g, flip ? -g : g * 0.72) : at(0, 0, 0, g);
  for (const l of ['fluegel', 'umhang', 'haarHinten', 'beine', 'rumpf', 'kopf', 'armNah'] as const) S[l] = S[l].map((s) => ({ ...s, d: tf(s.d, M) }));
  drawBase(S.sockel, d, base * g);
  const pos = ap(M, head);
  return { stack: S, head: at(pos[0], pos[1], 0, hs * g), headPos: pos, headScale: hs * g, height: 300 * g, lying: false, chest: [0, -150] };
}
