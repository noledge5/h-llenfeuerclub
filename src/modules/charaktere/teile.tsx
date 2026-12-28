import { faceOf, focusOf } from '@/core/portrait';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { emit } from '@/core/bus';
import { emitPowers } from '@/core/homebrew';
import { updateEntity } from '@/core/db';
import { roll, type RollResult } from '@/core/dice';
import { useAssetUrl } from '@/core/assets';
import { abilityName, signed } from '@/core/rules';
import { toast } from '@/core/store';
import type { Ability, CharacterData, Entity } from '@/core/types';
import { itemsOf } from './bauen';
import { classColor, classIcon } from './symbole';
import { autoDisadvantage, deriveCharacter, type Derived, heal, type ItemMap, takeDamage } from './regeln';

export type Hero = Entity<'character'>;
export type RollMode = 'normal' | 'vorteil' | 'nachteil';
export const german = (dice: string) => dice.replace(/(\d)d(\d)/g, '$1W$2').replace(/-/g, '−');
const EMPTY: ItemMap = new Map();
export function useDerived(e: Hero): { x: Derived; items: ItemMap } {
  const key = (e.data.inventory ?? []).map((i) => i.itemId).join();
  const items = useLiveQuery(() => itemsOf(e.data), [key]) ?? EMPTY;
  return { items, x: useMemo(() => deriveCharacter(e, items), [e, items]) };
}
/** Every change of the sheet goes through here. The function may change the copy or return a new one. */
export async function change(id: string, f: (d: CharacterData) => CharacterData | void) {
  let before: CharacterData | undefined;
  const e = await updateEntity<'character'>(id, (x) => { before = { ...x.data, resources: structuredClone(x.data.resources ?? []) }; const n = f(x.data); if (n) x.data = n; });
  if (e && before) emitPowers(e, before, e.data);
  return e;
}

export async function hurt(e: Hero, amount: number, crit = false) {
  if (!amount) return;
  let r: ReturnType<typeof takeDamage> | undefined;
  await change(e.id, (d) => { r = takeDamage(d, amount, crit); return r.data; });
  if (!r) return;
  emit('creature.damaged', { entityId: e.id, name: e.name, amount, hp: r.data.hp, maxHp: r.data.maxHp, crit });
  if (r.shape) toast(`${e.name} verliert die Gestalt (${r.shape.name}).`);
  if (r.dead) toast(`${e.name} ist gestorben.`, { tone: 'gefahr' });
  else if (r.down) toast(`${e.name} fällt auf 0 TP. Jetzt zählen Todesrettungswürfe.`, { tone: 'gefahr' });
  else if (r.concentrationDc) { const dc = r.concentrationDc; toast(`Konzentration auf ${e.data.concentration}: KON-Rettungswurf SG ${dc}`, { tone: 'warnung', action: { label: 'Würfeln', run: () => void concentration(e, dc) } }); }
}
async function concentration(e: Hero, dc: number) {
  const x = deriveCharacter(e, await itemsOf(e.data));
  const r = roll(d20(x.saves.con.value, x.d20), { label: `Konzentration (SG ${dc})`, characterId: e.id, by: e.name });
  if (r.total >= dc) toast(`${r.total}: Die Konzentration hält.`, { tone: 'gut' });
  else { await change(e.id, (d) => { d.concentration = null; }); toast(`${r.total}: Der Zauber bricht ab.`, { tone: 'gefahr' }); }
}
export async function mend(e: Hero, amount: number) {
  if (!amount) return;
  let hp = 0;
  await change(e.id, (d) => { const n = heal(d, amount); hp = n.hp; return n; });
  emit('creature.healed', { entityId: e.id, name: e.name, amount, hp, maxHp: e.data.maxHp });
}
export const d20 = (value: number, extra = 0) => { const n = value + extra; return `1d20${n ? (n > 0 ? `+${n}` : `${n}`) : ''}`; };

