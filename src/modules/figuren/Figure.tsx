import { memo, useId, useMemo } from 'react';
import { complete, type Design, KREATUREN, type Pose } from './design';
import { dark, INK, LAYERS, type Layer, light, mix, r1, type Shape } from './geo';
import { type Built, buildFigure } from './koerper';
import './figure.css';

export type View = 'ganz' | 'portraet' | 'token' | 'oben';
export interface FigureProps { design?: Record<string, any> | null; view?: View; /** css width; the height follows the view */ size?: number | string; pose?: Pose; animate?: boolean; /** fewer paths for thumbnails */ simple?: boolean; title?: string; className?: string; /** crop around the head: 1 = bust, larger = closer */ zoom?: number; /** ganz: crop to the drawing ('eng') or only the empty space above it ('hoehe', keeps the scale) */ fit?: 'eng' | 'hoehe' }
export const BODY: Layer[] = ['fluegel', 'umhang', 'haarHinten', 'beine', 'rumpf', 'armFern', 'kopf', 'armNah'];

export function Shapes({ list, id, simple }: { list: Shape[]; id: string; simple?: boolean }) {
  return <>
    {!simple && list.map((s, i) => (!s.k || s.k === 'teil') && !s.leicht && <path key={`s${i}`} d={s.d} fill="none" stroke={INK} strokeWidth={8.5} strokeLinejoin="round" />)}
    {list.map((s, i) => {
      if (s.k === 'linie') return <path key={i} d={s.d} fill="none" stroke={s.c} strokeWidth={r1(s.w ?? 2)} strokeLinecap="round" strokeLinejoin="round" opacity={s.o} />;
      if (s.k === 'flach') return <path key={i} d={s.d} fill={s.c} opacity={s.o} />;
      if (s.k === 'schein') return <g key={i} opacity={s.o}><radialGradient id={`${id}g${i}`}><stop offset="0" stopColor={light(s.c, 0.4)} stopOpacity=".95" /><stop offset=".35" stopColor={s.c} stopOpacity=".5" /><stop offset="1" stopColor={s.c} stopOpacity="0" /></radialGradient><path d={s.d} fill={`url(#${id}g${i})`} /></g>;
      const depth = s.s ?? 7, w = simple ? 4.5 : s.w ?? 3, cid = `${id}c${i}`;
      if (!depth || depth < 2) return <path key={i} d={s.d} fill={s.c} stroke={INK} strokeWidth={w} strokeLinejoin="round" opacity={s.o} />;
      // two tones with one light from the upper left, warm rim light on the right
      return <g key={i} opacity={s.o}>
        <path d={s.d} fill={dark(s.c, 0.36)} stroke={INK} strokeWidth={w} strokeLinejoin="round" />
        <clipPath id={cid}><path d={s.d} /></clipPath>
        <g clipPath={`url(#${cid})`}>
          {!simple && depth > 3 && <><path d={s.d} fill={mix(s.c, '#ffb072', 0.62)} /><path d={s.d} fill={dark(s.c, 0.36)} transform={`translate(${-Math.min(3.4, 1 + depth * 0.2)} 1)`} /></>}
          <path d={s.d} fill={s.c} transform={`translate(${-depth} ${r1(-depth * 0.72)})`} />
          {s.tex && <path d={s.d} fill={`url(#${id}${s.tex})`} />}
        </g>
        <path d={s.d} fill="none" stroke={INK} strokeWidth={r1(w * 0.8)} strokeLinejoin="round" />
      </g>;
    })}
  </>;
}
export function Defs({ id }: { id: string }) {
  return <defs>
    <pattern id={`${id}kette`} width="11" height="9" patternUnits="userSpaceOnUse"><path d="M0 2.5C1.5 7 4 7 5.5 2.5C7 7 9.5 7 11 2.5M-5.5 7C-4 11.500 -1.500 11.500 0 7C1.500 11.500 4 11.500 5.500 7C7 11.500 9.500 11.500 11 7" fill="none" stroke="#120b1a" strokeOpacity=".62" strokeWidth="1.7" /></pattern>
    <pattern id={`${id}schuppen`} width="14" height="13" patternUnits="userSpaceOnUse"><path d="M0 0C1 6 6 8 7 8C8 8 13 6 14 0M-7 6.5C-6 12.500 -1 14.500 0 14.500C1 14.500 6 12.500 7 6.500C8 12.500 13 14.500 14 14.500" fill="none" stroke="#120b1a" strokeOpacity=".32" strokeWidth="1.7" /></pattern>
    <pattern id={`${id}fell`} width="19" height="17" patternUnits="userSpaceOnUse"><path d="M3 2C5 5 5 8 4 11M12 7C14 10 14 13 13 16M9 0C10 2 10 4 9 6" fill="none" stroke="#120b1a" strokeOpacity=".4" strokeWidth="1.9" strokeLinecap="round" /></pattern>
  </defs>;
}
const f = (n: number) => r1(n);
/** Box around everything solid. Glows and light rays may be cut. */
function bounds(b: Built, d: Design): [number, number, number, number] {
  let x0 = -150, x1 = 150, y0 = -320;
  for (const l of BODY) for (const s of b.stack[l]) if (s.k !== 'schein') { const n = s.d.match(/-?[\d.]+/g) ?? []; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, +n[i]); x1 = Math.max(x1, +n[i]); y0 = Math.min(y0, +n[i + 1]); } }
  const k = d.vergroessert ? 1.12 : 1, [l, r] = d.spiegeln ? [-x1, -x0] : [x0, x1], w = Math.max(l * -1, r) * 2 * k + 20, top = Math.round((y0 - (d.effekt === 'heilig' ? 60 : 0)) * k) - 12;
  // centred on the base, so that nothing jumps while you try things
  return [Math.round(-w / 2), top, Math.round(w), 90 * k - top];
}

