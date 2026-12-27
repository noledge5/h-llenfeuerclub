import { lazy, Suspense } from 'react';
import type { ModuleViewProps } from '@/core/registry';
import { useEntity } from '@/core/hooks';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import { EmptyState, LinkButton } from '@/ui';
import MapIcon from '~icons/game-icons/treasure-map';
import { generatorById } from './gen';
import { Start } from './Start';
import { Erzeugen } from './Erzeugen';
import './karteneditor.css';

const Editor = lazy(() => import('./Editor'));
export default function View({ id, sub, query }: ModuleViewProps) {
  const map = useEntity<'map'>(id && id !== 'neu' ? id : null);
  const missing = useLiveQuery(async () => !!id && id !== 'neu' && !(await db.entities.get(id)), [id]);
  if (id === 'neu' && generatorById(sub[0])) return <Erzeugen key={sub[0]} type={sub[0]} seed={Number(query.get('zahl')) || undefined} />;
  if (!id || id === 'neu') return <Start />;
  if (missing || map?.deletedAt) return <EmptyState icon={MapIcon} title="Diese Karte gibt es nicht mehr" action={<LinkButton variant="haupt" href="#/m/karteneditor">Zu allen Karten</LinkButton>}>Vielleicht liegt sie im Papierkorb.</EmptyState>;
  if (!map) return null;
  return <Suspense fallback={<div className="laden" />}><Editor key={map.id} map={map} /></Suspense>;
}
