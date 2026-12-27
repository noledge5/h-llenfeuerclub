import { EmptyState, LinkButton } from '@/ui';
import { MiniFaces } from './charts';
import { useChronicle } from './data';
import { hours, numbers } from './stats';
import './statistik.css';

export default function ChronikWidget() {
  const c = useChronicle();
  if (!c) return null;
  const minutes = c.evenings.reduce((s, e) => s + e.minutes, 0), n = numbers(c.log, c.heroes);
  if (!minutes && !n.rolls && !n.fights) return <EmptyState title="Noch nichts zu zählen" action={<LinkButton href="#/m/sitzungen" size="klein">Zu den Sitzungen</LinkButton>}>Zeit, Würfe und Kämpfe zählen ab dem ersten Abend mit.</EmptyState>;
  return <a href="#/m/statistik" className="stat-widget"><b>{minutes ? hours(minutes) : n.rolls.toLocaleString('de-DE')}</b><span>{minutes ? `gespielt an ${c.evenings.length} ${c.evenings.length === 1 ? 'Abend' : 'Abenden'}` : n.rolls === 1 ? 'Wurf' : 'Würfe'}</span>
    {n.d20 > 0 ? <><MiniFaces faces={n.faces} label={`Verteilung von ${n.d20} Würfen mit dem W20`} /><small>{n.twenties}-mal die 20, {n.ones}-mal die 1{n.defeated ? `, ${n.defeated} Gegner besiegt` : ''}</small></> : <small>Mit dem ersten Wurf erscheint hier die Verteilung des W20.</small>}</a>;
}
