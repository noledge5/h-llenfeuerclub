import { useCampaign, useEntities } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { LinkButton } from '@/ui';
import Icon from '~icons/game-icons/wanted-reward';
import { Plakat } from './Rechtseite';
import { isOpen, type Warrant, warrantOf } from './recht';
import { downtimeOf } from './zeit';
import './zwischenzeit.css';

/** Open posters, and a nudge when results of the last downtime still wait. */
export default function ZwischenzeitWidget() {
  const c = useCampaign(), list = useEntities('warrant', { scope: 'kampagne' }) as Warrant[] | undefined; if (!c || !list) return null; const wait = downtimeOf(c.data).results.length, open = list.map((w) => ({ w, d: warrantOf(w) })).filter((x) => isOpen(x.d)).sort((a, b) => b.d.reward - a.d.reward);
  return <div className="zz-widget">{!!wait && <LinkButton size="klein" variant="haupt" href="#/m/zwischenzeit">{wait === 1 ? 'Ein Ergebnis wartet' : `${wait} Ergebnisse warten`}</LinkButton>}{open.length ? <div>{open.slice(0, 4).map(({ w, d }, i) => <a key={w.id} href={moduleHref('zwischenzeit', w.id)}><Plakat w={w} d={d} tilt={(i % 3) - 1} /></a>)}</div> : !wait && <div className="zz-w-leer"><Icon aria-hidden /><p>Niemand wird gesucht.</p><LinkButton size="klein" href="#/m/zwischenzeit">In die Stadt</LinkButton></div>}</div>;
}
