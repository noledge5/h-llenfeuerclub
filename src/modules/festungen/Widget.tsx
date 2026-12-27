import { gameDate } from '@/core/clock';
import { useCampaign, useEntities } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { LinkButton } from '@/ui';
import Icon from '~icons/game-icons/castle';
import { dayOf, type Fort } from './aktionen';
import { fortOf, monthsDue } from './bau';
import { Burgbild } from './Burg';
import { viewOf } from './View';
import './festungen.css';

/** The stronghold that needs you most. */
export default function FestungWidget() {
  const c = useCampaign(), list = useEntities('stronghold', { scope: 'kampagne' }) as Fort[] | undefined; if (!c || !list) return null; const day = dayOf(c);
  const all = list.map((f) => { const d = fortOf(f), due = monthsDue(d, day); return { f, d, due, score: (d.battle ? 8 : 0) + (d.event ? 4 : 0) + (due ? 2 : 0) + (d.state === 'besitz' ? 1 : 0) }; }).sort((a, b) => b.score - a.score), x = all[0];
  if (!x) return <div className="fe-w-leer"><Icon aria-hidden /><p>Noch weht hier kein Banner.</p><LinkButton size="klein" href="#/m/festungen">Festung gründen</LinkButton></div>;
  return <a className="fe-widget" href={moduleHref('festungen', x.f.id)}><Burgbild view={viewOf(x.f)} night={gameDate(c.data.time).night} weather={c.data.weather} sites={x.d.sites} /><span><b>{x.f.name}</b><small>{x.d.battle ? 'Schlacht im Gange' : x.d.event ? 'Eine Entscheidung wartet' : x.due ? 'Abrechnung fällig' : x.d.sites.length ? `${x.d.sites.length} ${x.d.sites.length === 1 ? 'Baustelle' : 'Baustellen'}` : x.d.state === 'besitz' ? `${Math.round(x.d.gold).toLocaleString('de-DE')} GM in der Schatzkammer` : x.d.type}</small></span></a>;
}
