import { type CSSProperties, useState } from 'react';
import { CONDITIONS } from '@/core/rules';
import { type Book, hrefOf } from './book';
import { ATTRIBUTION } from './attribution';
import { BookIcon, CONDITION_ICONS, OWN_ICONS } from './icons';
import { type Edition, type Rule, ruleId } from './types';
import { useRuleHints } from './useRuleHints';

const START = ['initiative', 'deckung', 'verstecken', 'packen', 'konzentration', 'todesrettungswurf', 'kurze-rast', 'sg-tabelle'];
/** First page: what matters now, the conditions as seals, what was read last. */
export function Frontispiece({ book, edition, recent }: { book: Book; edition: Edition; recent: string[] }) {
  const hints = useRuleHints(), [legal, setLegal] = useState(false);
  const last = recent.map((id) => book.byId.get(id)).filter(Boolean).slice(0, 8) as Rule[];
  const quick = last.length ? last : (START.map((s) => book.byId.get(ruleId(s))).filter(Boolean) as Rule[]);
  return <div className="rw-titelblatt">
    <header><BookIcon aria-hidden /><div><h1>Regelwerk</h1><p>{book.library.length} Einträge, Fassung {edition}</p></div></header>
    {!!hints.length && <section><h2>Gerade wichtig</h2><div className="rw-jetzt">{hints.slice(0, 6).map((h) => <a key={h.slug} href={hrefOf(h.rule.id)}><b>{h.rule.name}</b><i>{h.reason}</i><span>{h.rule.data.short}</span></a>)}</div></section>}
    <section><h2>Zustände</h2><div className="rw-siegel">{CONDITIONS.map((c) => { const I = CONDITION_ICONS[c.id]; return <a key={c.id} href={hrefOf(ruleId(c.id))}><I aria-hidden /><span>{c.name}</span></a>; })}
      {book.conditions.map((c) => <a key={c.id} href={hrefOf(c.id)} className="eigen" style={{ '--z': c.data.color } as CSSProperties}><OwnIcon id={c.data.icon} /><span>{c.name}</span></a>)}</div></section>
    <section><h2>{last.length ? 'Zuletzt gelesen' : 'Oft gebraucht'}</h2><div className="rw-siehe">{quick.map((r) => <a key={r.id} href={hrefOf(r.id)}>{r.name}</a>)}</div></section>
    <footer><button type="button" className="verweis" aria-expanded={legal} onClick={() => setLegal(!legal)}>Quellen und Lizenz (CC BY 4.0)</button>{legal && ATTRIBUTION.map((t) => <p key={t}>{t}</p>)}</footer>
  </div>;
}
export const OwnIcon = ({ id }: { id?: string }) => { const I = (OWN_ICONS[id ?? ''] ?? OWN_ICONS.augen).icon; return <I aria-hidden />; };
