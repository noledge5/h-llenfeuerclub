import { useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { EmptyState, LinkButton } from '@/ui';
import Icon from '~icons/game-icons/sands-of-time';
import { anteil } from './logic';
import { TrackerZeile } from './Zeile';

/** The trackers closest to the end come first. */
export default function TrackerWidget() {
  const list = useEntities('tracker', { scope: 'kampagne', sort: (a, b) => Number(!!b.favorite) - Number(!!a.favorite) || anteil(b.data) - anteil(a.data) || a.name.localeCompare(b.name, 'de') });
  if (!list) return null;
  if (!list.length) return <EmptyState icon={Icon} title="Nichts tickt" action={<LinkButton href="#/m/tracker?neu=1" variant="haupt">Tracker anlegen</LinkButton>}>Ein Ritual, ein Verdacht, eine Frist: hier siehst Du, wie nah es ist.</EmptyState>;
  return <div className="tr-widget">{list.slice(0, 12).map((t) => <TrackerZeile key={t.id} t={t} onOpen={() => navigate(`m/tracker/${t.id}`)} />)}</div>;
}
