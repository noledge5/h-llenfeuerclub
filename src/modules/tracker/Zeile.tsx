import type { Entity } from '@/core/types';
import { IconButton } from '@/ui';
import Minus from '~icons/lucide/minus';
import Plus from '~icons/lucide/plus';
import { mitEinheit, rest, stand, taktOf } from './logic';
import { setTracker } from './service';
import { Anzeige, Ritualuhr } from './Uhr';

export const TAKT_TEXT = { hand: 'von Hand', runde: 'je Kampfrunde', spielzeit: 'mit der Spielzeit', echtzeit: 'in echten Minuten' };
export const schrittweite = (max: number) => (max > 24 ? 5 : 1);
/** One tracker as a row: small clock or bar, minus and plus. */
export function TrackerZeile({ t, onOpen, active }: { t: Entity<'tracker'>; onOpen?: () => void; active?: boolean }) {
  const d = t.data, step = schrittweite(d.max), next = (d.thresholds ?? []).filter((x) => !x.done && x.at > d.value).sort((a, b) => a.at - b.at)[0];
  const info = next?.text ? `bei ${d.style === 'countdown' ? `noch ${mitEinheit(d.max - next.at, d.unit)}` : next.at}: ${next.text}` : taktOf(d) === 'hand' ? undefined : `läuft ${TAKT_TEXT[taktOf(d)]}`;
  const add = (n: number) => void setTracker(t.id, (v) => v + n);
  return <article className={`tr-zeile${active ? ' an' : ''}`}>
    {d.style === 'uhr' && <Ritualuhr data={d} size={62} name={t.name} />}
    <div className="tr-kern"><button type="button" className="tr-name" onClick={onOpen} disabled={!onOpen}><b>{t.name}</b><span className={rest(d) ? '' : 'voll'}>{stand(d)}</span></button>{d.style !== 'uhr' && <Anzeige data={d} name={t.name} onSet={(v) => void setTracker(t.id, v)} />}{info && <small>{info}</small>}</div>
    <div className="tr-tasten"><IconButton size="klein" icon={Minus} label={`${t.name} verringern`} disabled={d.value <= 0} onClick={() => add(-step)} /><IconButton size="klein" icon={Plus} label={`${t.name} erhöhen`} disabled={d.value >= d.max} onClick={() => add(step)} /></div>
  </article>;
}
