import { useEffect, useMemo, useRef, useState } from 'react';
import { createEntity, updateEntity } from '@/core/db';
import { useCampaign, useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import type { AdventureData, Entity, Id } from '@/core/types';
import { Button, ConfirmButton, IconButton } from '@/ui';
import Grip from '~icons/lucide/grip-vertical';
import Down from '~icons/lucide/chevron-down';
import Right from '~icons/lucide/chevron-right';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Wand from '~icons/lucide/wand-sparkles';
import Book from '~icons/game-icons/open-book';
import Act from '~icons/game-icons/theater';
import Chapter from '~icons/game-icons/bookmarklet';
import { applyMoves, removeBranch } from './data';
import { Emblem } from './Emblem';
import { type Branch, buildTree, canDrop, moveInTree, rankOf, sceneState, type Where } from './logic';

export const LEVELS: Record<AdventureData['level'], { name: string; icon: any }> = { akt: { name: 'Akt', icon: Act }, kapitel: { name: 'Kapitel', icon: Chapter }, abenteuer: { name: 'Abenteuer', icon: Book } };
const STATUS: Record<string, string> = { entwurf: 'Entwurf', bereit: 'Bereit', laeuft: 'Läuft', fertig: 'Fertig' };
const idsOf = (b: Branch): Id[] => [b.e.id, ...b.kids.flatMap(idsOf)];

/** Campaign > acts > chapters > adventures > scenes. Rows move by their grip (mouse, pen, touch) or with Alt and arrow keys. */
export function Tree({ all, activeId, onTemplate, onPick }: { all: Entity<any>[]; activeId?: Id; onTemplate: () => void; onPick: () => void }) {
  const campaign = useCampaign(), tree = useMemo(() => buildTree(all), [all]);
  const [closed, setClosed] = useSetting<Id[]>('abenteuer:zu', []);
  const [naming, setNaming] = useState<Id | null>(null), [drag, setDrag] = useState<{ id: Id; over?: Id; where?: Where } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const active = all.find((e) => e.id === activeId);
  useEffect(() => { box.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }); }, [activeId]);
  const add = async (level: AdventureData['level']) => {
    const rank = { akt: 0, kapitel: 1, abenteuer: 2 }[level];
    let home = active; while (home && !(home.kind === 'adventure' && rankOf(home) < rank)) home = all.find((e) => e.id === (home!.kind === 'scene' ? home!.data.adventureId : home!.data.parentId));
    const e = await createEntity('adventure', { name: { akt: 'Neuer Akt', kapitel: 'Neues Kapitel', abenteuer: 'Neues Abenteuer' }[level], campaignId: campaign?.id, data: { level, parentId: home?.id ?? null } });
    setNaming(e.id); navigate(`/m/abenteuer/${e.id}`);
  };
  const find = (x: number, y: number): { over: Id; where: Where } | undefined => {
    const row = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-zeile]'); if (!row || !drag) return;
    const r = row.getBoundingClientRect(), k = (y - r.top) / r.height, id = row.dataset.zeile!;
    const order: Where[] = k < 0.3 ? ['vor', 'in', 'nach'] : k > 0.7 ? ['nach', 'in', 'vor'] : ['in', k < 0.5 ? 'vor' : 'nach', k < 0.5 ? 'nach' : 'vor'];
    const where = order.find((w) => canDrop(all, drag.id, id, w));
    return where && { over: id, where };
  };
  const step = (b: Branch, row: Branch[], d: -1 | 1) => { const t = row[row.indexOf(b) + d]; if (t) void applyMoves(all, moveInTree(all, b.e.id, t.e.id, d < 0 ? 'vor' : 'nach')); };
  const line = (b: Branch, row: Branch[]): React.ReactNode => {
    const { e } = b, isScene = e.kind === 'scene', open = !closed.includes(e.id), I = LEVELS[e.data.level as 'akt']?.icon ?? Book;
    return <li key={e.id}>
      <div className="ab-zeile" data-zeile={e.id} data-ebene={isScene ? 'szene' : e.data.level} data-ziel={drag?.over === e.id ? drag.where : undefined} data-zieht={drag?.id === e.id || undefined} aria-current={e.id === activeId ? 'true' : undefined} style={{ paddingLeft: b.depth * 15 }}>
        <span className="ab-griffel" aria-hidden onPointerDown={(ev) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); setDrag({ id: e.id }); }} onPointerMove={(ev) => { if (drag) { const f = find(ev.clientX, ev.clientY); setDrag({ id: drag.id, ...f }); } }}
          onPointerUp={() => { if (drag?.over && drag.where) void applyMoves(all, moveInTree(all, drag.id, drag.over, drag.where)); setDrag(null); }} onPointerCancel={() => setDrag(null)}><Grip /></span>
        {b.kids.length ? <button type="button" className="ab-klapp" aria-expanded={open} aria-label={`${e.name} ${open ? 'zuklappen' : 'aufklappen'}`} onClick={() => setClosed(open ? [...closed, e.id] : closed.filter((x) => x !== e.id))}>{open ? <Down /> : <Right />}</button> : <span className="ab-klapp" />}
        {isScene ? <Emblem type={e.data.type} state={sceneState(e, campaign?.data.currentSceneId)} size={26} /> : <I className="ab-ebene" aria-hidden />}
        {naming === e.id ? <input className="eingabe" autoFocus defaultValue={e.name} aria-label="Name" onFocus={(ev) => ev.target.select()} onBlur={(ev) => { const name = ev.target.value.trim(); if (name && name !== e.name) void updateEntity(e.id, { name }); setNaming(null); }} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') { ev.currentTarget.value = e.name; ev.currentTarget.blur(); } }} />
          : <button type="button" className="ab-name" onClick={() => { navigate(`/m/abenteuer/${e.id}`); onPick(); }} onDoubleClick={() => setNaming(e.id)} onKeyDown={(ev) => { if (ev.key === 'F2') setNaming(e.id); if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); step(b, row, ev.key === 'ArrowUp' ? -1 : 1); } }}>{e.name}{e.data.status && e.data.status !== 'entwurf' && <i data-status={e.data.status}>{STATUS[e.data.status]}</i>}</button>}
        {!isScene && b.total > 0 && naming !== e.id && <span className="ab-stand" title={`${b.done} von ${b.total} Szenen erledigt`}>{b.done}/{b.total}</span>}
        {naming !== e.id && <span className="ab-tun"><IconButton size="klein" icon={Pencil} label="Umbenennen (F2)" onClick={() => setNaming(e.id)} /></span>}
      </div>
      {!isScene && b.total > 0 && <span className="ab-fortschritt" style={{ marginLeft: b.depth * 15 + 46 }}><i style={{ width: `${(b.done / b.total) * 100}%` }} /></span>}
      {open && b.kids.length > 0 && <ul>{b.kids.map((k) => line(k, b.kids))}</ul>}
    </li>;
  };
  const branch = (() => { const f = (l: Branch[]): Branch | undefined => { for (const b of l) { if (b.e.id === activeId) return b; const k = f(b.kids); if (k) return k; } }; return f(tree); })();
  return <div className="ab-baum" ref={box}>
    <header><h2>{campaign?.name ?? 'Aufbau'}</h2></header>
    <ul className="ab-liste">{tree.map((b) => line(b, tree))}</ul>
    <footer>
      <Button size="klein" variant="haupt" icon={Wand} onClick={onTemplate}>Aus Vorlage</Button>
      {(['abenteuer', 'kapitel', 'akt'] as const).map((l) => <Button key={l} size="klein" icon={Plus} onClick={() => void add(l)}>{LEVELS[l].name}</Button>)}
      {branch && branch.e.kind === 'adventure' && <ConfirmButton size="klein" ask={branch.total ? `Mit ${branch.total} ${branch.total === 1 ? 'Szene' : 'Szenen'} löschen?` : 'Wirklich?'} onConfirm={() => { void removeBranch(idsOf(branch), branch.e.name); navigate('/m/abenteuer'); }}>{LEVELS[branch.e.data.level as 'akt'].name} löschen</ConfirmButton>}
    </footer>
  </div>;
}
