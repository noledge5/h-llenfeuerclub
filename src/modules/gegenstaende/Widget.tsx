import { moduleHref } from '@/core/router';
import { LinkButton } from '@/ui';
import { listOf } from './aktionen';
import { useParty } from './Gruppe';
import { Chest, iconOf } from './icons';
import { childrenOf, kgText, totalWeight } from './logic';
import './gegenstaende.css';

/** Shared purse and stash at a glance. */
export default function Widget() {
  const { campaign, items, ready } = useParty();
  if (!campaign || !ready) return null;
  const list = listOf(campaign), top = childrenOf(list, null);
  return <div className="gg-widget"><Chest aria-hidden /><div className="gg-gold"><b>{(campaign.data.gold ?? 0).toLocaleString('de-DE')}</b><span>Goldmünzen</span></div>
    {top.length ? <ul>{top.slice(0, 4).map((e) => { const I = iconOf(e.name, e.itemId ? items.get(e.itemId)?.data : undefined); return <li key={e.id}><I aria-hidden />{e.name}{e.qty > 1 && ` × ${e.qty}`}</li>; })}</ul> : <p>Die Truhe ist leer.</p>}
    <LinkButton size="klein" href={moduleHref('gegenstaende', undefined, { ansicht: 'gruppe' })}>{top.length > 4 ? `${top.length} Dinge, ${kgText(totalWeight(list, items))}` : 'Truhe öffnen'}</LinkButton></div>;
}
