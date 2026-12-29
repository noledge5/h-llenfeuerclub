import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { useEntity } from '@/core/hooks';
import { damageName, signed } from '@/core/rules';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Combatant, CombatState, Entity, Id, Token } from '@/core/types';
import { combatantFor, fightOn, hit } from '@/modules/spieltisch/aktionen';
import { remember } from '@/modules/spieltisch/verlauf';
import { Button, IconButton } from '@/ui';
import SwordsIcon from '~icons/game-icons/crossed-swords';
import Next from '~icons/lucide/chevrons-right';
import { rueckgaengig, type Tat, tu, useOptionen } from './aktionen';
import { ausBogen, ausWerten, type Zeile } from './aktionswerte';
import * as L from './logik';
import { Wurf } from './Wurf';
import './kampf.css';

/** The fight comes to the table: attacks of the chosen figure, the roll against a target and the change of turns. Loaded by the table when it is needed. */
const useKampf = (mapId: Id) => useLiveQuery(() => fightOn(mapId), [mapId]);
const laeuft = (f?: Entity<'combat'>) => f?.data.status === 'laeuft' || f?.data.status === 'pause';
const w = (dice: string) => dice.replace(/d/gi, 'W').replace(/-/g, '−');

/** One step in the fight that the undo of the table takes back too. */
async function schritt(mapId: Id, kampf: Id, label: string, tat: Tat) {
  const letzter = async () => (await db.versions.where('entityId').equals(kampf).primaryKeys()).sort((a, b) => Number(b) - Number(a))[0];
  const r = await tu(kampf, tat);
  if (!r) return r;
  let stand = await letzter();
  remember(mapId, label, async (back) => {
    if (back) { if ((await letzter()) !== stand) { toast('Im Kampf ist seitdem mehr geschehen. Nimm es dort Schritt für Schritt zurück.', { tone: 'warnung' }); return; } await rueckgaengig(kampf); }
    else { await tu(kampf, tat); stand = await letzter(); }
  });
  return r;
}
const sage = (hints: L.Hinweis[], kampf?: Id) => { for (const h of hints.slice(0, 3)) toast(h.text, { tone: 'warnung', ...(kampf && h.art !== 'zustand' ? { action: { label: 'Zum Kampf', run: () => { location.hash = `#/m/kampf/${kampf}`; } } } : {}) }); };

/** Everything the figure can do that hits, burns or asks for a saving throw. */
export function Taten({ token, entity, onTat }: { token: Token; entity?: Entity<any>; onTat: (z: Zeile) => void }) {
  const block = useEntity<any>(entity?.kind === 'npc' ? entity.data.statblockId : null), held = entity?.kind === 'character', d: any = block?.data ?? entity?.data ?? {}, g = d.gestalt;
  const bogen = useLiveQuery(async () => { if (!held) return null; const g = async (ids: (Id | null | undefined)[]) => (await db.entities.bulkGet(ids.filter(Boolean) as Id[])).filter(Boolean) as Entity<any>[]; return { items: await g(d.inventory?.map((i: any) => i.itemId) ?? []), spells: await g(d.spells?.map((i: any) => i.spellId) ?? []) }; }, [held, entity?.id, entity?.updatedAt]);
  const list = (g ? ausWerten(g.block) : held ? (bogen ? ausBogen(entity as Entity<'character'>, bogen.items, bogen.spells) : []) : entity ? ausWerten(d) : []).filter((z) => z.a.attack || z.a.damage?.length || z.a.area);
  if (!list.length) return null;
  return <div className="st-taten">{list.map((z, i) => <span key={i} className="st-angriff" title={z.a.text}>
    <button type="button" onClick={() => onTat(z)}><b>{z.a.name}</b><small>{z.a.attack ? signed(z.a.attack.bonus) : z.a.area ? `${z.a.area.size.toLocaleString('de-DE')} m` : z.a.save ? `SG ${z.a.save.dc}` : 'Schaden'}</small></button>
    {!!z.a.damage?.length && isDice(z.a.damage[0].dice) && <button type="button" aria-label={`Schaden von ${z.a.name} würfeln`} title="Nur den Schaden würfeln" onClick={() => z.a.damage!.forEach((x) => isDice(x.dice) && roll(x.dice, { label: `${z.a.name}, ${damageName(x.type)}`, by: token.name }))}>{w(z.a.damage[0].dice)}</button>}
  </span>)}</div>;
}

