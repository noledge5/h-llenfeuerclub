import { useLog } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { DieShape } from './DieShape';
import { POOL_DICE } from './logic';
import { DiceLine, flatBonus, rollTitle } from './Plate';
import { quickRoll } from './state';
import { RollModes, useForm } from './Tray';
import type { RollEvent } from './types';
import './wuerfel.css';

/** One tap = one roll. */
export default function QuickWidget(_: WidgetProps) {
  const f = useForm(), last = useLog({ type: 'dice.rolled', limit: 1 })?.[0]?.payload as RollEvent | undefined;
  return <div className="wu-schnell">
    <div className="wu-reihe" role="group" aria-label="Sofort würfeln">{POOL_DICE.map((s) => <button type="button" key={s} aria-label={`W${s} würfeln`} onClick={() => quickRoll(`1d${s}`, { mode: f.mode, openness: f.open })}><DieShape sides={s} size={40} /><span>W{s}</span></button>)}</div>
    <div className="wu-schnell-erg" role="status">{last ? <><b className={last.crit}>{last.total}</b><div><strong>{rollTitle(last)}</strong><DiceLine dice={last.dice} bonus={flatBonus(last.expr)} size={28} max={6} /></div></> : <span className="leise">Tippe auf einen Würfel, er rollt sofort.</span>}</div>
    <RollModes />
  </div>;
}
