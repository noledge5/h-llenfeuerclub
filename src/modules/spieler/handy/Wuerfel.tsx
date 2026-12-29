import { useEffect, useRef, useState } from 'react';
import { doubleDice } from '@/core/dice';
import type { PublicRoll } from '@/core/visibility';
import { Button, IconButton, NumberInput, Segmented } from '@/ui';
import Close from '~icons/lucide/x';
import type { PublicTat } from '../tat';
import { Blende, type Modus, W, type Wurfbitte } from './teile';

const ARTEN = [4, 6, 8, 10, 12, 20, 100];
/** Free dice, and what the table rolled last. */
export function Becher({ wuerfe, wurf, darf, onClose }: { wuerfe: PublicRoll[]; wurf: Wurfbitte; darf: boolean; onClose: () => void }) {
  const [zahl, setZahl] = useState<Record<number, number>>({}), [plus, setPlus] = useState(0), [mode, setMode] = useState<Modus>('normal'), da = ARTEN.filter((s) => zahl[s]);
  const expr = da.map((s) => `${zahl[s]}d${s}`).join('+') + (plus ? (plus > 0 ? `+${plus}` : plus) : ''), einer = zahl[20] === 1;
  return <Blende title="Würfel" onClose={onClose} footer={<div className="rd-tatfuss"><Button variant="haupt" size="gross" disabled={!da.length || !darf} onClick={() => { wurf(expr, 'Freier Wurf', einer ? mode : 'normal'); onClose(); }}>{!darf ? 'Gerade würfelt die Spielleitung' : da.length ? `${W(expr)} würfeln` : 'Tippe Würfel an'}</Button>{!!da.length && <Button variant="geist" onClick={() => { setZahl({}); setPlus(0); }}>Leeren</Button>}</div>}><div className="rd-tat">
    <div className="rd-becher">{ARTEN.map((s) => <button key={s} type="button" aria-label={`W${s} dazu, jetzt ${zahl[s] ?? 0}`} onClick={() => setZahl((z) => ({ ...z, [s]: Math.min(20, (z[s] ?? 0) + 1) }))}><b>W{s}</b>{!!zahl[s] && <em>{zahl[s]}</em>}</button>)}</div>
    <div className="reihe"><span>Dazu</span><NumberInput label="Dazu" value={plus} min={-20} max={40} onChange={setPlus} /></div>
    {einer && <Segmented label="Wurf" value={mode} onChange={setMode} options={[{ value: 'nachteil', label: 'Nachteil' }, { value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }]} />}
    {!!wuerfe.length && <><h3>Zuletzt am Tisch</h3><ol className="rd-wuerfe">{wuerfe.slice(0, 12).map((r) => <li key={r.id} className={r.crit}><b>{r.total}</b><span>{r.label ?? W(r.expr)}<small>{r.by}</small></span></li>)}</ol></>}
  </div></Blende>;
}

/**
 * The result, big enough for the hand. A deed shows its whole way: roll, hit, damage, answer. Counted from the moment it
 * arrives, because the clock of a phone may be off.
 */
export function Ergebnis({ wuerfe, taten, name, danach, wurf, stumm }: { /** undefined until the first ones have arrived */ wuerfe?: PublicRoll[]; taten?: PublicTat[]; name?: string; danach: { label: string; expr: string; schaden: string } | null; wurf: Wurfbitte; /** the stage shows dice itself or hides them */ stumm: boolean }) {
  const r = wuerfe?.[0], t = taten?.[0], tKey = t && `${t.id}:${t.stand}`, seen = useRef<{ r?: string | null; t?: string | null }>({}), [show, setShow] = useState<'r' | 't' | null>(null);
  useEffect(() => { if (!taten) return; if (seen.current.t !== undefined && (tKey ?? null) !== seen.current.t) setShow(tKey && t!.stand !== 'weg' ? 't' : null); seen.current.t = tKey ?? null; }, [!taten, tKey]);
  // the dice of a deed are already on its card
  useEffect(() => { if (!wuerfe) return; if (r && seen.current.r !== undefined && r.id !== seen.current.r && !(t && Math.abs(r.at - t.at) < 2500 && r.by === name) && !stumm) setShow('r'); seen.current.r = r?.id ?? null; }, [!wuerfe, r?.id]);
  useEffect(() => { if (!show || (show === 't' && t?.stand === 'offen')) return; const x = setTimeout(() => setShow(null), 8000); return () => clearTimeout(x); }, [show, r?.id, tKey]);
  // the game master's word stands above the die
  const krit = t && !(t.krit === 'patzer' && t.trifft) && !(t.krit === 'treffer' && t.trifft === false) ? t.krit : undefined;
  if (show === 't' && t) return <div className={`rd-ergebnis ${krit ?? ''} ${t.trifft === true ? 'ja' : t.trifft === false ? 'nein' : ''}`} role="status">
    {t.wurf !== undefined ? <b>{t.wurf}</b> : t.summe !== undefined && <b>{t.summe}</b>}<div><strong>{krit === 'treffer' ? 'Natürliche 20!' : krit === 'patzer' ? 'Natürliche 1' : t.trifft === true ? 'Treffer!' : t.trifft === false ? 'Daneben' : t.stand === 'offen' && t.an.length ? `Gegen ${t.an.join(', ')}` : t.name}</strong><span>{[t.name, t.stand === 'offen' && t.wurf !== undefined && t.summe !== undefined && `${t.summe} Schaden, wenn es trifft`].filter(Boolean).join(', ')}</span><small>{t.stand === 'offen' ? 'Die Spielleitung schaut drauf …' : t.ergebnis}</small></div><IconButton icon={Close} label="Ergebnis schließen" onClick={() => setShow(null)} /></div>;
  if (show !== 'r' || !r) return null;
  const plus = r.total === '?' ? 0 : r.total - r.dice.reduce((a, d) => a + (d.dropped ? 0 : d.value), 0), mein = r.by === name, weiter = mein && danach && r.label === danach.label && r.crit !== 'patzer';
  return <div className={`rd-ergebnis ${r.crit ?? ''}${mein ? '' : ' fremd'}`} role="status"><b>{r.total}</b><div><strong>{r.crit === 'treffer' ? 'Natürliche 20!' : r.crit === 'patzer' ? 'Natürliche 1' : r.label ?? W(r.expr)}</strong><span>{[!mein && r.by, r.crit && r.label, r.dice.length > 0 && r.dice.slice(0, 10).map((d) => (d.dropped ? `(${d.value})` : d.value)).join(' + ') + (plus ? ` ${plus > 0 ? '+' : '−'} ${Math.abs(plus)}` : '')].filter(Boolean).join(', ')}</span></div>
    {weiter && <Button variant="gefahr" onClick={() => { wurf(r.crit === 'treffer' ? doubleDice(danach.expr) : danach.expr, danach.schaden, 'normal'); setShow(null); }}>Schaden</Button>}<IconButton icon={Close} label="Ergebnis schließen" onClick={() => setShow(null)} /></div>;
}
