import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '@/core/sound';
import Prev from '~icons/lucide/chevron-left';
import Next from '~icons/lucide/chevron-right';
import { CipherText } from './Handout';
import { type ScriptId } from './cipher';
import { paper } from './paper';
import { splitPages } from './pages';
import { Seal } from './Seal';

/** Old book with two pages side by side. Sheets turn in 3D. `page` counts double pages: 0 = cover. */
export function Book({ title, text, age, seed, font, language, translated, page, onPage, still, sigil }: { title: string; text: string; age: number; seed: number; font: string; language?: ScriptId; translated?: boolean; page?: number; onPage?: (p: number) => void; still?: boolean; sigil?: string }) {
  const pages = useMemo(() => splitPages(text, language ? { chars: 22, lines: 13 } : undefined), [text, language]);
  const last = Math.ceil(pages.length / 2);
  const [own, setOwn] = useState(0), [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const at = Math.min(page ?? own, last), shown = useRef(at), touch = useRef(0);
  // a new page number (own click or remote) starts the turning sheet
  useEffect(() => {
    if (shown.current === at) return;
    const from = shown.current; shown.current = at;
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setTurn({ from, to: at });
    const t = setTimeout(() => setTurn(null), 760);
    return () => { clearTimeout(t); setTurn(null); };
  }, [at, still]);
  const go = (n: number) => { const p = Math.max(0, Math.min(last, n)); if (p === at) return; sound.sfx('seite'); if (page === undefined) setOwn(p); onPage?.(p); };
  const bg = useMemo(() => paper({ w: 470, h: 620, seed, age, damage: 6, color: '#efe1bf', fibre: 0.6 }), [seed, age]);
  const leaf = (i: number): ReactNode => { const p = pages[i]; if (p === undefined) return <div className="ho-seite leer-seite" style={{ backgroundImage: bg }} />; return <div className="ho-seite" style={{ backgroundImage: bg }}><div className={`ho-seitentext ${language ? '' : font} ${i === 0 && !language ? 'ho-initial-verziert' : ''}`}>{language && !translated ? <CipherText text={p} script={language} size={27} /> : p}</div><span className="ho-seitenzahl">{i + 1}</span></div>; };
  const cover = <div className="ho-deckel"><div className="ho-deckel-rahmen"><h2>{title}</h2>{sigil && <Seal sigil={sigil} size={92} color="gold" />}</div></div>;
  // double page n shows the pages 2n-2 and 2n-1
  const left = (n: number) => (n <= 0 ? null : leaf(2 * n - 2)), right = (n: number) => (n <= 0 ? cover : 2 * n - 1 < pages.length ? leaf(2 * n - 1) : <div className="ho-seite leer-seite" style={{ backgroundImage: bg }} />);
  const fwd = turn && turn.to > turn.from;
  const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(at + 1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); } };
  if (still) return <div className="ho-buch still"><div className="ho-hinten" />{cover}</div>;
  return <div className={`ho-buch ${at === 0 && !turn ? 'zu' : ''}`} tabIndex={0} role="group" aria-label={`Buch: ${title}, ${at === 0 ? 'Einband' : `Seite ${2 * at - 1} von ${pages.length}`}`} onKeyDown={key} onPointerDown={(e) => { touch.current = e.clientX; }} onPointerUp={(e) => { const dx = e.clientX - touch.current; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1)); }}>
    {(at > 0 || turn) && <div className="ho-hinten" />}
    <div className="ho-halb links">{turn ? (fwd ? left(turn.from) : left(turn.to)) : left(at)}</div>
    <div className="ho-halb rechts-seite">{turn ? (fwd ? right(turn.to) : right(turn.from)) : right(at)}</div>
    {turn && <div className={`ho-blatt ${fwd ? 'vor' : 'zurueck'}`} key={`${turn.from}-${turn.to}`}><div className="ho-vorn">{fwd ? right(turn.from) : right(turn.to)}</div><div className="ho-rueck">{fwd ? left(turn.to) : left(turn.from)}</div></div>}
    <button type="button" className="ho-blaettern zurueck" aria-label="Zurückblättern" disabled={at === 0} onClick={() => go(at - 1)}><Prev aria-hidden /></button>
    <button type="button" className="ho-blaettern vor" aria-label="Weiterblättern" disabled={at >= last} onClick={() => go(at + 1)}><Next aria-hidden /></button>
  </div>;
}
