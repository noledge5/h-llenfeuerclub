import { gameDate } from '@/core/clock';
import { moduleHref } from '@/core/router';
import { LinkButton } from '@/ui';
import Icon from '~icons/game-icons/shop';
import { projectsOf } from './aktionen';
import { Fassade } from './Gasse';
import { useTrade } from './hooks';
import { restockDue } from './markt';
import { daysLeft, isDone, piecesOf, rankOf } from './werk';
import './handel.css';

/** Wishes first, then the workshop, then the street. */
export default function HandelWidget() {
  const t = useTrade(); if (!t.ready) return null;
  const night = gameDate(t.campaign!.data.time).night, work = projectsOf(t.campaign).slice(0, 3), list = [...t.shops!].sort((a, b) => (b.data.wishes?.length ?? 0) - (a.data.wishes?.length ?? 0) || restockDue(b.data, t.day) - restockDue(a.data, t.day)).slice(0, 3);
  if (!list.length && !work.length) return <div className="hd-w-leer"><Icon aria-hidden /><p>Noch kein Laden in dieser Kampagne.</p><LinkButton size="klein" href="#/m/handel">Laden eröffnen</LinkButton></div>;
  return <div className="hd-widget">{!!list.length && <div className="hd-w-gasse">{list.map((s) => <a key={s.id} href={moduleHref('handel', s.id)}><Fassade id={s.id} data={s.data} night={night} /><b>{s.name}</b>{!!s.data.wishes?.length && <small>{s.data.wishes.length} {s.data.wishes.length === 1 ? 'Wunsch' : 'Wünsche'}</small>}</a>)}</div>}
    {!!work.length && <ul>{work.map((p) => { const d = daysLeft(p, rankOf(piecesOf(t.campaign, p.heroId, p.craft)).speed); return <li key={p.id}><a href="#/m/handel?ansicht=werkstatt"><span>{p.name}</span><b>{isDone(p) ? 'Werkprobe' : p.working ? `${d} ${d === 1 ? 'Tag' : 'Tage'}` : 'ruht'}</b></a></li>; })}</ul>}</div>;
}
