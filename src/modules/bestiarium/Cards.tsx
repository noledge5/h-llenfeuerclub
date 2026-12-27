import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Tome from '~icons/game-icons/spell-book';
import Close from '~icons/lucide/x';
import { db } from '@/core/db';
import { useSetting } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import type { Entity, Id } from '@/core/types';
import { EmptyState, EntityPicker, IconButton, Tabs } from '@/ui';
import { StatBlock } from './StatBlock';

/** Pinned statblocks per campaign, shown on the DM screen. */
export function usePins(campaignId: Id | null) {
  const [pins, set] = useSetting<Id[]>(`bestiarium.karten:${campaignId ?? ''}`, []);
  return { pins, toggle: (id: Id) => set(pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id]) };
}
export default function Cards({ campaignId }: WidgetProps) {
  const { pins, toggle } = usePins(campaignId), [open, setOpen] = useSetting<Id>(`bestiarium.offen:${campaignId}`, '');
  const list = useLiveQuery(async () => ((await db.entities.bulkGet(pins)) as (Entity<'monster'> | undefined)[]).filter((m): m is Entity<'monster'> => !!m && !m.deletedAt), [pins.join()]);
  const now = useMemo(() => list?.find((m) => m.id === open) ?? list?.[0], [list, open]);
  if (!list) return null;
  const add = <EntityPicker kind="monster" allowCreate={false} exclude={pins} placeholder="Monster anheften" onChange={(id) => { if (id) { toggle(id); setOpen(id); } }} />;
  if (!now) return <EmptyState icon={Tome} title="Keine Monster angeheftet" action={<div style={{ width: 'min(100%, 300px)', textAlign: 'left' }}>{add}</div>}>Hefte die Gegner des Abends an, dann würfelst Du hier direkt.</EmptyState>;
  return <div className="stapel" style={{ '--s': '8px', height: '100%', overflow: 'auto' } as React.CSSProperties}>
    <Tabs value={now.id} onChange={setOpen} tabs={list.map((m) => ({ value: m.id, label: m.name }))} />
    <div className="reihe" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}>{add}</div><IconButton icon={Close} label={`${now.name} ablösen`} onClick={() => toggle(now.id)} /></div>
    <StatBlock key={now.id} monster={now} compact />
  </div>;
}
