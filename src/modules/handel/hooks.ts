import { useMemo } from 'react';
import { DAY } from '@/core/clock';
import { useCampaign, useEntities } from '@/core/hooks';
import type { Entity, Id } from '@/core/types';
import type { Items } from '@/modules/gegenstaende/logic';
import type { Getter, Shop } from './markt';

/** Everything a page of this module needs. `get` finds persons, places, factions and things. */
export function useTrade() {
  const campaign = useCampaign(), around = useEntities(['npc', 'place', 'faction', 'character'] as any) as Entity<any>[] | undefined, things = useEntities('item'), shops = useEntities('shop', { scope: 'kampagne' }) as Shop[] | undefined;
  const items = useMemo<Items>(() => new Map((things ?? []).map((e) => [e.id, e])), [things]), all = useMemo(() => new Map((around ?? []).map((e) => [e.id, e])), [around]);
  const get: Getter = useMemo(() => (id?: Id | null) => (id ? all.get(id) ?? (items.get(id) as Entity<any> | undefined) : undefined), [all, items]);
  const chars = (around ?? []).filter((e) => e.kind === 'character' && e.campaignId === campaign?.id) as Entity<'character'>[], party = chars.filter((c) => campaign?.data.party?.includes(c.id));
  return { campaign, day: Math.floor((campaign?.data.time ?? 0) / DAY), get, items, things: things ?? [], shops, heroes: party.length ? party : chars, places: (around ?? []).filter((e) => e.kind === 'place') as Entity<'place'>[], ready: !!campaign && !!around && !!things && !!shops };
}
export type Trade = ReturnType<typeof useTrade>;
