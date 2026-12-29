import { useSetting } from '@/core/hooks';
import type { Entity } from '@/core/types';
import { Button } from '@/ui';
import Phone from '~icons/lucide/smartphone';
import { RUNDE } from './boot';
import type { Runde } from './typen';
import { aendereRunde } from './verwaltung';

/** For the start of a fight: the phones of the group ask for their initiative. Only there while a round is open and somebody's hero has no value yet. */
export function HandyInitiative({ kampf }: { kampf: Entity<'combat'> }) {
  const [r] = useSetting<Runde | null>(RUNDE, null), da = Object.values(r?.teilnehmer ?? {}).filter((t) => t.online && !t.fern && t.characterId && kampf.data.combatants.some((c) => c.entityId === t.characterId && c.initiative === null));
  if (!r?.aktiv || !da.length) return null;
  const an = r.initiative === kampf.id;
  return <Button icon={Phone} pressed={an} onClick={() => void aendereRunde((x) => ({ ...x, initiative: an ? null : kampf.id }))}>{an ? `Warte auf ${da.length === 1 ? da[0].name : `${da.length} Handys`}` : 'Handys würfeln lassen'}</Button>;
}
