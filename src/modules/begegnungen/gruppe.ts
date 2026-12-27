import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import { useCampaign, useSetting } from '@/core/hooks';
import type { Entity, EncounterData, Id } from '@/core/types';
import { beurteile, stufeVon, type Zeile } from './rechnen';

/** The party of the campaign, or all its characters, or an assumed group while there is none. */
export function useGruppe() {
  const c = useCampaign(), [frei, setFrei] = useSetting('begegnungen-gruppe', { n: 4, level: 1 });
  const helden = useLiveQuery(async () => {
    if (!c) return [];
    const party = ((await db.entities.bulkGet(c.data.party ?? [])) as (Entity<'character'> | undefined)[]).filter((e): e is Entity<'character'> => !!e && !e.deletedAt);
    return party.length ? party : ((await db.entities.where('[campaignId+kind]').equals([c.id, 'character']).toArray()) as Entity<'character'>[]).filter((e) => !e.deletedAt);
  }, [c?.id, c?.updatedAt]) ?? [];
  return { helden, frei, setFrei, regeln: (c?.data.rules === '2014' ? '2014' : '2024') as '2024' | '2014', stufen: helden.length ? helden.map(stufeVon) : Array.from({ length: frei.n }, () => frei.level) };
}
export function useMonster(d?: EncounterData) {
  const ids = [...new Set((d?.foes ?? []).map((f) => f.monsterId))];
  return useLiveQuery(async () => new Map(((await db.entities.bulkGet(ids)) as (Entity<'monster'> | undefined)[]).filter(Boolean).map((m) => [m!.id, m!])), [ids.join()]) ?? new Map<Id, Entity<'monster'>>();
}
export const zeilen = (d: EncounterData, m: Map<Id, Entity<'monster'>>): Zeile[] => (d.foes ?? []).flatMap((f) => { const e = m.get(f.monsterId); return e ? [{ name: e.name, cr: e.data.cr, xp: e.data.xp, count: f.count }] : []; });
export { beurteile };