/** Layered vector figure, drawn by code. `design` may be incomplete, gaps are filled. */
export const Figure = memo(function Figure({ design, view = 'ganz', size = '100%', pose, animate, simple, title, className, zoom = 1, fit }: FigureProps) {
  const id = `f${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const d = useMemo<Design>(() => { const x = complete(design); return { ...x, pose: view === 'portraet' || view === 'token' ? (pose ?? 'stand') : pose ?? x.pose, ...(view === 'token' || view === 'portraet' ? { bewusstlos: x.bewusstlos } : {}) }; }, [design, pose, view]);
  const b: Built = useMemo(() => buildFigure(d), [d]);
  const box0 = useMemo(() => (fit && view === 'ganz' ? bounds(b, d) : undefined), [b, d, fit, view]);
  if (view === 'oben' && !KREATUREN.includes(d.spezies)) return <TopView d={d} size={size} title={title} className={className} />;
  const [hx, hy] = b.headPos, s = b.headScale;
  const body = <g opacity={d.unsichtbar ? 0.5 : undefined}>{BODY.map((l) => b.stack[l].length > 0 && <g key={l} className={animate ? `figur-${l}` : undefined}><Shapes list={b.stack[l]} id={`${id}${l}`} simple={simple} /></g>)}</g>;
  // textures live once per figure, layers refer to them by their own prefix
  const defs = BODY.map((l) => b.stack[l].some((x) => x.tex) && <Defs key={l} id={`${id}${l}`} />);
  const flip = d.spiegeln ? 'scale(-1 1)' : undefined;

  if (view === 'ganz') return <svg viewBox={!box0 ? '-300 -800 600 890' : fit === 'eng' ? box0.join(' ') : `-300 ${box0[1]} 600 ${90 - box0[1]}`} width={size} role="img" aria-label={title ?? 'Figur'} className={`figur${animate ? ' lebt' : ''}${className ? ` ${className}` : ''}`}>
    {defs}
    <g transform={`${d.vergroessert ? 'translate(0 0) scale(1.12) ' : ''}${flip ?? ''}`}>
      <Shapes list={b.stack.sockel} id={`${id}so`} simple={simple} />
      <ellipse cx="8" cy="16" rx={b.lying ? 210 : 104} ry={b.lying ? 26 : 19} fill="#07040c" opacity=".5" />
      <g className={animate ? 'figur-fx' : undefined}><Shapes list={b.stack.fxHinten} id={`${id}fh`} simple /></g>
      {body}
      <g className={animate ? 'figur-fx' : undefined}><Shapes list={b.stack.fxVorn} id={`${id}fv`} simple /></g>
    </g>
  </svg>;

  const round = view === 'token' || view === 'oben', w = (round ? 235 : 262) * s / zoom, h = round ? w : (w * 4) / 3, cx = hx + 4 * s, cy = hy + (round ? 22 : 42) * s / (zoom > 1 ? zoom * 1.25 : 1);
  const back = d.effekt !== 'keiner' ? d.effektFarbe : mix(d.umhangFarbe, d.akzent, 0.35), box = [cx - w / 2, cy - h / 2], ring = w * 0.045;
  return <svg viewBox={`${f(box[0])} ${f(box[1])} ${f(w)} ${f(h)}`} width={size} role="img" aria-label={title ?? 'Porträt'} className={`figur${animate ? ' lebt' : ''}${className ? ` ${className}` : ''}`}>
    {defs}
    <defs>
      <radialGradient id={`${id}bg`} cx=".36" cy=".28" r=".95"><stop offset="0" stopColor={mix(back, '#ffe2b0', 0.32)} /><stop offset=".42" stopColor={mix(back, '#251a38', 0.5)} /><stop offset="1" stopColor="#0f0a18" /></radialGradient>
      <linearGradient id={`${id}ab`} x1="0" x2="0" y1="0" y2="1"><stop offset=".62" stopColor="#0d0716" stopOpacity="0" /><stop offset="1" stopColor="#0d0716" stopOpacity=".82" /></linearGradient>
      <linearGradient id={`${id}ri`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor={light(d.ring, 0.6)} /><stop offset=".5" stopColor={d.ring} /><stop offset="1" stopColor={dark(d.ring, 0.5)} /></linearGradient>
      {round && <clipPath id={`${id}ro`}><circle cx={f(cx)} cy={f(cy)} r={f(w / 2 - ring)} /></clipPath>}
    </defs>
    <g clipPath={round ? `url(#${id}ro)` : undefined}>
      <rect x={f(box[0])} y={f(box[1])} width={f(w)} height={f(h)} fill={`url(#${id}bg)`} />
      {[-34, -14, 9, 30].map((a, i) => <path key={a} d={`M${f(cx - w * 0.3)} ${f(box[1] - h * 0.1)}l${f(-w * 0.04)} ${f(h * 1.5)}h${f(w * (i % 2 ? 0.2 : 0.13))}z`} transform={`rotate(${a - 24} ${f(cx - w * 0.3)} ${f(box[1] - h * 0.1)})`} fill="#fff1d0" opacity=".06" />)}
      <g transform={d.spiegeln ? `translate(${f(cx * 2)} 0) scale(-1 1)` : undefined}><Shapes list={b.stack.fxHinten} id={`${id}fh`} simple />{body}<Shapes list={b.stack.fxVorn.filter((x) => x.k === 'flach' && d.effekt === 'glut')} id={`${id}fv`} simple /></g>
      <rect x={f(box[0])} y={f(box[1])} width={f(w)} height={f(h)} fill={`url(#${id}ab)`} />
    </g>
    {round && <><circle cx={f(cx)} cy={f(cy)} r={f(w / 2 - ring * 0.62)} fill="none" stroke="#0d0716" strokeWidth={f(ring * 1.24)} /><circle cx={f(cx)} cy={f(cy)} r={f(w / 2 - ring * 0.66)} fill="none" stroke={`url(#${id}ri)`} strokeWidth={f(ring * 0.8)} /></>}
  </svg>;
});

/** Simple view from above for maps in strict top-down style. Looks to the top. */
function TopView({ d, size, title, className }: { d: Design; size: number | string; title?: string; className?: string }) {
  const id = `f${useId().replace(/[^a-zA-Z0-9]/g, '')}`, c = d.umhang === 'keiner' ? d.stoff : d.umhangFarbe, w = { schmal: 58, sportlich: 66, kraeftig: 78, rund: 76, kurvig: 62 }[d.koerper] ?? 66;
  const hair = d.kopf === 'helm' || d.kopf === 'vollhelm' || d.kopf === 'hornhelm' ? d.metall : d.kopf === 'kapuze' ? c : d.kopf === 'hut' ? d.stoff : d.kopf === 'schlapphut' ? d.leder : d.frisur === 'glatze' ? d.haut : d.haar, shoulder = d.kleidung === 'platte' ? d.metall : d.kleidung === 'leder' ? d.leder : d.stoff;
  const L: Shape[] = [{ d: `M${-w} 0C${-w - 6} 40 ${-w * 0.7} 84 0 92C${w * 0.7} 84 ${w + 6} 40 ${w} 0Z`, c, s: 9 }];
  L.push({ d: `M${-w + 6} -6C${-w - 4} -34 ${-w + 6} -58 ${-w + 14} -66L${-w + 32} -60C${-w + 26} -40 ${-w + 30} -20 ${-w + 32} -4Z`, c: shoulder, s: 5 }, { d: `M${w - 6} -6C${w + 4} -34 ${w - 6} -58 ${w - 14} -66L${w - 32} -60C${w - 26} -40 ${w - 30} -20 ${w - 32} -4Z`, c: shoulder, s: 5 });
  if (d.rechts !== 'nichts') L.push({ d: `M${w - 24} -56L${w - 18} -56L${w - 15} -138L${w - 21} -152L${w - 27} -138Z`, c: d.rechts === 'stab' || d.rechts === 'speer' || d.rechts === 'bogen' ? '#7a5230' : d.metall, s: 3 });
  if (d.links === 'schild' || d.links === 'rundschild') L.push({ d: `M${-w - 10} -74C${-w + 10} -92 ${-w + 40} -88 ${-w + 50} -70L${-w + 44} -62C${-w + 30} -76 ${-w + 12} -78 ${-w - 4} -64Z`, c: d.akzent, s: 4 });
  L.push({ d: `M${-w} 4C${-w} -26 -30 -34 0 -34C30 -34 ${w} -26 ${w} 4C${w} 30 30 38 0 38C-30 38 ${-w} 30 ${-w} 4Z`, c: shoulder, s: 9 }, { d: 'M-8 -34C-6 -44 6 -44 8 -34Z', c: d.haut, s: 2 }, { d: 'M-30 -4C-30 -26 -16 -37 0 -37C16 -37 30 -26 30 -4C30 18 16 31 0 31C-16 31 -30 18 -30 -4Z', c: hair, s: 8 });
  if (d.hoerner !== 'keine' || d.kopf === 'hornhelm') L.push({ d: 'M-26 -12C-44 -18 -50 -34 -46 -48C-40 -36 -30 -30 -20 -28Z', c: d.hornFarbe, s: 3 }, { d: 'M26 -12C44 -18 50 -34 46 -48C40 -36 30 -30 20 -28Z', c: d.hornFarbe, s: 3 });
  return <svg viewBox="-160 -165 320 320" width={size} role="img" aria-label={title ?? 'Von oben'} className={`figur${className ? ` ${className}` : ''}`}><ellipse cx="6" cy="16" rx={w + 26} ry="84" fill="#07040c" opacity=".35" /><g transform={d.spiegeln ? 'scale(-1 1)' : undefined}><Shapes list={L} id={id} /></g></svg>;
}
