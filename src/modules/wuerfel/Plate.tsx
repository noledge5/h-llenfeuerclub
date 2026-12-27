import { useEffect, useState } from 'react';
import { parseDice, showDice, type Die } from '@/core/dice';
import { useEntity } from '@/core/hooks';
import { signed } from '@/core/rules';
import EyeOff from '~icons/lucide/eye-off';
import { DieShape, dieTone } from './DieShape';
import type { RollEvent } from './types';

const flat = (expr: string) => (parseDice(expr) ?? []).reduce((n, t) => n + (t.flat !== undefined ? t.sign * t.flat : 0), 0);
export const rollTitle = (r: RollEvent) => r.label || (r.dice.length === 1 ? `W${r.dice[0].sides}` : showDice(r.expr));

/** Single dice with the bonus. `tumble` lets the numbers run until the result stands (2D version). */
export function DiceLine({ dice, bonus = 0, size = 46, max = 24, tumble }: { dice: Die[] | RollEvent['dice']; bonus?: number; size?: number; max?: number; tumble?: boolean }) {
  const [, beat] = useState(0);
  useEffect(() => { if (!tumble) return; const t = setInterval(() => beat((n) => n + 1), 70); return () => clearInterval(t); }, [tumble]);
  const list = dice.slice(0, max);
  return <div className="wu-augen">
    {list.map((d, i) => <DieShape key={i} sides={d.sides} size={size} dropped={!tumble && d.dropped} tone={tumble ? undefined : dieTone(d)} className={tumble ? 'taumelt' : undefined} style={tumble ? { animationDelay: `${-i * 90}ms` } : undefined} value={tumble ? 1 + Math.floor(Math.random() * d.sides) : d.value} />)}
    {dice.length > max && <span className="wu-mehr">und {dice.length - max} weitere</span>}
    {!!bonus && <span className="wu-plus">{signed(bonus)}</span>}
  </div>;
}

/** What everybody at the table reads: label, formula, single dice, total. `rolling` = numbers still run. */
export function Plate({ rolls, rolling, still, blindView }: { rolls: RollEvent[]; rolling?: boolean; /** lies on the table instead of floating */ still?: boolean; /** players: blind rolls without any number */ blindView?: boolean }) {
  const who = useEntity(rolls.length === 1 ? rolls[0].characterId : null);
  const r = rolls[0];
  if (!r) return null;
  if (blindView && rolls.every((x) => x.blind)) return <div className="wu-tafel verdeckt" role="status"><EyeOff aria-hidden /><b className="wu-titel">Verdeckter Wurf</b><p>Die Spielleitung kennt das Ergebnis.</p></div>;
  const one = rolls.length === 1, crit = one ? r.crit : undefined, who1 = who?.name ?? r.by, by = who1 && r.label?.includes(who1) ? undefined : who1;
  return <div className={`wu-tafel${still ? ' liegt' : ''}${crit && !rolling ? ` ${crit}` : ''}${one ? '' : ' mehrere'}`} role="status" aria-live="polite">
    <div className="wu-kopf"><b className="wu-titel">{one ? rollTitle(r) : r.label ?? 'Gruppenwurf'}</b>{one && by && <span>{by}</span>}{r.secret && <span className="wu-geheim"><EyeOff aria-hidden />{r.blind ? 'blind' : 'geheim'}</span>}</div>
    {one ? <>
      <div className={`wu-summe${rolling ? ' rollt' : ''}`}>{rolling ? <span aria-hidden>?</span> : r.total}</div>
      {crit && !rolling && <div className="wu-krit">{crit === 'treffer' ? 'Natürliche 20' : 'Natürliche 1'}</div>}
      <div className="wu-formel">{showDice(r.expr)}</div>
      <DiceLine dice={r.dice} bonus={flat(r.expr)} size={r.dice.length > 8 ? 36 : 46} max={still ? 14 : 24} tumble={rolling} />
    </> : <ul className="wu-liste">{rolls.slice(0, 10).map((x) => <BatchRow key={x.id} roll={x} rolling={rolling} />)}{rolls.length > 10 && <li className="wu-mehr">und {rolls.length - 10} weitere</li>}</ul>}
  </div>;
}
function BatchRow({ roll: r, rolling }: { roll: RollEvent; rolling?: boolean }) {
  const who = useEntity(r.characterId);
  return <li className={r.crit && !rolling ? r.crit : undefined}><span>{who?.name ?? r.by ?? rollTitle(r)}</span><small>{rolling ? showDice(r.expr) : `${r.dice.map((d) => (d.dropped ? `(${d.value})` : d.value)).join(' ')}${flat(r.expr) ? ` ${signed(flat(r.expr))}` : ''}`}</small><b>{rolling ? '…' : r.total}</b></li>;
}
export { flat as flatBonus };
