import { type ComponentType, type CSSProperties, lazy, memo, type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { conditionName } from '@/core/rules';
import type { StageView } from '@/core/stage';
import type { Id } from '@/core/types';
import type { PublicCombat, PublicRoll } from '@/core/visibility';
import type { Move } from '@/modules/raetsel/moves';
import './spieler.css';

/** Parts of other modules, loaded when they exist. The stage works without them. */
const optional = (files: Record<string, () => Promise<any>>, name: string): ComponentType<any> | null => { const f = Object.values(files)[0]; return f ? lazy(async () => ({ default: (await f())[name] })) : null; };
/** Fight shown once more. Only where the database is: beamer window and preview. */
export const Filmbuehne = optional(import.meta.glob('../kampf/Leinwand.tsx'), 'Filmbuehne');
export const MapView = optional(import.meta.glob('../spieltisch/MapView.tsx'), 'MapView');
export const Handout = optional(import.meta.glob('../handouts/Handout.tsx'), 'Handout');
export const PuzzleBoard = optional(import.meta.glob('../raetsel/Play.tsx'), 'PuzzleBoard');
export const GameBoard = optional(import.meta.glob('../raetsel/kneipe/Brett.tsx'), 'GameBoard');
export const Theke = optional(import.meta.glob('../handel/Regal.tsx'), 'Theke');
export const Weltschau = optional(import.meta.glob('../welt/wandel/Weltschau.tsx'), 'Weltschau');
const Panorama = optional(import.meta.glob('../festungen/Burg.tsx'), 'Panorama'), Seestueck = optional(import.meta.glob('../schiffe/Bild.tsx'), 'Seestueck');
const Portrait = optional(import.meta.glob('../personen/Portrait.tsx'), 'Portrait');
const HANDOUT_SIZE: Record<string, [number, number]> = { brief: [560, 740], vertrag: [600, 840], steckbrief: [520, 760], tagebuch: [520, 720], zeitung: [760, 980], buch: [980, 660] };

const TINT: Record<string, [string, string]> = { glut: ['#ff8a3c', '#4a1d1a'], frost: ['#9fdcff', '#1d3350'], wald: ['#b7e07a', '#1a3a26'], wueste: ['#ffc56b', '#55331a'], meer: ['#7fe0d2', '#143a4a'], schatten: ['#c39bff', '#2f1b4d'] };
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Embers that rise and drift. Only the big screen moves, the miniature shows one frame. */
const Glut = memo(function Glut({ color, moving }: { color: string; moving: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    const all = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() ** 2, s: Math.random() * 7 }));
    let run = 0, last = 0;
    const draw = (t: number) => {
      const w = c.clientWidth, h = c.clientHeight, dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.fillStyle = color;
      for (const p of all) {
        p.y -= dt * 0.045 * p.z; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        const x = (p.x + Math.sin(t / 2600 + p.s) * 0.018 * p.z) * w, y = p.y * h, r = (h / 520) * p.z * (1.1 + Math.sin(t / 340 + p.s * 9) * 0.35), a = Math.min(1, (1 - p.y) * 1.2 + 0.1) * Math.min(1, p.y * 3 + 0.1);
        g.globalAlpha = a * 0.16; g.beginPath(); g.arc(x, y, r * 4.5, 0, 7); g.fill();
        g.globalAlpha = a * 0.95; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      if (moving && !still()) run = requestAnimationFrame(draw);
    };
    run = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(run);
  }, [color, moving]);
  return <canvas ref={ref} className="rd-glut" aria-hidden />;
});
function Himmel({ view, image, moving }: { view: StageView; image?: Id | null; moving: boolean }) {
  const url = useAssetUrl(image), [light, dark] = TINT[view.campaign.scenery ?? 'glut'] ?? TINT.glut;
  return <div className="rd-himmel" style={{ '--licht': light, '--dunkel': dark } as CSSProperties} aria-hidden>
    {url ? <img src={url} alt="" /> : <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMax slice">
      <path className="fern" d="M0 62l12-9 9 5 14-17 11 12 8-5 13 9 12-19 15 17 9-6 12 10 14-15 12 12 9-6 10 7v43H0z" />
      <path className="nah" d="M0 74l16-9 13 6 12-7 15 9 18-6 14 8 17-9 15 7 12-6 14 7 14-5v21H0z" />
    </svg>}
    <i className="rd-schein" /><Glut color={light} moving={moving} />
  </div>;
}

