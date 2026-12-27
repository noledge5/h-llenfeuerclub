import { updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { Button } from '@/ui';
import Whisper from '~icons/game-icons/conversation';
import Check from '~icons/lucide/check';
import { answerProposal, isOurs } from './living';
import type { Id } from '@/core/types';

/** Open suggestions of the living persons. Every line can be switched off before saying yes. */
export function Proposals({ about }: { about?: Id }) {
  const list = (useEntities('proposal', { scope: 'kampagne', sort: (a, b) => b.createdAt - a.createdAt }) ?? []).filter((p) => isOurs(p) && (!about || p.data.actions.some((a) => a.params.id === about)));
  if (!list.length) return null;
  return <div className="personen-vorschlaege">{list.slice(0, 4).map((p) => <section key={p.id} aria-label={p.name}><Whisper aria-hidden /><div><h3>{p.name}</h3>
    {p.data.actions.map((a, i) => <label key={i}><input type="checkbox" checked={a.on} onChange={(e) => { const on = e.target.checked; void updateEntity<'proposal'>(p.id, (x) => { x.data.actions[i].on = on; }); }} /><span>{a.text}</span></label>)}</div>
    <div className="reihe"><Button variant="haupt" size="klein" icon={Check} onClick={() => void answerProposal(p.id, true)}>So geschieht es</Button><Button variant="geist" size="klein" onClick={() => void answerProposal(p.id, false)}>Verwerfen</Button></div></section>)}
    {list.length > 4 && <p className="leise">Danach warten noch {list.length - 4} weitere Vorschläge.</p>}</div>;
}
