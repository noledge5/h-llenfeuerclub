import type { WidgetProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { Button, EmptyState, LinkButton, Meter } from '@/ui';
import Swords from '~icons/game-icons/crossed-swords'; import Flame from '~icons/game-icons/fluffy-flame';
import { optionen, tu, useAbgleich, useAktiverKampf } from './aktionen';
import * as L from './logik';
import { Medaillon, nummer, ZustandPunkte } from './Medaillon';

export default function InitiativeWidget(_: WidgetProps) {
  const k = useAktiverKampf();
  useAbgleich(k);
  if (!k) return <EmptyState icon={Swords} title="Kein Kampf" action={<LinkButton href="#/m/kampf" variant="haupt">Kampf beginnen</LinkButton>}>Gegner wählen und los.</EmptyState>;
  const s = k.data, vor = s.status === 'vorbereitung';
  // the one who acts stands on top
  const list = vor ? s.combatants : [...s.combatants.slice(s.turn), ...s.combatants.slice(0, s.turn)].filter(L.lebt);
  return <div className="kampf-widget"><header><b>{vor ? 'Vorbereitung' : `Runde ${s.round}`}</b><a href={moduleHref('kampf', k.id)}>{k.name}</a></header>
    <ol>{list.map((c, i) => <li key={c.id} className={!vor && i === 0 ? 'dran' : ''}><em>{c.initiative ?? '?'}</em><Medaillon entityId={c.entityId} zustaende={c.conditions} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} hidden={c.hidden} nr={nummer(c.name)} size={!vor && i === 0 ? 48 : 36} /><div><b>{c.name}</b><Meter value={c.hp} max={c.maxHp} label={`TP ${c.name}`} color={c.hp > c.maxHp / 2 ? 'var(--gut)' : c.hp > c.maxHp / 4 ? 'var(--gold)' : 'var(--blut)'} /></div><span>{c.hp}</span><ZustandPunkte c={c} /></li>)}</ol>
    {vor ? <LinkButton href={moduleHref('kampf', k.id)} variant="haupt">Initiative eintragen</LinkButton> : <Button variant="haupt" icon={Flame} onClick={async () => { const o = await optionen(); void tu(k.id, (x) => L.naechster(x, Date.now(), o)); }}>Weiter</Button>}</div>;
}