// ------------------------------------------------------------------ layers
/** A camera (x, y = point in the middle, 0 to 1) moves the picture from where it stood first. Without one it breathes. */
function Bild({ id, camera, film }: { id?: Id | null; camera?: StageView['camera']; film?: StageView['film'] }) {
  const url = useAssetUrl(id), first = useRef(camera), [da, setDa] = useState(false), c = da ? camera : first.current ?? camera;
  // the end of a move can arrive before the picture has loaded: show the start once, then go
  const los = () => requestAnimationFrame(() => requestAnimationFrame(() => setDa(true)));
  if (film) return url ? <img className={`rd-film ${film.fahrt}`} src={url} alt="" /> : null;
  return url ? <><img className="rd-unscharf" src={url} alt="" aria-hidden /><img className={camera ? 'rd-fahrt' : 'rd-kenburns'} src={url} alt="" onLoad={los} style={c ? { transform: `scale(${c.zoom}) translate(${(0.5 - c.x) * 100}%, ${(0.5 - c.y) * 100}%)` } : undefined} /></> : null;
}
function Gesicht({ view }: { view: StageView }) {
  const url = useAssetUrl(view.image);
  if (url) return <img src={url} alt="" />;
  return view.person && Portrait ? <Suspense fallback={null}><Portrait entity={view.person} size="100%" tall /></Suspense> : null;
}
/** Real prop of the handout module, scaled into the frame; without it a plain sheet of parchment. */
export function Blatt({ data: h, title, image }: { data: NonNullable<StageView['handout']>; title?: string; image?: Id | null }) {
  const box = useRef<HTMLDivElement>(null), [scale, setScale] = useState(0);
  const [w, tall] = HANDOUT_SIZE[h.form === 'buch' ? 'buch' : h.style] ?? [600, 760], picture = useAssetUrl(image);
  useEffect(() => { const el = box.current!, fit = () => setScale(Math.min(el.clientWidth / w, el.clientHeight / tall) * 0.94), ro = new ResizeObserver(fit); fit(); ro.observe(el); return () => ro.disconnect(); }, [w, tall]);
  return <div className="rd-blatt" ref={box}>{!scale ? null : Handout ? <Suspense fallback={null}><Handout entity={{ id: 'buehne', name: title ?? '', image, data: h }} scale={scale} /></Suspense>
      : <article className="rd-pergament">{title && <h2>{title}</h2>}{picture && <img src={picture} alt="" />}<p>{h.text}</p></article>}</div>;
}
function Ebene({ view, karte, moving, onMove }: { view: StageView; karte?: ReactNode; moving: boolean; onMove?: (m: Move) => void }) {
  switch (view.mode) {
    case 'schwarz': return null;
    case 'karte': return karte ? <div className="rd-karte">{karte}{view.title && <h2 className="rd-ort">{view.title}</h2>}</div> : <><Himmel view={view} moving={moving} /><div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div></>;
    case 'bild': return <><Himmel view={view} moving={moving} /><Bild id={view.image} camera={view.camera} film={view.film} />{(view.title || view.text) && <div className={`rd-unterschrift${view.film ? ' film' : ''}`}>{view.title && <h2>{view.title}</h2>}{view.text && <p>{view.text}</p>}</div>}</>;
    case 'handout': return <><Himmel view={view} moving={moving} />{view.handout && <Blatt data={view.handout} title={view.title} image={view.image} />}</>;
    case 'dialog': return <><Himmel view={view} moving={moving} /><div className={`rd-dialog${view.text ? '' : ' stumm'}`}><div className="rd-gesicht"><Gesicht view={view} /></div><div className="rd-rede"><h1>{view.title}</h1>{view.role && <b>{view.role}</b>}{view.text && <p>{view.text}</p>}</div></div></>;
    case 'raetsel': { const p = view.puzzle; return <><Himmel view={view} moving={moving} />{p && PuzzleBoard ? <div className="rd-raetsel"><header><h1>{p.name}</h1>{p.intro && !p.solved && <p>{p.intro}</p>}</header><Suspense fallback={null}><PuzzleBoard key={p.id} puzzle={p} move={onMove} /></Suspense></div> : <div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div>}</>; }
    case 'spiel': return <><Himmel view={view} moving={moving} />{view.game && GameBoard ? <div className="rd-spiel"><Suspense fallback={null}><GameBoard key={view.game.id} view={view.game} /></Suspense></div> : <div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div>}</>;
    case 'welt': return <><Himmel view={view} moving={moving} />{view.world && Weltschau ? <Suspense fallback={null}><Weltschau world={view.world} moving={moving} /></Suspense> : <div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div>}</>;
    case 'laden': return <><Himmel view={view} moving={moving} />{view.shop && Theke ? <Suspense fallback={null}><Theke shop={view.shop} /></Suspense> : <div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div>}</>;
    case 'replay': return karte ? <>{karte}</> : <><Himmel view={view} moving={moving} /><div className="rd-mitte lang"><h1>{view.title}</h1><p>Gleich zu sehen auf dem großen Bildschirm.</p></div></>;
    case 'schiff': return view.ship && Seestueck ? <Suspense fallback={null}><Seestueck view={view.ship} night={!!view.night} weather={view.campaign.weather} text={view.text} /></Suspense> : <><Himmel view={view} moving={moving} /><div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div></>;
    case 'festung': return view.stronghold && Panorama ? <Suspense fallback={null}><Panorama view={view.stronghold} night={!!view.night} weather={view.campaign.weather} text={view.text} /></Suspense> : <><Himmel view={view} moving={moving} /><div className="rd-mitte"><h1>{view.title ?? view.campaign.name}</h1></div></>;
    case 'pause': return <><Himmel view={view} image={view.campaign.image} moving={moving} /><div className="rd-mitte"><span className="rd-linie" /><h1>{view.title ?? 'Gleich geht es weiter'}</h1>{view.text && <p>{view.text}</p>}<span className="rd-linie" /></div></>;
    default: return <><Himmel view={view} image={view.image} moving={moving} /><div className={`rd-mitte${(view.text?.length ?? 0) > 90 ? ' lang' : ''}`}><span className="rd-linie" /><h1>{view.title}</h1>{view.text && <p>{view.text}</p>}<span className="rd-linie" /></div></>;
  }
}
export function Reihenfolge({ combat }: { combat: PublicCombat }) {
  // eight at most, starting with the one who acts, so that the bar never overflows. The last card counts the others
  const live = combat.order.filter((c) => c.state !== 'besiegt'), at = Math.max(0, live.findIndex((c) => c.active)), max = 8;
  const list = live.length <= max ? live : Array.from({ length: max }, (_, i) => live[(at + i) % live.length]), more = live.length - list.length;
  // the letters are as big as the row allows: full names are read from the last bench, cut ones are not
  const line = (c: (typeof list)[number]) => (c.conditions.length ? c.conditions.slice(0, 2).map(conditionName).join(', ') : c.hero ? `${c.hp} von ${c.maxHp} TP` : c.state), wide = list.reduce((s, c) => s + Math.max(Math.min(c.name.length, 18) * (c.active ? 1.2 : 1), line(c).length * .8), 0);
  const size = Math.max(1.15, Math.min(2.2, (91 - (list.length + 1) * 3.4) / (.56 * wide)));
  return <ol className="rd-reihe" aria-label="Reihenfolge im Kampf" style={{ '--g': `${size.toFixed(2)}cqw` } as React.CSSProperties}><li className="ist-runde"><small>Runde</small><b>{combat.round}</b></li>
    {list.map((c) => <li key={c.id} className={`ist-${c.side}${c.active ? ' ist-dran' : ''}`} aria-current={c.active || undefined}><b>{c.name}</b><small>{line(c)}</small>{c.hero && <i style={{ width: `${Math.max(0, Math.min(1, (c.hp ?? 0) / (c.maxHp || 1))) * 100}%` }} />}</li>)}
    {more > 0 && <li className="ist-mehr"><small>danach</small><b>+{more}</b></li>}
  </ol>;
}
const w = (expr: string) => expr.replace(/d(?=\d|%)/g, 'W');
export function Wurf({ roll }: { roll: PublicRoll }) {
  const [on, setOn] = useState(true);
  useEffect(() => { const left = roll.at + 7000 - Date.now(); setOn(left > 0); const t = setTimeout(() => setOn(false), Math.max(0, left)); return () => clearTimeout(t); }, [roll.id, roll.at]);
  if (!on) return null;
  return <div key={roll.id} className={`rd-wurf ${roll.crit ?? ''}`} role="status"><b>{roll.total}</b><div><strong>{roll.crit === 'treffer' ? 'Natürliche 20!' : roll.crit === 'patzer' ? 'Natürliche 1' : roll.label ?? w(roll.expr)}</strong><span>{[roll.by, roll.crit ? roll.label : undefined].filter(Boolean).join(', ') || w(roll.expr)}</span></div>
    <span className="rd-augen">{roll.dice.slice(0, 8).map((d, i) => <i key={i} className={d.dropped ? 'weg' : ''}>{d.value}</i>)}</span></div>;
}

