import { useEntities } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { EmptyState, LinkButton } from '@/ui';
import Banner from '~icons/game-icons/vertical-banner';
import { RepBar } from './RepBar';
import { rankAt, ranksOf, repColor } from './ranks';
import { Wappen } from './Wappen';
import './fraktionen.css';

/** Where the party stands, strongest feelings first. */
export default function Widget(_: WidgetProps) {
  const list = useEntities('faction', { scope: 'kampagne', sort: (a, b) => Math.abs(b.data.reputation) - Math.abs(a.data.reputation) || a.name.localeCompare(b.name, 'de') });
  if (!list) return null;
  if (!list.length) return <EmptyState icon={Banner} title="Noch keine Fraktionen" action={<LinkButton href="#/m/fraktionen">Fraktion anlegen</LinkButton>} />;
  return <div className="fraktionen-widget">{list.slice(0, 12).map((f) => <a key={f.id} href={moduleHref('fraktionen', f.id)}><Wappen entity={f} size={34} /><div><b>{f.name}</b><RepBar value={f.data.reputation} /></div><span style={{ color: repColor(f.data.reputation) }}>{rankAt(f.data.reputation, ranksOf(f)).rank.name}</span></a>)}</div>;
}
