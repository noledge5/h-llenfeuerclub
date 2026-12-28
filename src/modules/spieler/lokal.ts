import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSetting } from '@/core/db';
import { STAGE_DEFAULT, stageForPlayers, type StageState, type StageView } from '@/core/stage';
import type { Entity, Id } from '@/core/types';
import { combatForPlayers, type PublicRoll } from '@/core/visibility';
import { publicPuzzle } from '@/modules/raetsel/moves';
import { loadTable, publicGame } from '@/modules/raetsel/kneipe/tisch';
import { umfeld } from '@/modules/handel/umfeld';
import { ladeWelt, publicWorld } from '@/modules/welt/wandel/oeffentlich';
import { ortFuer } from './projektion';
import { WURF } from './boot';

/** The running fight of a campaign, preferably the one on the shown map. */
export async function laufenderKampf(campaignId: Id | null, mapId?: Id | null): Promise<Entity<'combat'> | undefined> {
  const all = (await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[];
  const live = all.filter((c) => !c.deletedAt && c.campaignId === campaignId && (c.data.status === 'laeuft' || c.data.status === 'pause')).sort((a, b) => b.updatedAt - a.updatedAt);
  return live.find((c) => mapId && c.data.mapId === mapId) ?? live[0];
}
/** What the group sees right now, out of this browser's database and already filtered. */
export async function ladeBuehne(campaignId: Id | null): Promise<StageView> {
  const stage = await getSetting<StageState>('stage', STAGE_DEFAULT), roll = await getSetting<PublicRoll | null>(WURF, null);
  const [campaign, entity] = await Promise.all([campaignId ? db.entities.get(campaignId) : undefined, stage.entityId ? db.entities.get(stage.entityId) : undefined]);
  const find = await umfeld(entity), welt = stage.mode === 'welt' ? await ladeWelt(stage.welt?.mapId, campaign as Entity<'campaign'>) : null;
  return stageForPlayers(stage, { campaign, entity, roll, ...ortFuer(entity, campaign, find), puzzle: publicPuzzle(entity), game: stage.mode === 'spiel' ? publicGame(await loadTable(campaignId)) : null, world: publicWorld(welt, stage.welt?.stand), combat: combatForPlayers(await laufenderKampf(campaignId, stage.mapId)) });
}
export const useBuehne = (campaignId: Id | null) => useLiveQuery(() => ladeBuehne(campaignId), [campaignId]);
