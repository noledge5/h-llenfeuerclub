import { useState } from 'react';
import { Panel, Segmented } from '@/ui';
import EyeOff from '~icons/lucide/eye-off';
import Clock from '~icons/lucide/clock';
import { useEntities } from '@/core/hooks';
import { showDice } from '@/core/dice';
import { rollTitle } from './Plate';
import { type Span, useRolls } from './session';
import { rollAgain } from './Tray';

export function History() {
  const [span, setSpan] = useState<Span>('sitzung'), rolls = useRolls(span, 120), people = useEntities('character');
  const name = (id?: string) => people?.find((c) => c.id === id)?.name;
  return <Panel title="Verlauf" icon={Clock} flush actions={<Segmented label="Zeitraum" value={span} onChange={setSpan} options={[{ value: 'sitzung', label: 'Heute' }, { value: 'alle', label: 'Alle' }]} />}>
    {rolls?.length ? <ul className="wu-verlauf">{rolls.map((e) => { const p = e.payload, who = name(p.characterId) ?? p.by; return <li key={e.id}><button type="button" title="Nochmal würfeln" onClick={() => rollAgain(p)}>
      <span>{p.secret && <EyeOff aria-label={p.blind ? 'blind' : 'geheim'} />}{who && !p.label?.includes(who) ? `${who}: ` : ''}{rollTitle(p)}</span><b className={p.crit}>{p.total}</b>
      <small>{new Date(e.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · {showDice(p.expr)} · {p.dice.slice(0, 10).map((d) => (d.dropped ? `(${d.value})` : d.value)).join(' ')}{p.dice.length > 10 ? ' …' : ''}</small>
    </button></li>; })}</ul> : <p style={{ padding: '8px 16px 18px' }} className="leise">{span === 'sitzung' ? 'Heute ist noch nichts gefallen.' : 'In dieser Kampagne wurde noch nie gewürfelt.'} Jeder Wurf der App erscheint hier, auch die aus Kampf und Charakterbogen.</p>}
  </Panel>;
}
