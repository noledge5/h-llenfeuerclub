import { setStage } from '@/core/stage';
import { updateEntity } from '@/core/db';
import { toast } from '@/core/store';
import type { Npc } from './logic';

/** Portrait on the players' screen. From now on the group knows this person (name, job, look, public text). */
export async function showPortrait(n: Npc, text = '') {
  const first = n.visibility !== 'players';
  if (first) await updateEntity(n.id, { visibility: 'players' });
  await setStage({ mode: 'dialog', entityId: n.id, title: n.name, text });
  toast(first ? `${n.name} ist jetzt für alle zu sehen.` : `${n.name} steht auf dem Spielerbildschirm.`, { tone: 'gut', action: { label: 'Wieder zudecken', run: () => { void hidePortrait(); if (first) void updateEntity(n.id, { visibility: 'dm' }); } } });
}
export const hidePortrait = () => setStage({ mode: 'titel', entityId: null, title: undefined, text: undefined });
