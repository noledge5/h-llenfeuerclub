import { useEntities } from '@/core/hooks';
import { useStage } from '@/core/stage';
import type { WidgetProps } from '@/core/registry';
import { Button, EmptyState, LinkButton } from '@/ui';
import Scroll from '~icons/game-icons/tied-scroll';
import Off from '~icons/lucide/eye-off';
import { clearStage, showToAll } from './actions';
import { Handout, handoutSize } from './Handout';

/** Prepared handouts: one tap shows them on the players' screen, a second tap takes them away. */
export default function HandoutsWidget(_: WidgetProps) {
  const all = useEntities('handout', { scope: 'kampagne', sort: (a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt - a.updatedAt, filter: (e) => e.data.form !== 'sequenz' }), stage = useStage();
  if (!all) return null;
  if (!all.length) return <EmptyState icon={Scroll} title="Noch kein Handout" action={<LinkButton href="#/m/handouts" variant="haupt" size="klein">Handout schreiben</LinkButton>} />;
  const live = stage.mode === 'handout' ? stage.entityId : null;
  return <div className="stapel" style={{ '--s': '8px' } as any}>
    <div className="hd-kachel">{all.slice(0, 12).map((e) => { const [w, h] = handoutSize(e.data); return <button type="button" key={e.id} aria-pressed={live === e.id} title={live === e.id ? 'Vom Bildschirm nehmen' : 'Allen zeigen'} onClick={() => void (live === e.id ? clearStage() : showToAll(e))}><span><Handout entity={e} still scale={Math.min(92 / w, 108 / h)} /></span>{e.name}</button>; })}</div>
    {live && <Button size="klein" icon={Off} onClick={() => void clearStage()}>Bildschirm frei machen</Button>}
  </div>;
}
