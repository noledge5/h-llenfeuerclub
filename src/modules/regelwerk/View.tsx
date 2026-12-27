import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createEntity } from '@/core/db';
import { useSetting, useCampaignId } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { Button, EmptyState, LinkButton, Segmented } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import ClearIcon from '~icons/lucide/x';
import Print from '~icons/lucide/printer';
import SearchIcon from '~icons/lucide/search';
import Stamp from '~icons/lucide/stamp';
import Star from '~icons/lucide/star';
import { Article } from './Article';
import { type Book, hrefOf, useBook, useEdition } from './book';
import { ConditionEditor } from './Conditions';
import { Frontispiece } from './Frontispiece';
import { HouseRules } from './House';
import { BookIcon, CHAPTER_ICONS } from './icons';
import { createSearch, type Hit, highlight } from './search';
import { Sheet } from './Sheets';
import { CHAPTERS, type Rule } from './types';
import './regelwerk.css';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
export const RECENT = 'regelwerk:zuletzt';

export default function View({ id, query }: ModuleViewProps) {
  const book = useBook(), { edition, campaign, set } = useEdition();
  const [q, setQ] = useState(query.get('q') ?? ''), dq = useDeferredValue(q);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null), page = useRef<HTMLElement>(null);
  const [recent, setRecent] = useSetting<string[]>(RECENT, []);
  const search = useMemo(() => (book ? createSearch(book.rules) : null), [book]);
  const hits = useMemo<Hit[]>(() => search?.find(dq) ?? [], [search, dq]);
  const typing = !!q.trim();
  const special = id === 'hausregeln' || id?.startsWith('blatt-');
  const chosen = id && !special ? book?.byId.get(id) : undefined;
  // while typing the best hit is open at once
  const live = typing && hits.length ? hits[Math.min(at, hits.length - 1)].rule : undefined;
  const shown = live ?? chosen;

  useEffect(() => { const f = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); input.current?.focus(); input.current?.select(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  useEffect(() => { if (matchMedia('(min-width: 901px) and (pointer: fine)').matches && !id) input.current?.focus(); }, []);
  useEffect(() => { page.current?.scrollTo({ top: 0 }); if (id && matchMedia('(max-width: 900px)').matches) scrollTo({ top: 0 }); }, [shown?.id, id]);
  // remember what was read, not what flew by while typing
  useEffect(() => { if (!shown || shown.kind !== 'rule') return; const t = setTimeout(() => { if (recent[0] !== shown.id) setRecent([shown.id, ...recent.filter((x) => x !== shown.id)].slice(0, 12)); }, typing ? 1800 : 300); return () => clearTimeout(t); }, [shown?.id, typing]);

  if (id?.startsWith('blatt-')) return <Sheet which={id === 'blatt-kampf' ? 'kampf' : 'zustaende'} edition={edition} />;
  const open = (r: { id: string }) => { setQ(''); setAt(0); navigate(`m/regelwerk/${encodeURIComponent(r.id)}`); };
  const phoneDetail = !typing && (!!chosen || id === 'hausregeln');

  return <div className={`rw${phoneDetail ? ' rw-lesen' : ''}`}>
    <div className="rw-kopf">
      <div className="rw-suche">
        <SearchIcon aria-hidden />
        <input ref={input} type="search" role="combobox" aria-expanded={typing} aria-controls="rw-treffer" aria-label="Regeln durchsuchen" placeholder="Regel suchen: Flanke, Greifen, ohnmächtig …" autoComplete="off" spellCheck={false} value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)); } if (e.key === 'Enter' && hits[at]) open(hits[at].rule); if (e.key === 'Escape') { setQ(''); setAt(0); } }} />
        {typing ? <button type="button" aria-label="Suche leeren" onClick={() => { setQ(''); setAt(0); input.current?.focus(); }}><ClearIcon aria-hidden /></button> : <kbd aria-hidden>/</kbd>}
      </div>
      <div className="rw-werkzeug">
        <div className="rw-fassung"><Segmented label="Fassung der Regeln" value={edition} onChange={set} options={[{ value: '2024', label: '2024' }, { value: '2014', label: '2014' }]} />{edition !== campaign && <button type="button" className="verweis" onClick={() => set(campaign)}>Kampagne: {campaign}</button>}</div>
        <LinkButton href={hrefOf('hausregeln')} icon={Stamp}>Hausregeln</LinkButton>
        <LinkButton href={hrefOf('blatt-zustaende')} icon={Print}>Spickzettel</LinkButton>
      </div>
    </div>
    <div className="rw-buch" data-theme="pergament" data-bereich="bibliothek">
      <section className="rw-blatt rw-links" aria-label={typing ? 'Treffer' : 'Inhalt'}>
        {!book ? null : typing ? <Results hits={hits} at={at} q={q} book={book} onOpen={open} /> : <Contents book={book} active={chosen?.id} chapter={query.get('kapitel') ?? undefined} />}
      </section>
      <section className="rw-blatt rw-rechts" ref={page} aria-live="off">
        {phoneDetail && <a className="rw-zurueck" href="#/m/regelwerk"><Back aria-hidden />Zum Inhalt</a>}
        {!book ? <div className="laden" /> : !typing && id === 'hausregeln' ? <HouseRules book={book} />
          : shown?.kind === 'condition' ? <ConditionEditor key={shown.id} condition={shown as any} />
          : shown ? <Article key={shown.id} rule={shown as Rule} book={book} edition={edition} />
          : typing ? <Nothing q={q} /> : id ? <EmptyState icon={BookIcon} title="Diese Seite fehlt" action={<LinkButton href="#/m/regelwerk">Zum Inhalt</LinkButton>}>Der Eintrag wurde gelöscht oder gehört zu einer anderen Kampagne.</EmptyState>
          : <Frontispiece book={book} edition={edition} recent={recent} />}
      </section>
    </div>
  </div>;
}

