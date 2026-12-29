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
import { findNext } from '@/core/faden';
import { sceneState, teaser } from './logic';
import { Checklist } from './Stage';
import './abenteuer.css';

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
