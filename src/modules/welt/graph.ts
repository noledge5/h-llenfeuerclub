import type { Entity, Id, Kind } from '@/core/types';
import { mentions } from './model';

export interface GNode { id: Id; name: string; kind: Kind; x: number; y: number; vx: number; vy: number; deg: number; held?: boolean }
export interface GEdge { a: Id; b: Id; rel: string }
export interface Graph { nodes: GNode[]; edges: GEdge[] }
export const GRAPH_KINDS: Kind[] = ['place', 'npc', 'faction', 'lore', 'quest', 'event', 'character'];

const REL: Record<string, string> = { parentId: 'liegt in', placeId: 'ist in', factionId: 'gehört zu', leaderId: 'geführt von', seatId: 'Sitz', giverId: 'Auftrag von', characterId: 'betrifft', capitalId: 'Hauptstadt', rulerId: 'beherrscht von', ownerId: 'gehört', headId: 'Oberhaupt', homeId: 'Heimat', languageId: 'Sprache', deityId: 'Gottheit', shrineId: 'Heiligtum', siteId: 'Schauplatz', validId: 'gilt in', currencyId: 'Währung', fromId: 'von', toId: 'nach', nextQuestIds: 'führt zu', memories: 'erinnert sich' };

const WORDS: Record<string, string> = { freund: 'befreundet', familie: 'Familie', liebe: 'liebt', feind: 'verfeindet', schuld: 'schuldet etwas', glaeubiger: 'hat etwas gut', geheimnis: 'teilt ein Geheimnis', dienst: 'dient', herr: 'befiehlt' };
/** ids of other entities inside `data`, with the best label for the kind of connection */
function idsIn(data: any, known: Set<Id>, add: (id: Id, rel: string) => void, key = '', depth = 0) {
  if (typeof data === 'string') { if (known.has(data)) add(data, REL[key] ?? 'verbunden'); return; }
  if (!data || typeof data !== 'object' || depth > 5) return;
  if (Array.isArray(data)) { for (const x of data) idsIn(x, known, add, key, depth + 1); return; }
  if (typeof data.to === 'string' && known.has(data.to)) { add(data.to, WORDS[data.type] ?? data.type ?? (typeof data.value === 'number' && data.value < -20 ? 'verfeindet' : 'verbunden')); return; }
  for (const [k, v] of Object.entries(data)) if (k !== 'pin' && k !== 'stateLog' && k !== 'inventory') idsIn(v, known, add, k, depth + 1);
}
/** One graph from links, ids in data and [[mentions]]. At most one edge per pair, the most specific label wins. */
export function buildGraph(all: Entity<any>[]): Graph {
  const known = new Set(all.map((e) => e.id)), byName = new Map(all.map((e) => [e.name.toLowerCase(), e.id]));
  const edges = new Map<string, GEdge>();
  for (const e of all) {
    const add = (to: Id, rel: string) => { if (to === e.id || !known.has(to)) return; const k = e.id < to ? `${e.id}|${to}` : `${to}|${e.id}`; const old = edges.get(k); if (!old || old.rel === 'erwähnt' || old.rel === 'verbunden') edges.set(k, { a: e.id, b: to, rel }); };
    for (const l of e.links) add(l.to, WORDS[l.rel] ?? l.rel);
    idsIn(e.data, known, add);
    for (const n of mentions(`${e.body ?? ''}\n${e.secret ?? ''}`)) { const id = byName.get(n.toLowerCase()); const k = id && (e.id < id ? `${e.id}|${id}` : `${id}|${e.id}`); if (id && !edges.has(k!)) add(id, 'erwähnt'); }
  }
  const list = [...edges.values()], deg = new Map<Id, number>();
  for (const x of list) { deg.set(x.a, (deg.get(x.a) ?? 0) + 1); deg.set(x.b, (deg.get(x.b) ?? 0) + 1); }
  const sorted = [...all].sort((a, b) => (deg.get(b.id) ?? 0) - (deg.get(a.id) ?? 0) || (a.id < b.id ? -1 : 1));
  // sunflower start: the best connected in the middle, the same picture every time
  const nodes = sorted.map((e, i) => { const r = 42 * Math.sqrt(i + 0.5), t = i * 2.399963; return { id: e.id, name: e.name, kind: e.kind, x: r * Math.cos(t), y: r * Math.sin(t), vx: 0, vy: 0, deg: deg.get(e.id) ?? 0 }; });
  return { nodes, edges: list };
}
export function neighbours(g: Graph, id: Id, depth: number): Set<Id> {
  const near = new Map<Id, Id[]>();
  for (const e of g.edges) { near.set(e.a, [...(near.get(e.a) ?? []), e.b]); near.set(e.b, [...(near.get(e.b) ?? []), e.a]); }
  const seen = new Set<Id>([id]); let front = [id];
  for (let d = 0; d < depth; d++) { const next: Id[] = []; for (const x of front) for (const y of near.get(x) ?? []) if (!seen.has(y)) { seen.add(y); next.push(y); } front = next; }
  return seen;
}
export const nodeRadius = (n: Pick<GNode, 'deg'>) => 11 + Math.min(15, Math.sqrt(n.deg) * 4.2);

