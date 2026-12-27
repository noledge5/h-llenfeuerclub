import type { WidgetProps } from '@/core/registry';
import { LinkButton } from '@/ui';
import Go from '~icons/game-icons/walking-boot';
import { Band } from './Band';
import { useJourneys, useTravel } from './state';
import { camps, daysLeft, km } from './travel';
import './reisen.css';

export default function ReiseWidget(_: WidgetProps) {
  const all = useJourneys(), j = all?.find((x) => x.data.status === 'unterwegs'), t = useTravel(j);
  if (!all || !t.campaign) return null;
  if (!j || !t.legs.length) { const next = all.find((x) => x.data.status === 'geplant'); return <div className="rei-w-leer"><Go aria-hidden /><p>{next ? `${next.name} ist geplant.` : 'Die Gruppe ist gerade nicht auf Reisen.'}</p><LinkButton size="klein" href={next ? `#/m/reisen/${next.id}` : '#/m/reisen'}>{next ? 'Reise öffnen' : 'Reise planen'}</LinkButton></div>; }
  const ahead = camps(t.legs, j.data.progress, j.data, t.fx.speed), left = daysLeft(t.have, t.need), days = Math.min(left.food, left.water), next = t.legs.find((l) => l.start + l.km > j.data.progress);
  return <div className="rei-widget"><Band small data={j.data} legs={t.legs} camps={ahead} time={t.campaign.data.time} cal={t.cal} weather={t.weather} />
    <div><span><b>{km(j.data.progress)}</b> von {km(t.total)}</span><span>noch {ahead.length} {ahead.length === 1 ? 'Tag' : 'Tage'}{next ? ` bis ${next.to.name === j.data.stops.at(-1)?.name ? next.to.name : `${j.data.stops.at(-1)?.name}, erst ${next.to.name}`}` : ''}</span></div>
    <div><span className={days < ahead.length ? 'knapp' : undefined}>Vorräte für {days} {days === 1 ? 'Tag' : 'Tage'}</span><LinkButton size="klein" variant="haupt" href={`#/m/reisen/${j.id}`}>Tag {j.data.day + 1}</LinkButton></div></div>;
}
