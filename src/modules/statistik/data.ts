import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/core/db';
import { useCampaign, useCampaignId, useEntities } from '@/core/hooks';
import { distance, type Evening, evenings, type Hero } from './stats';

/** Everything the module reads: event log, evenings, heroes, travel days. undefined while loading. */
export function useChronicle() {
  const cid = useCampaignId(), campaign = useCampaign();
  const log = useLiveQuery(() => db.log.where('campaignId').equals(cid ?? '').sortBy('at'), [cid]);
  const sessions = useEntities('session', { scope: 'kampagne' }), characters = useEntities('character', { scope: 'kampagne' }), journeys = useEntities('journey', { scope: 'kampagne' });
  return useMemo(() => {
    if (!log || !sessions || !characters || !journeys) return undefined;
    const party = campaign?.data.party ?? [];
    const heroes: Hero[] = characters.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => Number(!party.includes(a.id)) - Number(!party.includes(b.id)) || a.name.localeCompare(b.name, 'de'));
    return { log, heroes, evenings: evenings(sessions) as Evening[], km: distance(journeys) };
  }, [log, sessions, characters, journeys, campaign?.data.party]);
}
