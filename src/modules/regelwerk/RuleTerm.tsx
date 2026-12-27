import { lexer, type Token, type Tokens } from 'marked';
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Id } from '@/core/types';
import { hrefOf, useBook } from './book';
import './term.css';

/**
 * A rule word with a small card: hover, focus or tap. `term` is a slug ('liegend'), an id ('regel-liegend') or a name ('Halbe Deckung').
 * Unknown words stay plain text, so it is safe to use everywhere.
 */
export function RuleTerm({ term, children }: { term: string; children?: ReactNode }) {
  const book = useBook();
  const e = book?.find(term);
  const [open, setOpen] = useState(false);
  const word = useRef<HTMLButtonElement>(null), card = useRef<HTMLSpanElement>(null), timer = useRef<any>(0), since = useRef(0);
  const show = (wait = 0) => { clearTimeout(timer.current); timer.current = setTimeout(() => { if (!since.current) since.current = Date.now(); setOpen(true); }, wait); };
  const hide = (wait = 0) => { clearTimeout(timer.current); timer.current = setTimeout(() => { since.current = 0; setOpen(false); }, wait); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const c = card.current, w = word.current;
    if (!open || !c || !w) return;
    // the top layer: never clipped by a panel, never below a dialog
    try { c.showPopover?.(); } catch { /* already open */ }
    const place = () => {
      const a = w.getClientRects()[0] ?? w.getBoundingClientRect(), b = c.getBoundingClientRect(), gap = 7;
      const below = a.bottom + gap + b.height < innerHeight - 8;
      c.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, a.left + a.width / 2 - b.width / 2))}px`;
      c.style.top = `${below ? a.bottom + gap : Math.max(8, a.top - gap - b.height)}px`;
    };
    place();
    const away = (ev: PointerEvent) => { if (!c.contains(ev.target as Node) && !w.contains(ev.target as Node)) hide(); };
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); hide(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', key, true); addEventListener('scroll', place, true); addEventListener('resize', place);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key, true); removeEventListener('scroll', place, true); removeEventListener('resize', place); };
  }, [open]);
  if (!e) return <>{children ?? term}</>;
  const text = e.kind === 'rule' ? (e.data as any).short || e.summary : e.summary || (e.data as any).text;
  const changed = book?.changes.get(e.id)?.[0];
  return <span className="regel-hof" onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) hide(); }}>
    <button ref={word} type="button" className="regel-wort" aria-expanded={open}
      onPointerEnter={(ev) => { if (ev.pointerType === 'mouse') show(140); }} onPointerLeave={(ev) => { if (ev.pointerType === 'mouse') hide(180); }}
      onFocus={(ev) => { if (ev.currentTarget.matches(':focus-visible')) show(); }}
      onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); if (open && Date.now() - since.current > 350) hide(); else show(); }}>{children ?? e.name}</button>
    {open && <span ref={card} popover="manual" className="regel-karte" role="note" onPointerEnter={() => show()} onPointerLeave={(ev) => { if (ev.pointerType === 'mouse') hide(180); }}>
      <b>{e.name}</b><span>{text}</span>
      {changed && <span className="regel-karte-haus">Hausregel: {changed.data.short || changed.name}</span>}
      <a href={hrefOf(e.id)} onClick={() => hide()}>Nachschlagen</a>
    </span>}
  </span>;
}

function useWords(skip?: Id, all?: boolean) {
  const book = useBook();
  const seen = new Set<string>(skip ? [skip] : []);
  return (text: string): ReactNode => {
    if (!book || !text) return text;
    const parts = book.match(text);
    if (parts.length === 1 && !parts[0].id) return text;
    return parts.map((p, i) => {
      if (!p.id || seen.has(p.id)) return <Fragment key={i}>{p.text}</Fragment>;
      if (!all) seen.add(p.id);
      return <RuleTerm key={i} term={p.id}>{p.text}</RuleTerm>;
    });
  };
}

/** Finds the rule words in any plain text and explains them. Each word is linked once per text, `all` links every place. */
export function RuleText({ text, all, skip }: { text?: string; all?: boolean; /** id of a rule that is not linked, e.g. the one on the page */ skip?: Id }) {
  const words = useWords(skip, all);
  return text ? <>{words(text)}</> : null;
}

const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** The same for Markdown (paragraphs, lists, tables, bold). */
export function RuleProse({ text, skip, className }: { text?: string; skip?: Id; className?: string }) {
  const words = useWords(skip);
  if (!text?.trim()) return null;
  const kids = (t?: Token[]): ReactNode => t?.map((x, i) => <Fragment key={i}>{node(x)}</Fragment>);
  const node = (t: Token): ReactNode => {
    switch (t.type) {
      case 'space': return null;
      case 'heading': return <h4>{kids(t.tokens)}</h4>;
      case 'paragraph': return <p>{kids(t.tokens)}</p>;
      case 'strong': return <strong>{kids(t.tokens)}</strong>;
      case 'em': return <em>{kids(t.tokens)}</em>;
      case 'br': return <br />;
      case 'blockquote': return <blockquote>{kids(t.tokens)}</blockquote>;
      case 'list': { const l = t as Tokens.List, items = l.items.map((it, i) => <li key={i}>{kids(it.tokens)}</li>); return l.ordered ? <ol>{items}</ol> : <ul>{items}</ul>; }
      case 'table': { const b = t as Tokens.Table; return <div className="rollt"><table><thead><tr>{b.header.map((c, i) => <th key={i}>{kids(c.tokens)}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{kids(c.tokens)}</td>)}</tr>)}</tbody></table></div>; }
      case 'text': return (t as Tokens.Text).tokens ? kids((t as Tokens.Text).tokens) : words(decode(t.text));
      default: return 'raw' in t ? words(t.raw) : null;
    }
  };
  return <div className={`text ${className ?? ''}`}>{kids(lexer(text, { breaks: true }))}</div>;
}
