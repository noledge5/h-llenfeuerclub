import { useState } from 'react';
import { moduleHref } from '@/core/router';
import type { Id } from '@/core/types';
import { Button, EmptyState, LinkButton } from '@/ui';
import Check from '~icons/lucide/check';
import Seal from '~icons/game-icons/wax-seal';
import { annehmen, BriefFenster, RueckKnopf } from './Brief';
import { useBriefe, useSchalter } from './teile';

/** Open decisions, answered on the spot. */
export default function Widget() {
  const offen = useBriefe(), fertig = useBriefe('fertig'), { pause } = useSchalter(), [auf, setAuf] = useState<Id | null>(null);
  if (!offen || !fertig) return null;
  const zuletzt = fertig.find((v) => v.data.status === 'angenommen');
  return <div className="au-widget">
    {pause && <p className="au-hinweis">Die Automatik ist pausiert.</p>}
    {!offen.length && <EmptyState icon={Seal} title="Nichts zu entscheiden" action={<LinkButton size="klein" href={moduleHref('automatik')}>Regeln ansehen</LinkButton>}>{zuletzt ? undefined : 'Löst eine Regel etwas Dauerhaftes aus, wartet es hier auf dein Ja.'}</EmptyState>}
    {offen.slice(0, 5).map((v) => { const an = v.data.actions.filter((a) => a.on); return <div key={v.id} className="au-post-zeile"><button type="button" onClick={() => setAuf(v.id)}><b>{v.name}</b><small>{an.length === 1 ? an[0].text : `${an.length} Folgen ansehen`}</small></button><Button size="klein" variant="haupt" icon={Check} aria-label={`${v.name} übernehmen`} title="Übernehmen" disabled={!an.length} onClick={() => void annehmen(v)} /></div>; })}
    {offen.length > 5 && <a href={moduleHref('automatik', undefined, { ansicht: 'post' })}>{offen.length - 5} weitere</a>}
    {zuletzt && <div className="au-post-zeile alt"><span><small>Zuletzt übernommen</small><b>{zuletzt.name}</b></span><RueckKnopf id={zuletzt.id} /></div>}
    {auf && <BriefFenster start={auf} onClose={() => setAuf(null)} />}
  </div>;
}
