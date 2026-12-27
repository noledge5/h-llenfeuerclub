import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '@/core/db';
import { useCampaign, useSetting } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import type { Entity } from '@/core/types';
import { Button, EmptyState, EntityChip, kindInfo, LinkButton, Markdown } from '@/ui';
import Secret from '~icons/game-icons/secret-book';
import Hide from '~icons/lucide/eye-off';
import Show from '~icons/lucide/eye';

/** The scene that was started last, read from the log so that it works in every window. */
export async function currentSceneId(campaignId: string): Promise<string | undefined> {
  const rows = await db.log.where('[campaignId+type]').equals([campaignId, 'scene.started']).toArray();
  const last = rows.reduce<any>((a, b) => (!a || b.at >= a.at ? b : a), undefined);
  return last?.payload?.sceneId;
}
/** What only the game master knows about here and now: place, scene and the people in it. */
export default function Geheimnisse({ campaignId }: WidgetProps) {
  const place = useCampaign()?.data.locationId, [covered, setCovered] = useSetting('geheimnisse:verdeckt', false), [open, setOpen] = useState<string[]>([]);
  const found = useLiveQuery(async () => {
    const sceneId = await currentSceneId(campaignId), scene = sceneId ? ((await db.entities.get(sceneId)) as Entity<'scene'> | undefined) : undefined;
    const placeIds = [...new Set([scene?.data.placeId, place].filter(Boolean) as string[])], npcIds = new Set(scene?.data.npcIds ?? []);
    const people = await db.entities.where('[campaignId+kind]').equals([campaignId, 'npc']).filter((n) => npcIds.has(n.id) || placeIds.includes(n.data.placeId)).toArray();
    const near = await db.entities.where('[campaignId+kind]').anyOf([[campaignId, 'trap'], [campaignId, 'puzzle']]).filter((n) => placeIds.includes(n.data.placeId) || !!scene?.links.some((l) => l.to === n.id)).toArray();
    const list = [scene, ...(await db.entities.bulkGet(placeIds)), ...people, ...near].filter((e): e is Entity => !!e && !e.deletedAt);
    return { any: list.length > 0, rows: list.filter((e) => e.secret?.trim()) };
  }, [campaignId, place]);
  if (!found) return null;
  if (!found.rows.length) return <EmptyState icon={Secret} title={found.any ? 'Hier liegt kein Geheimnis' : 'Wo seid ihr gerade?'} action={place ? <Button onClick={() => { void import('@/core/store').then((s) => s.peekEntity(place)); }}>Ort öffnen</Button> : <LinkButton href="#/m/welt">Ort wählen</LinkButton>}>{found.any ? 'Schreib beim Ort, bei der Szene oder bei Personen etwas ins Feld für Geheimnisse, dann steht es hier.' : 'Starte eine Szene oder setze den Aufenthaltsort der Gruppe.'}</EmptyState>;
  return <div className="geheimnisse">
    <Button size="klein" variant="geist" icon={covered ? Show : Hide} onClick={() => { setCovered(!covered); setOpen([]); }}>{covered ? 'Alles aufdecken' : 'Verdecken'}</Button>
    {found.rows.map((e) => { const shown = !covered || open.includes(e.id); return <article key={e.id}><header><EntityChip id={e.id} /><small>{kindInfo(e.kind).one}</small></header>{shown ? <Markdown text={e.secret} /> : <button type="button" className="geheim-deckel" onClick={() => setOpen([...open, e.id])}><Show aria-hidden />Antippen zum Lesen</button>}</article>; })}
  </div>;
}
