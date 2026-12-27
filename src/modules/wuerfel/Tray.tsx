import { type KeyboardEvent, useEffect, useMemo, useRef } from 'react';
import { create } from 'zustand';
import { average, isDice, range, showDice } from '@/core/dice';
import { useEntities, useLog } from '@/core/hooks';
import { signed } from '@/core/rules';
import { moduleHref } from '@/core/router';
import { Button, IconButton, Segmented } from '@/ui';
import Close from '~icons/lucide/x';
import Repeat from '~icons/lucide/rotate-ccw';
import Table from '~icons/lucide/expand';
import Backspace from '~icons/lucide/delete';
import { DieShape } from './DieShape';
import { addBonus, addToFormula, formulaToPool, POOL_DICE } from './logic';
import { rollTitle } from './Plate';
import { quickRoll } from './state';
import type { Openness, RollEvent, RollMode } from './types';

interface FormState { formula: string; mode: RollMode; open: Openness; label: string }
/** Shared by tray, module and widget, so a half built pool is not lost. */
export const useForm = create<FormState>(() => ({ formula: '', mode: 'normal', open: 'offen', label: '' }));
const set = (p: Partial<FormState>) => useForm.setState(p);
/** 2d6+3 -> 2W6+3, still valid input */
export const german = (f: string) => f.replace(/d(?=[\d%])/gi, 'W').replace(/-/g, '−');
export const rollForm = () => { const f = useForm.getState(), expr = f.formula.trim() || '1d20'; if (isDice(expr)) quickRoll(expr.replace(/w/gi, 'd').replace(/−/g, '-'), { mode: f.mode, openness: f.open, label: f.label.trim() || undefined }); };
export const MODES: { value: RollMode; label: string }[] = [{ value: 'nachteil', label: 'Nachteil' }, { value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }];
export const OPENNESS: { value: Openness; label: string }[] = [{ value: 'offen', label: 'Offen' }, { value: 'blind', label: 'Blind' }, { value: 'geheim', label: 'Geheim' }];
export const OPENNESS_TEXT: Record<Openness, string> = { offen: 'Alle sehen den Wurf.', blind: 'Die Spielenden sehen nur, dass gewürfelt wurde.', geheim: 'Die Spielenden erfahren nichts davon.' };

/** Tap dice to build the pool, or type a formula. */
export function PoolBuilder({ big }: { big?: boolean }) {
  const f = useForm(), input = useRef<HTMLInputElement>(null);
  const pool = formulaToPool(f.formula), ok = !f.formula.trim() || isDice(f.formula);
  const info = useMemo(() => { if (!f.formula.trim() || !isDice(f.formula)) return ''; const [a, b] = range(f.formula); return `${a} bis ${b}, im Schnitt ${average(f.formula).toLocaleString('de-DE', { maximumFractionDigits: 1 })}`; }, [f.formula]);
  return <div className="wu-bau">
    <div className={`wu-reihe${big ? ' gross' : ''}`} role="group" aria-label="Würfel sammeln">
      {POOL_DICE.map((s) => { const n = pool?.pool[s] ?? 0; return <button type="button" key={s} className={n ? 'an' : undefined} aria-label={`W${s} dazu${n ? `, ${n} liegen bereit` : ''}`} title="Tippen: dazu. Rechtsklick: weg." onClick={() => set({ formula: german(addToFormula(f.formula, s)) })} onContextMenu={(e) => { e.preventDefault(); if (n) set({ formula: german(addToFormula(f.formula, s, -1)) }); }}>
        <DieShape sides={s} size={big ? 58 : 42} /><span>W{s}</span>{n > 0 && <b>{n}</b>}
      </button>; })}
    </div>
    <div className="wu-zeile">
      <button type="button" className="wu-schritt" aria-label="Bonus verringern" onClick={() => set({ formula: german(addBonus(f.formula || '1d20', -1)) })}>−1</button>
      <input ref={input} className={`eingabe wu-eingabe${ok ? '' : ' falsch'}`} aria-label="Würfelformel" aria-invalid={!ok} placeholder="1W20" autoComplete="off" spellCheck={false} value={f.formula} onChange={(e) => set({ formula: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); rollForm(); } }} />
      <button type="button" className="wu-schritt" aria-label="Bonus erhöhen" onClick={() => set({ formula: german(addBonus(f.formula || '1d20', 1)) })}>+1</button>
      <IconButton icon={Backspace} label="Formel leeren" disabled={!f.formula} onClick={() => { set({ formula: '' }); input.current?.focus(); }} />
    </div>
    <p className={`wu-info${ok ? '' : ' falsch'}`}>{ok ? info || 'Ohne Auswahl rollt ein W20.' : 'So geht es: 2W6+3, 4W6kh3 (die 3 besten), 6W6! (explodierend)'}</p>
  </div>;
}
export function RollModes({ stacked }: { stacked?: boolean }) {
  const f = useForm();
  return <div className={`wu-arten${stacked ? ' stapelt' : ''}`}><Segmented label="Vorteil oder Nachteil" value={f.mode} onChange={(mode) => set({ mode })} options={MODES} /><Segmented label="Wer sieht den Wurf" value={f.open} onChange={(open) => set({ open })} options={OPENNESS} /></div>;
}
export const rollAgain = (p: RollEvent) => quickRoll(p.expr, { label: p.label, by: p.by, characterId: p.characterId, openness: p.blind ? 'blind' : p.secret ? 'geheim' : 'offen', mode: p.dice.length === 2 && /^\s*1?[dw]20/i.test(p.expr) ? (p.dice.find((d) => d.dropped)!.value <= p.dice.find((d) => !d.dropped)!.value ? 'vorteil' : 'nachteil') : 'normal' });