/** One step: repulsion between all, springs along edges, gentle pull to the middle. `heat` cools from 1 to 0. Returns the largest move. */
export function step(g: Graph, heat: number): number {
  const { nodes, edges } = g, n = nodes.length, at = new Map(nodes.map((x, i) => [x.id, i]));
  const L = 118, push = 5200;
  for (let i = 0; i < n; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < n; j++) {
      const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 > 490_000) continue;
      if (d2 < 1) { dx = (i - j) * 0.7; dy = 1; d2 = dx * dx + 1; }
      const min = nodeRadius(a) + nodeRadius(b) + 24, d = Math.sqrt(d2);
      const k = (push / d2 + (d < min ? (min - d) * 0.35 : 0)) * heat / d;
      a.vx += dx * k; a.vy += dy * k; b.vx -= dx * k; b.vy -= dy * k;
    }
    a.vx -= a.x * 0.011 * heat; a.vy -= a.y * 0.011 * heat;
  }
  for (const e of edges) {
    const i = at.get(e.a), j = at.get(e.b); if (i === undefined || j === undefined) continue;
    const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const k = ((d - L) / d) * 0.09 * heat / Math.sqrt(Math.max(1, Math.min(a.deg, b.deg)));
    a.vx += dx * k; a.vy += dy * k; b.vx -= dx * k; b.vy -= dy * k;
  }
  let most = 0;
  for (const a of nodes) {
    if (a.held) { a.vx = a.vy = 0; continue; }
    const v = Math.hypot(a.vx, a.vy), cap = 34; if (v > cap) { a.vx *= cap / v; a.vy *= cap / v; }
    a.x += a.vx; a.y += a.vy; most = Math.max(most, Math.min(v, cap)); a.vx *= 0.58; a.vy *= 0.58;
  }
  return most;
}
export function settle(g: Graph, rounds = 260): Graph { for (let i = 0; i < rounds; i++) step(g, Math.max(0.04, 1 - i / rounds)); return g; }
export function bounds(nodes: { x: number; y: number }[], pad = 70) {
  if (!nodes.length) return { x: -200, y: -150, w: 400, h: 300 };
  const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

// ------------------------------------------------------------------ family tree
export interface Kin { parents: Map<Id, Set<Id>>; spouses: Map<Id, Set<Id>>; people: Set<Id> }
const PARENT = /^(eltern|mutter|vater|elternteil)/i, CHILD = /^(kind|sohn|tochter)/i, SPOUSE = /^(ehe|gatt|verheiratet|partner)/i, SIBLING = /^(geschwister|bruder|schwester)/i;
/** "Berta: Elternteil" on Anna means Berta is a parent of Anna. */
export function kinship(npcs: Entity<any>[]): Kin {
  const known = new Set(npcs.map((n) => n.id)), parents = new Map<Id, Set<Id>>(), spouses = new Map<Id, Set<Id>>(), people = new Set<Id>(), sib: [Id, Id][] = [];
  const put = (m: Map<Id, Set<Id>>, k: Id, v: Id) => { if (!m.has(k)) m.set(k, new Set()); m.get(k)!.add(v); people.add(k); people.add(v); };
  for (const n of npcs) {
    const rel = [...(n.data.relations ?? []).map((r: any) => [r.to, r.type ?? '']), ...n.links.map((l) => [l.to, l.rel])] as [Id, string][];
    for (const [to, type] of rel) {
      if (!known.has(to) || to === n.id) continue;
      if (PARENT.test(type)) put(parents, n.id, to); else if (CHILD.test(type)) put(parents, to, n.id);
      else if (SPOUSE.test(type)) { put(spouses, n.id, to); put(spouses, to, n.id); } else if (SIBLING.test(type)) { sib.push([n.id, to], [to, n.id]); people.add(n.id); people.add(to); }
    }
  }
  for (const [a, b] of sib) for (const p of parents.get(a) ?? []) put(parents, b, p);
  return { parents, spouses, people };
}
export interface FamilyBox { id: Id; gen: number; x: number }
/** Generations as rows, partners side by side, children under their parents. x in card widths. */
export function familyLayout(k: Kin, start: Id): { boxes: FamilyBox[]; width: number; gens: number } {
  const children = new Map<Id, Id[]>(); for (const [c, ps] of k.parents) for (const p of ps) children.set(p, [...(children.get(p) ?? []), c]);
  const gen = new Map<Id, number>([[start, 0]]), queue = [start];
  while (queue.length) { const x = queue.shift()!, g = gen.get(x)!; const go = (y: Id, d: number) => { if (!gen.has(y)) { gen.set(y, g + d); queue.push(y); } }; k.spouses.get(x)?.forEach((y) => go(y, 0)); k.parents.get(x)?.forEach((y) => go(y, -1)); children.get(x)?.forEach((y) => go(y, 1)); }
  const low = Math.min(...gen.values()), rows: Id[][] = []; for (const [id, g] of gen) (rows[g - low] ??= []).push(id);
  const pos = new Map<Id, number>(), boxes: FamilyBox[] = [];
  rows.forEach((row, g) => {
    const want = (id: Id): number => { const ps = [...(k.parents.get(id) ?? [])].filter((p) => pos.has(p)); return ps.length ? ps.reduce((s, p) => s + pos.get(p)!, 0) / ps.length : NaN; };
    const key = (id: Id) => { const w = want(id); if (!Number.isNaN(w)) return w; const s = [...(k.spouses.get(id) ?? [])].map(want).find((x) => !Number.isNaN(x)); return s === undefined ? 1e6 : s + 0.01; };
    const order: Id[] = []; for (const id of [...row].sort((a, b) => key(a) - key(b) || (a < b ? -1 : 1))) { if (order.includes(id)) continue; order.push(id); k.spouses.get(id)?.forEach((s) => { if (gen.get(s) === gen.get(id) && !order.includes(s)) order.push(s); }); }
    let x = 0; order.forEach((id) => { const w = key(id); const siblings = Number.isNaN(want(id)) ? 1 : row.filter((o) => want(o) === want(id)).length; const at = Math.max(x, w < 1e6 ? w - (siblings - 1) / 2 : x); pos.set(id, at); boxes.push({ id, gen: g, x: at }); x = at + 1; });
  });
  // parents move over the middle of their children
  for (let g = rows.length - 2; g >= 0; g--) { let min = 0; for (const b of boxes.filter((o) => o.gen === g).sort((a, c) => a.x - c.x)) { const cs = (children.get(b.id) ?? []).filter((c) => gen.get(c) === g + low + 1).map((c) => boxes.find((o) => o.id === c)!.x); const mates = [...(k.spouses.get(b.id) ?? [])].length ? 0.5 : 0; const left = mates && !boxes.some((o) => o.gen === g && o.x < b.x && k.spouses.get(b.id)!.has(o.id)); if (cs.length) b.x = (Math.min(...cs) + Math.max(...cs)) / 2 + (mates ? (left ? -mates : mates) : 0); b.x = Math.max(b.x, min); min = b.x + 1; } }
  const shift = Math.min(...boxes.map((b) => b.x)); boxes.forEach((b) => { b.x -= shift; });
  return { boxes, width: Math.max(...boxes.map((b) => b.x)) + 1, gens: rows.length };
}
