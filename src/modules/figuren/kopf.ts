import { cloud, dark, fur, light, type M, mix, oval, type P, poly, type Shape, tf, tube } from './geo';
import type { Rig } from './koerper';

/**
 * Head in three-quarter view, looking to the right. Local units: eyes at y 0, crown at -54, chin at 51,
 * middle of the face at x 9. Near side of the head = left.
 */
const FACE: Record<string, { jaw: number; chin: number; cheek: number }> = { oval: { jaw: 0, chin: 0, cheek: 0 }, kantig: { jaw: 5, chin: 3, cheek: 0 }, rund: { jaw: 5, chin: -4, cheek: 4 }, schmal: { jaw: -5, chin: 4, cheek: -3 }, alt: { jaw: -2, chin: 2, cheek: -5 } };
const HAIRY = new Set(['kurz', 'seite', 'wild', 'bob', 'wellen', 'lang', 'locken', 'dreads', 'zopf', 'zoepfe', 'pferd', 'dutt', 'iro', 'knoten', 'undercut', 'kranz', 'stoppel']);

export function drawHead(R: Rig, H: M) {
  const { d, S } = R, L = S.kopf, back = S.haarHinten, skin = d.haut, sp = d.spezies;
  const t = (p: string) => tf(p, H);
  const add = (p: string, c: string, o: Partial<Shape> = {}, to = L) => to.push({ d: t(p), c, ...o });
  const ln = (p: string, c: string, w = 2.2, to = L) => to.push({ d: t(p), c, k: 'linie', w: w * Math.abs(H[0] || 1) });
  const flat = (p: string, c: string, o = 1) => L.push({ d: t(p), c, k: 'flach', o });
  const covered = ['helm', 'vollhelm', 'hornhelm', 'kapuze'].includes(d.kopf), hat = d.kopf === 'hut' || d.kopf === 'schlapphut';
  const hood = d.kopf === 'kapuze';

  if (hood) add('M-50 -8C-58 -44 -34 -76 6 -76C44 -76 60 -46 54 -8C52 22 50 46 58 72C30 92 -34 92 -60 72C-50 46 -48 20 -50 -8Z', dark(cloak(d), 0.42), { s: 10 }, back);
  if (d.frisur !== 'glatze' && !hood && d.kopf !== 'vollhelm') hairBack(d.frisur, d.haar, add, ln, back, H);
  if (d.hoerner !== 'keine' && !hood && d.kopf !== 'vollhelm') horns(d.hoerner, d.hornFarbe, add, ln, back, true);

  if (sp === 'drachenbluetig') { dragon(d, add, ln, flat); if (d.hoerner !== 'keine' && !hood && d.kopf !== 'vollhelm') horns(d.hoerner, d.hornFarbe, add, ln, L, false); headgear(R, add, ln, flat, true); return; }
  if (sp === 'skelett') { skull(d, add, ln, flat); if (d.frisur !== 'glatze' && !hood) hairFront(d.frisur, d.haar, add, ln, L, H, covered || hat); headgear(R, add, ln, flat, false); return; }

  // ears
  const long = sp === 'elf' || sp === 'goblin' || sp === 'gnom' || sp === 'tiefling';
  const ears = () => {
    if (hood || d.kopf === 'vollhelm') return;
    if (sp === 'goblin') { add('M-30 -6C-54 -26 -86 -32 -112 -22C-98 -2 -66 22 -31 18Z', skin, { s: 5 }); flat('M-40 0C-60 -14 -80 -20 -98 -18C-82 -4 -62 10 -40 10Z', dark(skin, 0.34)); add('M35 -6C54 -24 76 -30 98 -22C84 -2 60 18 35 14Z', skin, { s: 5 }); flat('M44 -2C58 -14 72 -20 86 -18C74 -4 60 6 44 8Z', dark(skin, 0.34)); }
    else if (long) { const l = sp === 'elf' ? 0.88 : 0.66, q = l * 0.62; add(`M34 -4C${38 + 8 * q} ${-10 * q} ${40 + 20 * q} ${-22 * q} ${40 + 34 * q} ${-38 * q}C${40 + 30 * q} ${-10 * q} ${38 + 14 * q} 12 33 14Z`, dark(skin, 0.14), { s: 3 }); const x = (v: number) => -34 - (v * l), y = (v: number) => v * l; add(`M-31 -6C${x(6)} ${y(-12)} ${x(24)} ${y(-24)} ${x(44)} ${y(-40)}C${x(38)} ${y(-12)} ${x(18)} 14 -31 18Z`, skin, { s: 5 }); ln(`M-35 8C${x(8)} 4 ${x(22)} ${y(-8)} ${x(34)} ${y(-28)}`, dark(skin, 0.4), 2.2); }
    else { add('M-31 -6C-40 -14 -49 -8 -48 3C-47 12 -42 21 -32 18Z', skin, { s: 4 }); ln('M-36 13C-43 10 -44 0 -38 -3', dark(skin, 0.42), 2.2); }
    if (d.zubehoer.includes('ohrring')) { add(oval(sp === 'goblin' ? -44 : -40, 23, 5.5), d.akzent, { s: 2, w: 2 }); }
  };
  if (!long) ears();

  const f = FACE[d.gesicht] ?? FACE.oval, j = f.jaw + (sp === 'ork' || sp === 'goliath' || sp === 'zwerg' ? 4 : 0) - (sp === 'goblin' ? 4 : 0) - (d.koerper === 'kurvig' ? 3 : 0), c = f.chin + (sp === 'goblin' ? 5 : 0), k = f.cheek;
  add(`M-37 -8C-40 -36 -22 -55 2 -55C27 -55 38 -38 37 -14C37 -6 ${35 + k} 0 ${36 + k} 7C${36 + k} 19 ${31 + j} 31 ${24 + j * 0.8} ${40 + c * 0.6}C19 ${48 + c} 13 ${51 + c} 6 ${51 + c}C-4 ${51 + c} -10 ${48 + c} ${-16 - j * 0.6} ${42 + c * 0.6}C${-26 - j} 33 ${-33 - k * 0.5} 22 ${-34 - k * 0.6} 9C-36 4 -37 0 -37 -8Z`, skin, { s: 8 });
  const sh = dark(skin, 0.24), deep = dark(skin, 0.55), brow = d.frisur === 'glatze' || d.haar === '#e9e4dc' ? mix(d.haar, deep, 0.45) : dark(d.haar, 0.3);
  // planes of the face: sockets, side of the nose, below the lip, cheek
  flat('M-20 -4C-14 -11 -2 -11 4 -4C2 3 -4 7 -11 6C-16 5 -19 1 -20 -4Z', sh, 0.62); flat('M14 -4C18 -10 29 -10 34 -5C34 2 29 6 23 5C18 4 15 1 14 -4Z', sh, 0.62);
  flat('M10 -6C13 4 18 12 20 18C18 23 11 24 7 21C11 18 11 10 8 0Z', sh, 0.8); flat('M0 37C6 40 14 40 19 36C17 42 5 43 0 37Z', sh, 0.75);
  flat(`M-33 10C-26 14 -20 20 -17 ${34 + c * 0.5}C-24 30 -31 22 -33 10Z`, sh, d.gesicht === 'rund' ? 0.25 : 0.62);
  // cheeks
  if (sp !== 'goliath') { flat(oval(-15, 15, 8, 5), mix(skin, '#d04a3a', 0.35), 0.3); flat(oval(28, 14, 5.5, 4.5), mix(skin, '#d04a3a', 0.35), 0.3); }
  if (d.tattoo !== 'keins') tattoo(d.tattoo, d.tattooFarbe, flat, ln);

  // eyes
  const closed = d.bewusstlos, glow = d.augen === '#ffd76b' || d.augen === '#a98bff' || d.augen === '#ff5a4a' || d.augen === '#e8fbff', white = glow ? light(d.augen, 0.25) : '#f4ecdf', squint = d.ausdruck === 'grimmig' ? 1.6 : 0;
  if (closed) { ln('M-17 1C-12 6 -5 6 0 1', deep, 3.2); ln('M17 1C21 5 27 5 31 0', deep, 3.2); }
  else {
    flat(`M-17 1C-13 ${-7 + squint} -4 ${-8 + squint} 1 1C-4 5.5 -12 5.5 -17 1Z`, white); flat(`M16.5 0.5C19 ${-7 + squint} 27 ${-7 + squint} 31 0C28 5 20 5 16.5 0.5Z`, white);
    flat(oval(-6, -1.4 + squint * 0.6, 5.3, 5.5 - squint * 0.5), d.augen); flat(oval(24.5, -1.5 + squint * 0.6, 4.7, 5.3 - squint * 0.5), d.augen); flat(oval(-5.8, -1, 2.6, 3), '#120b1a'); flat(oval(24.6, -1.1, 2.3, 2.9), '#120b1a'); flat(oval(-7.8, -2.6 + squint, 1.5), '#fff'); flat(oval(23.4, -2.8 + squint, 1.3), '#fff');
    ln(`M-19 2C-14 ${-8 + squint} -4 ${-9 + squint} 2.5 1.5`, '#160c18', 3.4); ln(`M15.5 1C19 ${-8 + squint} 27.5 ${-8.5 + squint} 32.5 -1`, '#160c18', 3.2);
    if (d.koerper === 'kurvig') { ln('M-19 2C-21 0 -23 -2 -24 -5', '#160c18', 2.6); ln('M32 -1C34 -3 35 -4 36 -6', '#160c18', 2.2); }
    ln('M-13 6C-9 8 -4 7.5 -1 5', deep, 1.4); ln('M19 5C22 7 27 6.5 29 4', deep, 1.3);
  }
  const b = d.ausdruck === 'grimmig' ? [-15, -5] : d.ausdruck === 'entschlossen' ? [-14, -8] : d.ausdruck === 'froh' ? [-14, -14] : [-12, -11];
  const thick = sp === 'ork' || sp === 'zwerg' ? 1.5 : d.koerper === 'kurvig' ? 0.7 : 1;
  flat(`M-21 ${b[0] + 4}C-15 ${b[0] - 3 * thick} -4 ${(b[0] + b[1]) / 2 - 5 * thick} 4 ${b[1]}C-3 ${(b[0] + b[1]) / 2 + 1} -14 ${b[0] + 3} -21 ${b[0] + 4}Z`, brow); flat(`M14 ${b[1]}C19 ${(b[0] + b[1]) / 2 - 5 * thick} 29 ${b[0] - 3 * thick} 35 ${b[0] + 3}C29 ${b[0] + 3} 20 ${(b[0] + b[1]) / 2 + 1} 14 ${b[1]}Z`, brow);
  if (d.ausdruck === 'grimmig') { ln('M6 -9C7 -5 7 -3 6 0', deep, 1.8); ln('M12 -9C11 -5 12 -3 13 -1', deep, 1.6); }
  // nose
  const big = sp === 'gnom' || sp === 'zwerg', gob = sp === 'goblin';
  if (gob) { add('M6 -4C12 4 27 16 35 27C34 33 22 33 9 26C4 23 5 10 6 -4Z', light(skin, 0.06), { s: 5, w: 2.4, leicht: true }); ln('M10 24C13 21 17 22 18 26', deep, 2); }
  else if (big) { add('M8 0C11 5 21 10 22 18C22 25 13 27 7 25C0 24 0 17 4 13C6 9 7 4 8 0Z', mix(skin, '#d04a3a', 0.12), { s: 4, w: 2.2, leicht: true }); }
  else { ln('M12 0C14 7 18 13 19.5 17.5C19 21 14 22 11 21', deep, 2.2); ln('M4 20C3 17 5 15 7 16', deep, 1.8); if (sp === 'ork') { ln('M1 22C-1 16 4 13 8 16', deep, 2.4); } flat('M9 -3C10 4 11 9 12 14C9 10 8 4 7 -2Z', light(skin, 0.35), 0.7); }
  // mouth
  const lip = d.koerper === 'kurvig' ? mix(skin, '#a3263a', 0.55) : mix(skin, '#7c2a2a', 0.36), my = 31 + c * 0.35 + (gob ? 6 : 0);
  const m = d.ausdruck === 'froh' ? `M-6 ${my - 2}C0 ${my + 7} 16 ${my + 7} 24 ${my - 3}` : d.ausdruck === 'grimmig' ? `M-4 ${my + 3}C3 ${my - 1} 14 ${my - 1} 22 ${my + 3}` : `M-4 ${my}C3 ${my + 1.5} 13 ${my + 1.5} 21 ${my - 0.5}`;
  if (d.ausdruck === 'froh') { flat(`M-6 ${my - 2}C2 ${my + 1} 14 ${my + 1} 24 ${my - 3}C19 ${my + 10} 1 ${my + 11} -6 ${my - 2}Z`, '#4a1420'); flat(`M-3 ${my - 1}C4 ${my + 1.5} 14 ${my + 1.5} 21 ${my - 2}C17 ${my + 4} 2 ${my + 4} -3 ${my - 1}Z`, '#f4ecdf'); }
  else flat(`M-3 ${my}C2 ${my - 4} 6 ${my - 4} 9 ${my - 2.5}C12 ${my - 4} 16 ${my - 4} 20 ${my - 0.5}C16 ${my + 6} 2 ${my + 6.5} -3 ${my}Z`, lip, 0.85);
  ln(m, deep, 2.8);
  if (sp === 'ork') { add(`M-3 ${my + 3}C-6 ${my - 6} -4 ${my - 13} -1 ${my - 17}C3 ${my - 10} 4 ${my - 4} 4 ${my + 3}Z`, '#efe3c4', { s: 2, w: 2 }); add(`M17 ${my + 2}C18 ${my - 6} 20 ${my - 12} 23 ${my - 15}C25 ${my - 8} 24 ${my - 2} 22 ${my + 2}Z`, '#efe3c4', { s: 2, w: 2 }); }
  if (gob) for (const x of [0, 8, 15]) flat(`M${x} ${my + 1}L${x + 5} ${my + 1}L${x + 2} ${my + 8}Z`, '#efe3c4');
  if (d.gesicht === 'alt') { ln('M-3 20C-8 25 -9 30 -8 34', deep, 1.7); ln('M22 19C26 24 26 28 25 32', deep, 1.6); ln('M-22 4C-25 6 -26 8 -28 9', deep, 1.5); ln('M-14 -25C-4 -29 14 -29 26 -25', deep, 1.5); ln('M-12 -32C-2 -36 12 -36 22 -32', deep, 1.3); }
  if (d.narbe !== 'keine') { const p = d.narbe === 'auge' ? 'M-13 -24C-9 -10 -10 6 -15 20' : d.narbe === 'wange' ? 'M-28 12C-20 15 -13 20 -8 27' : 'M15 24C13 30 15 37 12 43'; ln(p, dark(mix(skin, '#8f1420', 0.4), 0.25), 4.6); ln(p, mix(light(skin, 0.35), '#e07a70', 0.35), 2.4); }
  if (d.verwundet) { flat('M-24 -34C-14 -30 -16 -18 -20 -10C-24 -2 -20 8 -24 14C-29 4 -28 -10 -30 -20Z', '#a01824', 0.9); }
  if (d.bart !== 'keiner') beard(d.bart, d.haar, d.akzent, add, ln, flat, m, deep, c);
  if (d.frisur !== 'glatze' && HAIRY.has(d.frisur) && !hood && d.kopf !== 'vollhelm') hairFront(d.frisur, d.haar, add, ln, L, H, covered || hat);
  if (long) ears();
  if (d.zubehoer.includes('brille')) { for (const [x, r] of [[-8, 11.5], [24, 9.5]]) { flat(oval(x, 0, r, 10.5), '#cfe8ff', 0.22); ln(oval(x, 0, r, 10.5), '#1a1018', 5); ln(oval(x, 0, r, 10.5), d.metall, 2.6); } ln('M3.5 -2C7 -5 11 -5 14.5 -2', '#1a1018', 4); ln('M-19 -1L-34 -5', '#1a1018', 3.4); }
  if (d.zubehoer.includes('augenklappe')) { ln('M-37 -20C-22 -16 10 -14 36 -26', '#1a1018', 5); add('M-20 -9C-12 -13 0 -12 4 -7C5 4 -1 11 -8 11C-16 11 -21 2 -20 -9Z', '#2a2028', { s: 4, w: 2.4 }); }
  if (d.hoerner !== 'keine' && !hood && d.kopf !== 'vollhelm') horns(d.hoerner, d.hornFarbe, add, ln, L, false);
  headgear(R, add, ln, flat, false);
}
const cloak = (d: Rig['d']) => (d.umhang === 'keiner' ? d.stoff : d.umhangFarbe);
type Add = (p: string, c: string, o?: Partial<Shape>, to?: Shape[]) => void;
type Ln = (p: string, c: string, w?: number, to?: Shape[]) => void;
type Flat = (p: string, c: string, o?: number) => void;