/** From the chosen attack to the damage on the target. Works with and without a running fight. */
export function Angriff({ mapId, tokens, von, zeile, ziel, tipp, vorwahl, abstand, onZiel, onDone }: { mapId: Id; tokens: Token[]; von: Id; zeile: Zeile; ziel: Id | null; /** a figure was tapped on the map */ tipp?: { id: Id; n: number }; /** figures inside the area */ vorwahl?: Id[]; abstand: (a: Id, b: Id) => number | undefined; onZiel: (token: Id | null) => void; onDone: () => void }) {
  const kampf = useKampf(mapId), [opt] = useOptionen(), echt = laeuft(kampf);
  // without a running fight the figures on the table stand in for one
  const stamp = tokens.map((t) => `${t.id}${t.hp}${t.dead}${t.conditions}`).join();
  const frei = useLiveQuery(async (): Promise<CombatState> => ({ status: 'laeuft', mapId, round: 1, turn: 0, log: [], combatants: await Promise.all(tokens.map(async (t) => ({ ...(await combatantFor(t)), id: t.id }))) }), [stamp, mapId]);
  const s = echt ? kampf!.data : frei, ich = s?.combatants.find((c) => c.tokenId === von), opfer = s?.combatants.find((c) => c.tokenId === ziel);
  useEffect(() => { sound.sfx('schwert'); }, []);
  if (!s) return null;
  if (!ich) return <div className="kampf-hinweis"><b>Diese Figur kämpft noch nicht mit.</b><p>Wähle sie an und tippe auf „Kampf“, dann kommt sie dazu.</p><Button size="klein" onClick={onDone}>Schließen</Button></div>;
  const figur = (id: Id | null | undefined) => s.combatants.find((c) => c.id === id)?.tokenId ?? null, dem = (t: Id) => s.combatants.find((c) => c.tokenId === t)?.id;
  const tue = async (tat: Tat): Promise<L.Schritt | undefined> => {
    if (echt) return schritt(mapId, kampf!.id, `${ich.name}: ${zeile.a.name}`, tat);
    const r = tat(s), step: L.Schritt = 'state' in r ? r : { state: r, events: [], hints: [] };
    for (const e of step.events) if (e.type === 'creature.damaged') await hit(mapId, e.payload.tokenId!, -e.payload.amount);
    return { ...step, hints: step.hints.filter((h) => h.art === 'konzentration') };
  };
  return <Wurf id={kampf?.id ?? ''} s={s} von={ich} z={zeile} zielId={opfer?.id ?? null} opt={opt} tue={tue} vorwahl={vorwahl?.map(dem).filter((x): x is Id => !!x)} tipp={tipp && dem(tipp.id) ? { id: dem(tipp.id)!, n: tipp.n } : undefined} weite={(c) => (c.tokenId ? abstand(von, c.tokenId) : undefined)} onZiel={(id) => onZiel(figur(id))} onDone={onDone} onHints={(h) => sage(h, echt ? kampf!.id : undefined)} />;
}

/** Whose turn it is, and on to the next one, without leaving the table. */
export function Zug({ mapId, onDran, start }: { mapId: Id; /** the figure that acts now */ onDran: (token: Id) => void; /** opens or prepares the fight */ start: () => void }) {
  const kampf = useKampf(mapId), [opt] = useOptionen(), [busy, setBusy] = useState(false), taste = useRef<() => void>(() => undefined);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key.toLowerCase() !== 't' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable], [role=dialog]')) return; taste.current(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  taste.current = () => undefined;
  if (!kampf || !laeuft(kampf)) return <Button variant="haupt" icon={SwordsIcon} onClick={start}>Kampf</Button>;
  const s = kampf.data, akt = L.aktiv(s), zeige = (c?: Combatant) => c?.tokenId && onDran(c.tokenId);
  const weiter = async () => { setBusy(true); const r = await schritt(mapId, kampf.id, 'Nächster Zug', (x) => L.naechster(x.status === 'pause' ? L.fortsetze(x) : x, Date.now(), { dauern: opt.dauern, wellen: opt.wellen })).finally(() => setBusy(false)); if (r) { zeige(L.aktiv(r.state)); sage(r.hints, kampf.id); } };
  taste.current = () => { if (!busy) void weiter(); };
  return <>
    <button type="button" className="st-dran" onClick={() => zeige(akt)} title="Diese Figur zeigen"><small>Runde {s.round}</small><b>{akt?.name}</b></button>
    <Button variant="haupt" icon={Next} disabled={busy} title="Weiter zum nächsten Zug (T)" onClick={() => void weiter()}>Weiter</Button>
    <IconButton icon={SwordsIcon} label="Zum Kampf" onClick={() => { location.hash = `#/m/kampf/${kampf.id}`; }} />
  </>;
}
