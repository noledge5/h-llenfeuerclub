import { on } from '@/core/bus';
import { getSetting, setSetting } from '@/core/db';
import { SCREEN, screenKey, type ScreenState } from './types';

/** Fight starts: the screen changes to the fight layout. Fight ends: back to the one before. Works in every window. */
export function startScreenListener() {
  on('combat.started', (_p, msg) => { void change(msg.campaignId, (s) => (s.autoFight && s.active !== 'kampf' ? { ...s, before: s.active, active: 'kampf' } : s)); });
  on('combat.ended', (_p, msg) => { void change(msg.campaignId, (s) => (s.autoFight && s.autoBack && s.active === 'kampf' && s.before ? { ...s, active: s.before, before: undefined } : s)); });
}
async function change(campaign: string | null, f: (s: ScreenState) => ScreenState) {
  const old = { ...SCREEN, ...(await getSetting<Partial<ScreenState>>(screenKey(campaign), {})) }, next = f(old);
  if (next !== old) await setSetting(screenKey(campaign), next);
}
