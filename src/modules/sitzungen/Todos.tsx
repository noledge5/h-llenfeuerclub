import { useRef, useState } from 'react';
import Todo from '~icons/game-icons/checklist';
import Grip from '~icons/lucide/grip-vertical';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { createEntity, deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, EmptyState, IconButton, TextInput } from '@/ui';
import { byOrder, daysUntil, orderAt, type Todo as TodoEntity, whenText } from './logic';

const iso = (ms?: number | null) => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Drag by the handle, or arrow keys on it. The order is written once, on release. */
export function TodoList({ compact, focus }: { compact?: boolean; focus?: Id }) {
  const cid = useCampaignId(), all = useEntities('todo', { scope: 'kampagne', sort: byOrder });
  const [t, setT] = useState(''), [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const box = useRef<HTMLUListElement>(null);
  if (!all) return null;
  const open = all.filter((x) => !x.data.done), done = all.filter((x) => x.data.done);
  const add = () => { if (!t.trim() || !cid) return; void createEntity('todo', { name: t.trim(), campaignId: cid, data: { done: false, order: Math.max(0, ...open.map((x) => x.data.order ?? x.createdAt)) + 1000 } }); setT(''); };
  const drop = (from: number, to: number) => { if (from !== to && to >= 0 && to < open.length) void updateEntity<'todo'>(open[from].id, { data: { order: orderAt(open, from, to) } }, { version: false }); };
  const over = (y: number) => { const r = [...(box.current?.children ?? [])].map((c) => c.getBoundingClientRect()); const i = r.findIndex((b) => y < b.top + b.height / 2); return i < 0 ? r.length - 1 : i; };
  const shown = drag ? (() => { const l = [...open], [x] = l.splice(drag.from, 1); l.splice(drag.to, 0, x); return l; })() : open;
  const row = (x: TodoEntity) => { const i = open.indexOf(x), due = x.data.due, late = due && !x.data.done && daysUntil(due) <= 0; return <li key={x.id} className={`sitz-aufgabe${x.data.done ? ' fertig' : ''}${drag && open[drag.from] === x ? ' zieht' : ''}${x.id === focus ? ' hier' : ''}`}>
    {!x.data.done && <button type="button" className="griff" aria-label={`${x.name} verschieben, Pfeiltasten hoch und runter`} onKeyDown={(e) => { const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (by) { e.preventDefault(); drop(i, i + by); } }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, to: i }); }} onPointerMove={(e) => { if (drag) { const to = over(e.clientY); if (to !== drag.to) setDrag({ ...drag, to }); } }} onPointerUp={() => { if (drag) drop(drag.from, drag.to); setDrag(null); }} onPointerCancel={() => setDrag(null)}><Grip aria-hidden /></button>}
    <input type="checkbox" aria-label={`${x.name}: erledigt`} checked={x.data.done} onChange={() => void updateEntity<'todo'>(x.id, { data: { done: !x.data.done } })} />
    {compact ? <span className="name">{x.name}{due && <small className={late ? 'eilt' : ''}>{whenText(due)}</small>}</span> : <><TextInput aria-label="Aufgabe" value={x.name} onChange={(name) => void updateEntity(x.id, { name: name || 'Aufgabe' })} /><span className={`fällig${late ? ' eilt' : ''}`}>{due ? whenText(due) : ''}</span><input type="date" className="eingabe" aria-label="Fällig am" value={iso(due)} onChange={(e) => void updateEntity<'todo'>(x.id, { data: { due: e.target.value ? new Date(`${e.target.value}T12:00`).getTime() : null } })} /><IconButton size="klein" icon={Trash} label={`${x.name} löschen`} onClick={async () => { await deleteEntity(x.id); toast('Aufgabe gelöscht.', { action: { label: 'Rückgängig', run: () => void restoreEntity(x.id) } }); }} /></>}
  </li>; };
  return <div className={`sitz-aufgaben${compact ? ' eng' : ''}`}><div className="reihe" style={{ flexWrap: 'nowrap' }}><input className="eingabe" aria-label="Neue Aufgabe" placeholder="Neue Aufgabe" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} /><Button icon={Plus} aria-label="Aufgabe anlegen" disabled={!t.trim()} onClick={add}>{compact ? null : 'Aufgabe'}</Button></div>
    {open.length ? <ul ref={box}>{shown.slice(0, 200).map(row)}</ul> : !compact || !done.length ? <EmptyState icon={compact ? undefined : Todo} title={done.length ? 'Alles erledigt' : 'Nichts zu tun'}>Schreib auf, was vor dem nächsten Abend fertig sein muss.</EmptyState> : <p className="leise" style={{ padding: 10 }}>Alles erledigt.</p>}
    {!compact && !!done.length && <><h4>Erledigt</h4><ul>{done.slice(0, 50).map(row)}</ul></>}</div>;
}
