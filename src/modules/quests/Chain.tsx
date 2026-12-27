import { useMemo } from 'react';
import { moduleHref } from '@/core/router';
import { EmptyState } from '@/ui';
import Trail from '~icons/game-icons/trail';
import { layoutChains, type Quest, statusInfo } from './logic';
import { Seal } from './meta';

const W = 232, H = 66, GX = 74, GY = 22;
/** What leads to what. With `focus` only the part around one quest. */
export function Chain({ quests, focus }: { quests: Quest[]; focus?: string }) {
  const { nodes, edges, cols, rows, byId } = useMemo(() => {
    let list = quests;
    if (focus) {
      const keep = new Set([focus]);
      for (let grown = true; grown;) { grown = false; for (const q of quests) for (const n of q.data.nextQuestIds ?? []) if (keep.has(q.id) !== keep.has(n)) { keep.add(q.id); keep.add(n); grown = true; } }
      list = quests.filter((q) => keep.has(q.id));
    }
    return { ...layoutChains(list), byId: new Map(quests.map((q) => [q.id, q])) };
  }, [quests, focus]);
  if (!nodes.length) return focus ? null : <EmptyState icon={Trail} title="Noch keine Quest führt weiter">Öffne eine Quest und trag unter „Danach“ ein, was sie freischaltet. Hier entsteht dann der rote Faden.</EmptyState>;
  const at = new Map(nodes.map((n) => [n.id, { x: 6 + n.col * (W + GX), y: 6 + n.row * (H + GY) }]));
  const w = cols * (W + GX) - GX + 12, h = rows * (H + GY) - GY + 12;
  return <div className="quests-kette"><svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="group" aria-label="Quests und was sie freischalten">
    <defs><marker id="quests-pfeil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1L9 5L1 9z" fill="var(--glut)" /></marker><marker id="quests-pfeil-zu" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1L9 5L1 9z" fill="var(--gold)" /></marker></defs>
    {edges.map((e) => { const a = at.get(e.from), b = at.get(e.to); if (!a || !b) return null; const open = byId.get(e.from)?.data.status === 'erledigt'; const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x - 3, y2 = b.y + H / 2, c = Math.max(34, Math.abs(x2 - x1) / 2); return <path key={e.from + e.to} className={`kante${open ? ' frei' : ''}`} markerEnd={`url(#quests-pfeil${open ? '' : '-zu'})`} d={`M${x1} ${y1}C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`} />; })}
    {nodes.map((n) => { const q = byId.get(n.id)!, p = at.get(n.id)!; return <foreignObject key={n.id} x={p.x} y={p.y} width={W} height={H}><a className={`quests-knoten ${q.data.status}${n.id === focus ? ' hier' : ''}`} href={moduleHref('quests', n.id)}><Seal type={q.data.type} seed={q.id} size={40} /><span><b>{q.name}</b><small>{statusInfo(q.data.status).label}</small></span></a></foreignObject>; })}
  </svg></div>;
}
