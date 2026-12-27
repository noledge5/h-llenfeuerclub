import { memo, type ReactNode, useId, useMemo } from 'react';
import { useAssetUrl } from '@/core/assets';
import { useEntity } from '@/core/hooks';
import type { Entity } from '@/core/types';
import { factionColor } from '@/modules/fraktionen/arms';
import { ACCENTS, type FullLook, lookOf } from './look';
import { darken, lighten, mix, pick, rng } from './seed';

type Pt = [number, number];
const LEAD = '#0c0714';
const CX = 100;
const poly = (...p: Pt[]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
/** Path given for the left half as offsets from the middle, mirrored to the right. */
const flip = (d: string) => <g transform="translate(200 0) scale(-1 1)"><path d={d} /></g>;

/** A bust like a church window: flat glass in lead, light from the left, engraved shadow on the right. */
function Bust({ look, color, mood }: { look: FullLook; color: string; mood: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return useMemo(() => {
    const r = rng(`draw:${look.seed}`), sp = look.species;
    const skin = look.skin, skinL = lighten(skin, 0.28), skinD = darken(skin, 0.3), skinDD = darken(skin, 0.52);
    const hc = look.hairColor, hL = lighten(hc, 0.24), hD = darken(hc, 0.42);
    const [w, jaw, chinW, chinY] = ({ schmal: [31, 23, 9, 152], oval: [33, 26, 11, 149], kantig: [35, 31, 16, 150], rund: [36, 31, 15, 145], breit: [38, 34, 19, 147], spitz: [33, 22, 5, 153] } as Record<string, number[]>)[look.face] ?? [33, 26, 11, 149];
    const small = sp === 'gnom' || sp === 'halbling';
    const top = 50, eyeY = 98;
    const headD = `M${CX - w} 90Q${CX - w - 1} 114 ${CX - jaw} 130L${CX - chinW} ${chinY - 3}Q${CX} ${chinY + 4} ${CX + chinW} ${chinY - 3}L${CX + jaw} 130Q${CX + w + 1} 114 ${CX + w} 90Q${CX + w + 1} ${top} ${CX} ${top - 1}Q${CX - w - 1} ${top} ${CX - w} 90Z`;
    const c1 = mix(color, pick(['#6b4a2e', '#3d4a66', '#5a3a5e', '#7a6a4a', '#44604a'], r), 0.35 + r() * 0.35), cl = lighten(c1, 0.16), cD = darken(c1, 0.45), trim = pick(['#d8b05a', '#c9ccd8', '#b86f3a', '#e6d8b4'], r);
    const S: ReactNode[] = [];
    const put = (d: string, fill: string, extra: Record<string, any> = {}) => { S.push(<path key={S.length} d={d} fill={fill} {...extra} />); };
    const line = (d: string, width = 1.6, o = 1, stroke = LEAD, extra: Record<string, any> = {}) => { S.push(<path key={S.length} d={d} fill="none" stroke={stroke} strokeWidth={width} opacity={o} {...extra} />); };
    const both = (d: string, fill: string, fillR = fill) => { put(d, fill); S.push(<g key={S.length} transform="translate(200 0) scale(-1 1)"><path d={d} fill={fillR} /></g>); };

    // ---------------- glass behind the head
    const pane = () => darken(mix(color, pick(['#2a3e78', '#6a2a4e', '#8a5a22', '#24504a'], r), r() * 0.42), 0.18 + r() * 0.42);
    if (look.bg === 0 || look.bg === 3) {
      const n = look.bg === 0 ? 12 : 16, off = r() * 0.5;
      for (let i = 0; i < n; i++) { const a = ((i + off) / n) * Math.PI * 2, b = ((i + 1 + off) / n) * Math.PI * 2, R = 190; put(poly([CX, 96], [CX + Math.cos(a) * R, 96 + Math.sin(a) * R], [CX + Math.cos(b) * R, 96 + Math.sin(b) * R]), pane()); }
      S.push(<circle key="h1" cx={CX} cy="94" r="70" fill={darken(color, 0.1)} />, <circle key="h2" cx={CX} cy="94" r="62" fill={darken(color, 0.62)} />);
      if (look.bg === 3) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; S.push(<circle key={`d${i}`} cx={CX + Math.cos(a) * 66} cy={94 + Math.sin(a) * 66} r="3" fill={lighten(color, 0.5)} strokeWidth="1" />); }
    } else if (look.bg === 1) {
      const s = 34; for (let y = -1; y < 9; y++) for (let x = -1; x < 7; x++) { const px = x * s + (y % 2 ? s / 2 : 0), py = y * s; put(poly([px, py - s], [px + s / 2, py], [px, py + s], [px - s / 2, py]), pane(), { strokeWidth: 1.8 }); }
      S.push(<circle key="h1" cx={CX} cy="94" r="66" fill={darken(color, 0.5)} />);
    } else {
      put('M0 0H200V240H0Z', darken(color, 0.55)); for (let i = 0; i < 5; i++) put(`M0 ${i * 30}H200V${i * 30 + 30}H0Z`, darken(mix(color, '#2a3e78', 0.5 - i * 0.1), 0.6 - i * 0.09), { strokeWidth: 1.2 });
      S.push(<circle key="m" cx={150} cy="44" r="22" fill={lighten(color, 0.62)} />);
      const h = Array.from({ length: 7 }, (_, i) => [i * 34 - 2, 122 + r() * 36] as Pt); put(poly([-4, 240], ...h, [204, 240]), darken(color, 0.72)); put(poly([-4, 240], [0, 176], [40, 150 + r() * 14], [88, 180], [140, 152 + r() * 16], [204, 184], [204, 240]), darken(color, 0.82));
    }

    // ---------------- hair and hood behind the head
    const hood = look.hat === 'kapuze', covered = ['kapuze', 'haube', 'turban', 'helm'].includes(look.hat);
    const hairStyle = sp === 'drache' ? 'glatze' : look.hair;
    if (hood) { put(`M${CX} 20Q${CX - w - 30} 34 ${CX - w - 24} 118L${CX - w - 38} 196H${CX + w + 38}L${CX + w + 24} 118Q${CX + w + 30} 34 ${CX} 20Z`, cD); }
    if (look.hat === 'haube') put(`M${CX} 32Q${CX - w - 18} 38 ${CX - w - 14} 104L${CX - w - 22} 184H${CX + w + 22}L${CX + w + 14} 104Q${CX + w + 18} 38 ${CX} 32Z`, '#cfc6b4');
    if (!covered || look.hat === 'helm') {
      if (hairStyle === 'lang') { put(`M${CX} 38Q${CX - w - 20} 40 ${CX - w - 12} 108L${CX - w - 20} 178L${CX - w + 6} 190H${CX + w - 6}L${CX + w + 20} 178L${CX + w + 12} 108Q${CX + w + 20} 40 ${CX} 38Z`, hD); both(`M${CX - w - 9} 112L${CX - w - 17} 176L${CX - w - 2} 184L${CX - w + 3} 120Z`, hc, darken(hc, 0.24)); }
      if (hairStyle === 'welle') put(`M${CX} 38Q${CX - w - 18} 40 ${CX - w - 11} 104Q${CX - w - 20} 128 ${CX - w - 8} 152Q${CX - w + 4} 166 ${CX - 16} 158H${CX + 16}Q${CX + w - 4} 166 ${CX + w + 8} 152Q${CX + w + 20} 128 ${CX + w + 11} 104Q${CX + w + 18} 40 ${CX} 38Z`, hD);
      if (hairStyle === 'knoten') { S.push(<circle key="bun" cx={CX + 4} cy="34" r="15" fill={hc} />); line(`M${CX - 8} 32Q${CX + 4} 22 ${CX + 16} 32M${CX - 7} 40Q${CX + 4} 30 ${CX + 16} 41`, 1.6, 0.8); }
      if (hairStyle === 'locken') for (let i = 0; i < 17; i++) { const a = Math.PI * (look.female ? 0.86 : 1) + (i / 16) * Math.PI * (look.female ? 1.28 : 1), R = w + 7 + r() * 4; S.push(<circle key={`l${i}`} cx={CX + Math.cos(a) * R} cy={88 + Math.sin(a) * (R + 4)} r={9 + r() * 5} fill={i > 9 ? darken(hc, 0.3) : i % 3 ? hc : hL} />); }
      if (hairStyle === 'wild') { const p: Pt[] = []; const n = 15; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * 0.92 + (i / (n * 2)) * Math.PI * 1.16, R = (i % 2 ? w + 20 + r() * 9 : w + 5); p.push([CX + Math.cos(a) * R, 88 + Math.sin(a) * (R + 4)]); } put(poly(...p), hD); }
      if (hairStyle === 'zopf') for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = CX + s * (w + 7 + i * 0.8), y = 118 + i * 12; put(poly([x - 8 + i * 0.5, y], [x, y - 8], [x + 8 - i * 0.5, y], [x, y + 9]), i === 5 ? trim : s > 0 ? darken(hc, 0.28) : i % 2 ? hc : hL); }
    }

    // ---------------- clothes
    const sh = sp === 'zwerg' || sp === 'ork' ? 200 : small || look.female ? 180 : 190, half = sh / 2;
    const neckW = sp === 'ork' || sp === 'zwerg' ? 22 : look.female ? 14 : 17;
    put(`M${CX - neckW} 132L${CX - neckW - 5} 186H${CX + neckW + 5}L${CX + neckW} 132Z`, skinD); put(`M${CX + 3} 132L${CX + 5} 186H${CX + neckW + 5}L${CX + neckW} 132Z`, skinDD);
    put(`M${CX - neckW} 140L${CX - chinW} ${chinY}L${CX} ${chinY + 14}L${CX + neckW} 150V138Z`, skinDD, { stroke: 'none' });
    const body = `M${CX - neckW - 3} 172Q${CX - 40} 180 ${CX - half + 16} 194Q${CX - half} 200 ${CX - half - 6} 244H${CX + half + 6}Q${CX + half} 200 ${CX + half - 16} 194Q${CX + 40} 180 ${CX + neckW + 3} 172L${CX} 200Z`;
    put(body, c1);
    put(`M${CX + neckW + 3} 172L${CX} 200V244H${CX + half + 6}Q${CX + half} 200 ${CX + half - 16} 194Q${CX + 40} 180 ${CX + neckW + 3} 172Z`, cD);
    switch (look.cloth) {
      case 'robe': both(`M${CX - neckW - 6} 170L${CX - 8} 244H${CX - 26}L${CX - 34} 184Z`, trim, darken(trim, 0.35)); put(`M${CX - 52} 192L${CX - 66} 244H${CX - 44}Z`, cl); break;
      case 'ruestung': { const m = '#a9adb8', md = '#5f6474'; put(`M${CX - 30} 182Q${CX} 206 ${CX + 30} 182L${CX + 44} 244H${CX - 44}Z`, m); put(`M${CX} 200L${CX + 30} 182L${CX + 44} 244H${CX}Z`, md); both(`M${CX - 34} 180Q${CX - 78} 178 ${CX - 88} 214Q${CX - 60} 222 ${CX - 36} 210Z`, lighten(m, 0.3), darken(m, 0.38)); both(`M${CX - 86} 218Q${CX - 60} 226 ${CX - 40} 216L${CX - 44} 236Q${CX - 66} 240 ${CX - 88} 234Z`, m, md); both(`M${CX - neckW - 6} 166L${CX} 188V200L${CX - neckW - 10} 178Z`, trim, darken(trim, 0.4)); [[-74, 196], [-50, 198], [74, 196], [50, 198]].forEach(([x, y], i) => S.push(<circle key={`n${i}`} cx={CX + x} cy={y} r="2.4" fill={trim} strokeWidth="1" />)); break; }
      case 'leder': { put(`M${CX - 38} 186L${CX - 30} 244H${CX + 30}L${CX + 38} 186L${CX} 214Z`, '#7a5030'); put(`M${CX} 214L${CX + 38} 186L${CX + 30} 244H${CX}Z`, '#4c311f'); put(`M${CX - 60} 184L${CX + 34} 244H${CX + 14}L${CX - 72} 192Z`, trim); for (let i = 0; i < 4; i++) line(`M${CX - 6} ${218 + i * 8}L${CX + 6} ${214 + i * 8}`, 1.8); break; }
      case 'schuerze': put(`M${CX - 30} 204H${CX + 30}L${CX + 38} 244H${CX - 38}Z`, '#d9cba8'); put(`M${CX} 204H${CX + 30}L${CX + 38} 244H${CX}Z`, '#a08f6c'); both(`M${CX - 34} 180L${CX - 20} 206H${CX - 30}L${CX - 46} 184Z`, '#d9cba8', '#a08f6c'); break;
      case 'edel': { both(`M${CX - neckW - 4} 162L${CX - 40} 176L${CX - 20} 206L${CX} 192Z`, lighten(trim, 0.35), darken(trim, 0.2)); put(`M${CX - 9} 200H${CX + 9}V244H${CX - 9}Z`, darken(c1, 0.25)); for (let i = 0; i < 3; i++) S.push(<circle key={`k${i}`} cx={CX} cy={210 + i * 12} r="3.4" fill={trim} strokeWidth="1.2" />); both(`M${CX - 58} 190L${CX - 50} 244H${CX - 62}L${CX - 74} 196Z`, cl, darken(c1, 0.6)); break; }
      case 'mantel': both(`M${CX - neckW - 8} 164Q${CX - 58} 172 ${CX - 84} 200L${CX - 30} 244H${CX - 14}L${CX - 6} 196Z`, cl, darken(c1, 0.3)); S.push(<circle key="fibel" cx={CX} cy="196" r="7.5" fill={trim} />, <circle key="fibel2" cx={CX} cy="196" r="3" fill={color} strokeWidth="1" />); break;
      case 'fell': { const p: Pt[] = [], n = 16; for (let i = 0; i <= n; i++) { const t = i / n, x = CX - 74 + t * 148, y = 172 + Math.abs(t - 0.5) * 26; p.push([x, y + (i % 2 ? -4 : 5)]); } for (let i = n; i >= 0; i--) { const t = i / n, x = CX - 86 + t * 172, y = 206 + Math.sin(t * Math.PI) * 14; p.push([x, y + (i % 2 ? 9 : -2)]); } put(poly(...p), '#8d7458'); for (let i = 0; i < 9; i++) line(`M${CX - 70 + i * 17} ${186 + (i % 2) * 5}l5 9`, 1.8, 0.7); break; }
      default: both(`M${CX - neckW - 4} 168L${CX - 30} 182L${CX - 10} 214L${CX} 198Z`, trim, darken(trim, 0.35)); line(`M${CX} 200V244`, 2); put(`M${CX - 56} 188L${CX - 48} 244H${CX - 70}L${CX - 78} 200Z`, cl);
    }
    if (look.extra === 'kette') { line(`M${CX - neckW - 4} 170Q${CX} 226 ${CX + neckW + 4} 170`, 3, 1, '#d8b05a'); put(poly([CX, 194], [CX + 7, 203], [CX, 214], [CX - 7, 203]), lighten(color, 0.3)); }

    // ---------------- ears and horns
    if (!hood && look.hat !== 'haube') {
      if (sp === 'elf') both(`M${CX - w + 3} 88L${CX - w - 24} 70L${CX - w - 5} 108L${CX - w + 3} 112Z`, skin, skinDD);
      else if (sp === 'goblin') both(`M${CX - w + 3} 88L${CX - w - 36} 78L${CX - w - 16} 104L${CX - w + 3} 112Z`, skin, skinDD);
      else if (sp !== 'drache') both(`M${CX - w + 3} 90Q${CX - w - 11} 86 ${CX - w - 8} 101L${CX - w} 114Z`, skin, skinDD);
      if (look.extra === 'ohrring') S.push(<circle key="ring" cx={CX - w - 7} cy="115" r="5" fill="none" stroke="#e3bd62" strokeWidth="2.6" />);
    }
    if (sp === 'tiefling' || sp === 'drache') both(look.nose > 0.5 ? `M${CX - w + 5} 66Q${CX - w - 26} 52 ${CX - w - 14} 18Q${CX - w - 8} 40 ${CX - w + 18} 52Z` : `M${CX - w + 4} 64Q${CX - w - 34} 60 ${CX - w - 28} 92Q${CX - w - 14} 76 ${CX - w + 6} 78Z`, '#b8a88a', '#6d5f4c');

    // ---------------- face
    const clip = `k${uid}`;
    S.push(<clipPath key="clip" id={clip}><path d={headD} /></clipPath>);
    put(headD, skin);
    S.push(<g key="face" clipPath={`url(#${clip})`} stroke="none">
      <path d={`M${CX + 5} 40L${CX + 2} 86L${CX + 9 + look.nose * 3} 117L${CX + 2} 122L${CX + 4} 160H${CX + 60}V40Z`} fill={skinD} />
      <path d={`M${CX + w * 0.6} 44L${CX + w * 0.78} 84L${CX + w * 0.56} 108L${CX + w * 0.66} 124L${CX + chinW * 0.7} 162H${CX + 60}V44Z`} fill={skinDD} />
      <path d={`M${CX - w * 0.86} 102L${CX - w * 0.26} 108L${CX - w * 0.5} 125Z`} fill={skinL} />
      <path d={`M${CX - w * 0.66} 62L${CX - 3} 56L${CX - 4} 83L${CX - w * 0.72} 86Z`} fill={skinL} opacity=".85" />
      <path d={`M${CX - chinW * 0.8} ${chinY - 9}L${CX} ${chinY - 11}L${CX + 1} ${chinY + 3}L${CX - chinW * 0.7} ${chinY}Z`} fill={skinL} opacity=".7" />
      <g stroke={LEAD} strokeWidth="1.1" opacity=".55">{Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${CX + w * (0.52 + (i % 3) * 0.06)} ${62 + i * 6}L${CX + w + 8} ${52 + i * 6}`} />)}</g>
      {look.old && <g fill="none" stroke={LEAD} strokeWidth="1.3" opacity=".62"><path d={`M${CX - 17} 68Q${CX} 64 ${CX + 17} 68M${CX - 14} 75Q${CX} 71 ${CX + 14} 75M${CX - w + 3} 96l7 2M${CX - w + 4} 103l7-2M${CX + w - 3} 96l-7 2M${CX - 12} 116Q${CX - 18} 124 ${CX - 17} 132M${CX + 12} 116Q${CX + 18} 124 ${CX + 17} 132`} /></g>}
      {(sp === 'drache' || look.extra === 'sommersprossen') && Array.from({ length: 16 }, (_, i) => { const x = CX + (i % 2 ? 1 : -1) * (9 + r() * (w - 12)), y = sp === 'drache' ? 60 + r() * 78 : 104 + r() * 13; return sp === 'drache' ? <path key={i} d={`M${x - 5} ${y}l5 -4l5 4l-5 5Z`} fill={i % 2 ? skinDD : skinL} opacity=".7" /> : <circle key={i} cx={x} cy={y} r="1.3" fill={skinDD} />; })}
    </g>);
    const ex = w * 0.45, blink = 0.6 + look.tone * 0.6;
    const slant = -mood * 3.2 + (look.tone - 0.5) * 4;
    for (const s of [-1, 1]) {
      const x = CX + s * ex;
      if (look.extra === 'klappe' && s === 1) { put(`M${x - 11} ${eyeY - 8}Q${x} ${eyeY - 13} ${x + 11} ${eyeY - 8}Q${x + 10} ${eyeY + 9} ${x} ${eyeY + 11}Q${x - 10} ${eyeY + 9} ${x - 11} ${eyeY - 8}Z`, '#1a1320'); line(`M${x - 9} ${eyeY - 8}L${CX - w + 2} 74M${x + 10} ${eyeY - 6}L${CX + w} 90`, 2.6); continue; }
      put(`M${x - 11} ${eyeY + 1}Q${x} ${eyeY - 11} ${x + 11} ${eyeY + 1}Q${x} ${eyeY + 9} ${x - 11} ${eyeY + 1}Z`, s < 0 ? skinD : skinDD, { stroke: 'none' });
      put(`M${x - 8} ${eyeY + 0.5}Q${x} ${eyeY - 6 * blink - 1} ${x + 8} ${eyeY + 0.5}Q${x} ${eyeY + 5} ${x - 8} ${eyeY + 0.5}Z`, s < 0 ? '#f4ead2' : '#c9bca6', { strokeWidth: 1.2 });
      S.push(sp === 'drache' || sp === 'tiefling' ? <path key={`i${s}`} d={`M${x} ${eyeY - 4}L${x + 3} ${eyeY}L${x} ${eyeY + 4}L${x - 3} ${eyeY}Z`} fill={look.eyes === '#6a4a34' ? '#ffcf5a' : lighten(look.eyes, 0.25)} strokeWidth="1.4" /> : <circle key={`i${s}`} cx={x} cy={eyeY - 0.2} r="3.5" fill={look.eyes} strokeWidth="1.8" />);
      S.push(<circle key={`g${s}`} cx={x - 1.2} cy={eyeY - 1.6} r="1" fill="#fff" stroke="none" />);
      line(`M${x - 9.5} ${eyeY + 0.5}Q${x} ${eyeY - 6.5 * blink - 1.5} ${x + 9.5} ${eyeY + 0.5}`, 2.6);
      const bi = eyeY - 11 - slant * 0.4 + (s < 0 ? 0 : 0.6), bo = eyeY - 11 + slant * 0.5, th = look.female ? 3.2 : 5;
      if (sp !== 'drache') put(poly([x - s * 11, bi], [x + s * 2, bo - 4.5], [x + s * 13, bo + 1], [x + s * 3, bo - 4.5 + th], [x - s * 11, bi + th]), sp === 'goblin' ? skinDD : hD, { strokeWidth: 1 });
    }
    if (look.extra === 'brille') { for (const s of [-1, 1]) S.push(<circle key={`b${s}`} cx={CX + s * ex} cy={eyeY} r="11.5" fill="rgba(200,230,255,.16)" stroke="#d8b05a" strokeWidth="2.4" />); line(`M${CX - ex + 11} ${eyeY}Q${CX} ${eyeY - 5} ${CX + ex - 11} ${eyeY}`, 2.4, 1, '#d8b05a'); }
    // nose
    const nl = 114 + look.nose * 6, nw = sp === 'ork' || sp === 'zwerg' ? 9.5 : sp === 'goblin' ? 6 : 6.5 + look.tone * 2.4;
    if (sp === 'drache') { put(`M${CX - 13} 104L${CX - 20} 128L${CX - 13} 142H${CX + 13}L${CX + 20} 128L${CX + 13} 104Q${CX} 98 ${CX - 13} 104Z`, skin); put(`M${CX + 1} 101L${CX + 2} 142H${CX + 13}L${CX + 20} 128L${CX + 13} 104Z`, skinDD); line(`M${CX - 9} 114l4 4M${CX + 9} 114l-4 4`, 3); } else {
      put(poly([CX - 1, 92], [CX - nw, nl], [CX, nl + 4]), skinL, { stroke: 'none' }); put(poly([CX + 1, 90], [CX + nw, nl], [CX, nl + 5]), skinDD, { stroke: 'none' });
      line(`M${CX - nw - 1} ${nl - 1}Q${CX - nw + 1} ${nl + 5} ${CX - 2} ${nl + 4}Q${CX + nw - 2} ${nl + 6} ${CX + nw + 1} ${nl - 1}`, 1.9); line(`M${CX + 3} 91L${CX + 5} ${nl - 9}`, 1.3, 0.7);
    }
    // mouth
    const my = nl + 13, mw = 10 + look.tone * 5, cv = mood * 6 + (look.nose - 0.5) * 2;
    if (sp !== 'drache') { put(`M${CX - mw * 0.8} ${my}Q${CX} ${my + 7} ${CX + mw * 0.8} ${my}Q${CX} ${my - 3} ${CX - mw * 0.8} ${my}Z`, mix(skinD, '#9a2f38', look.female ? 0.6 : 0.36), { stroke: 'none' }); }
    line(`M${CX - mw} ${my - cv * 0.55}Q${CX - mw * 0.4} ${my + cv * 0.7} ${CX} ${my + cv * 0.4 - 0.6}Q${CX + mw * 0.4} ${my + cv * 0.7} ${CX + mw} ${my - cv * 0.55}`, 2.5);
    if (sp === 'ork' || (sp === 'goblin' && look.tone > 0.5)) both(`M${CX - mw + 1} ${my + 1}L${CX - mw - 1} ${my - 11}L${CX - mw + 5} ${my}Z`, '#efe4c6', '#c9b98f');
    if (look.extra === 'narbe') line(`M${CX - ex - 9} 80L${CX - ex + 1} 92M${CX - ex + 3} 104L${CX - ex + 9} 124`, 2.6, 0.95, lighten(skin, 0.5));
    if (look.extra === 'bemalung') { S.push(<g key="paint" clipPath={`url(#${clip})`} fill={lighten(color, 0.12)} strokeWidth="1"><path d={`M${CX - w} 108L${CX - 12} 112L${CX - 13} 117L${CX - w} 114Z`} /><path d={`M${CX + w} 108L${CX + 12} 112L${CX + 13} 117L${CX + w} 114Z`} /><path d={`M${CX - 3} 54H${CX + 3}L${CX + 1} 82H${CX - 1}Z`} /></g>); }

    // ---------------- beard
    const mouthGap = () => line(`M${CX - mw * 0.8} ${my}Q${CX} ${my + 3 + cv * 0.3} ${CX + mw * 0.8} ${my}`, 3);
    const moustache = () => both(`M${CX} ${my - 7}Q${CX - 9} ${my - 10} ${CX - 21} ${my + 3}Q${CX - 10} ${my + 2} ${CX} ${my - 2}Z`, hL, hc);
    if (look.beard === 'stoppel') S.push(<g key="st" clipPath={`url(#${clip})`} stroke={hD} strokeWidth="1.2" opacity=".6">{Array.from({ length: 34 }, (_, i) => { const a = i / 33, x = CX - w + a * w * 2, y = 122 + (i % 4) * 6 + (1 - Math.abs(a - 0.5) * 2) * 5; return <path key={i} d={`M${x} ${y}l1.5 3`} />; })}</g>);
    if (look.beard === 'schnurr') moustache();
    if (look.beard === 'kinn') { put(`M${CX - 10} ${my + 7}H${CX + 10}L${CX + 7} ${chinY + 9}L${CX} ${chinY + 19}L${CX - 7} ${chinY + 9}Z`, hc); put(`M${CX + 1} ${my + 7}H${CX + 10}L${CX + 7} ${chinY + 9}L${CX} ${chinY + 19}Z`, hD); moustache(); }
    if (['voll', 'lang', 'zoepfe'].includes(look.beard)) {
      const end = look.beard === 'voll' ? chinY + 18 : look.beard === 'zoepfe' ? chinY + 24 : 214, bw = look.beard === 'voll' ? 15 : 24;
      const d = `M${CX - w - 1} 100Q${CX - w} 126 ${CX - w + 1} 138L${CX - bw} ${end - 14}L${CX} ${end}L${CX + bw} ${end - 14}L${CX + w - 1} 138Q${CX + w} 126 ${CX + w + 1} 100L${CX + w - 7} 118Q${CX + 17} ${my - 9} ${CX} ${my - 7}Q${CX - 17} ${my - 9} ${CX - w + 7} 118Z`;
      put(d, hc); put(`M${CX + 2} ${my + 4}L${CX + 3} ${end - 2}L${CX + bw} ${end - 14}L${CX + w - 1} 138Q${CX + w} 126 ${CX + w + 1} 100L${CX + w - 7} 118Q${CX + 17} ${my - 9} ${CX + 8} ${my - 7}Z`, hD);
      put(`M${CX - w + 3} 126L${CX - 12} ${my + 9}L${CX - 14} ${end - 18}L${CX - w + 4} 142Z`, hL);
      for (let i = 0; i < 5; i++) line(`M${CX - 16 + i * 8} ${my + 10}Q${CX - 13 + i * 6.5} ${(my + end) / 2} ${CX - 8 + i * 4} ${end - 9}`, 1.4, 0.65);
      if (look.beard === 'zoepfe') for (const x of [-13, 0, 13]) for (let i = 0; i < 4; i++) { const y = end - 14 + i * 11 + (x ? 0 : 8); put(poly([CX + x - 6, y], [CX + x, y - 7], [CX + x + 6, y], [CX + x, y + 8]), i === 2 ? trim : x > 0 ? hD : i % 2 ? hc : hL); }
      moustache(); mouthGap();
    }

    // ---------------- hair in front
    const strands = (o = 0.6) => { for (let i = 0; i < 6; i++) { const t = i / 5; line(`M${CX - 10 + t * 20} 43Q${CX - w * 0.9 + t * w * 1.8} 47 ${CX - w + 1 + t * (w * 2 - 2)} ${82 - Math.sin(t * Math.PI) * 22}`, 1.4, o); } };
    if (!hood && look.hat !== 'haube' && look.hat !== 'turban' && sp !== 'drache') switch (hairStyle) {
      case 'glatze': put(`M${CX - 20} 58Q${CX - 8} 51 ${CX + 2} 54Q${CX - 8} 59 ${CX - 17} 68Z`, lighten(skin, 0.5), { stroke: 'none' }); break;
      case 'kranz': both(`M${CX - w - 4} 106Q${CX - w - 12} 84 ${CX - w + 2} 70L${CX - w + 7} 84L${CX - w + 4} 102Z`, hc, hD); break;
      case 'kurz': put(`M${CX - w - 3} 92Q${CX - w - 9} 44 ${CX - 8} 39Q${CX + w + 4} 34 ${CX + w + 4} 90L${CX + w - 3} 78L${CX + w * 0.55} 63L${CX + 6} 70L${CX - w * 0.3} 61L${CX - w * 0.7} 74Z`, hc); put(`M${CX + 10} 40Q${CX + w + 4} 40 ${CX + w + 4} 90L${CX + w - 3} 78L${CX + w * 0.55} 63Z`, hD); put(`M${CX - w - 1} 74Q${CX - w} 50 ${CX - 12} 43L${CX - 16} 54Q${CX - w + 4} 60 ${CX - w + 4} 78Z`, hL, { stroke: 'none' }); break;
      case 'locken': for (let i = 0; i < 6; i++) S.push(<circle key={`f${i}`} cx={CX - w * 0.8 + i * w * 0.32} cy={58 + Math.abs(i - 2.5) * 4} r={8 + r() * 3} fill={i > 3 ? hD : i % 2 ? hc : hL} />); break;
      case 'wild': { const p: Pt[] = [[CX - w - 2, 92], [CX - w - 6, 56], [CX - 14, 40], [CX + 16, 38], [CX + w + 7, 56], [CX + w + 2, 92]]; for (let i = 0; i < 9; i++) p.push([CX + w - 3 - (i * (w * 2 - 6)) / 8, i % 2 ? 58 : 74 + r() * 8]); put(poly(...p), hc); put(poly([CX + 12, 40], [CX + w + 7, 56], [CX + w + 2, 92], [CX + w - 4, 74], [CX + w * 0.6, 58]), hD); strands(0.5); break; }
      case 'irokese': put(poly([CX - 11, 64], [CX - 17, 30], [CX - 9, 36], [CX - 7, 14], [CX, 26], [CX + 8, 12], [CX + 9, 34], [CX + 17, 28], [CX + 11, 64], [CX, 72]), hc); put(poly([CX + 1, 26], [CX + 8, 12], [CX + 9, 34], [CX + 17, 28], [CX + 11, 64], [CX, 72]), hD); break;
      case 'knoten': case 'zopf': put(`M${CX - w - 3} 92Q${CX - w - 6} 44 ${CX} 42Q${CX + w + 6} 44 ${CX + w + 3} 92Q${CX + w - 5} 66 ${CX} ${hairStyle === 'zopf' ? 56 : 62}Q${CX - w + 5} 66 ${CX - w - 3} 92Z`, hc); put(`M${CX + 2} 42Q${CX + w + 6} 44 ${CX + w + 3} 92Q${CX + w - 5} 66 ${CX + 2} ${hairStyle === 'zopf' ? 56 : 62}Z`, hD); strands(); break;
      case 'lang': both(`M${CX - 1} 42Q${CX - w - 6} 40 ${CX - w - 6} 98L${CX - w - 4} 134L${CX - w + 4} 116Q${CX - w + 1} 76 ${CX - 1} 56Z`, hc, hD); line(`M${CX - 5} 47Q${CX - w} 54 ${CX - w - 2} 104M${CX - 6} 53Q${CX - w + 5} 64 ${CX - w} 112`, 1.4, 0.6); line(`M${CX - 12} 46Q${CX - w - 1} 54 ${CX - w - 2} 84`, 2.4, 0.9, hL); break;
      default: put(`M${CX - w - 4} 98Q${CX - w - 12} 42 ${CX + 2} 38Q${CX + w + 12} 42 ${CX + w + 4} 96L${CX + w - 3} 80Q${CX + w * 0.4} 58 ${CX - w * 0.35} 55Q${CX - w * 0.6} 66 ${CX - w + 3} 84Z`, hc); put(`M${CX - w * 0.35} 55Q${CX + w * 0.4} 58 ${CX + w - 3} 80L${CX + w + 4} 96Q${CX + w + 12} 42 ${CX + 6} 38Q${CX + w * 0.6} 46 ${CX + w * 0.7} 66Z`, hD); line(`M${CX - w * 0.3} 52Q${CX + 8} 44 ${CX + w - 2} 68M${CX - w * 0.4} 48Q${CX + 6} 38 ${CX + w} 58M${CX - w * 0.5} 58Q${CX - w} 64 ${CX - w + 1} 88`, 1.4, 0.65); if (hairStyle === 'welle') put(`M${CX - w * 0.35} 55Q${CX - w * 0.1} 74 ${CX - w - 1} 104Q${CX - w - 10} 74 ${CX - w * 0.35} 55Z`, hL); }
    if (sp === 'drache') for (let i = 0; i < 5; i++) put(poly([CX - 18 + i * 9 - 5, 56], [CX - 18 + i * 9, 34 - (2 - Math.abs(i - 2)) * 6], [CX - 18 + i * 9 + 5, 56]), i > 2 ? skinDD : skinD);

    // ---------------- headgear
    const hw = w + 5;
    switch (look.hat) {
      case 'kapuze': put(`M${CX} 20Q${CX - w - 30} 34 ${CX - w - 24} 118L${CX - w - 38} 196L${CX - 16} 178Q${CX - w - 6} 140 ${CX - w - 2} 108Q${CX - w - 4} 58 ${CX} 48Q${CX + w + 4} 58 ${CX + w + 2} 108Q${CX + w + 6} 140 ${CX + 16} 178L${CX + w + 38} 196L${CX + w + 24} 118Q${CX + w + 30} 34 ${CX} 20Z`, c1); put(`M${CX} 20Q${CX + w + 30} 34 ${CX + w + 24} 118L${CX + w + 38} 196L${CX + 16} 178Q${CX + w + 6} 140 ${CX + w + 2} 108Q${CX + w + 4} 58 ${CX} 48Z`, cD); put(`M${CX - 4} 24Q${CX - w - 22} 38 ${CX - w - 18} 100L${CX - w - 9} 92Q${CX - w - 10} 54 ${CX - 4} 40Z`, cl); break;
      case 'haube': put(`M${CX} 32Q${CX - w - 18} 38 ${CX - w - 14} 104L${CX - w - 22} 184L${CX - 18} 168Q${CX - w - 2} 138 ${CX - w + 1} 104Q${CX - w} 66 ${CX} 62Q${CX + w} 66 ${CX + w - 1} 104Q${CX + w + 2} 138 ${CX + 18} 168L${CX + w + 22} 184L${CX + w + 14} 104Q${CX + w + 18} 38 ${CX} 32Z`, '#e8dfcc'); put(`M${CX} 32Q${CX + w + 18} 38 ${CX + w + 14} 104L${CX + w + 22} 184L${CX + 18} 168Q${CX + w + 2} 138 ${CX + w - 1} 104Q${CX + w} 66 ${CX} 62Z`, '#9d9384'); put(`M${CX - w + 1} 80Q${CX} 54 ${CX + w - 1} 80L${CX + w} 72Q${CX} 46 ${CX - w} 72Z`, c1); break;
      case 'kappe': put(`M${CX - hw - 2} 74Q${CX - hw - 10} 40 ${CX - 8} 32Q${CX + hw + 16} 26 ${CX + hw + 8} 70Q${CX} 56 ${CX - hw - 2} 74Z`, c1); put(`M${CX + 6} 31Q${CX + hw + 16} 28 ${CX + hw + 8} 70Q${CX + 24} 60 ${CX + 6} 60Z`, cD); put(`M${CX - hw - 6} 80Q${CX} 56 ${CX + hw + 8} 76L${CX + hw + 3} 66Q${CX} 50 ${CX - hw - 2} 70Z`, trim); line(`M${CX - 24} 38Q${CX - hw} 50 ${CX - hw + 2} 66`, 2, 0.7, cl); break;
      case 'hut': put(`M${CX - hw + 3} 68L${CX - hw + 9} 26Q${CX - 6} 12 ${CX + hw - 8} 24L${CX + hw - 2} 66Z`, c1); put(`M${CX + 4} 18Q${CX + hw - 16} 16 ${CX + hw - 8} 24L${CX + hw - 2} 66H${CX + 6}Z`, cD); put(`M${CX - hw + 4} 58Q${CX} 48 ${CX + hw - 3} 57L${CX + hw - 1} 68Q${CX} 58 ${CX - hw + 3} 69Z`, trim); put(`M${CX - hw - 34} 74Q${CX - 30} 58 ${CX} 58Q${CX + 34} 58 ${CX + hw + 34} 70Q${CX + 30} 84 ${CX} 81Q${CX - 32} 86 ${CX - hw - 34} 74Z`, cl); put(`M${CX + 2} 59Q${CX + 34} 58 ${CX + hw + 34} 70Q${CX + 30} 84 ${CX + 2} 81Z`, cD); if (look.nose > 0.45) put(`M${CX + hw - 8} 60Q${CX + hw + 26} 34 ${CX + hw + 22} 4Q${CX + hw} 22 ${CX + hw - 14} 58Z`, lighten(color, 0.35)); break;
      case 'helm': { const m = '#aab0bd', md = '#565c6e'; put(`M${CX - hw} 96Q${CX - hw - 3} 32 ${CX} 26Q${CX + hw + 3} 32 ${CX + hw} 96L${CX + hw - 9} 84H${CX + 8}L${CX + 5} 113L${CX} 118L${CX - 5} 113L${CX - 8} 84H${CX - hw + 9}Z`, m); put(`M${CX + 2} 26Q${CX + hw + 3} 32 ${CX + hw} 96L${CX + hw - 9} 84H${CX + 8}L${CX + 5} 113L${CX + 1} 117Z`, md); put(`M${CX - hw} 82Q${CX} 68 ${CX + hw} 82V73Q${CX} 58 ${CX - hw} 73Z`, trim); put(`M${CX - 4} 27H${CX + 4}V66H${CX - 4}Z`, trim); both(`M${CX - hw} 96L${CX - hw + 9} 86L${CX - hw + 14} 128L${CX - hw + 5} 134Z`, lighten(m, 0.2), md); line(`M${CX - 13} 34Q${CX - hw + 5} 42 ${CX - hw + 5} 66`, 3, 0.75, '#e8ecf4'); break; }
      case 'krone': put(`M${CX - hw + 1} 72L${CX - hw - 3} 42L${CX - 18} 56L${CX - 13} 32L${CX} 52L${CX + 13} 32L${CX + 18} 56L${CX + hw + 3} 42L${CX + hw - 1} 72Q${CX} 58 ${CX - hw + 1} 72Z`, '#e3bd62'); put(`M${CX} 52L${CX + 13} 32L${CX + 18} 56L${CX + hw + 3} 42L${CX + hw - 1} 72Q${CX + 16} 64 ${CX} 63Z`, '#9c7428'); S.push(<circle key="gem" cx={CX} cy="58" r="4" fill={lighten(color, 0.2)} strokeWidth="1.4" />); break;
      case 'tuch': put(`M${CX - hw} 94Q${CX - hw - 4} 40 ${CX} 36Q${CX + hw + 4} 40 ${CX + hw} 94L${CX + hw - 5} 78Q${CX} 54 ${CX - hw + 5} 78Z`, c1); put(`M${CX + 4} 36Q${CX + hw + 4} 40 ${CX + hw} 94L${CX + hw - 5} 78Q${CX + 26} 62 ${CX + 4} 60Z`, cD); put(`M${CX + hw - 4} 88L${CX + hw + 18} 104L${CX + hw + 10} 128L${CX + hw + 1} 100Z`, cl); line(`M${CX - 14} 40Q${CX - hw + 3} 52 ${CX - hw + 4} 72M${CX - 2} 38Q${CX - 16} 48 ${CX - 20} 60`, 1.5, 0.7); break;
      case 'turban': put(`M${CX - hw - 3} 82Q${CX - hw - 14} 30 ${CX} 22Q${CX + hw + 14} 30 ${CX + hw + 3} 82Q${CX} 58 ${CX - hw - 3} 82Z`, lighten(c1, 0.3)); put(`M${CX + 8} 22Q${CX + hw + 14} 30 ${CX + hw + 3} 82Q${CX + 26} 66 ${CX + 8} 62Z`, c1); line(`M${CX - hw - 4} 66Q${CX} 40 ${CX + hw + 6} 60M${CX - hw - 2} 50Q${CX} 28 ${CX + hw + 4} 44M${CX - 24} 30Q${CX + 10} 44 ${CX + hw + 3} 78`, 1.9, 0.8); put(poly([CX, 42], [CX + 6, 52], [CX, 62], [CX - 6, 52]), trim); break;
      case 'spitz': put(`M${CX - hw + 2} 66Q${CX - 18} 24 ${CX + 18} -10Q${CX + 14} 22 ${CX + hw - 2} 64Z`, c1); put(`M${CX + 18} -10Q${CX + 14} 22 ${CX + hw - 2} 64H${CX + 6}Q${CX + 6} 26 ${CX + 18} -10Z`, cD); put(`M${CX - hw - 26} 76Q${CX} 52 ${CX + hw + 26} 72Q${CX} 86 ${CX - hw - 26} 76Z`, cl); put(`M${CX + 2} 62Q${CX + 34} 60 ${CX + hw + 26} 72Q${CX + 28} 82 ${CX + 2} 81Z`, cD); put(`M${CX - hw + 5} 58Q${CX} 48 ${CX + hw - 4} 56L${CX + hw - 1} 65Q${CX} 56 ${CX - hw + 2} 67Z`, trim); break;
      case 'blumen': for (let i = 0; i < 9; i++) { const t = i / 8, x = CX - hw + t * hw * 2, y = 74 - Math.sin(t * Math.PI) * 17; put(`M${x} ${y}q7 -13 15 -9q-2 11 -15 9Z`, i % 3 === 1 ? lighten(color, 0.2) : i > 4 ? '#3f6a40' : '#6f9a55', { strokeWidth: 1.5 }); } break;
    }
    // light from the left, dark to the right, dust of the old glass
    return <>
      <defs><linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1cf" stopOpacity=".26" /><stop offset=".45" stopColor="#fff1cf" stopOpacity="0" /><stop offset="1" stopColor="#0b0612" stopOpacity=".5" /></linearGradient></defs>
      <g stroke={LEAD} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">{S}</g>
      <rect width="200" height="240" fill={`url(#g${uid})`} />
    </>;
  }, [look, color, mood, uid]);
}
void flip;

export interface PortraitProps {
  entity?: Pick<Entity<any>, 'id' | 'name' | 'image' | 'data'>;
  /** width in px or any CSS width */
  size?: number | string;
  /** upright 5:6 instead of square */
  tall?: boolean;
  /** colour of the light; without it the colour of the faction, else from the seed */
  color?: string;
  className?: string;
}
/** Picture of a person: the own image, else a stained-glass bust that is always the same for the same id. */
export const Portrait = memo(function Portrait({ entity, size = 40, tall, color, className }: PortraitProps) {
  const url = useAssetUrl(entity?.image);
  const faction = useEntity(color || entity?.image ? null : entity?.data?.factionId);
  const key = entity ? JSON.stringify([entity.id, entity.data?.look, entity.data?.species, entity.data?.gender, entity.data?.age, entity.data?.clothes]) : '';
  const look = useMemo(() => (entity ? lookOf(entity) : undefined), [key]);
  const seed = look?.seed ?? '';
  const light = color ?? look?.color ?? (faction ? factionColor(faction) : pick(ACCENTS, rng(`light:${seed}`)));
  const mood = Math.round(((entity?.data?.attitude ?? 0) / 100) * 4) / 4;
  return <span className={`bild personen-portrait ${className ?? ''}`} role="img" aria-label={entity ? `Porträt: ${entity.name}` : undefined} style={{ width: size, height: tall ? undefined : size, aspectRatio: tall ? '5 / 6' : undefined }}>
    {url ? <img src={url} alt="" /> : look && <svg viewBox="0 0 200 240" preserveAspectRatio="xMidYMin slice" aria-hidden style={{ width: '100%', height: '100%', display: 'block' }}><Bust look={look} color={light} mood={mood} /></svg>}
  </span>;
});
export default Portrait;