export function Tray({ onClose }: { onClose: () => void }) {
  const f = useForm(), box = useRef<HTMLDivElement>(null);
  const log = useLog({ type: 'dice.rolled', limit: 5 }), macros = useEntities('dicepreset');
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLButtonElement>('.wu-wurf')?.focus();
    const f = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!box.current?.contains(t) && !t.closest?.('.wu-knopf')) onClose(); };
    addEventListener('pointerdown', f); return () => { removeEventListener('pointerdown', f); before?.focus?.(); };
  }, []);
  const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
  const latest = log?.[0]?.payload as RollEvent | undefined;
  return <div ref={box} className="wu-schale" role="dialog" aria-label="Würfelschale" onKeyDown={keys}>
    <header><b>Würfelschale</b><a className="knopf geist klein nur-icon" href={moduleHref('wuerfel')} aria-label="Großer Würfeltisch" title="Großer Würfeltisch" onClick={onClose}><Table aria-hidden /></a><IconButton size="klein" icon={Close} label="Schließen" onClick={onClose} /></header>
    <PoolBuilder />
    <RollModes />
    <div className="wu-los"><Button variant="haupt" size="gross" className="wu-wurf" disabled={!!f.formula.trim() && !isDice(f.formula)} onClick={rollForm}>{f.formula.trim() && isDice(f.formula) ? `${german(f.formula)} würfeln` : 'W20 würfeln'}</Button><Button size="gross" icon={Repeat} aria-label="Letzten Wurf wiederholen" title={latest ? `Nochmal: ${rollTitle(latest)}` : 'Noch nichts gewürfelt'} disabled={!latest} onClick={() => latest && rollAgain(latest)} /></div>
    {!!macros?.length && <div className="wu-makros" aria-label="Makros">{[...macros].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || Number(!a.campaignId) - Number(!b.campaignId) || (a.data.order ?? 99) - (b.data.order ?? 99)).slice(0, 8).map((m) => <button type="button" key={m.id} style={{ '--m': m.data.color } as any} title={showDice(m.data.formula)} onClick={() => quickRoll(m.data.formula, { label: m.name, mode: m.data.mode, openness: m.data.openness && m.data.openness !== 'offen' ? m.data.openness : f.open })}>{m.name}</button>)}</div>}
    {!!log?.length && <ul className="wu-letzte" aria-label="Letzte Würfe">{log.map((e) => { const p = e.payload as RollEvent; return <li key={e.id}><button type="button" title="Nochmal würfeln" onClick={() => rollAgain(p)}><span>{rollTitle(p)}</span><small>{p.dice.slice(0, 6).map((d) => d.value).join(' ')}{p.dice.length > 6 ? ' …' : ''}</small><b className={p.crit}>{p.total}</b></button></li>; })}</ul>}
  </div>;
}
export { signed };
