import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { useStage } from '@/core/stage';
import type { Entity } from '@/core/types';
import { useBook } from './book';
import { type RuleHint, ruleHints } from './hints';
import { type Rule, ruleId } from './types';

/** Rules that fit the running game: combat, shown map, party, journey, weather. Empty while nothing is going on. */
export function useRuleHints(): (RuleHint & { rule: Rule })[] {
  const book = useBook(), campaign = useCampaign(), stage = useStage();
  const combat = useEntities('combat', { scope: 'kampagne', filter: (e) => e.data.status === 'laeuft', sort: (a, b) => b.updatedAt - a.updatedAt })?.[0];
  const map = useEntity<'map'>(combat?.data.mapId ?? stage.mapId);
  const party = useLiveQuery(async () => ((await db.entities.bulkGet(campaign?.data.party ?? [])).filter((e) => e && !e.deletedAt) as Entity<'character'>[]), [campaign?.data.party?.join()]);
  const travelling = !!useEntities('journey', { scope: 'kampagne', filter: (e) => /laeuft|unterwegs|aktiv/.test(String((e.data as any).status ?? '')) })?.length;
  return useMemo(() => {
    if (!book) return [];
    return ruleHints({ combat: combat?.data, map: map?.data, party, travelling, weather: campaign?.data.weather })
      .flatMap((h) => { const rule = book.byId.get(ruleId(h.slug)); return rule ? [{ ...h, rule: rule as Rule }] : []; });
  }, [book, combat, map, party, travelling, campaign]);
}
