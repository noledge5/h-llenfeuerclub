import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import type { WidgetProps } from '@/core/registry';
import type { Entity, Id } from '@/core/types';
import { Button, EmptyState, LinkButton, Markdown } from '@/ui';
import Play from '~icons/lucide/play';
import Check from '~icons/lucide/check';
import Plus from '~icons/lucide/plus';
import Star from '~icons/game-icons/star-swirl';
import Mask from '~icons/game-icons/evil-eyes';
import { finishScene, playHref } from './data';
import { Emblem } from './Emblem';
import { type Adventure, type Scene, sceneState, startScene, teaser } from './logic';
import { Checklist } from './Stage';
import './abenteuer.css';

/** The running scene, else the one the group chose, else the next open scene of the adventure being played. */
export async function findNext(campaignId: Id): Promise<{ scene?: Scene; running?: Id; any: boolean }> {
  const c = (await db.entities.get(campaignId)) as Entity<'campaign'> | undefined, running = c?.data.currentSceneId as Id | undefined;
  for (const id of [running, c?.data.nextSceneId as Id | undefined]) { const s = id ? ((await db.entities.get(id)) as Scene | undefined) : undefined; if (s && !s.deletedAt) return { scene: s, running, any: true }; }
  const rows = (await db.entities.where('[campaignId+kind]').anyOf([[campaignId, 'adventure'], [campaignId, 'scene']]).toArray()).filter((e) => !e.deletedAt);
  const rank: Record<string, number> = { laeuft: 0, bereit: 1, entwurf: 2 };
  const adventures = rows.filter((e) => e.kind === 'adventure' && e.data.status !== 'fertig').sort((a, b) => (rank[a.data.status] ?? 2) - (rank[b.data.status] ?? 2) || (a.data.order ?? 0) - (b.data.order ?? 0)) as Adventure[];
  for (const a of adventures) {
    const list = rows.filter((e) => e.kind === 'scene' && e.data.adventureId === a.id) as Scene[], start = startScene(list, a.data.startId);
    if (start && !start.data.done) return { scene: start, any: true };
    const reached = list.filter((s) => s.data.done).flatMap((s) => s.data.next.filter((n) => !s.data.chosen || n.id === s.data.chosen).map((n) => n.to)), open = list.find((s) => reached.includes(s.id) && !s.data.done);
    if (open) return { scene: open, any: true };
  }
  return { any: rows.length > 0 };
}
const None = ({ any }: { any: boolean }) => <EmptyState icon={Star} title={any ? 'Alles erzählt' : 'Noch keine Geschichte'} action={<LinkButton href={any ? '#/m/abenteuer' : '#/m/abenteuer?neu=1'} variant="haupt" icon={Plus}>{any ? 'Zu den Abenteuern' : 'Abenteuer beginnen'}</LinkButton>}>{any ? 'Keine offene Szene wartet.' : 'Starte mit einer Vorlage oder einer leeren Sternenkarte.'}</EmptyState>;

export function NextScene({ campaignId }: WidgetProps) {
  const r = useLiveQuery(() => findNext(campaignId), [campaignId]);
  if (!r) return null;
  if (!r.scene) return <None any={r.any} />;
  const s = r.scene, state = sceneState(s, r.running);
  return <div className="ab-widget"><Emblem type={s.data.type} state={state} image={s.image} size={84} /><div><small>{state === 'laeuft' ? 'Läuft gerade' : 'Als Nächstes'}</small><h3>{s.name}</h3><p>{teaser(s.data.readAloud || s.summary || s.body, 190) || 'Noch kein Vorlesetext.'}</p><LinkButton href={playHref(s.id)} variant="haupt" icon={Play}>{state === 'laeuft' ? 'Weiterspielen' : 'Szene öffnen'}</LinkButton></div></div>;
}
export function SceneNotes({ campaignId }: WidgetProps) {
  const r = useLiveQuery(() => findNext(campaignId), [campaignId]);
  if (!r) return null;
  if (!r.scene) return <None any={r.any} />;
  const s = r.scene, state = sceneState(s, r.running);
  return <div className="ab-notizen"><header><Emblem type={s.data.type} state={state} size={42} /><a href={playHref(s.id)}>{s.name}</a>{state === 'laeuft' && <Button size="klein" icon={Check} onClick={() => void finishScene(s)}>Fertig</Button>}</header>
    <Checklist scene={s} />
    {s.secret && <div className="ab-dm"><header><Mask aria-hidden /><h3>Nur für dich</h3></header><Markdown text={s.secret} /></div>}
    {!s.secret && !s.data.checklist?.length && <p className="leise">Diese Szene hat weder Checkliste noch Geheimnis. <a href={`#/m/abenteuer/${s.id}`}>Ergänzen</a></p>}</div>;
}
