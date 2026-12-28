import { gameDate } from '@/core/clock';
import { useCampaign, useEntities } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { LinkButton } from '@/ui';
import Icon from '~icons/game-icons/galleon';
import { dayOf } from './aktionen';
import { Seebild } from './Bild';
import { craft, monthsDue, type Ship, shipOf } from './schiff';
import { viewOf } from './View';
import './schiffe.css';

/** The craft that needs you most. */
export default function SchiffWidget() {
  const c = useCampaign(), list = useEntities('ship', { scope: 'kampagne' }) as Ship[] | undefined; if (!c || !list) return null; const day = dayOf(c);
  const x = list.map((s) => { const d = shipOf(s), due = monthsDue(d, day); return { s, d, due, score: (d.battle ? 8 : 0) + (d.voyage?.event ? 4 : 0) + (d.voyage ? 3 : 0) + (due ? 2 : 0) + (d.state === 'besitz' ? 1 : 0) }; }).sort((a, b) => b.score - a.score)[0];
  if (!x) return <div className="sw-w-leer"><Icon aria-hidden /><p>Noch keine Planke unter den Füßen.</p><LinkButton size="klein" href="#/m/schiffe">Schiff anschaffen</LinkButton></div>;
  const v = x.d.voyage;
  return <a className="sw-widget" href={moduleHref('schiffe', x.s.id)}><Seebild view={viewOf(x.s)} night={gameDate(c.data.time).night} weather={c.data.weather} /><span><b>{x.s.name}</b><small>{x.d.battle ? 'Gefecht im Gange' : v?.event ? 'Eine Entscheidung wartet' : v ? `Noch ${Math.round(v.km - v.done)} km bis ${v.to}` : x.due ? 'Die Heuer ist fällig' : `Rumpf ${Math.round((x.d.hull / craft(x.d.type).hull) * 100)} %, ${x.d.crew} Leute`}</small></span></a>;
}
