import { peekEntity } from '@/core/store';
import { EmptyState } from '@/ui';
import Raven from '~icons/game-icons/raven';
import { useMemory } from './daten';
import './gedaechtnis.css';

/** The few things worth knowing before the next scene. */
export default function Widget() {
  const m = useMemory(); if (m.loading) return null;
  if (!m.open.length) return <EmptyState icon={Raven} title="Nichts vergessen">Keine Widersprüche und kein loser Faden.</EmptyState>;
  const list = [...m.open].sort((a, b) => b.weight - a.weight).slice(0, 6), n = (k: string) => m.open.filter((x) => x.kind === k).length;
  return <div className="gd-widget"><a className="gd-w-zahlen" href="#/m/gedaechtnis">{([['widerspruch', 'Widerspruch', 'Widersprüche'], ['faden', 'loser Faden', 'lose Fäden'], ['vergessen', 'vermisst', 'vermisst']] as const).filter(([k]) => n(k)).map(([k, one, many]) => <span key={k} data-art={k}><b>{n(k)}</b> {n(k) === 1 ? one : many}</span>)}</a>
    <ul>{list.map((x) => <li key={x.id} data-art={x.kind}>{x.ids[0] ? <button type="button" onClick={() => peekEntity(x.ids[0])}>{x.title}</button> : <a href="#/m/automatik">{x.title}</a>}</li>)}</ul></div>;
}
