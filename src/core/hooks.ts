import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect } from 'react';
import { on, type BusEventName, type BusEvents } from './bus';
import { db, findBacklinks, setSetting } from './db';
import { loadMarks, withMarks } from './library';
import { useApp } from './store';
import type { Entity, Id, Kind, LogEntry } from './types';

/** Live: re-renders on every change, also from other windows. undefined while loading or missing. */
export function useEntity<K extends Kind = any>(id?: Id | null): Entity<K> | undefined {
  const campaign = useApp((s) => s.campaignId);
  return useLiveQuery(async () => {
    const e = id ? ((await db.entities.get(id)) as Entity<K> | undefined) : undefined;
    return e && e.campaignId === null && e.kind !== 'campaign' ? withMarks(e, await loadMarks(campaign)) : e;
  }, [id, campaign]);
}

export interface ListOptions<K extends Kind> {
  /** default 'alle' = active campaign plus library */
  scope?: 'kampagne' | 'bibliothek' | 'alle' | 'ueberall';
  filter?: (e: Entity<K>) => boolean;
  /** default: by name */
  sort?: (a: Entity<K>, b: Entity<K>) => number;
  /** change this when `filter` or `sort` depend on state */
  deps?: any[];
  trash?: boolean;
}
export async function listEntities<K extends Kind>(kind: K | K[], campaign: Id | null, o: ListOptions<K> = {}): Promise<Entity<K>[]> {
  const kinds = Array.isArray(kind) ? kind : [kind];
  const scope = o.scope ?? 'alle';
  const rows = (await db.entities.where('kind').anyOf(kinds).toArray()) as Entity<K>[];
  const marks = rows.some((e) => e.campaignId === null) ? await loadMarks(campaign) : null;
  return rows
    .filter((e) => (o.trash ? !!e.deletedAt : !e.deletedAt))
    .filter((e) => scope === 'ueberall' || (scope === 'kampagne' ? e.campaignId === campaign : scope === 'bibliothek' ? e.campaignId === null : e.campaignId === null || e.campaignId === campaign))
    .map((e) => withMarks(e, marks))
    .filter(o.filter ?? (() => true))
    .sort(o.sort ?? ((a, b) => a.name.localeCompare(b.name, 'de')));
}
/** undefined while loading. */
export function useEntities<K extends Kind>(kind: K | K[], o: ListOptions<K> = {}): Entity<K>[] | undefined {
  const campaign = useApp((s) => s.campaignId);
  return useLiveQuery(() => listEntities(kind, campaign, o), [String(kind), campaign, o.scope, o.trash, ...(o.deps ?? [])]);
}

export const useCampaignId = () => useApp((s) => s.campaignId);
export function useCampaign(): Entity<'campaign'> | undefined {
  return useEntity<'campaign'>(useCampaignId());
}
export function useBacklinks(id?: Id | null): Entity[] | undefined {
  return useLiveQuery(() => (id ? findBacklinks(id) : []), [id]);
}

/** Persistent setting, shared by all windows. */
export function useSetting<T>(key: string, fallback: T): [T, (v: T) => void] {
  const row = useLiveQuery(() => db.kv.get(key), [key]);
  const set = useCallback((v: T) => { void setSetting(key, v); }, [key]);
  return [row ? (row.value as T) : fallback, set];
}

export function useLog(opts: { type?: string; limit?: number } = {}): LogEntry[] | undefined {
  const campaign = useCampaignId();
  return useLiveQuery(async () => {
    const rows = await db.log.where('campaignId').equals(campaign ?? '').reverse().sortBy('at');
    return (opts.type ? rows.filter((r) => r.type === opts.type) : rows).slice(0, opts.limit ?? 200);
  }, [campaign, opts.type, opts.limit]);
}

export function useBus<E extends BusEventName>(type: E, handler: (p: BusEvents[E]) => void, deps: any[] = []) {
  useEffect(() => on(type, handler), [type, ...deps]);
}