/** Everything the group sees, in any size: all measures follow the frame. Draws only what is in `view`. */
export function Buehne({ view, karte, moving = true, onMove }: { view: StageView; /** the map, drawn by the caller */ karte?: ReactNode; moving?: boolean; /** somebody touches the puzzle; without it the puzzle is only to look at */ onMove?: (m: Move) => void }) {
  const key = useMemo(() => JSON.stringify([view.mode, view.mapId, view.image, view.title, view.text, view.handout, view.role, view.person?.id, view.puzzle?.id, view.game?.id, view.world?.id, view.shop?.id, view.stronghold?.id, view.ship?.id, view.replay?.id, view.campaign, view.film]), [view]);
  const [old, setOld] = useState<{ key: string; view: StageView } | null>(null), last = useRef({ key, view });
  useEffect(() => { if (last.current.key === key) { last.current.view = view; return; } const before = last.current; last.current = { key, view }; setOld(before); const t = setTimeout(() => setOld(null), view.film ? 2600 : 1100); return () => clearTimeout(t); }, [key]);
  return <div className={`rd-buehne${view.film ? ' ist-film' : ''}`} data-art={view.mode}>
    {old && old.key !== key && old.view.mode !== 'karte' && old.view.mode !== 'raetsel' && old.view.mode !== 'spiel' && old.view.mode !== 'laden' && <div key={`alt${old.key}`} className="rd-ebene geht"><Ebene view={old.view} moving={false} /></div>}
    <div key={key} className="rd-ebene kommt"><Ebene view={view} karte={karte} moving={moving} onMove={onMove} /></div>
    {view.combat && <Reihenfolge combat={view.combat} />}
    {view.roll && <Wurf roll={view.roll} />}
  </div>;
}