/** Tap rolls. Long press, right click or shift offers advantage and disadvantage. */
export function RollButton({ hero, expr, label, what, skill, className, children, title, onRolled, plain, adv }: { hero: Hero; expr: string; label: string; what?: 'probe' | 'angriff' | 'rettung'; skill?: string; className?: string; children: ReactNode; title?: string; onRolled?: (r: RollResult) => void; plain?: boolean; adv?: boolean }) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null), timer = useRef<any>(0), held = useRef(false);
  const go = async (mode?: RollMode) => {
    setMenu(null);
    const why = what ? autoDisadvantage(hero.data, what, skill, await itemsOf(hero.data)) : null;
    // advantage and disadvantage cancel each other out
    const bad = mode === undefined ? !!why : mode === 'nachteil', good = mode === undefined ? !!adv : mode === 'vorteil';
    const m: RollMode = bad === good ? 'normal' : bad ? 'nachteil' : 'vorteil';
    const r = roll(expr, { label: m === 'normal' ? label : `${label} (${m === 'vorteil' ? 'Vorteil' : `Nachteil${mode === undefined && why ? `, ${why}` : ''}`})`, mode: m, characterId: hero.id, by: hero.name });
    onRolled?.(r);
  };
  const open = (e: { clientX: number; clientY: number }) => setMenu({ x: Math.min(e.clientX, innerWidth - 190), y: Math.min(e.clientY, innerHeight - 170) });
  return <>
    <button type="button" className={`cb-wurf ${className ?? ''}`} title={title ?? `${label}: ${german(expr)}${plain ? '' : '. Lange drücken für Vorteil oder Nachteil'}`} onContextMenu={(e) => { if (!plain) { e.preventDefault(); open(e); } }}
      onPointerDown={(e) => { held.current = false; if (plain) return; const p = { clientX: e.clientX, clientY: e.clientY }; timer.current = setTimeout(() => { held.current = true; open(p); }, 450); }} onPointerUp={() => clearTimeout(timer.current)} onPointerLeave={() => clearTimeout(timer.current)}
      onClick={(e) => { if (held.current) { held.current = false; return; } if (e.shiftKey && !plain) open(e); else void go(); }}>{children}</button>
    {menu && <RollMenu at={menu} label={label} onPick={(m) => void go(m)} onClose={() => setMenu(null)} />}
  </>;
}
function RollMenu({ at, label, onPick, onClose }: { at: { x: number; y: number }; label: string; onPick: (m: RollMode) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('button')?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }, p = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); }; addEventListener('keydown', k); addEventListener('pointerdown', p); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', p); }; }, []);
  return createPortal(<div ref={box} className="cb-menue" role="menu" aria-label={label} style={{ left: at.x, top: at.y }}><b>{label}</b><button type="button" role="menuitem" onClick={() => onPick('vorteil')}>Mit Vorteil</button><button type="button" role="menuitem" onClick={() => onPick('normal')}>Normal</button><button type="button" role="menuitem" onClick={() => onPick('nachteil')}>Mit Nachteil</button></div>, document.body);
}
export const abilityRoll = (a: Ability) => `${abilityName(a)}-Probe`;
export { signed };

export function Portrait({ hero, size, className }: { hero: Pick<Hero, 'image' | 'data' | 'name'>; size?: number; className?: string }) {
  const big = className === 'gross', url = useAssetUrl(big ? hero.image : faceOf(hero)), id = hero.data.classes?.[0]?.id, I = classIcon(id);
  return <span className={`cb-portrait ${className ?? ''}`} style={{ '--klasse': classColor(id), ...(size ? { width: size, height: size } : {}) } as any}>{url ? <img src={url} alt="" style={focusOf(hero)} /> : <I aria-hidden />}</span>;
}
/** Used charges as pips; tap fills or empties. */
export function Pips({ max, used, onChange, label, gem }: { max: number; used: number; onChange: (used: number) => void; label: string; gem?: boolean }) {
  if (max >= 99) return <b className="cb-frei">unbegrenzt</b>;
  if (max > 10) return <span className="cb-vorrat"><button type="button" aria-label={`${label} ausgeben`} onClick={() => onChange(Math.min(max, used + 1))}>−</button><b>{max - used}<small> / {max}</small></b><button type="button" aria-label={`${label} zurückgeben`} onClick={() => onChange(Math.max(0, used - 1))}>+</button></span>;
  const left = max - used;
  return <span className={gem ? 'cb-gemmen' : 'cb-perlen'} role="group" aria-label={`${label}: ${left} von ${max} übrig`}>{Array.from({ length: max }, (_, i) => <button key={i} type="button" className={i < left ? 'voll' : ''} aria-label={i < left ? `${label} ausgeben` : `${label} zurückgeben`} onClick={() => onChange(i < left ? used + 1 : used - 1)} />)}</span>;
}
