import { type PointerEvent as RPointer, useMemo, useRef, useState } from 'react';
import { updateEntity } from '@/core/db';
import { useCampaign, useSetting } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, SearchInput } from '@/ui';
import Down from '~icons/lucide/chevron-down';
import Right from '~icons/lucide/chevron-right';
import Grip from '~icons/lucide/grip-vertical';
import Plus from '~icons/lucide/plus';
import Banner from '~icons/game-icons/position-marker';
import { createPlace } from './actions';
import { iconOf } from './icons';
import { ancestors, buildTree, canMove, placeType, stateInfo, type TreeNode } from './model';

/** Geography from universe to cellar. Pull the grip to move a place, works with mouse, pen and finger. */
export function PlaceTree({ places, active }: { places: Entity<any>[]; active?: Id }) {
  const campaign = useCampaign();
  const [closed, setClosed] = useSetting<Record<Id, boolean>>('welt:zu', {});
  const [q, setQ] = useState(''), [drag, setDrag] = useState<{ id: Id; over: Id | 'oben' | null; x: number; y: number } | null>(null);
  const live = useRef(drag); live.current = drag;
  const tree = useMemo(() => buildTree(places), [places]);
  const openPath = useMemo(() => new Set(ancestors(places, active).map((p) => p.id)), [places, active]);
  const s = q.trim().toLowerCase();
  const flat = useMemo(() => {
    const out: TreeNode<Entity<any>>[] = [];
    const walk = (ns: TreeNode<Entity<any>>[]) => { for (const n of ns) { out.push(n); if (!closed[n.place.id] || openPath.has(n.place.id)) walk(n.children); } };
    if (s) return places.filter((p) => p.name.toLowerCase().includes(s)).map((p) => ({ place: p, depth: 0, children: [] }));
    walk(tree); return out;
  }, [tree, closed, openPath, s, places]);
  const start = (id: Id) => (e: RPointer) => {
    e.preventDefault(); setDrag({ id, over: null, x: e.clientX, y: e.clientY });
    const move = (m: PointerEvent) => { const el = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('[data-ort]'); const over = (el?.dataset.ort ?? null) as Id | 'oben' | null; setDrag({ id, x: m.clientX, y: m.clientY, over: over && (over === 'oben' || canMove(places, id, over)) ? over : null }); };
    const up = async () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      const d = live.current; setDrag(null); if (!d?.over) return;
      const p = places.find((x) => x.id === id)!, before = p.data.parentId ?? null, to = d.over === 'oben' ? null : d.over;
      if (to === before) return;
      await updateEntity(id, { data: { parentId: to } });
      toast(`${p.name} liegt jetzt ${to ? `in ${places.find((x) => x.id === to)?.name}` : 'ganz oben'}.`, { action: { label: 'Rückgängig', run: () => void updateEntity(id, { data: { parentId: before } }) } });
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  return <div className="welt-baum">
    <SearchInput value={q} onChange={setQ} placeholder="Ort suchen" />
    {drag && <div className={`welt-oben${drag.over === 'oben' ? ' ziel' : ''}`} data-ort="oben">Hierher ziehen: oberste Ebene</div>}
    <ul>{flat.slice(0, 260).map(({ place: p, depth, children }) => {
      const I = iconOf(p), st = stateInfo(p.data.state), shut = !!closed[p.id] && !openPath.has(p.id);
      return <li key={p.id} data-ort={p.id} className={`welt-ast${drag?.over === p.id ? ' ziel' : ''}${drag?.id === p.id ? ' zieht' : ''}`} style={{ '--t': depth } as any} aria-current={p.id === active || undefined}>
        {children.length || shut ? <button type="button" className="welt-klapp" aria-expanded={!shut} aria-label={`${p.name} ${shut ? 'aufklappen' : 'zuklappen'}`} onClick={() => setClosed({ ...closed, [p.id]: !shut })}>{shut ? <Right aria-hidden /> : <Down aria-hidden />}</button> : <i className="welt-klapp" />}
        <a href={moduleHref('welt', p.id)} draggable={false}><I aria-hidden /><span><b>{p.name}</b><small>{placeType(p.data.type).one}</small></span>
          {campaign?.data.locationId === p.id && <Banner aria-label="Die Gruppe ist hier" className="welt-hier" />}{st && <i className="welt-punkt" style={{ background: st.color }} title={st.name} />}</a>
        {!s && <button type="button" className="welt-griff" aria-label={`${p.name} verschieben`} title="Ziehen verschiebt den Ort" onPointerDown={start(p.id)}><Grip aria-hidden /></button>}
      </li>; })}</ul>
    {!flat.length && <p className="leise" style={{ padding: 10 }}>{s ? 'Kein Ort heißt so.' : 'Noch keine Orte.'}</p>}
    {flat.length > 260 && <p className="leise">Es sind mehr als 260. Nutze die Suche.</p>}
    <Button icon={Plus} onClick={() => createPlace(places.length ? 'dorf' : 'kontinent', null, s ? q.trim() : undefined)}>{s ? `„${q.trim()}“ anlegen` : 'Ort anlegen'}</Button>
    {drag && <div className="welt-geist" style={{ left: drag.x + 14, top: drag.y + 8 }}>{places.find((p) => p.id === drag.id)?.name}</div>}
  </div>;
}
