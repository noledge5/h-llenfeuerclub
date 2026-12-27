import type { CSSProperties } from 'react';
import Flame from '~icons/game-icons/fluffy-flame';
import type { Urteil } from './rechnen';
import './begegnungen.css';

const zahl = (n: number) => n.toLocaleString('de-DE');
/** The heat of the fight: a bed of embers with the budget marks of the party, the flame stands at the current value. */
export function Glut({ u, klein }: { u: Urteil; klein?: boolean }) {
  const top = Math.max(u.marken[u.marken.length - 1].xp * 1.3, u.gewertet * 1.08, 1), p = (n: number) => `${Math.min(100, (n / top) * 100)}%`;
  return <div className={`glut glut-${u.grad}${klein ? ' klein' : ''}`} style={{ '--p': p(u.gewertet) } as CSSProperties} role="meter" aria-label="Schwierigkeit" aria-valuenow={u.gewertet} aria-valuemin={0} aria-valuemax={Math.round(top)} aria-valuetext={u.stufe}>
    <div className="glut-kopf"><strong>{u.stufe}</strong><span>{zahl(u.xp)} EP{u.faktor !== 1 ? `, gewertet ${zahl(u.gewertet)} (mal ${String(u.faktor).replace('.', ',')})` : ''}</span></div>
    <div className="glut-bett"><i /><Flame aria-hidden />{u.marken.map((m) => <span key={m.name} style={{ left: p(m.xp) }}><b>{m.name}</b>{!klein && <small>{zahl(m.xp)}</small>}</span>)}</div></div>;
}
