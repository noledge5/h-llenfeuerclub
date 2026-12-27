import { on } from '@/core/bus';
import { setSetting } from '@/core/db';
import { rollForPlayers } from '@/core/visibility';

export const WURF = 'spieler:wurf';
/** Public rolls go into a setting, so the beamer window (own page, own bus) sees them through its live query. */
export function bootSpieler() {
  on('dice.rolled', (r) => { const p = rollForPlayers(r); if (p) void setSetting(WURF, p); });
}
