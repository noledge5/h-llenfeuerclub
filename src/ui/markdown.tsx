import { useLiveQuery } from 'dexie-react-hooks';
import { lexer, type Token, type Tokens } from 'marked';
import { Fragment, type ReactNode, useRef, useState } from 'react';
import { createEntity, db } from '@/core/db';
import { peekEntity, useApp } from '@/core/store';
import type { Entity } from '@/core/types';

/** [[Name]] or [[Name|shown text]]: opens the entity, or offers to create it as a note. */
function WikiLink({ name, text }: { name: string; text?: string }) {
  const campaign = useApp((s) => s.campaignId);
  const hit = useLiveQuery(async () => { const all = await db.entities.where('name').equalsIgnoreCase(name).toArray(); return (all.find((e) => !e.deletedAt && e.campaignId === campaign) ?? all.find((e) => !e.deletedAt)) as Entity | undefined; }, [name, campaign]);
  return <button type="button" className={`verweis${hit ? '' : ' fehlt'}`} title={hit?.summary ?? 'Noch nicht angelegt: antippen, um eine Notiz anzulegen'} onClick={async () => peekEntity(hit ? hit.id : (await createEntity('note', { name, campaignId: campaign })).id)}>{text ?? name}</button>;
}
const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
function withLinks(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) { if (m.index > last) out.push(text.slice(last, m.index)); out.push(<WikiLink key={m.index} name={m[1].trim()} text={m[2]} />); last = m.index + m[0].length; }
  if (!out.length) return text;
  out.push(text.slice(last));
  return out;
}
const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const safe = (href: string) => (/^(https?:|mailto:|#)/i.test(href) ? href : undefined);
const kids = (t?: Token[]): ReactNode => t?.map((x, i) => <Fragment key={i}>{node(x)}</Fragment>);
/** Boxes as in Obsidian and GitHub: "> [!danger] Title" on the first line of a quotation. */
const CALLOUT = /^> ?\[!(\w+)\][ \t]*([^\n]*)(?:\n|$)/, BOX_NAMES: Record<string, string> = { danger: 'Gefahr', warning: 'Achtung', tip: 'Tipp', info: 'Gut zu wissen', example: 'Beispiel' };
/** Builds React elements from the token list: no innerHTML, raw HTML stays text. */
function node(t: Token): ReactNode {
  switch (t.type) {
    case 'space': return null;
    case 'heading': { const H = `h${Math.min(4, (t as Tokens.Heading).depth)}` as 'h1'; return <H>{kids(t.tokens)}</H>; }
    case 'paragraph': return <p>{kids(t.tokens)}</p>;
    case 'text': return (t as Tokens.Text).tokens ? kids((t as Tokens.Text).tokens) : withLinks(decode(t.text));
    case 'strong': return <strong>{kids(t.tokens)}</strong>;
    case 'em': return <em>{kids(t.tokens)}</em>;
    case 'del': return <s>{kids(t.tokens)}</s>;
    case 'codespan': return <code>{decode(t.text)}</code>;
    case 'code': return <pre className="rollt"><code>{t.text}</code></pre>;
    case 'br': return <br />;
    case 'hr': return <hr />;
    case 'blockquote': { const box = CALLOUT.exec(t.raw); if (!box) return <blockquote>{kids(t.tokens)}</blockquote>; const art = box[1].toLowerCase(), inner = kids(lexer(t.raw.slice(box[0].length).replace(/^> ?/gm, ''), { breaks: true })); return art === 'quote' ? <blockquote>{inner}</blockquote> : <aside className="kasten" data-art={art}><b>{box[2].trim() || BOX_NAMES[art] || 'Hinweis'}</b>{inner}</aside>; }
    case 'list': { const l = t as Tokens.List; const items = l.items.map((it, i) => <li key={i}>{it.task && <input type="checkbox" checked={!!it.checked} readOnly />} {kids(it.tokens)}</li>); return l.ordered ? <ol>{items}</ol> : <ul>{items}</ul>; }
    case 'table': { const b = t as Tokens.Table; return <div className="rollt"><table><thead><tr>{b.header.map((c, i) => <th key={i}>{kids(c.tokens)}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{kids(c.tokens)}</td>)}</tr>)}</tbody></table></div>; }
    case 'link': { const href = safe((t as Tokens.Link).href); return href ? <a href={href} target={href.startsWith('#') ? undefined : '_blank'} rel="noreferrer">{kids(t.tokens)}</a> : kids(t.tokens); }
    case 'escape': return t.text;
    default: return 'raw' in t ? withLinks(t.raw) : null;
  }
}
export function Markdown({ text, className }: { text?: string; className?: string }) {
  if (!text?.trim()) return null;
  return <div className={`text ${className ?? ''}`}>{kids(lexer(text, { breaks: true }))}</div>;
}

/** Text field with preview, and suggestions after typing [[ */
export function MarkdownEditor({ value, onChange, rows = 8, placeholder = 'Text. [[Name]] verknüpft mit einem Eintrag.', label = 'Text' }: { value?: string; onChange: (v: string) => void; rows?: number; placeholder?: string; label?: string }) {
  const [edit, setEdit] = useState(!value), [q, setQ] = useState<string | null>(null);
  const [draft, setDraft] = useState(value ?? '');
  const ref = useRef<HTMLTextAreaElement>(null), timer = useRef<any>(0), dirty = useRef(false);
  const campaign = useApp((s) => s.campaignId);
  if (!dirty.current && draft !== (value ?? '')) setDraft(value ?? '');
  const hits = useLiveQuery(async () => (q === null ? [] : (await db.entities.filter((e) => !e.deletedAt && (e.campaignId === campaign || e.campaignId === null) && e.name.toLowerCase().includes(q.toLowerCase())).limit(8).toArray()) as Entity[]), [q, campaign]);
  const flush = () => { clearTimeout(timer.current); if (dirty.current) { dirty.current = false; onChange(ref.current?.value ?? draft); } };
  const type = (v: string) => { dirty.current = true; setDraft(v); clearTimeout(timer.current); timer.current = setTimeout(flush, 400); const before = v.slice(0, ref.current?.selectionStart ?? v.length); setQ(before.match(/\[\[([^\]]*)$/)?.[1] ?? null); };
  const insert = (name: string) => { const el = ref.current!; const at = el.selectionStart, start = draft.slice(0, at).lastIndexOf('[['); const v = `${draft.slice(0, start)}[[${name}]]${draft.slice(at)}`; type(v); setQ(null); requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = start + name.length + 4; }); };
  return <div className="stapel" style={{ '--s': '6px' } as any}>
    <div className="segment" style={{ alignSelf: 'flex-start' }}><button type="button" aria-pressed={!edit} onClick={() => { flush(); setEdit(false); }}>Lesen</button><button type="button" aria-pressed={edit} onClick={() => setEdit(true)}>Schreiben</button></div>
    {edit ? <div style={{ position: 'relative' }}><textarea ref={ref} className="eingabe" aria-label={label} rows={rows} placeholder={placeholder} value={draft} onChange={(e) => type(e.target.value)} onBlur={() => { flush(); setTimeout(() => setQ(null), 200); }} />
      {q !== null && !!hits?.length && <div className="tafel" style={{ position: 'absolute', zIndex: 20, left: 8, right: 8, top: '100%', padding: 6 }}>{hits.map((h) => <button type="button" key={h.id} className="eintrag" style={{ minHeight: 38 }} onPointerDown={(e) => { e.preventDefault(); insert(h.name); }}>{h.name}</button>)}</div>}</div>
      : value ? <Markdown text={draft} /> : <p className="leise">Noch kein Text.</p>}
  </div>;
}
