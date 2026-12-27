import { useEntities } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import type { Entity } from '@/core/types';
import { EmptyState, LinkButton } from '@/ui';
import Swords from '~icons/game-icons/crossed-swords';
import { Glut } from './Glut';
import { useGruppe, useMonster, zeilen } from './gruppe';
import { beurteile } from './rechnen';

export default function BegegnungenWidget(_: WidgetProps) {
  const liste = useEntities('encounter', { scope: 'kampagne', filter: (e) => !e.data.playedAt && e.data.foes.length > 0, sort: (a, b) => b.updatedAt - a.updatedAt });
  if (!liste) return null;
  if (!liste.length) return <EmptyState title="Nichts vorbereitet" action={<LinkButton href="#/m/begegnungen" variant="haupt" icon={Swords}>Begegnung planen</LinkButton>} />;
  return <div className="beg-widget">{liste.slice(0, 4).map((e) => <Zeile key={e.id} e={e} />)}</div>;
}
function Zeile({ e }: { e: Entity<'encounter'> }) {
  const m = useMonster(e.data), g = useGruppe();
  return <a href={moduleHref('begegnungen', e.id)}><b>{e.name}</b><Glut klein u={beurteile(g.stufen, zeilen(e.data, m), g.regeln)} /></a>;
}
