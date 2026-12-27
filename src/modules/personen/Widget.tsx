import type { WidgetProps } from '@/core/registry';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { EmptyState, LinkButton } from '@/ui';
import People from '~icons/game-icons/cowled';
import { attitudeLevel, type Npc, whereIs } from './logic';
import { Portrait } from './Portrait';
import './personen.css';

/** People of the running scene, else everybody who is at the current place right now. */
export function usePresent(): { list: Npc[]; title: string } {
  const c = useCampaign(), scene = useEntity<'scene'>(c?.data.currentSceneId), place = useEntity<'place'>(c?.data.locationId), all = useEntities('npc', { scope: 'kampagne' }) ?? [];
  const inScene = scene ? all.filter((n) => scene.data.npcIds?.includes(n.id)) : [];
  if (inScene.length) return { list: inScene, title: scene!.name };
  return { list: place ? all.filter((n) => whereIs(n, c!.data.time).placeId === place.id) : [], title: place?.name ?? '' };
}
export default function Widget(_: WidgetProps) {
  const { list, title } = usePresent(), c = useCampaign();
  if (!list.length) return <EmptyState icon={People} title={title ? `${title}: niemand hier` : 'Noch kein Aufenthaltsort'} action={<LinkButton href="#/m/personen">Personen öffnen</LinkButton>}>Gib Personen einen Ort oder trage sie in die laufende Szene ein.</EmptyState>;
  return <div className="personen-widget">{title && <h4>{title}</h4>}{list.slice(0, 12).map((n) => { const a = attitudeLevel(n.data.attitude); return <a key={n.id} href={`${moduleHref('personen', n.id)}/gespraech`} className="personen-wkarte" style={{ '--h': a.color } as any}><Portrait entity={n} size={72} /><div><b>{n.name}</b><span>{[n.data.job, a.name].filter(Boolean).join(', ')}</span>{n.data.voice ? <em>{n.data.voice}</em> : c && whereIs(n, c.data.time).what ? <em>{whereIs(n, c.data.time).what}</em> : null}</div></a>; })}</div>;
}
