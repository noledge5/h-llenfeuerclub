import type { CampaignData } from '@/core/types';

/** Generated covers: a landscape as SVG text, the same seed always gives the same picture. Pure. */
export type Scenery = NonNullable<CampaignData['scenery']>;
export const SCENERIES: { id: Scenery; name: string; hint: string }[] = [
  { id: 'glut', name: 'Glut', hint: 'Vulkan, Asche, Drachen' }, { id: 'frost', name: 'Frost', hint: 'Eis, Nordlicht, Stille' }, { id: 'wald', name: 'Wald', hint: 'Nebel, Mond, Geheimnis' },
  { id: 'wueste', name: 'Wüste', hint: 'Dünen, Ruinen, Hitze' }, { id: 'meer', name: 'Meer', hint: 'Sturm, Segel, Inseln' }, { id: 'schatten', name: 'Schatten', hint: 'Burgen, Flüche, Nacht' },
];
interface Look { sky: [string, string, string]; light: string; ridges: string[]; mist: string; sun: [number, number, number] }
const LOOKS: Record<Scenery, Look> = {
  glut: { sky: ['#16060f', '#5a1420', '#f0752c'], light: '#ffb45e', ridges: ['#7a2a28', '#4a1a22', '#2a0f18', '#12070d'], mist: '#ff8a3c', sun: [1040, 250, 0] },
  frost: { sky: ['#050d24', '#14406a', '#8fd0e0'], light: '#e8fbff', ridges: ['#5b8fae', '#366484', '#1b3c58', '#0a1a2c'], mist: '#bfeaf5', sun: [420, 190, 34] },
  wald: { sky: ['#04140f', '#14463c', '#9cc79a'], light: '#eaf7c4', ridges: ['#47806a', '#28594b', '#143a32', '#07201c'], mist: '#c4e6c0', sun: [1120, 250, 92] },
  wueste: { sky: ['#3a1238', '#b8462f', '#ffd07a'], light: '#fff0b8', ridges: ['#c9713e', '#a04c30', '#6a2a2a', '#331322'], mist: '#ffc878', sun: [560, 400, 105] },
  meer: { sky: ['#061026', '#1d4468', '#f2b98a'], light: '#ffe6bd', ridges: ['#5c7f98', '#2d5470', '#143349', '#081a2a'], mist: '#ffd9b0', sun: [980, 420, 70] },
  schatten: { sky: ['#08041a', '#33195e', '#b45aa0'], light: '#ffd9f4', ridges: ['#643a80', '#41255f', '#251440', '#0f0820'], mist: '#d79aff', sun: [420, 220, 74] },
};
const W = 1600, H = 900;
type Rand = () => number;
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = (seed: number): Rand => { let s = seed; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const n = (x: number) => Math.round(x * 10) / 10;
const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('');

/** Midpoint displacement: jagged for rock, soft for dunes and hills. */
function ridge(r: Rand, base: number, amp: number, rough: number, steps = 7): [number, number][] {
  let pts: number[] = [base - r() * amp, base - r() * amp * 0.4, base - r() * amp, base - r() * amp * 0.5, base - r() * amp];
  let d = amp * 0.62;
  for (let i = 0; i < steps - 2; i++) { const next: number[] = []; pts.forEach((p, k) => { next.push(p); if (k < pts.length - 1) next.push((p + pts[k + 1]) / 2 + (r() - 0.5) * d); }); pts = next; d *= rough; }
  return pts.map((y, i) => [(i / (pts.length - 1)) * W, y]);
}
const land = (pts: [number, number][], fill: string) => `<path d="${path(pts)}L${W} ${H}L0 ${H}Z" fill="${fill}"/>`;
/** Lit faces: from every summit down the side that looks at the light. */
function facets(r: Rand, pts: [number, number][], lightX: number, color: string, depth: number, strength: number) {
  let out = '';
  for (let i = 3; i < pts.length - 3; i++) {
    const [x, y] = pts[i];
    if (y >= pts[i - 1][1] || y > pts[i + 1][1] || y > pts[i - 3][1] || y > pts[i + 3][1]) continue;
    const dir = lightX > x ? 1 : -1, tail: [number, number][] = [[x, y]];
    let k = i; while (k > 0 && k < pts.length - 1 && Math.abs(k - i) < 9) { k += dir; tail.push(pts[k]); }
    const low = depth * (0.7 + r() * 0.6);
    tail.push([x + dir * 34 * r(), y + low], [x - dir * 9, y + low * 0.62], [x + dir * 13, y + low * 0.4], [x - dir * 3, y + low * 0.18]);
    out += `<path d="${path(tail)}Z" fill="${color}" opacity="${n(strength * (0.6 + r() * 0.5) * 10) / 10}"/>`;
  }
  return out;
}
const pine = (x: number, y: number, h: number) => { const w = h * 0.2; let d = `M${n(x)} ${n(y - h)}`; const R: string[] = [], L: string[] = []; for (let k = 1; k <= 5; k++) { const yy = y - h + (h * k) / 5, ww = w * (0.25 + (k * 0.75) / 5); R.push(`L${n(x + ww)} ${n(yy)}L${n(x + ww * 0.45)} ${n(yy - h * 0.035)}`); L.unshift(`L${n(x - ww * 0.45)} ${n(yy - h * 0.035)}L${n(x - ww)} ${n(yy)}`); } d += R.join('') + L.join('') + 'Z'; return d; };
const at = (pts: [number, number][], x: number) => { const i = Math.max(0, Math.min(pts.length - 2, Math.floor((x / W) * (pts.length - 1)))); const [a, b] = [pts[i], pts[i + 1]]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
const trees = (r: Rand, pts: [number, number][], count: number, size: number, fill: string, gap?: [number, number]) => { let d = ''; for (let i = 0; i < count; i++) { const x = r() * W; if (gap && x > gap[0] && x < gap[1]) continue; d += pine(x, at(pts, x) + 14, size * (0.5 + r() * 0.9)); } return `<path d="${d}" fill="${fill}"/>`; };
const window_ = (x: number, y: number, s = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(20 * s)}" fill="url(#lampe)"/><rect x="${n(x - 2.4 * s)}" y="${n(y - 4 * s)}" width="${n(4.8 * s)}" height="${n(8 * s)}" rx="${n(2 * s)}" fill="#ffe3a1"/>`;
const birds = (r: Rand, x: number, y: number, count: number, fill: string) => { let d = ''; for (let i = 0; i < count; i++) { const a = x + (r() - 0.5) * 340, b = y + (r() - 0.5) * 130, s = 6 + r() * 11; d += `M${n(a - s)} ${n(b - s * 0.45)}Q${n(a - s * 0.4)} ${n(b - s * 0.5)} ${n(a)} ${n(b)}Q${n(a + s * 0.4)} ${n(b - s * 0.5)} ${n(a + s)} ${n(b - s * 0.3)}Q${n(a + s * 0.4)} ${n(b - s * 0.2)} ${n(a)} ${n(b + s * 0.28)}Q${n(a - s * 0.4)} ${n(b - s * 0.2)} ${n(a - s)} ${n(b - s * 0.45)}Z`; } return `<path d="${d}" fill="${fill}"/>`; };
function castle(r: Rand, cx: number, ground: number, s: number, fill: string, rim: string) {
  let d = '', edge = '', lights = '';
  const towers: [number, number, number][] = [[-150, 44, 120], [-92, 34, 215], [-38, 58, 300], [30, 38, 380], [82, 50, 250], [140, 34, 165], [186, 40, 95]];
  for (const [dx, w, h] of towers) {
    const x = cx + dx * s, ww = w * s, top = ground - h * s, roof = ww * (1.7 + r() * 0.8);
    d += `M${n(x - ww / 2)} ${n(ground + 60)}V${n(top)}H${n(x - ww * 0.68)}L${n(x)} ${n(top - roof)}L${n(x + ww * 0.68)} ${n(top)}H${n(x + ww / 2)}V${n(ground + 60)}Z`;
    edge += `M${n(x)} ${n(top - roof)}L${n(x - ww * 0.68)} ${n(top)}H${n(x - ww / 2)}V${n(ground)}`;
    for (let k = 0; k < h / 85; k++) if (r() > 0.4) lights += window_(x + (r() - 0.5) * ww * 0.4, top + (24 + k * 62) * s, s * 0.9);
  }
  d += `M${n(cx - 190 * s)} ${n(ground + 70)}V${n(ground - 62 * s)}H${n(cx + 215 * s)}V${n(ground + 70)}Z`;
  return `<path d="${d}" fill="${fill}"/><path d="${edge}" fill="none" stroke="${rim}" stroke-width="${n(2.4 * s)}" opacity=".55"/>${lights}`;
}
const cache = new Map<string, string>();

export function landscape(scenery: Scenery, seedText: string): string {
  const key = `${scenery}:${seedText}`;
  if (cache.has(key)) return cache.get(key)!;
  const L = LOOKS[scenery] ?? LOOKS.glut, r = rng(hash(key)), [c1, c2, c3, c4] = L.ridges;
  const sx = L.sun[0] + (r() - 0.5) * 180, sy = L.sun[1] + (r() - 0.5) * 40, sr = L.sun[2];
  const mist = (y: number, o: number, h = 170) => `<rect y="${y}" width="${W}" height="${h}" fill="url(#dunst)" opacity="${o}"/>`;
  let stars = '';
  if (scenery !== 'wueste') for (let i = 0; i < 130; i++) stars += `<circle cx="${n(r() * W)}" cy="${n(r() * r() * 440)}" r="${n(0.6 + r() * 1.5)}" opacity="${n(0.25 + r() * 0.7)}"/>`;
  let body = '';
  const sun = (moon: boolean) => `<circle cx="${n(sx)}" cy="${n(sy)}" r="${sr * 5}" fill="url(#schein)"/><circle cx="${n(sx)}" cy="${n(sy)}" r="${sr}" fill="${L.light}"/>${moon ? `<g fill="${L.sky[1]}" opacity=".2"><circle cx="${n(sx - sr * 0.3)}" cy="${n(sy - sr * 0.2)}" r="${sr * 0.24}"/><circle cx="${n(sx + sr * 0.32)}" cy="${n(sy + sr * 0.22)}" r="${sr * 0.32}"/><circle cx="${n(sx + sr * 0.12)}" cy="${n(sy - sr * 0.5)}" r="${sr * 0.13}"/></g>` : ''}`;
  const rock = (base: number, amp: number, fill: string, light: number, depth = 150) => { const p = ridge(r, base, amp, 0.56); return { p, s: land(p, fill) + facets(r, p, sx, L.light, depth, light) }; };

  if (scenery === 'glut') {
    const vx = sx, top = 205;
    body += rock(640, 210, c1, 0.12).s + mist(520, 0.35);
    const l: [number, number][] = [[vx - 620, 760], [vx - 440, 640], [vx - 330, 540], [vx - 215, 400], [vx - 120, 262], [vx - 74, top], [vx - 38, top + 18], [vx + 8, top + 8], [vx + 46, top + 20], [vx + 80, top + 2], [vx + 142, 290], [vx + 236, 420], [vx + 360, 545], [vx + 480, 650], [vx + 660, 760]];
    body += `<ellipse cx="${n(vx)}" cy="${top - 20}" rx="430" ry="250" fill="url(#glut)"/>`;
    for (let i = 0; i < 16; i++) body += `<ellipse cx="${n(vx + i * 27 + (r() - 0.5) * 60)}" cy="${n(top - 20 - i * 14 + (r() - 0.5) * 24)}" rx="${n(52 + i * 11)}" ry="${n(26 + i * 5)}" fill="${i % 3 ? '#2a0d16' : '#7a2620'}" opacity="${n(0.55 - i * 0.02)}"/>`;
    body += `<path d="${path(l)}Z" fill="#3a131c"/><path d="M${n(vx - 74)} ${top}L${n(vx - 330)} 540L${n(vx - 620)} 760H${n(vx - 170)}L${n(vx - 120)} 470L${n(vx - 38)} ${top + 18}Z" fill="#6d2626" opacity=".55"/>`;
    for (let i = 0; i < 5; i++) { let x = vx - 46 + i * 25, y = top + 14; const p: [number, number][] = [[x, y]]; while (y < 740) { y += 22 + r() * 34; x += (i - 2) * 9 + (r() - 0.5) * 34; p.push([x, y]); if (r() < 0.05) break; } body += `<path d="${path(p)}" fill="none" stroke="#ff5a1e" stroke-width="13" opacity=".35" stroke-linejoin="round"/><path d="${path(p)}" fill="none" stroke="#ffc35a" stroke-width="${n(3 + r() * 3)}" stroke-linejoin="round"/>`; }
    body += mist(560, 0.5) + rock(790, 150, c3, 0.1, 110).s + rock(890, 110, c4, 0.06, 90).s;
    for (let i = 0; i < 90; i++) body += `<circle cx="${n(r() * W)}" cy="${n(120 + r() * 740)}" r="${n(0.9 + r() * 2.6)}" fill="#ffb45e" opacity="${n(0.3 + r() * 0.7)}"/>`;
  } else if (scenery === 'frost') {
    body += '<g filter="url(#weich)">';
    for (let b = 0; b < 4; b++) { const pts: [number, number][] = []; let y = 130 + b * 52; for (let x = -40; x <= W + 40; x += 80) { y += (r() - 0.5) * 46; pts.push([x, y]); } for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], h = 130 + r() * 150; body += `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}V${n(y2 - h)}L${n(x1)} ${n(y1 - h)}Z" fill="url(#polar${b % 2})" opacity="${n(0.3 + r() * 0.35)}"/>`; } }
    body += '</g>' + sun(true) + rock(600, 330, c1, 0.5, 230).s + mist(470, 0.55) + rock(690, 300, c2, 0.5, 210).s + mist(600, 0.5);
    const near = rock(800, 190, c3, 0.3, 120); body += near.s + trees(r, near.p, 80, 74, '#0d2438') + `<path d="M0 806Q400 782 820 806T1600 796V900H0Z" fill="#7fb9cc" opacity=".55"/>`;
    for (let i = 0; i < 26; i++) { const x = r() * W, y = 815 + r() * 76; body += `<path d="M${n(x)} ${n(y)}h${n(40 + r() * 190)}" stroke="#eafcff" stroke-width="${n(1 + r() * 2)}" opacity="${n(0.15 + r() * 0.4)}"/>`; }
    const front = ridge(r, 900, 90, 0.5); body += land(front, c4) + trees(r, front, 34, 170, c4, [420, 1150]);
  } else if (scenery === 'wald') {
    body += sun(true) + rock(600, 200, c1, 0.12, 130).s + mist(450, 0.6) + birds(r, sx - 150, sy + 60, 11, '#07201c');
    const a = ridge(r, 660, 110, 0.5); body += land(a, c2) + trees(r, a, 190, 84, c2) + mist(560, 0.6);
    const b = ridge(r, 760, 90, 0.5); body += land(b, c3) + trees(r, b, 130, 150, c3) + mist(680, 0.5);
    const hx = 520 + r() * 420, hy = at(b, hx) + 58; body += `<ellipse cx="${n(hx)}" cy="${n(hy)}" rx="190" ry="90" fill="url(#lampe)"/><path d="M${n(hx - 46)} ${n(hy + 40)}V${n(hy - 8)}L${n(hx - 58)} ${n(hy - 4)}L${n(hx)} ${n(hy - 62)}L${n(hx + 58)} ${n(hy - 4)}L${n(hx + 46)} ${n(hy - 8)}V${n(hy + 40)}ZM${n(hx + 20)} ${n(hy - 44)}V${n(hy - 76)}h13V${n(hy - 30)}Z" fill="#041410"/>${window_(hx - 18, hy + 10, 1.7)}${window_(hx + 20, hy + 10, 1.7)}`;
    const f = ridge(r, 900, 70, 0.5); body += land(f, '#03120f') + trees(r, f, 30, 420, '#03120f', [hx - 330, hx + 330]);
  } else if (scenery === 'wueste') {
    body += sun(false) + rock(560, 130, c1, 0.25, 120).s + mist(430, 0.6);
    const px = sx + 560, py = 600; body += `<path d="M${n(px - 250)} ${py}L${n(px)} 355L${n(px + 250)} ${py}Z" fill="#8a3f34"/><path d="M${n(px - 250)} ${py}L${n(px)} 355L${n(px - 40)} ${py}Z" fill="#e79a55"/><path d="M${n(px + 120)} ${py}L${n(px + 285)} 452L${n(px + 460)} ${py}Z" fill="#7a3430"/><path d="M${n(px + 120)} ${py}L${n(px + 285)} 452L${n(px + 258)} ${py}Z" fill="#cf7d49"/>`;
    const dune = (y: number, amp: number, col: string, lit: string) => { const k = 2 + Math.floor(r() * 2); let x = -120 - r() * 200, s = land([[0, y + 40], [W, y + 40]], col); for (let i = 0; i <= k + 1; i++) { const w = W / k + r() * 260, h = amp * (0.6 + r() * 0.7), cx = x + w * (0.52 + r() * 0.16); s += `<path d="M${n(x)} ${H}V${n(y + 44)}Q${n(x + w * 0.36)} ${n(y + 24)} ${n(cx)} ${n(y - h)}Q${n(cx + w * 0.12)} ${n(y + 14)} ${n(x + w)} ${n(y + 44)}V${H}Z" fill="${col}"/><path d="M${n(x)} ${n(y + 44)}Q${n(x + w * 0.36)} ${n(y + 24)} ${n(cx)} ${n(y - h)}Q${n(cx - 26)} ${n(y + 30)} ${n(cx - w * 0.22)} ${n(y + 120)}Q${n(x + w * 0.2)} ${n(y + 80)} ${n(x)} ${n(y + 44)}Z" fill="${lit}" opacity=".6"/>`; x += w * 0.72; } return s; };
    body += dune(630, 90, c2, '#f0a25c') + mist(600, 0.35) + dune(740, 110, c3, '#c56a40');
    for (let i = 0; i < 5; i++) { const x = 330 + i * 84, y = 726 + Math.sin(i) * 7; body += `<path d="M${x - 20} ${n(y + 34)}l3-26q-5-14 6-14q3-15 12-2q8-12 14 1l9-13l8-1l3 5l-9 3l-6 17l-4 5l2 25h-3l-5-24h-15l-6 24z" fill="#2a0f1c"/>`; }
    body += dune(860, 90, c4, '#7a3430');
  } else if (scenery === 'meer') {
    body += sun(false) + birds(r, sx - 260, 250, 9, '#0c2336') + rock(552, 110, c1, 0.2, 80).s + mist(400, 0.5) + `<rect y="545" width="${W}" height="${H}" fill="url(#see)"/>`;
    for (let i = 0; i < 150; i++) { const y = 550 + Math.pow(r(), 1.4) * 340, k = (y - 540) / 350, x = sx + (r() - 0.5) * (90 + k * 620); body += `<path d="M${n(x)} ${n(y)}q${n(12 + k * 30)} ${n(-3 - k * 5)} ${n(24 + k * 60)} 0" stroke="${L.light}" stroke-width="${n(1 + k * 3)}" fill="none" opacity="${n(0.25 + r() * 0.5)}"/>`; }
    const bx = sx - 210, by = 655; body += `<g fill="#0a1c2c"><path d="M${n(bx - 104)} ${by - 14}Q${n(bx - 80)} ${by + 40} ${n(bx - 10)} ${by + 40}H${n(bx + 74)}Q${n(bx + 106)} ${by + 20} ${n(bx + 122)} ${by - 34}L${n(bx + 92)} ${by - 12}Z"/><path d="M${n(bx - 40)} ${by - 10}V${by - 232}h5V${by - 10}zM${n(bx + 34)} ${by - 10}V${by - 200}h5V${by - 10}z"/><path d="M${n(bx - 30)} ${by - 220}Q${n(bx + 40)} ${by - 160} ${n(bx - 22)} ${by - 96}Q${n(bx - 4)} ${by - 160} ${n(bx - 30)} ${by - 220}ZM${n(bx - 30)} ${by - 98}Q${n(bx + 34)} ${by - 60} ${n(bx - 26)} ${by - 22}Q${n(bx - 8)} ${by - 60} ${n(bx - 30)} ${by - 98}ZM${n(bx + 42)} ${by - 188}Q${n(bx + 108)} ${by - 130} ${n(bx + 48)} ${by - 66}Q${n(bx + 64)} ${by - 130} ${n(bx + 42)} ${by - 188}ZM${n(bx - 46)} ${by - 214}Q${n(bx - 84)} ${by - 120} ${n(bx - 100)} ${by - 30}L${n(bx - 48)} ${by - 34}Z"/></g>${window_(bx + 86, by - 4, 1.1)}`;
    const cl: [number, number][] = [[W, 420], [1540, 428], [1500, 470], [1420, 476], [1390, 540], [1350, 560], [1330, 640], [1270, 690], [1240, 780], [1160, 830], [1120, H], [W, H]];
    body += `<path d="${path(cl)}Z" fill="${c4}"/><path d="M1420 476L1390 540L1350 560L1330 640L1270 690L1300 690L1366 620L1400 570Z" fill="${L.light}" opacity=".28"/><path d="M1440 476L1452 300H1488L1500 476ZM1446 300V262H1494V300ZM1440 262L1470 226L1500 262Z" fill="#061320"/><path d="M1452 282L620 160V330Z" fill="url(#strahl)"/>${window_(1470, 281, 2.2)}`;
    for (let k = 0; k < 3; k++) { let d = `M0 ${H}V${790 + k * 40}`; for (let x = 0; x < W; x += 100) d += `q50 ${n(-20 - r() * 26)} 100 0`; body += `<path d="${d}V${H}Z" fill="${c4}" opacity="${n(0.45 + k * 0.25)}"/>`; }
  } else {
    body += sun(true) + `<circle cx="${n(sx + 34)}" cy="${n(sy - 12)}" r="${sr * 0.94}" fill="#2a1450" opacity=".9"/>` + rock(600, 260, c1, 0.18, 170).s + mist(450, 0.5);
    const cx = 980 + r() * 180; const hill: [number, number][] = [[cx - 560, 800], [cx - 380, 700], [cx - 270, 590], [cx - 200, 530], [cx + 215, 526], [cx + 280, 600], [cx + 420, 700], [cx + 640, 800]];
    body += `<ellipse cx="${n(cx)}" cy="420" rx="460" ry="330" fill="url(#schein)" opacity=".7"/>${castle(r, cx, 540, 0.95, '#1a0d33', '#ff9be8')}<path d="${path(hill)}Z" fill="#1a0d33"/>` + birds(r, cx - 190, 190, 13, '#0f0820') + mist(610, 0.55) + rock(790, 120, c3, 0.12, 90).s;
    const f = ridge(r, 900, 80, 0.5); body += land(f, c4);
    const branch = (x: number, y: number, a: number, len: number, w: number): string => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; let s = `<path d="M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}" stroke-width="${n(w)}"/>`; if (len > 16) s += branch(x2, y2, a - 0.25 - r() * 0.5, len * 0.74, w * 0.66) + branch(x2, y2, a + 0.2 + r() * 0.6, len * 0.7, w * 0.6); return s; };
    body += `<g stroke="${c4}" stroke-linecap="round" fill="none">${[90, 330, 1510].map((x) => branch(x, at(f, x) + 20, -Math.PI / 2 + (r() - 0.5) * 0.3, 92 + r() * 40, 17)).join('')}</g>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="himmel" x2="0" y2="1"><stop stop-color="${L.sky[0]}"/><stop offset=".38" stop-color="${L.sky[1]}"/><stop offset=".68" stop-color="${L.sky[2]}"/></linearGradient>
<linearGradient id="dunst" x2="0" y2="1"><stop stop-color="${L.mist}" stop-opacity="0"/><stop offset=".75" stop-color="${L.mist}" stop-opacity=".55"/><stop offset="1" stop-color="${L.mist}" stop-opacity="0"/></linearGradient>
<radialGradient id="schein"><stop stop-color="${L.light}" stop-opacity=".65"/><stop offset=".3" stop-color="${L.light}" stop-opacity=".22"/><stop offset="1" stop-color="${L.light}" stop-opacity="0"/></radialGradient>
<radialGradient id="glut"><stop stop-color="#ffd27a"/><stop offset=".25" stop-color="#ff7a2a" stop-opacity=".75"/><stop offset="1" stop-color="#ff4a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="lampe"><stop stop-color="#ffc65a" stop-opacity=".75"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
<linearGradient id="strahl" x1="1" x2="0"><stop stop-color="#ffeebf" stop-opacity=".6"/><stop offset="1" stop-color="#ffeebf" stop-opacity="0"/></linearGradient>
<linearGradient id="see" x2="0" y2="1"><stop stop-color="#c98f78"/><stop offset=".14" stop-color="#4d7088"/><stop offset=".6" stop-color="#0d2638"/></linearGradient>
<linearGradient id="polar0" x2="0" y2="1"><stop stop-color="#5affc4" stop-opacity="0"/><stop offset="1" stop-color="#5affc4" stop-opacity=".75"/></linearGradient><linearGradient id="polar1" x2="0" y2="1"><stop stop-color="#8a9bff" stop-opacity="0"/><stop offset="1" stop-color="#6ae0ff" stop-opacity=".6"/></linearGradient>
<filter id="weich" x="-5%" width="110%" y="-20%" height="140%"><feGaussianBlur stdDeviation="26 9"/></filter></defs><rect width="${W}" height="${H}" fill="url(#himmel)"/><g fill="#fff">${stars}</g>${body}</svg>`;
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  cache.set(key, url);
  return url;
}
