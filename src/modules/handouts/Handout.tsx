import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { useEntity } from '@/core/hooks';
import type { CharacterData, Entity, Id, MapData } from '@/core/types';
import Hood from '~icons/game-icons/cowled';
import Candle from '~icons/game-icons/candle-flame';
import { Book } from './Book';
import { decode, drawWord, encode, knows, type ScriptId, scriptName } from './cipher';
import { blots, paper, seedOf, tornMask } from './paper';
import { Seal } from './Seal';
import type { FontId, HandoutFull, HandoutStyle } from './types';
import './handouts.css';

/** Design size of every prop in px. `scale` zooms the whole thing. */
export const SIZES: Record<HandoutStyle, [number, number]> = { brief: [560, 740], pergament: [600, 760], vertrag: [600, 840], steckbrief: [520, 760], tagebuch: [520, 720], zeitung: [760, 980], karte: [760, 580], bild: [720, 560], geheim: [560, 740] };
export const BOOK_SIZE: [number, number] = [980, 660];
export const handoutSize = (d: Partial<HandoutFull>): [number, number] => (d.form === 'buch' ? BOOK_SIZE : d.form === 'sequenz' ? [720, 440] : SIZES[d.style ?? 'pergament'] ?? SIZES.pergament);
const COLOR: Record<HandoutStyle, string> = { brief: '#f1e4c6', pergament: '#e2c793', vertrag: '#ecdcb6', steckbrief: '#d9ba82', tagebuch: '#efe2c4', zeitung: '#e4dac2', karte: '#d8bd87', bild: '#e8d8b4', geheim: '#e9d8b2' };
const FONT: Record<FontId, string> = { hand: 'ho-hand', schoen: 'ho-schoen', druck: 'ho-druck', gotisch: 'ho-gotisch' };
export const defaultFont = (s: HandoutStyle): FontId => (s === 'brief' || s === 'tagebuch' || s === 'geheim' ? 'hand' : s === 'zeitung' || s === 'steckbrief' ? 'druck' : 'schoen');
/** [[Name|shown]] becomes plain text on a prop. */
export const plain = (t?: string) => (t ?? '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a);

/** Text in one of our alphabets. Screen readers get told what it is, not what it says. */
export function CipherText({ text, script, size = 30 }: { text: string; script: ScriptId; size?: number }) {
  return <span className="ho-schrift" role="img" aria-label={`Text in ${scriptName(script)}`}>{text.split('\n').map((line, i) => <span className="ho-zeile" key={i}>{line.split(/\s+/).filter(Boolean).map((w, j) => { const { width, parts } = drawWord(w, script); return <svg key={j} viewBox={`-7 -10 ${width} 122`} height={size} width={(width / 122) * size} aria-hidden>{parts.map((p, k) => <g key={k} transform={`translate(${p.x - 14} 0)`}>{p.sign ? <text x="18" y="88" fontSize="64" fill="currentColor">{p.sign}</text> : <><path d={p.d} />{p.dots.map(([x, y], n) => <circle key={n} cx={x} cy={y} r="5.5" />)}</>}</g>)}</svg>; })}</span>)}</span>;
}
/** Table letter -> sign, to hand out as a clue. */
export function CipherKey({ script, only }: { script: ScriptId; /** show only these letters */ only?: string }) {
  return <div className="ho-schluessel">{[...'abcdefghijklmnopqrstuvwxyzß'].filter((l) => !only || only.includes(l)).map((l) => <span key={l}><CipherText text={l} script={script} size={34} /><b>{l === 'ß' ? 'ß' : l.toUpperCase()}</b></span>)}</div>;
}

/** Text that can be edited right on the paper. */
export function PaperText({ value, onChange, className, placeholder, label, as: As = 'div', single, children }: { value?: string; onChange?: (v: string) => void; className?: string; placeholder?: string; label: string; as?: any; single?: boolean; /** shown instead of the text while not editing */ children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null), timer = useRef<any>(0), dirty = useRef(false), cb = useRef(onChange);
  cb.current = onChange;
  const flush = () => { clearTimeout(timer.current); if (dirty.current && ref.current) { dirty.current = false; cb.current?.(ref.current.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '')); } };
  useLayoutEffect(() => { const el = ref.current; if (el && onChange && !dirty.current && document.activeElement !== el && el.innerText !== (value ?? '')) el.textContent = value ?? ''; }, [value, !!onChange]);
  useEffect(() => flush, []);
  if (!onChange) return value?.trim() ? <As className={className}>{children ?? plain(value)}</As> : null;
  return <As ref={ref} className={`${className ?? ''} ho-schreibbar`} role="textbox" aria-label={label} aria-multiline={!single} tabIndex={0} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} data-platzhalter={placeholder}
    onInput={() => { dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(flush, 500); }} onBlur={flush} onKeyDown={(e: any) => { if (single && e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />;
}

/** Invisible ink: words turn brown where the flame has been. */
function FlameText({ text, className, all, script }: { text: string; className?: string; all?: boolean; /** drawn in one of our alphabets */ script?: ScriptId }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<[number, number]>([50, 88]), [hold, setHold] = useState(false);
  const heat = (px: number, py: number) => {
    const el = box.current!, r = el.getBoundingClientRect(), k = r.width / el.offsetWidth;
    setAt([Math.max(0, Math.min(100, ((px - r.left) / r.width) * 100)), Math.max(0, Math.min(100, ((py - r.top) / r.height) * 100))]);
    el.querySelectorAll<HTMLElement>('i[data-w]').forEach((w) => { const b = w.getBoundingClientRect(), dist = Math.hypot(b.left + b.width / 2 - px, b.top + b.height / 2 - (py - 34 * k)) / k; if (dist < 88) { const h = Math.min(1, Number(w.dataset.w) + (1 - dist / 100) * 0.34); w.dataset.w = String(h); w.style.setProperty('--h', h.toFixed(2)); } });
  };
  const key = (e: React.KeyboardEvent) => { const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (!d) return; e.preventDefault(); const r = box.current!.getBoundingClientRect(); heat(r.left + (at[0] / 100) * r.width + d[0], r.top + (at[1] / 100) * r.height + d[1]); };
  return <div ref={box} className={`ho-geheimtext ${all ? 'ganz' : ''}`} onPointerMove={(e) => { if (hold || e.buttons) heat(e.clientX, e.clientY); }} onPointerDown={(e) => { if (all) return; e.currentTarget.setPointerCapture(e.pointerId); setHold(true); heat(e.clientX, e.clientY); }} onPointerUp={() => setHold(false)} onPointerCancel={() => setHold(false)}>
    <div className={className} aria-label={all ? undefined : 'Das Blatt wirkt leer'}>{text.split('\n').map((l, i) => <span className="ho-zeile" key={i}>{l.split(/(\s+)/).map((w, j) => (w.trim() ? <i key={j} data-w="0" aria-hidden={!all}>{script ? <CipherText text={w} script={script} /> : w}</i> : w))}</span>)}</div>
    {!all && <button type="button" className={`ho-kerze ${hold ? 'an' : ''}`} style={{ left: `${at[0]}%`, top: `${at[1]}%` }} aria-label="Kerze, ziehen oder mit den Pfeiltasten bewegen" onKeyDown={key}><Candle aria-hidden /></button>}
  </div>;
}

function MapPiece({ d, w, h, seed }: { d: Partial<HandoutFull>; w: number; h: number; seed: number }) {
  const map = useEntity<'map'>(d.picture ? null : d.mapId), m = map?.data as MapData | undefined;
  const url = useAssetUrl(d.picture ?? m?.background?.assetId ?? map?.image);
  const c = d.crop ?? { x: 0, y: 0, w: m?.w ?? 1, h: m?.h ?? 1 };
  const W = m?.w ?? 1, H = m?.h ?? 1, box = { w: w - 24, h: h - 24 };
  const mask = tornMask(w, h, seed, d.damage ?? 30);
  return <div className="ho-karte" style={{ maskImage: mask, WebkitMaskImage: mask }}>
    {url ? <div className="ho-karte-bild" style={m ? { backgroundImage: `url("${url}")`, backgroundSize: `${(W / c.w) * box.w}px ${(H / c.h) * box.h}px`, backgroundPosition: `${-(c.x / c.w) * box.w}px ${-(c.y / c.h) * box.h}px` } : { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} /> : <Sketch />}
    <div className="ho-karte-ton" />
    {d.mark && <svg className="ho-kreuz" style={{ left: `${d.mark.x * 100}%`, top: `${d.mark.y * 100}%` }} viewBox="0 0 100 100" width="76" height="76" aria-label="Rotes Kreuz"><path d="M14 18C36 38 62 66 88 84M84 14C64 38 40 62 12 88" fill="none" stroke="#a1161a" strokeWidth="13" strokeLinecap="round" opacity=".88" /></svg>}
    <Rose />
  </div>;
}
/** A coast drawn by hand, as long as no map is chosen. */
const Sketch = () => <svg className="ho-karte-bild" viewBox="0 0 760 580" preserveAspectRatio="none" aria-hidden><g fill="none" stroke="#4d2f14" strokeWidth="3" strokeLinejoin="round"><path d="M-10 420C90 380 120 300 210 318S310 420 400 372 470 210 590 196 700 120 780 100" /><path d="M-10 436C96 396 126 318 212 334S312 438 408 388 482 226 596 212 704 138 780 118" opacity=".5" /><path d="M-10 452C104 412 130 336 214 350S316 456 416 404 494 242 602 228 708 156 780 136" opacity=".25" />{[[120, 190], [165, 170], [212, 196], [250, 162], [300, 188], [92, 226]].map(([x, y]) => <path key={x} d={`M${x} ${y}l24-44 24 44M${x + 24} ${y - 44}l5 22-8 8 6 12`} />)}{[[420, 120], [450, 138], [478, 116], [508, 140], [440, 164], [476, 168], [386, 146]].map(([x, y]) => <path key={x} d={`M${x} ${y}v14M${x - 11} ${y}q11-30 22 0z`} />)}<path d="M330 236l14-14 14 14v20h-28zM364 244l10-10 10 10v12h-20z" fill="#d8bd87" /><path d="M356 260C400 300 520 330 640 300" strokeDasharray="4 12" strokeLinecap="round" />{[[560, 420], [640, 470], [500, 490], [140, 500], [260, 520]].map(([x, y]) => <path key={x} d={`M${x} ${y}q10-9 20 0t20 0`} opacity=".55" />)}</g></svg>;
const Rose = () => <svg className="ho-rose" viewBox="0 0 100 100" width="92" height="92" aria-hidden><g fill="none" stroke="#3a210e" strokeWidth="2"><circle cx="50" cy="54" r="30" /><circle cx="50" cy="54" r="25" opacity=".6" /></g><path d="M50 18l8 28-8 8-8-8zM50 90l8-28-8-8-8 8zM14 54l28-8 8 8-8 8zM86 54l-28-8-8 8 8 8z" fill="#3a210e" /><path d="M50 18v36l8-8zM50 90V54l-8 8zM14 54h36l-8-8zM86 54H50l8 8z" fill="#d9c08c" /><text x="50" y="14" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3a210e">N</text></svg>;

function Stamp({ text, seed }: { text: string; seed: number }) {
  return <svg className="ho-stempel" viewBox="0 0 200 200" width="150" height="150" role="img" aria-label={`Stempel: ${text}`} style={{ rotate: `${(seed % 34) - 22}deg` }}><defs><filter id={`st${seed}`}><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="3" seed={seed} result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4.5 0 0 0 3.05" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter><path id={`sp${seed}`} d="M100 100m-68 0a68 68 0 1 1 136 0a68 68 0 1 1 -136 0" /></defs><g filter={`url(#st${seed})`} fill="none" stroke="#8c1a20" strokeWidth="5"><circle cx="100" cy="100" r="92" /><circle cx="100" cy="100" r="55" strokeWidth="3" /><text fill="#8c1a20" stroke="none" fontSize="23" fontWeight="700" letterSpacing="3"><textPath href={`#sp${seed}`} textLength="410" lengthAdjust="spacing">{text.toUpperCase()} ·</textPath></text><path d="M100 62l11 26 28 2-21 19 7 28-25-15-25 15 7-28-21-19 28-2z" fill="#8c1a20" stroke="none" /></g></svg>;
}

export interface HandoutProps {
  entity?: Pick<Entity<'handout'>, 'id' | 'name' | 'data' | 'image'>;
  data?: Partial<HandoutFull>;
  scale?: number;
  /** makes the texts editable right on the prop */
  onChange?: (patch: Partial<HandoutFull>) => void;
  /** character who looks at it: gets the translation if the language is known */
  reader?: Id | null;
  /** page of a book, for remote control */
  page?: number;
  onPage?: (page: number) => void;
  /** no animation, no controls (thumbnails): the sheet keeps its size, long texts shrink to fit */
  still?: boolean;
  /** with `still`: the sheet grows with its text (print) */
  full?: boolean;
}
/** A prop that looks real, drawn by code. */
export function Handout({ entity, data, scale = 1, onChange, reader, page, onPage, still, full }: HandoutProps) {
  const d = { style: 'pergament', text: '', ...(entity?.data ?? {}), ...(data ?? {}) } as HandoutFull;
  const style: HandoutStyle = COLOR[d.style] ? d.style : 'pergament', [w, h] = SIZES[style], seed = useMemo(() => seedOf(entity?.id ?? d.style) + 1, [entity?.id, d.style]);
  const age = d.age ?? 35, damage = d.damage ?? 20;
  const bg = useMemo(() => paper({ w, h, seed, age, damage: style === 'pergament' || style === 'geheim' ? Math.max(18, damage) : damage, color: COLOR[style], burnt: style === 'pergament', fibre: style === 'zeitung' ? 0.5 : 0.8 }), [w, h, seed, age, damage, style]);
  const char = useEntity<'character'>(reader), picture = useAssetUrl(d.picture ?? entity?.image);
  const first = d.steps?.find((s) => s.assetId), firstUrl = useAssetUrl(d.form === 'sequenz' ? first?.assetId : null);
  const font = FONT[(d.font as FontId) || defaultFont(style)] ?? FONT[defaultFont(style)];
  const set = (key: keyof HandoutFull) => (onChange ? (v: string) => onChange({ [key]: v }) : undefined);
  // a preview shows the whole sheet: writing that is too long gets smaller until it fits
  const inner = useRef<HTMLDivElement>(null), fixed = !!still && !full;
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || !fixed) return;
    const fit = () => { let k = 1; for (;;) { el.style.zoom = String(k); el.style.width = `${w / k}px`; el.style.minHeight = `${h / k}px`; if (k <= 0.4 || el.offsetHeight * k <= h + 2) break; k = Math.round((k - 0.05) * 100) / 100; } };
    fit(); let on = true; void document.fonts?.ready.then(() => { if (on) fit(); });
    return () => { on = false; };
  });
  const reads = !!d.language && (d.translated || knows((char?.data as CharacterData | undefined)?.languages, d.language));

  if (d.form === 'sequenz') return <div className="ho ho-sequenz" style={{ width: 720, zoom: scale } as CSSProperties}>{firstUrl && <img src={firstUrl} alt="" />}<b>{d.title || entity?.name}</b></div>;
  if (d.form === 'buch') return <div className="ho" style={{ width: BOOK_SIZE[0], zoom: scale } as CSSProperties}><Book title={d.title || entity?.name || ''} text={plain(d.text)} age={age} seed={seed} font={font} language={d.language || undefined} translated={reads} page={page} onPage={onPage} still={still} sigil={d.seal} /></div>;

  const text = (className = '', placeholder = 'Hier schreiben …') => d.language
    ? <div className={`ho-text ${className}`}><CipherText text={plain(d.text) || 'leer'} script={d.language as ScriptId} /></div>
    : <PaperText key={style} label="Text" value={d.text} onChange={set('text')} placeholder={placeholder} className={`ho-text ${font} ${d.initial && d.initial !== 'keine' ? `ho-initial-${d.initial}` : ''} ${className}`} />;
  const seal = d.seal ? <Seal sigil={d.seal} color={d.sealColor} seed={seed} /> : null;
  const title = (fallback: string, className = 'ho-titel') => <PaperText as="h2" single label="Überschrift" className={className} value={d.title ?? (onChange ? '' : undefined)} placeholder={fallback} onChange={set('title')} />;

  let body: ReactNode;
  if (style === 'brief') body = <><div className="ho-falten" aria-hidden />{title('Anrede oder Betreff', `ho-anrede ${font}`)}{text()}<div className="ho-fuss">{seal}</div></>;
  else if (style === 'vertrag') { const names = d.signatures ?? []; body = <><div className="ho-rahmen" aria-hidden />{title('Vertrag')}{text()}<div className="ho-unterschriften">{(onChange ? [...names, ''] : names).slice(0, 6).map((n, i) => <div key={i}><PaperText single label={`Unterschrift ${i + 1}`} className="ho-hand" value={n} placeholder="Unterschrift" onChange={onChange && ((v) => { const next = [...names]; next[i] = v; onChange({ signatures: next.filter((x) => x?.trim()) }); })} /></div>)}</div><div className="ho-fuss">{d.stamp ? <Stamp text={d.stamp} seed={seed} /> : <span />}{seal}</div></>; }
  else if (style === 'steckbrief') body = <><i className="ho-nagel" /><i className="ho-nagel zwei" /><h2 className="ho-gesucht">GESUCHT</h2><PaperText single label="Unterzeile" className="ho-unterzeile" value={d.subline ?? (onChange ? '' : undefined)} placeholder="lebend, wenn möglich" onChange={set('subline')} /><div className="ho-portrait">{picture ? <img src={picture} alt="" /> : <Hood aria-hidden />}</div>{title(entity?.name ?? 'Name', 'ho-name')}{text('ho-mitte', 'Was wird dieser Person vorgeworfen?')}<div className="ho-belohnung"><span>Belohnung</span><PaperText as="b" single label="Belohnung" value={d.reward ?? (onChange ? '' : undefined)} placeholder="100 Goldmünzen" onChange={set('reward')} /></div>{seal && <div className="ho-ecke">{seal}</div>}</>;
  else if (style === 'tagebuch') body = <><div className="ho-linien" aria-hidden /><div className="ho-loecher" aria-hidden /><div className="ho-kleckse" aria-hidden style={{ backgroundImage: blots(seed, damage + age / 2) }} />{title('Tag, Ort, Wetter', `ho-datum ${font}`)}{text('ho-liniert')}</>;
  else if (style === 'zeitung') body = <><header className="ho-kopfzeile"><PaperText as="h1" single label="Name der Zeitung" value={d.masthead ?? (onChange ? '' : 'Der Nachtrabe')} placeholder="Der Nachtrabe" onChange={set('masthead')} /><PaperText single label="Datum und Preis" className="ho-datumszeile" value={d.dateLine ?? (onChange ? '' : undefined)} placeholder="Markttag, 12. Nebelkuss · 2 Kupfer" onChange={set('dateLine')} /></header>{title('Schlagzeile', 'ho-schlagzeile')}<PaperText single label="Unterzeile" className="ho-vorspann" value={d.subline ?? (onChange ? '' : undefined)} placeholder="Ein Satz, der neugierig macht" onChange={set('subline')} /><div className="ho-spalten">{picture && <figure className="ho-stich"><img src={picture} alt="" /></figure>}{text('', 'Der Artikel fließt von selbst in drei Spalten …')}</div><PaperText label="Kleinanzeigen" className="ho-anzeigen" value={d.ads ?? (onChange ? '' : undefined)} placeholder="Kleinanzeigen: Ziege entlaufen, hört auf „Baron“." onChange={set('ads')} /></>;
  else if (style === 'karte') body = <><MapPiece d={d} w={w} h={h} seed={seed} />{(d.text || onChange) && <div className="ho-notiz">{text()}</div>}</>;
  else if (style === 'bild') body = <><div className="ho-gemaelde">{picture ? <img src={picture} alt={d.title ?? ''} /> : <Hood aria-hidden />}</div>{text('ho-mitte ho-unterschrift', 'Bildunterschrift')}</>;
  else if (style === 'geheim') body = <>{title('Harmlose Überschrift', `ho-anrede ${font}`)}{onChange ? text('ho-geheim-schreiben', 'Unsichtbare Tinte: hier schreiben …') : <FlameText text={plain(d.text)} script={(d.language as ScriptId) || undefined} all={d.revealed || still} className={`ho-text ${font}`} />}{seal && <div className="ho-fuss">{seal}</div>}</>;
  else body = <>{title('Überschrift')}{text()}{seal && <div className="ho-fuss">{seal}</div>}</>;

  return <article className={`ho ho-${style}${onChange ? ' ho-offen' : ''}${fixed ? ' ho-still' : ''}`} style={{ width: w, minHeight: h, height: fixed ? h : undefined, zoom: scale } as CSSProperties} aria-label={d.title || entity?.name}>
    <div className="ho-papier" aria-hidden style={{ backgroundImage: bg }} />
    <div className="ho-inhalt" ref={inner}>{body}</div>
    {reads && <aside className="ho-uebersetzung"><b>Übersetzung aus dem {scriptName(d.language)}</b><p>{plain(d.text)}</p></aside>}
  </article>;
}
export { decode, encode };
