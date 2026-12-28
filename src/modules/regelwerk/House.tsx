import type { CSSProperties } from 'react';
import { createEntity, updateEntity } from '@/core/db';
import { useCampaign } from '@/core/hooks';
import { navigate } from '@/core/router';
import { Button, LinkButton, Toggle } from '@/ui';
import Plus from '~icons/lucide/plus';
import Stamp from '~icons/lucide/stamp';
import { type Book, hrefOf } from './book';
import { OwnRules } from './Eigenes';
import { OwnIcon } from './Frontispiece';
import type { Rule } from './types';

const ART = { neu: 'Eigene Regel', ergaenzt: 'Ergänzt', ersetzt: 'Weicht ab von' };
export function HouseRules({ book }: { book: Book }) {
  const campaign = useCampaign();
  if (!campaign) return <div className="rw-artikel"><h1>Hausregeln</h1><p className="rw-kurz">Hausregeln gehören zu einer Kampagne. Lege zuerst eine an.</p><LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton></div>;
  const rule = async () => { const e = await createEntity('rule', { name: 'Neue Hausregel', campaignId: campaign.id, visibility: 'players', source: 'eigen', data: { house: true, mode: 'neu', category: 'grundlagen', short: '', text2024: '', related: [], keywords: [] } }); navigate(`m/regelwerk/${e.id}`); };
  const condition = async () => { const e = await createEntity('condition', { name: 'Neuer Zustand', campaignId: campaign.id, visibility: 'players', source: 'eigen', data: { color: '#b9a1ff', icon: 'augen', text: '', duration: { end: 'runden', rounds: 1 } } }); navigate(`m/regelwerk/${e.id}`); };
  const twice = [...book.changes.values()].filter((l) => l.filter((h) => h.data.mode === 'ersetzt').length > 1);
  return <article className="rw-artikel rw-eigen">
    <header><Stamp className="rw-wappen" aria-hidden /><div><p className="rw-rubrik">{campaign.name}</p><h1>Hausregeln</h1></div></header>
    <p className="rw-kurz">Was an eurem Tisch anders läuft. Abweichungen erscheinen direkt an der Regel, die sie ändern.</p>
    {twice.map((l) => <p key={l[0].id} className="rw-warnung">{l.map((h) => `„${h.name}“`).join(' und ')} ersetzen dieselbe Regel. Schalte eine davon aus.</p>)}
    {book.house.length ? <ul className="rw-hausliste">{book.house.map((h) => <HouseRow key={h.id} rule={h} book={book} />)}</ul> : <p className="leise">Noch keine Hausregel. Schreib eine neue, oder öffne eine Regel und wähle dort „Durch Hausregel ersetzen“.</p>}
    <div className="reihe"><Button variant="haupt" icon={Plus} onClick={() => void rule()}>Hausregel schreiben</Button></div>
    <h2>Eigene Zustände</h2>
    {book.conditions.length ? <div className="rw-siegel">{book.conditions.map((c) => <a key={c.id} href={hrefOf(c.id)} className="eigen" style={{ '--z': c.data.color } as CSSProperties}><OwnIcon id={c.data.icon} /><span>{c.name}</span></a>)}</div> : <p className="leise">Blutend, verflucht, durchnässt: Zustände, die es nur bei euch gibt.</p>}
    <div className="reihe"><Button icon={Plus} onClick={() => void condition()}>Zustand anlegen</Button></div>
    <OwnRules campaign={campaign} />
  </article>;
}
function HouseRow({ rule, book }: { rule: Rule; book: Book }) {
  const d = rule.data, target = d.target ? book.byId.get(d.target) : undefined;
  return <li data-aus={d.inactive || undefined}><a href={hrefOf(rule.id)}><b>{rule.name}</b><small>{ART[d.mode ?? 'neu']}{target && d.mode !== 'neu' ? ` ${target.name}` : ''}{rule.visibility === 'dm' ? ', nur für dich' : ''}</small>{d.short && <span>{d.short}</span>}</a><Toggle checked={!d.inactive} onChange={(v) => void updateEntity<'rule'>(rule.id, { data: { inactive: !v } })}><span className="sr">{rule.name} gilt</span></Toggle></li>;
}
