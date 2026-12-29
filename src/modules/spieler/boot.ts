import { on } from '@/core/bus';
import { db, setSetting } from '@/core/db';
import { type PublicRoll, rollForPlayers } from '@/core/visibility';

/** Settings of this module. */
export const WURF = 'spieler:wurf', WUERFE = 'spieler:wuerfe', RUNDE = 'spieler:runde', CHAT = 'spieler:chat', ZETTEL = 'spieler:zettel', ANTRAEGE = 'spieler:antraege', PORTRAETS = 'spieler:portraets', portraetDatei = (von: string) => `spieler:portraet-datei:${von}`;
/** Public rolls go into a setting, so the beamer window (own page, own bus) and the devices see them. */
export function bootSpieler() {
  on('dice.rolled', (r) => {
    const p = rollForPlayers(r);
    if (!p) return;
    void setSetting(WURF, p);
    void db.transaction('rw', db.kv, async () => { const old = ((await db.kv.get(WUERFE))?.value ?? []) as PublicRoll[]; await db.kv.put({ key: WUERFE, value: [p, ...old].slice(0, 20) }); });
  });
}