function Nothing({ q }: { q: string }) {
  const campaign = useCampaignId();
  return <EmptyState icon={BookIcon} title={`Nichts zu „${q.trim()}“`} action={campaign && <Button variant="haupt" icon={Stamp} onClick={async () => { const e = await createEntity('rule', { name: q.trim(), campaignId: campaign, visibility: 'players', source: 'eigen', data: { house: true, mode: 'neu', category: 'grundlagen', short: '', text2024: '', related: [], keywords: [] } }); navigate(`m/regelwerk/${e.id}`); }}>Als Hausregel anlegen</Button>}>Versuch ein anderes Wort, zum Beispiel den englischen Namen. Oder entscheide am Tisch und halte es als Hausregel fest.</EmptyState>;
}

function Results({ hits, at, q, book, onOpen }: { hits: Hit[]; at: number; q: string; book: Book; onOpen: (r: Rule) => void }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  return <div ref={list} id="rw-treffer" role="listbox" aria-label="Treffer">
    <p className="rw-rubrik">{hits.length ? `${hits.length === 40 ? 'Die besten 40' : hits.length} Treffer zu „${q.trim()}“` : 'Keine Treffer'}</p>
    {hits.map((h, i) => <button type="button" key={h.rule.id} role="option" aria-selected={i === at} className="rw-treffer" onClick={() => onOpen(h.rule)}>
      <b><Marked text={h.rule.name} words={h.words} />{book.changes.has(h.rule.id) && <Stamp aria-label="Hausregel weicht ab" />}{h.rule.data.house && <em>Hausregel</em>}</b>
      <span><Marked text={h.snippet} words={h.words} /></span>
    </button>)}
  </div>;
}
const Marked = ({ text, words }: { text: string; words: string[] }) => <>{highlight(text, words).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>;

function Contents({ book, active, chapter }: { book: Book; active?: string; chapter?: string }) {
  const current = active ? book.byId.get(active) : undefined;
  const [open, setOpen] = useState<string | null>(chapter ?? (current?.kind === 'rule' ? (current as Rule).data.category : null));
  useEffect(() => { if (current?.kind === 'rule') setOpen((current as Rule).data.category); }, [active]);
  const favorites = book.rules.filter((r) => r.favorite);
  return <nav aria-label="Kapitel">
    {!!favorites.length && <details className="rw-kapitel rw-favoriten" open={favorites.length <= 6}><summary><Star aria-hidden /><b>Favoriten</b><i>{favorites.length}</i></summary><div>{favorites.map((r) => <Row key={r.id} rule={r} book={book} active={r.id === active} />)}</div></details>}
    {CHAPTERS.map((c, i) => {
      const rules = book.library.filter((r) => r.data.category === c.id), own = book.house.filter((r) => r.data.category === c.id && !r.data.target);
      const I = CHAPTER_ICONS[c.id];
      return <div key={c.id} className="rw-kapitel" data-offen={open === c.id || undefined} style={{ '--kapitel': c.color } as any}>
        <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}><I aria-hidden /><span><small>{ROMAN[i]}</small><b>{c.title}</b><em>{c.motto}</em></span><i>{rules.length + own.length}</i></button>
        {open === c.id && <div>{[...rules, ...own].map((r) => <Row key={r.id} rule={r} book={book} active={r.id === active} />)}</div>}
      </div>;
    })}
  </nav>;
}
function Row({ rule, book, active }: { rule: Rule; book: Book; active: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest' }); }, [active]);
  return <a ref={ref} className="rw-zeile" href={hrefOf(rule.id)} aria-current={active ? 'page' : undefined}><b>{rule.name}</b>{(book.changes.has(rule.id) || rule.data.house) && <Stamp aria-label={rule.data.house ? 'Hausregel' : 'Hausregel weicht ab'} />}{rule.favorite && <Star className="an" aria-label="Favorit" />}</a>;
}