function braid(add: Add, spine: P[], c: string, tie: string, w: number, to?: Shape[]) {
  const n = 7;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), k = Math.min(spine.length - 1.001, t * (spine.length - 1)), a = spine[Math.floor(k)], b = spine[Math.floor(k) + 1], f = k - Math.floor(k), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, r = w * (1 - t * 0.35); add(oval(x + (i % 2 ? 2.5 : -2.5), y, r, r * 0.95), c, { s: 4, w: 2.2 }, to); }
  const e = spine[spine.length - 1]; add(tube([[e[0], e[1] + 6], [e[0] + 1, e[1] + 24]], [w * 0.5, w * 0.7, w * 0.4, 0.5]), c, { s: 3, w: 2.2 }, to); add(oval(e[0], e[1] + 8, w * 0.62, 4.5), tie, { s: 2, w: 2 }, to);
}
function hairBack(id: string, c: string, add: Add, ln: Ln, to: Shape[], _H: M) {
  const o = { s: 9 }, k = dark(c, 0.14), s = dark(c, 0.5);
  if (id === 'bob') add('M-42 -24C-58 6 -56 38 -44 54C-20 62 32 60 46 50C56 24 52 -8 44 -26Z', k, o, to);
  if (id === 'lang') { add('M-42 -26C-62 20 -66 92 -56 142C-40 152 -20 146 0 150C22 146 40 152 54 138C64 86 58 14 44 -26Z', k, o, to); for (const x of [-44, -26, 30, 44]) ln(`M${x} 30C${x - 4} 70 ${x - 3} 110 ${x} 140`, s, 2.4, to); }
  if (id === 'wellen') { add('M-42 -26C-64 0 -50 26 -64 48C-72 74 -52 86 -58 108C-36 118 -26 100 0 108C22 116 38 100 56 104C54 84 70 72 60 46C52 24 60 0 44 -26Z', k, o, to); for (const x of [-50, -34, 38, 50]) ln(`M${x} 20C${x - 8} 40 ${x + 6} 62 ${x - 3} 92`, s, 2.4, to); }
  if (id === 'locken') add(cloud([[-46, 34], [-60, 0], [-52, -40], [-24, -64], [8, -70], [40, -58], [56, -28], [56, 6], [44, 36], [0, 50]], 17, 11), k, { s: 10 }, to);
  if (id === 'dreads') for (const [x, e, y] of [[-34, -62, 96], [-26, -46, 112], [-14, -30, 118], [30, 34, 112], [38, 52, 104], [40, 66, 84]]) add(tube([[x, -30], [x + (e - x) * 0.7, 30], [e, y]], [8, 8, 7, 7, 6]), x % 4 ? k : c, { s: 4, w: 2.4 }, to);
  if (id === 'pferd') { add(tube([[-22, -48], [-58, -52], [-76, -10], [-68, 46], [-82, 92]], [9, 19, 23, 21, 16, 9, 1]), c, { s: 8 }, to); ln('M-50 -42C-66 -14 -60 30 -74 76', s, 2.4, to); ln('M-40 -44C-54 -20 -54 14 -62 44', s, 2, to); }
  if (id === 'dutt') { add(oval(-20, -64, 22, 20), c, { s: 7 }, to); ln('M-34 -66C-28 -78 -10 -76 -6 -64', s, 2.4, to); ln('M-30 -58C-22 -70 -14 -66 -14 -58', s, 2.2, to); }
  if (id === 'zopf') add('M-40 -20C-52 10 -48 36 -34 48L38 44C48 20 48 -8 42 -24Z', k, o, to);
  if (id === 'knoten') { add(tube([[-14, -56], [-36, -92], [-70, -84], [-80, -46], [-72, -18]], [8, 14, 17, 14, 9, 1]), c, { s: 6 }, to); ln('M-24 -72C-44 -84 -66 -72 -70 -42', s, 2.4, to); }
  if (id === 'wild') add(fur([[-42, 24], [-52, -20], [-34, -58], [4, -68], [40, -54], [50, -16], [42, 20]], 17, 21, 4), k, { s: 9 }, to);
}
function hairFront(id: string, c: string, add: Add, ln: Ln, L: Shape[], H: M, under: boolean) {
  const s = dark(c, 0.5), h = light(c, 0.24), stub = () => L.push({ d: tf('M-37 6C-42 -30 -24 -56 2 -56C28 -56 40 -40 38 -12C33 -26 26 -33 12 -33C-2 -34 -14 -32 -22 -24C-28 -18 -29 -6 -30 6Z', H), c, k: 'flach', o: 0.5 });
  if (under) { // only what sticks out below the headgear
    if (['lang', 'wellen', 'bob', 'dreads', 'zopf', 'zoepfe', 'wild', 'locken', 'seite'].includes(id)) { add('M-39 -22C-46 0 -45 20 -42 40C-34 34 -30 18 -29 -2C-28 -10 -27 -16 -24 -22Z', c, { s: 4 }); add('M39 -20C45 0 44 18 41 34C36 26 35 10 35 -4Z', c, { s: 3 }); }
    else if (id !== 'glatze') add('M-39 -22C-42 -8 -40 6 -36 14C-31 10 -30 0 -28 -10Z', c, { s: 3 });
    if (id === 'zopf') braid(add, [[-38, 40], [-46, 66], [-44, 96], [-50, 128]], c, '#e5bd68', 11); if (id === 'zoepfe') { braid(add, [[-40, 38], [-50, 66], [-48, 96], [-52, 124]], c, '#e5bd68', 10); braid(add, [[42, 34], [50, 62], [48, 92], [50, 118]], c, '#e5bd68', 9); }
    return;
  }
  const slick = () => { add('M-39 8C-47 -26 -36 -60 0 -62C30 -62 44 -42 39 -10C37 -24 30 -32 18 -36C4 -39 -10 -35 -19 -26C-26 -17 -27 -4 -29 6C-31 11 -37 12 -39 8Z', c, { s: 7 }); for (const p of ['M14 -36C2 -46 -14 -46 -30 -36', 'M26 -32C16 -50 -8 -56 -26 -48', 'M-18 -26C-26 -28 -32 -24 -36 -16']) ln(p, s, 2.2); ln('M20 -44C6 -54 -8 -54 -18 -50', h, 2.4); };
  switch (id) {
    case 'stoppel': stub(); break;
    case 'kranz': add('M-39 -14C-46 0 -46 18 -36 24C-31 20 -29 6 -28 -8C-31 -14 -35 -16 -39 -14Z', c, { s: 4 }); add('M37 -12C42 -2 41 10 37 14C35 6 34 -2 35 -10Z', c, { s: 2 }); L.push({ d: tf('M-26 -42C-14 -52 4 -53 14 -51C6 -48 -8 -46 -20 -36Z', H), c: '#ffffff', k: 'flach', o: 0.22 }); break;
    case 'kurz': add('M-39 10C-48 -20 -46 -52 -16 -65C14 -74 46 -58 42 -24C42 -18 40 -14 38 -8C36 -20 32 -26 24 -32C10 -28 -6 -34 -18 -26C-26 -22 -28 -10 -29 2C-31 9 -36 13 -39 10Z', c, { s: 8 }); for (const p of ['M-8 -32C-12 -44 -22 -48 -32 -40', 'M10 -31C8 -46 -6 -56 -22 -54', 'M24 -32C26 -46 16 -58 0 -62']) ln(p, s, 2.2); ln('M-30 -46C-20 -58 -4 -62 8 -60', h, 2.6); break;
    case 'seite': add('M-39 12C-51 -20 -46 -56 -16 -66C16 -80 56 -62 48 -20C47 -12 44 -8 40 -2C40 -14 37 -22 31 -27C15 -19 -6 -24 -17 -42C-19 -28 -26 -20 -29 -6C-29 4 -34 15 -39 12Z', c, { s: 8 }); for (const p of ['M-17 -42C-4 -34 14 -32 28 -36', 'M-15 -48C4 -46 24 -46 38 -34', 'M-17 -42C-28 -40 -36 -28 -37 -10', 'M-12 -56C8 -62 30 -58 42 -42']) ln(p, s, 2.2); ln('M-6 -54C12 -54 26 -52 36 -44', h, 2.6); break;
    case 'wild': add('M-38 14L-46 -4L-56 -6L-48 -24L-60 -36L-44 -42L-46 -62L-26 -58L-16 -78L0 -62L20 -78L24 -60L46 -66L42 -44L58 -36L46 -22L50 -6L39 -4C38 -14 36 -20 32 -26L24 -12L18 -30L8 -14L0 -32L-10 -16L-16 -32C-24 -24 -28 -12 -29 0Z', c, { s: 8 }); for (const p of ['M-4 -58L0 -36', 'M20 -58L18 -34', 'M-26 -54L-18 -36', 'M36 -48L30 -30', 'M-42 -28L-30 -20']) ln(p, s, 2.2); break;
    case 'bob': add('M-41 40C-54 -10 -46 -62 0 -68C46 -66 54 -28 46 34C42 26 40 8 37 -12C24 -8 0 -8 -18 -14C-26 -10 -29 10 -29 30C-31 42 -37 46 -41 40Z', c, { s: 9 }); for (const p of ['M-6 -11C-6 -30 -4 -46 2 -60', 'M12 -10C14 -30 12 -46 8 -60', 'M28 -11C28 -30 22 -48 14 -60', 'M-24 0C-28 -24 -22 -46 -8 -60']) ln(p, s, 2.2); ln('M-34 -30C-18 -38 26 -38 42 -28', h, 3); break;
    case 'lang': case 'wellen': add(id === 'lang' ? 'M4 -66C-32 -70 -52 -42 -48 0C-46 34 -54 70 -46 112C-36 92 -34 56 -31 26C-30 2 -22 -20 4 -42C22 -30 34 -14 36 8C37 36 42 66 44 96C54 62 52 22 48 -6C48 -44 32 -66 4 -66Z' : 'M-14 -64C-42 -62 -54 -36 -48 -8C-42 14 -58 32 -50 56C-46 72 -56 82 -52 96C-36 90 -34 72 -37 54C-40 38 -28 22 -29 4C-28 -12 -24 -28 -14 -42C4 -28 26 -28 35 -10C38 6 34 24 42 42C48 58 42 74 48 86C60 74 58 56 52 38C48 22 56 4 49 -14C48 -48 24 -72 -14 -64Z', c, { s: 8 }); for (const p of id === 'lang' ? ['M2 -58C-24 -48 -38 -24 -39 10C-38 40 -42 66 -43 90', 'M6 -58C28 -46 40 -24 42 8C43 30 46 54 46 74'] : ['M-16 -52C-34 -44 -42 -22 -38 -2C-34 16 -46 32 -42 52', 'M-10 -52C14 -46 38 -36 42 -10C44 6 40 20 47 38']) ln(p, s, 2.4); ln('M-40 -30C-34 -46 -20 -56 -6 -58', h, 3); break;
    case 'locken': add(cloud([[-36, 14], [-46, -14], [-40, -44], [-16, -62], [14, -66], [40, -48], [46, -16], [36, -22], [22, -30], [4, -28], [-14, -26], [-27, -10]], 17, 8), c, { s: 7 }); for (const [x, y] of [[-34, -26], [-14, -44], [10, -48], [30, -40], [-36, -4], [-2, -34], [22, -58]]) ln(`M${x - 5} ${y}C${x - 5} ${y - 8} ${x + 6} ${y - 8} ${x + 5} ${y}C${x + 4} ${y + 4} ${x - 1} ${y + 4} ${x - 1} ${y}`, s, 2); break;
    case 'dreads': slick(); for (const [x, e, y] of [[-36, -44, 66], [-30, -36, 84], [39, 46, 58]]) { add(tube([[x, -30], [x - 6 * Math.sign(-x), 14], [e, y]], [7, 7.5, 7, 6.5, 5]), c, { s: 4, w: 2.4 }); add(oval((x + e) / 2, y * 0.6, 7, 3.4), '#e5bd68', { s: 1, w: 1.8 }); } break;
    case 'zopf': slick(); braid(add, [[-36, 28], [-48, 56], [-44, 88], [-52, 122]], c, '#e5bd68', 12.5); break;
    case 'zoepfe': add('M4 -62C-30 -66 -50 -40 -44 6C-43 22 -40 30 -35 30C-30 24 -30 8 -28 -4C-24 -20 -12 -32 4 -44C22 -34 34 -20 36 -2C36 14 38 26 42 26C48 10 48 -10 46 -20C42 -48 28 -62 4 -62Z', c, { s: 8 }); ln('M4 -60C-16 -54 -34 -34 -37 -6', s, 2.4); ln('M6 -60C24 -52 40 -34 41 -8', s, 2.4); braid(add, [[-38, 32], [-50, 60], [-46, 92], [-52, 122]], c, '#e5bd68', 11); braid(add, [[42, 28], [52, 56], [48, 86], [52, 114]], c, '#e5bd68', 10); break;
    case 'pferd': case 'dutt': slick(); if (id === 'dutt') add('M-28 -8C-34 4 -34 16 -30 26C-28 16 -27 4 -24 -8Z', c, { s: 2, w: 2 }); break;
    case 'iro': stub(); add('M-30 -18C-46 -26 -50 -44 -44 -62C-38 -56 -36 -54 -32 -52C-36 -66 -30 -82 -20 -92C-18 -80 -14 -74 -8 -70C-8 -84 2 -98 14 -102C12 -88 16 -78 20 -72C24 -80 32 -84 38 -84C34 -72 32 -60 26 -38C18 -34 10 -34 4 -40C-8 -46 -22 -36 -30 -18Z', c, { s: 8 }); for (const p of ['M-24 -34C-28 -48 -26 -64 -20 -78', 'M-6 -46C-6 -60 0 -78 8 -88', 'M14 -42C16 -56 22 -66 30 -74']) ln(p, s, 2.4); break;
    case 'knoten': stub(); add('M-22 -34C-26 -52 -12 -66 6 -66C26 -64 34 -50 30 -32C20 -40 0 -44 -22 -34Z', c, { s: 6 }); ln('M20 -40C8 -50 -4 -58 -14 -56', s, 2.2); ln('M4 -42C-4 -50 -12 -52 -18 -48', s, 2.2); add(oval(-14, -62, 9, 7), '#e5bd68', { s: 3, w: 2.2 }); break;
    case 'undercut': stub(); add('M-26 -30C-40 -54 -18 -76 10 -74C40 -74 56 -54 46 -24C44 -14 42 -8 38 -2C40 -18 34 -28 24 -34C8 -30 -10 -38 -26 -30Z', c, { s: 8 }); for (const p of ['M-20 -36C-6 -50 18 -52 34 -36', 'M-18 -46C2 -62 26 -60 40 -42']) ln(p, s, 2.3); ln('M-10 -58C8 -68 26 -64 36 -54', h, 2.6); break;
  }
}
function beard(id: string, c: string, tie: string, add: Add, ln: Ln, flat: Flat, mouth: string, deep: string, ch: number) {
  const s = dark(c, 0.5), mus = () => { add('M9 25C1 21 -11 26 -17 39C-7 38 3 35 10 30C16 35 24 36 32 36C28 26 18 21 9 25Z', c, { s: 3, w: 2.2, leicht: true }); ln('M6 27C0 28 -6 31 -11 36', s, 1.6); ln('M13 27C18 28 23 31 27 34', s, 1.6); };
  const y = ch * 0.8, full = (low: number, tip: number) => { add(`M-36 2C-39 28 -33 ${52 + y} -20 ${62 + y}C-12 ${low} -4 ${low + tip} 5 ${low + tip}C14 ${low + tip} 24 ${low} 30 ${58 + y}C38 46 40 26 37 4C34 16 30 22 24 25C14 21 2 21 -6 26C-18 28 -27 20 -30 2Z`, c, { s: 9 }); flat(`M-3 30C4 28 14 28 20 30C17 39 3 40 -3 30Z`, '#4a1c20'); ln(mouth, deep, 2.4); for (const x of [-22, -8, 6, 20]) ln(`M${x} 44C${x + 1} ${54 + y} ${x * 0.8 + 1} ${low - 10} ${x * 0.6 + 3} ${low + tip * 0.4}`, s, 2); };
  if (id === 'stoppel') { flat(`M-34 8C-33 30 -20 ${50 + y} 4 ${52 + y}C22 ${52 + y} 34 32 36 8C32 20 26 24 20 24C10 20 0 21 -6 26C-18 28 -28 20 -34 8Z`, c, 0.34); return; }
  if (id === 'schnurr') return mus();
  if (id === 'kinn') { add(`M-3 38C4 42 15 42 21 37C23 48 18 ${62 + y} 9 ${70 + y}C-1 ${62 + y} -6 50 -3 38Z`, c, { s: 4, w: 2.4 }); mus(); return; }
  if (id === 'voll') { full(68 + y, 6); mus(); return; }
  if (id === 'lang') { full(100, 46); mus(); return; }
  full(72 + y, 6); braid(add, [[-14, 62 + y], [-18, 88], [-14, 112]], c, tie, 9); braid(add, [[24, 60 + y], [28, 86], [24, 108]], c, tie, 8); braid(add, [[5, 70 + y], [6, 100], [5, 134]], c, tie, 11); mus();
}
export function horns(id: string, c: string, add: Add, ln: Ln, to: Shape[], back: boolean) {
  const s = dark(c, 0.5), rings = (sp: P[], n: number, w: number) => { for (let i = 1; i <= n; i++) { const k = (i / (n + 1)) * (sp.length - 1), a = sp[Math.floor(k)], b = sp[Math.min(sp.length - 1, Math.floor(k) + 1)], f = k - Math.floor(k), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = w * (1 - i / (n + 2)); ln(`M${x - ((b[1] - a[1]) / l) * r} ${y + ((b[0] - a[0]) / l) * r}L${x + ((b[1] - a[1]) / l) * r} ${y - ((b[0] - a[0]) / l) * r}`, s, 2, to); } };
  const horn = (sp: P[], w: number[], n = 4) => { add(tube(sp, w), c, { s: 5 }, to); rings(sp, n, w[1]); };
  if (id === 'widder') { if (back) horn([[30, -42], [50, -58], [66, -36], [58, -10], [42, -14]], [9, 10, 9, 7, 5, 1]); else horn([[-18, -46], [-50, -68], [-74, -40], [-68, -2], [-44, 6], [-36, -12]], [12, 14, 13, 10, 7, 4, 1], 6); }
  if (id === 'spitz') { if (back) horn([[26, -46], [38, -76], [38, -108]], [9, 8, 5, 0.5]); else horn([[-12, -48], [-24, -80], [-20, -116]], [11, 10, 6, 0.5]); }
  if (id === 'geschwungen') { if (back) horn([[24, -46], [30, -78], [6, -100], [-14, -114]], [9, 9, 7, 4, 0.5]); else horn([[-14, -46], [-36, -72], [-72, -78], [-98, -96]], [12, 12, 9, 6, 0.5], 5); }
  if (id === 'kurz') { if (back) horn([[26, -44], [36, -64]], [8, 6, 0.5], 2); else horn([[-12, -47], [-22, -70]], [10, 8, 0.5], 2); }
  if (id === 'geweih') { const g = (m: number, x: number, k: number) => { add(tube([[x, -44], [x + m * 22 * k, -76], [x + m * 26 * k, -112], [x + m * 48 * k, -140]], [7, 7, 6, 5, 1]), c, { s: 4 }, to); add(tube([[x + m * 18 * k, -70], [x + m * 46 * k, -82], [x + m * 58 * k, -104]], [5, 4.5, 1]), c, { s: 3 }, to); add(tube([[x + m * 25 * k, -104], [x + m * 10 * k, -124], [x + m * 10 * k, -146]], [5, 4, 1]), c, { s: 3 }, to); }; if (back) g(1, 26, 0.8); else g(-1, -14, 1); }
}
function tattoo(id: string, c: string, flat: Flat, ln: Ln) {
  if (id === 'band') flat('M-37 -9C-20 -14 24 -14 37 -10C37 -2 36 4 36 8C22 12 -18 12 -34 8C-36 2 -37 -4 -37 -9Z', c, 0.8);
  if (id === 'linien') { for (const x of [-20, -13, 26, 31]) ln(`M${x} 10L${x * 0.86 + 1} 34`, c, 3); ln('M9 -46L9 -16', c, 3.4); }
  if (id === 'stamm') { flat('M-34 -16C-20 -22 -12 -30 -10 -44C-22 -40 -32 -30 -34 -16Z', c, 0.85); flat('M-33 12C-22 8 -14 14 -12 26C-20 24 -29 22 -33 12Z', c, 0.85); flat('M35 -18C28 -24 24 -32 22 -44C31 -38 36 -28 35 -18Z', c, 0.85); ln('M9 40L9 50', c, 4); ln('M3 -40L9 -24L15 -40', c, 3.2); }
  if (id === 'runen') { ln('M9 -42L9 -20M9 -36L16 -31M9 -29L2 -25', c, 2.8); ln('M-26 10L-26 26M-26 14L-20 18L-26 22', c, 2.6); ln('M30 10L30 24M30 12L26 17', c, 2.4); }
}
export function dragon(d: Rig['d'], add: Add, ln: Ln, flat: Flat) {
  const c = d.haut, s = dark(c, 0.5), belly = light(mix(c, '#f0d9a0', 0.4), 0.1), horn = d.hornFarbe;
  for (const p of ['M-30 16L-62 26L-32 34Z', 'M-32 2L-66 4L-34 18Z', 'M-22 32L-44 52L-10 44Z', 'M-32 -14L-60 -20L-35 2Z']) add(p, horn, { s: 4, w: 2.6 });
  add('M-34 6C-40 -34 -20 -54 6 -52C24 -51 34 -42 42 -28C56 -24 74 -14 79 0C82 10 76 20 62 22C54 36 32 47 10 47C-12 46 -30 34 -34 6Z', c, { s: 10, tex: 'schuppen' });
  add('M74 13C64 20 40 22 16 20C4 19 -4 24 -8 32C0 44 18 48 34 44C52 40 66 30 74 13Z', belly, { s: 6, w: 2.6 });
  ln('M76 10C62 18 40 20 18 17C8 16 0 18 -8 24', '#160c18', 3.4); for (const x of [30, 42, 54, 65]) flat(`M${x} 17L${x + 6} 16L${x + 3} 25Z`, '#f4ecdf');
  for (const x of [8, 22, 36]) ln(`M${x} 26C${x + 2} 32 ${x + 1} 38 ${x - 2} 44`, dark(belly, 0.35), 2);
  flat('M66 -4C70 -7 75 -5 75 -1C71 -1 68 0 66 -4Z', '#160c18');
  flat('M-2 -10C8 -18 24 -14 28 -6C20 0 6 0 -2 -10Z', dark(c, 0.5)); if (d.bewusstlos) ln('M2 -8C10 -4 18 -4 24 -8', '#160c18', 3); else { flat('M2 -9C10 -15 20 -12 25 -6C18 -2 8 -2 2 -9Z', light(d.augen, 0.2)); flat('M13 -13C16 -10 16 -6 14 -3C11 -6 11 -10 13 -13Z', '#120b1a'); }
  add('M-8 -20C6 -28 26 -22 36 -8C26 -10 14 -15 -4 -11Z', light(c, 0.12), { s: 3, w: 2.4 });
  for (const [x, y] of [[0, -48], [14, -48], [27, -39]]) add(`M${x - 6} ${y + 4}L${x} ${y - 16}L${x + 7} ${y + 5}Z`, horn, { s: 3, w: 2.2 });
  ln('M44 -20C52 -16 60 -12 66 -8', s, 2); if (d.tattoo !== 'keins') ln('M-24 -20C-18 -6 -18 10 -10 24', d.tattooFarbe, 5); if (d.narbe !== 'keine') { ln('M6 -26C12 -10 12 2 20 12', '#5c1a1a', 5); ln('M6 -26C12 -10 12 2 20 12', '#e9b09a', 2.4); }
}
function skull(d: Rig['d'], add: Add, ln: Ln, flat: Flat) {
  const c = d.haut, k = '#1a1018';
  add('M-14 30C-26 22 -30 16 -32 10C-30 28 -22 46 -8 54C4 58 18 56 26 48C32 40 34 26 33 12L24 32Z', dark(c, 0.14), { s: 5 });
  add('M-36 -14C-39 -42 -19 -57 4 -57C29 -57 41 -38 38 -12C38 -3 32 5 32 12C31 19 28 21 27 27C26 34 20 37 10 37C-2 37 -11 35 -12 28C-14 20 -26 21 -32 10C-36 2 -36 -6 -36 -14Z', c, { s: 9 });
  flat('M-20 -4C-18 -14 0 -14 4 -5C5 5 -2 12 -10 12C-18 11 -21 4 -20 -4Z', k); flat('M16 -5C18 -14 30 -14 33 -6C34 4 29 11 23 11C17 11 15 4 16 -5Z', k); flat('M10 10C6 14 4 19 5 23C8 22 10 21 11 19C12 21 15 22 17 22C17 18 14 13 10 10Z', k);
  if (!d.bewusstlos) for (const [x, r] of [[-7, 5], [25, 4.4]]) { flat(oval(x, 0, r * 1.9), d.augen, 0.35); flat(oval(x, 0, r), light(d.augen, 0.35)); }
  ln('M-10 31C0 35 16 35 26 30', k, 2.6); for (const x of [-4, 2, 8, 14, 20]) ln(`M${x} 27L${x + 0.5} 41`, k, 2); ln('M-8 42C2 46 16 46 24 41', k, 2); ln('M-22 -40C-16 -32 -20 -26 -14 -18', dark(c, 0.5), 2);
}
function headgear(R: Rig, add: Add, ln: Ln, flat: Flat, drake: boolean) {
  const { d } = R, m = d.metall, a = d.akzent;
  switch (d.kopf) {
    case 'helm': case 'hornhelm':
      if (d.kopf === 'hornhelm') { add(tube([[34, -36], [62, -44], [70, -76]], [9, 9, 6, 0.5]), '#e2d3ad', { s: 4 }); }
      add('M-42 -14C-46 -48 -24 -70 4 -71C32 -70 47 -48 43 -14C24 -22 -22 -22 -42 -14Z', m, { s: 10 }); add('M-44 -8C-46 -14 -45 -20 -43 -24C-20 -32 24 -32 44 -24C45 -18 45 -12 43 -8C22 -17 -22 -17 -44 -8Z', light(m, 0.12), { s: 4, w: 2.4 });
      ln('M4 -70C10 -54 11 -40 10 -28', a, 5.5); if (!drake) add('M5 -18L15 -18L16 10C14 14 9 14 7 10Z', light(m, 0.12), { s: 3, w: 2.2 }); for (const x of [-34, -16, 28, 39]) flat(oval(x, -21 + Math.abs(x) * 0.06, 2.3), a);
      if (!drake) { add('M-43 -10C-46 8 -42 26 -30 40C-24 34 -26 14 -27 -13Z', m, { s: 5 }); add('M42 -10C43 6 41 20 34 30C32 20 34 4 34 -12Z', m, { s: 3 }); }
      if (d.kopf === 'hornhelm') { add(tube([[-34, -38], [-68, -48], [-82, -84]], [12, 12, 8, 0.5]), '#e2d3ad', { s: 5 }); add(oval(-37, -38, 9, 12), a, { s: 3, w: 2.2 }); } break;
    case 'vollhelm':
      add('M-43 -12C-48 -48 -26 -71 4 -72C34 -71 48 -48 44 -12C44 14 40 38 24 56C12 64 -4 64 -16 56C-34 42 -42 16 -43 -12Z', m, { s: 12 }); add('M4 -72C-2 -92 -40 -100 -70 -70C-52 -72 -34 -62 -26 -56Z', d.umhangFarbe, { s: 7 });
      flat('M-24 -8C-10 -13 4 -9 9 -6C16 -10 28 -13 38 -9C37 -4 34 0 30 1C22 0 14 2 10 4C2 0 -14 3 -22 0Z', '#0d0713'); flat(oval(-6, -3, 3), d.augen, 0.8); flat(oval(26, -4, 2.6), d.augen, 0.8); ln('M10 -68C13 -40 12 20 10 58', a, 4.6); for (const y of [18, 27, 36]) { ln(`M-20 ${y}L-2 ${y + 3}`, '#0d0713', 3.4); ln(`M18 ${y + 3}L32 ${y}`, '#0d0713', 3.2); } ln('M-42 -16C-20 -24 26 -24 43 -16', dark(m, 0.5), 2.6); break;
    case 'kapuze': { const c = cloak(d);
      add('M-48 40C-62 -14 -44 -78 8 -84C54 -80 66 -28 50 36C46 52 34 66 20 72C38 40 44 0 32 -28C22 -46 -8 -48 -22 -30C-34 -6 -28 36 -8 70C-28 66 -42 56 -48 40Z', c, { s: 11 }); flat('M-22 -30C-8 -48 22 -46 32 -28C28 -34 14 -34 4 -30C-8 -26 -18 -14 -24 2C-25 -10 -25 -22 -22 -30Z', '#0d0713', 0.5); ln('M-10 -70C-30 -52 -40 -20 -38 20', dark(c, 0.5), 2.6); ln('M30 -68C46 -48 50 -18 44 18', dark(c, 0.5), 2.4); ln('M-10 66C-30 34 -35 -6 -23 -31C-9 -49 23 -47 33 -29C45 0 39 40 20 68', d.akzent, 3.6); break; }
    case 'krone': add('M-38 -22L-44 -62L-24 -46L-12 -74L6 -48L24 -72L30 -44L46 -56L40 -20C18 -32 -16 -32 -38 -22Z', a, { s: 7 }); add('M-39 -19C-17 -30 18 -30 40 -18L41 -27C18 -40 -18 -40 -40 -28Z', light(a, 0.15), { s: 3, w: 2.2 }); add(oval(4, -33, 5.5, 5), d.effektFarbe, { s: 2, w: 2 }); add(oval(-22, -29, 3.8), d.stoff, { s: 1, w: 1.8 }); add(oval(28, -28, 3.6), d.stoff, { s: 1, w: 1.8 }); break;
    case 'stirnreif': ln('M-38 -17C-16 -28 20 -28 38 -17', '#1a1018', 8); ln('M-38 -17C-16 -28 20 -28 38 -17', a, 5); add('M10 -37L17 -25L10 -14L3 -25Z', d.effektFarbe, { s: 3, w: 2.2 }); flat('M8 -28L11 -33L11 -26Z', '#fff', 0.8); break;
    case 'hut': { const c = d.stoff; add('M-40 -26C-34 -62 -28 -96 -46 -138C-56 -152 -44 -160 -26 -150C10 -128 36 -80 44 -26Z', c, { s: 13 }); ln('M-30 -110C-16 -106 -4 -104 8 -106', dark(c, 0.5), 2.8); ln('M-26 -78C-12 -70 6 -72 20 -80', dark(c, 0.5), 2.6); add('M-84 -10C-70 -34 -34 -34 4 -36C40 -34 74 -36 90 -14C60 -22 34 -22 4 -21C-30 -20 -58 -16 -84 -10Z', c, { s: 6 }); add('M-41 -26C-20 -36 26 -36 44 -27L42 -42C24 -50 -18 -50 -38 -41Z', a, { s: 4, w: 2.4 }); add(starPath(8, -40, 10), light(a, 0.4), { s: 2, w: 2 }); break; }
    case 'schlapphut': { const c = d.leder; add(tube([[-30, -52], [-68, -78], [-100, -58], [-114, -26]], [3, 11, 12, 8, 1]), d.effektFarbe === '#ff9a3c' ? '#efe5cd' : d.effektFarbe, { s: 5 }); add('M-38 -28C-44 -62 -20 -74 6 -72C34 -72 48 -56 42 -26Z', c, { s: 9 }); add('M-78 -6C-76 -30 -34 -38 6 -38C48 -38 82 -30 78 -10C54 -22 30 -23 4 -22C-28 -21 -54 -18 -78 -6Z', c, { s: 6 }); add('M-39 -30C-18 -40 26 -40 43 -30L43 -42C24 -51 -18 -51 -40 -42Z', a, { s: 3, w: 2.4 }); break; }
    case 'maske': { const c = d.umhang === 'keiner' ? d.stoff : d.akzent; add('M-36 8C-24 16 -8 14 8 10C20 14 32 12 38 6C39 26 32 46 20 58C10 68 0 70 -8 62C-26 50 -36 30 -36 8Z', c, { s: 8 }); ln('M-28 16C-14 26 0 28 10 24', dark(c, 0.5), 2.4); ln('M-24 34C-10 40 6 42 18 36', dark(c, 0.5), 2.2); ln('M10 12C12 22 14 24 16 26', dark(c, 0.5), 2); break; }
  }
  if (d.zubehoer.includes('schal')) { const c = d.stoff2; add('M-34 46C-14 60 28 60 42 44C52 56 50 74 38 82C14 92 -20 90 -38 78C-46 66 -44 54 -34 46Z', c, { s: 7 }); ln('M-32 58C-10 72 26 70 44 56', dark(c, 0.5), 2.6); add(tube([[-24, 72], [-32, 104], [-26, 134]], [11, 13, 14, 13]), c, { s: 5 }); }
}
export function starPath(x: number, y: number, r: number, n = 5, inner = 0.45): string { const p: P[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * inner : r; p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } return poly(p); }
