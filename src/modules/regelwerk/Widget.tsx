import { useDeferredValue, useMemo, useState } from 'react';
import type { WidgetProps } from '@/core/registry';
import { SearchInput } from '@/ui';
import { hrefOf, useBook } from './book';
import { RuleTerm } from './RuleTerm';
import { createSearch } from './search';
import type { Rule } from './types';
import { useRuleHints } from './useRuleHints';
import './widget.css';

/** Search, what fits now, favourites. */
export default function Widget(_: WidgetProps) {
  const book = useBook(), hints = useRuleHints();
  const [q, setQ] = useState(''), dq = useDeferredValue(q);
  const search = useMemo(() => (book && q.trim() ? createSearch(book.rules) : null), [book, !!q.trim()]);
  const hits = useMemo(() => search?.find(dq, 8) ?? [], [search, dq]);
  const row = (r: Rule, sub: string) => <a key={r.id} className="regel-w-zeile" href={hrefOf(r.id)}><b>{r.name}</b><span>{sub}</span></a>;
  const favorites = book?.rules.filter((r) => r.favorite) ?? [];
  return <div className="regel-w">
    <SearchInput value={q} onChange={setQ} placeholder="Regel suchen" />
    {q.trim() ? hits.length ? <div>{hits.map((h) => row(h.rule, h.rule.data.short || h.snippet))}</div> : <p className="leise">Nichts gefunden. Versuch ein anderes Wort.</p> : <>
      {!!hints.length && <div><h4>Gerade wichtig</h4>{hints.slice(0, 5).map((h) => row(h.rule, h.reason))}</div>}
      <div><h4>Favoriten</h4>{favorites.length ? <div className="regel-w-fav">{favorites.map((r) => <RuleTerm key={r.id} term={r.id}>{r.name}</RuleTerm>)}</div> : <p className="leise">Tippe im <a href="#/m/regelwerk">Regelwerk</a> auf den Stern einer Regel, dann liegt sie hier griffbereit.</p>}</div>
    </>}
  </div>;
}
