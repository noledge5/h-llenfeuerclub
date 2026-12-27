import { moduleHref } from '@/core/router';
import { useCampaign, useEntities } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { EmptyState, LinkButton, Meter } from '@/ui';
import Board from '~icons/game-icons/wooden-sign';
import { byImportance, countdown, isClosed, progress, toggleGoal } from './logic';
import { Seal } from './meta';
import './quests.css';

/** Active quests with the next open goal, one tap to tick it off. */
export default function QuestWidget(_: WidgetProps) {
  const now = useCampaign()?.data.time ?? 0;
  const all = useEntities('quest', { scope: 'kampagne', sort: byImportance });
  if (!all) return null;
  const list = all.filter((q) => !isClosed(q.data.status) && q.data.status !== 'geruecht').slice(0, 20);
  if (!list.length) return <EmptyState icon={Board} title="Keine offene Quest" action={<LinkButton href="#/m/quests" variant="haupt">Zum Quest-Brett</LinkButton>} />;
  return <div className="quests-widget">{list.map((q) => {
    const p = progress(q.data), t = countdown(q.data.deadline, now), next = q.data.goals.find((g) => !g.done && !g.optional) ?? q.data.goals.find((g) => !g.done);
    return <div className="eine" key={q.id}><Seal type={q.data.type} seed={q.id} size={40} /><a href={moduleHref('quests', q.id)}>{q.name}</a>
      <div className="balkenzeile">{p.total ? <Meter value={p.ratio * 100} max={100} label={`${q.name}: Fortschritt`} /> : <span>Noch ohne Ziele</span>}<span className={t?.overdue || t?.soon ? 'eilt' : undefined}>{t?.text ?? (p.total ? `${p.done}/${p.total}` : '')}</span></div>
      {next ? <label><input type="checkbox" checked={false} onChange={() => void toggleGoal(q.id, next.id)} />{next.text}</label> : p.ready && <a href={moduleHref('quests', q.id)} style={{ color: 'var(--gut)' }}>Alles geschafft, jetzt abschließen</a>}</div>;
  })}</div>;
}
