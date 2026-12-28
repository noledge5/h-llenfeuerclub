import type { Entity, Id, SceneData, SceneType } from '@/core/types';

/** Pure logic of the story editor: graph layout, reachability, history, tree moves, triggers, export. No database, no React. */

export type Scene = Entity<'scene'>;
export type Adventure = Entity<'adventure'>;
export const NODE_W = 190;
export const NODE_H = 170;

export interface GEdge { from: Id; to: Id }
export const edgesOf = (scenes: Scene[]): GEdge[] => {
  const ids = new Set(scenes.map((s) => s.id));
  return scenes.flatMap((s) => (s.data.next ?? []).filter((n) => ids.has(n.to)).map((n) => ({ from: s.id, to: n.to })));
};

// ------------------------------------------------------------------ layout

/** Edges that would close a circle: found by depth-first search, ignored by the layering. */
export function backEdges(ids: Id[], edges: GEdge[]): Set<GEdge> {
  const out = new Map<Id, GEdge[]>(ids.map((i) => [i, []]));
  for (const e of edges) out.get(e.from)?.push(e);
  const state = new Map<Id, 1 | 2>(), back = new Set<GEdge>();
  const targets = new Set(edges.filter((e) => e.from !== e.to).map((e) => e.to));
  const visit = (root: Id) => {
    if (state.has(root)) return;
    const stack: { id: Id; i: number }[] = [{ id: root, i: 0 }];
    state.set(root, 1);
    while (stack.length) {
      const top = stack[stack.length - 1], e = out.get(top.id)![top.i++];
      if (!e) { state.set(top.id, 2); stack.pop(); continue; }
      const s = state.get(e.to);
      if (s === 1) back.add(e);
      else if (!s && out.has(e.to)) { state.set(e.to, 1); stack.push({ id: e.to, i: 0 }); }
    }
  };
  ids.filter((i) => !targets.has(i)).forEach(visit);
  ids.forEach(visit);
  return back;
}

export interface LayoutOptions { gapX?: number; gapY?: number; w?: number; h?: number; /** neighbouring columns stand this much higher and lower, so the lines cross open sky */ zigzag?: number; /** the scene the story begins with, it keeps the first column */ start?: Id }
/**
 * Layered layout from left to right: longest path decides the column, the average
 * position of the neighbours decides the order, then columns pull towards their neighbours.
 * Scenes without any connection go into rows below the story.
 */
export function layoutGraph(ids: Id[], edges: GEdge[], o: LayoutOptions = {}): Map<Id, { x: number; y: number }> {
  const w = o.w ?? NODE_W, h = o.h ?? NODE_H, stepY = h + (o.gapY ?? 84);
  const known = new Set(ids), pos = new Map<Id, { x: number; y: number }>();
  const real = edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  const linked = new Set(real.flatMap((e) => [e.from, e.to]));
  const main = ids.filter((i) => linked.has(i)).sort((a, b) => Number(b === o.start) - Number(a === o.start)), alone = ids.filter((i) => !linked.has(i));
  const back = backEdges(main, real), dag = real.filter((e) => !back.has(e));
  const pre = new Map<Id, Id[]>(main.map((i) => [i, []])), post = new Map<Id, Id[]>(main.map((i) => [i, []]));
  for (const e of dag) { pre.get(e.to)!.push(e.from); post.get(e.from)!.push(e.to); }

  // columns: longest path, in topological order
  const layer = new Map<Id, number>(), left = new Map(main.map((i) => [i, pre.get(i)!.length]));
  const queue = main.filter((i) => !left.get(i));
  queue.forEach((i) => layer.set(i, 0));
  for (let q = 0; q < queue.length; q++) for (const t of post.get(queue[q])!) {
    layer.set(t, Math.max(layer.get(t) ?? 0, layer.get(queue[q])! + 1));
    left.set(t, left.get(t)! - 1);
    if (!left.get(t)) queue.push(t);
  }
  // side entrances stand right before the scene they lead to, not under the start
  const roots = queue.filter((i) => !pre.get(i)!.length);
  const first = o.start && roots.includes(o.start) ? o.start : roots[0];
  for (const i of roots) if (i !== first) { const near = Math.min(...post.get(i)!.map((t) => layer.get(t)!)); if (Number.isFinite(near)) layer.set(i, Math.max(0, near - 1)); }
  const columns: Id[][] = [];
  for (const i of queue) (columns[layer.get(i)!] ??= []).push(i);

  // order: a few sweeps with the average place of the neighbours
  const place = new Map<Id, number>();
  const number = () => columns.forEach((c) => c.forEach((i, n) => place.set(i, n - (c.length - 1) / 2)));
  number();
  const mean = (list: Id[], fallback: number) => (list.length ? list.reduce((s, i) => s + place.get(i)!, 0) / list.length : fallback);
  for (let sweep = 0; sweep < 10; sweep++) {
    const near = sweep % 2 ? post : pre;
    for (const c of sweep % 2 ? [...columns].reverse() : columns) { const key = new Map(c.map((i) => [i, mean(near.get(i)!, place.get(i)!)])); c.sort((a, b) => key.get(a)! - key.get(b)!); c.forEach((i, n) => place.set(i, n - (c.length - 1) / 2)); }
  }

  // heights: pull towards the neighbours, keep the distance
  const y = new Map<Id, number>();
  for (const c of columns) c.forEach((i, n) => y.set(i, (n - (c.length - 1) / 2) * stepY));
  for (let round = 0; round < 14; round++) {
    for (const c of round % 2 ? [...columns].reverse() : columns) {
      const want = c.map((i) => { const near = [...pre.get(i)!, ...post.get(i)!]; return near.length ? near.reduce((s, n) => s + y.get(n)!, 0) / near.length : y.get(i)!; });
      const got = [...want];
      for (let n = 1; n < c.length; n++) got[n] = Math.max(got[n], got[n - 1] + stepY);
      const shift = want.reduce((s, v, n) => s + v - got[n], 0) / c.length;
      c.forEach((i, n) => y.set(i, got[n] + shift));
    }
  }
  // a long, flat story: every second column stands lower. A tall one: wider columns, so the lines have room.
  const tall = Math.max(0, ...columns.map((c) => c.length)) * stepY, spare = columns.length * (w + 32) * 0.55 - tall;
  const zigzag = o.zigzag ?? Math.max(90, Math.min(330, spare)), stepX = w + (o.gapX ?? Math.max(32, Math.min(180, 32 + (200 - spare) * 0.5)));
  if (columns.length > 2) columns.forEach((c, n) => c.forEach((i) => y.set(i, y.get(i)! + (n % 2 ? zigzag : 0))));
  const top = Math.min(...(y.size ? y.values() : [0]));
  let bottom = 0;
  columns.forEach((c, n) => c.forEach((i) => { const at = { x: n * stepX, y: Math.round(y.get(i)! - top) }; pos.set(i, at); bottom = Math.max(bottom, at.y + stepY); }));
  const perRow = Math.max(3, columns.length || Math.ceil(Math.sqrt(alone.length)));
  alone.forEach((i, n) => pos.set(i, { x: (n % perRow) * stepX, y: bottom + (main.length ? 40 : 0) + Math.floor(n / perRow) * stepY }));
  return pos;
}

// ------------------------------------------------------------------ lines and labels

export const EMBLEM = 96;
const RIM = EMBLEM / 2 + 8;
export interface P { x: number; y: number }
export const centreOf = (n: P): P => ({ x: n.x + NODE_W / 2, y: n.y + EMBLEM / 2 });
/** Curved line from rim to rim. Way and way back bend to opposite sides, long lines bend more. */
export function curve(a: P, b: P) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, k = Math.min(60, len * 0.12) + Math.max(0, Math.min(150, (len - 420) * 0.4));
  const c = { x: (a.x + b.x) / 2 - (dy / len) * k, y: (a.y + b.y) / 2 + (dx / len) * k };
  const cut = (p: P, r: number) => { const l = Math.hypot(c.x - p.x, c.y - p.y) || 1; return { x: p.x + ((c.x - p.x) / l) * r, y: p.y + ((c.y - p.y) / l) * r }; };
  const s = cut(a, Math.min(RIM, len / 3)), e = cut(b, Math.min(RIM + 10, len / 3));
  const at = (t: number): P => ({ x: (1 - t) ** 2 * s.x + 2 * t * (1 - t) * c.x + t * t * e.x, y: (1 - t) ** 2 * s.y + 2 * t * (1 - t) * c.y + t * t * e.y });
  return { d: `M${s.x} ${s.y}Q${c.x} ${c.y} ${e.x} ${e.y}`, at, end: e, turn: (Math.atan2(e.y - c.y, e.x - c.x) * 180) / Math.PI };
}
interface Box { x: number; y: number; w: number; h: number }
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Where on its line (0 … 1) does each label cover the least of scenes and other labels? */
export function placeLabels(scenes: Scene[]): Map<Id, number> {
  const at = new Map(scenes.map((s) => [s.id, { x: s.data.x, y: s.data.y }])), taken: Box[] = [...at.values()].map((p) => ({ x: p.x + 8, y: p.y - 6, w: NODE_W - 16, h: NODE_H + 48 })), out = new Map<Id, number>();
  for (const s of scenes) for (const n of s.data.next ?? []) {
    const text = n.label || (n.condition ? 'Weiter' : ''), goal = at.get(n.to);
    if (!text || !goal || n.to === s.id) continue;
    const chars = Math.max(text.length, 0), w = Math.min(176, chars * 10 + 24), lines = Math.ceil((chars * 10) / 150) + (n.condition ? Math.ceil(((n.condition.length + 10) * 9) / 150) : 0), h = lines * 23 + 8, line = curve(centreOf(at.get(s.id)!), centreOf(goal));
    let best = 0.5, cost = Infinity, box: Box | undefined;
    for (const t of [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74]) {
      const p = line.at(t), b = { x: p.x - w / 2, y: p.y - h / 2, w, h }, c = taken.reduce((sum, o) => sum + overlap(b, o), 0) + Math.abs(t - 0.5) * 200;
      if (c < cost) { cost = c; best = t; box = b; }
    }
    out.set(n.id, best); taken.push(box!);
  }
  return out;
}

// ------------------------------------------------------------------ check

/** The scene the adventure begins with: chosen by hand, else the leftmost scene nothing leads to. */
export function startScene(scenes: Scene[], chosen?: Id | null): Scene | undefined {
  const picked = chosen ? scenes.find((s) => s.id === chosen) : undefined;
  if (picked) return picked;
  const targets = new Set(edgesOf(scenes).filter((e) => e.from !== e.to).map((e) => e.to));
  const byPlace = [...scenes].sort((a, b) => a.data.x - b.data.x || a.data.y - b.data.y);
  const roots = byPlace.filter((s) => !targets.has(s.id));
  return roots.find((s) => s.data.next?.length && !s.data.trigger) ?? roots.find((s) => !s.data.trigger) ?? byPlace[0];
}
export interface Check { start?: Scene; unreachable: Scene[]; deadEnds: Scene[]; endings: Scene[]; noEnding: boolean }
/** Which scenes can nobody reach, and where does the story stop without an ending? */
export function checkStory(scenes: Scene[], chosen?: Id | null): Check {
  const start = startScene(scenes, chosen), byId = new Map(scenes.map((s) => [s.id, s])), seen = new Set<Id>();
  // scenes with a trigger come by themselves, so they count as entrances
  const stack = [start, ...scenes.filter((s) => s.data.trigger)].filter(Boolean).map((s) => s!.id);
  while (stack.length) { const id = stack.pop()!; if (seen.has(id)) continue; seen.add(id); for (const n of byId.get(id)?.data.next ?? []) if (byId.has(n.to)) stack.push(n.to); }
  const endings = scenes.filter((s) => s.data.type === 'ende');
  return {
    start, endings, noEnding: scenes.length > 1 && !endings.length,
    unreachable: scenes.filter((s) => !seen.has(s.id)),
    deadEnds: scenes.filter((s) => s.data.type !== 'ende' && !s.data.trigger && !(s.data.next ?? []).length),
  };
}

// ------------------------------------------------------------------ history

/** Changed fields of one entity. `null` = the entity did not exist. Undefined values delete the field. */
export interface Patch { top: Record<string, any>; data: Record<string, any> }
export interface Change { id: Id; before: Patch | null; after: Patch | null }
export interface Step { label: string; changes: Change[] }

const same = (a: any, b: any) => a === b || JSON.stringify(a) === JSON.stringify(b);
const IGNORE = new Set(['data', 'updatedAt', 'id']);
/** Only the touched fields, so undoing a move never takes back a text written later. */
export function diffEntity(before: Entity | undefined, after: Entity | undefined): Change | null {
  const id = (before ?? after)?.id;
  if (!id) return null;
  if (!before) return { id, before: null, after: { top: { deletedAt: after!.deletedAt ?? null }, data: {} } };
  if (!after) return null;
  const a: Patch = { top: {}, data: {} }, b: Patch = { top: {}, data: {} };
  const scan = (x: any, y: any, px: any, py: any, skip?: Set<string>) => { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!skip?.has(k) && !same(x[k], y[k])) { px[k] = structuredClone(x[k]); py[k] = structuredClone(y[k]); } };
  scan(before, after, a.top, b.top, IGNORE);
  scan(before.data, after.data, a.data, b.data);
  return Object.keys(a.top).length + Object.keys(a.data).length ? { id, before: a, after: b } : null;
}
export function applyPatch<T extends Entity>(e: T, p: Patch): T {
  const next: any = { ...e, data: { ...(e.data as any) } };
  const put = (o: any, from: Record<string, any>) => { for (const [k, v] of Object.entries(from)) { if (v === undefined) delete o[k]; else o[k] = structuredClone(v); } };
  put(next, p.top); put(next.data, p.data);
  return next;
}
/** Two stacks. A new step clears the way forward. */
export class History {
  past: Step[] = [];
  future: Step[] = [];
  version = 0;
  private listeners = new Set<() => void>();
  constructor(private limit = 100) {}
  push(step: Step) { if (!step.changes.length) return; this.past = [...this.past.slice(1 - this.limit), step]; this.future = []; this.tell(); }
  undo(): Step | undefined { const s = this.past.at(-1); if (!s) return undefined; this.past = this.past.slice(0, -1); this.future = [...this.future, s]; this.tell(); return s; }
  redo(): Step | undefined { const s = this.future.at(-1); if (!s) return undefined; this.future = this.future.slice(0, -1); this.past = [...this.past, s]; this.tell(); return s; }
  private tell() { this.version++; this.listeners.forEach((l) => l()); }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
}

// ------------------------------------------------------------------ structure tree

export type Rank = 0 | 1 | 2 | 3;
export const RANK: Record<string, Rank> = { akt: 0, kapitel: 1, abenteuer: 2 };
export const rankOf = (e: Entity<any>): Rank => (e.kind === 'scene' ? 3 : (RANK[e.data.level] ?? 2));
export const parentOf = (e: Entity<any>): Id | null => (e.kind === 'scene' ? e.data.adventureId : e.data.parentId) ?? null;
export const orderOf = (e: Entity<any>): number => e.data.order ?? (e.kind === 'scene' ? e.data.x * 1000 + e.data.y : e.createdAt);
export interface Branch { e: Entity<any>; depth: number; kids: Branch[]; done: number; total: number }
export function buildTree(all: Entity<any>[]): Branch[] {
  const ids = new Set(all.map((e) => e.id)), kids = new Map<Id | null, Entity<any>[]>();
  for (const e of all) { const p = parentOf(e); const key = p && ids.has(p) ? p : null; kids.set(key, [...(kids.get(key) ?? []), e]); }
  const seen = new Set<Id>();
  const make = (e: Entity<any>, depth: number): Branch => {
    seen.add(e.id);
    const k = (kids.get(e.id) ?? []).filter((x) => !seen.has(x.id)).sort((a, b) => orderOf(a) - orderOf(b)).map((x) => make(x, depth + 1));
    const own = e.kind === 'scene' ? 1 : 0;
    return { e, depth, kids: k, done: k.reduce((s, x) => s + x.done, own && e.data.done ? 1 : 0), total: k.reduce((s, x) => s + x.total, own) };
  };
  return (kids.get(null) ?? []).sort((a, b) => orderOf(a) - orderOf(b)).map((e) => make(e, 0));
}
export type Where = 'vor' | 'nach' | 'in';
/** Where may a dragged row go? Acts hold chapters and adventures, only adventures hold scenes. */
export function canDrop(all: Entity<any>[], dragId: Id, targetId: Id, where: Where): boolean {
  const drag = all.find((e) => e.id === dragId), target = all.find((e) => e.id === targetId);
  if (!drag || !target || drag.id === target.id) return false;
  for (let p: Entity<any> | undefined = target; p; p = all.find((e) => e.id === parentOf(p!))) if (p.id === drag.id) return false;
  const home = where === 'in' ? target : all.find((e) => e.id === parentOf(target));
  if (!home) return rankOf(drag) !== 3;
  return rankOf(drag) === 3 ? rankOf(home) === 2 : rankOf(home) < rankOf(drag);
}
export interface Move { id: Id; parentId: Id | null; order: number }
export function moveInTree(all: Entity<any>[], dragId: Id, targetId: Id, where: Where): Move[] {
  if (!canDrop(all, dragId, targetId, where)) return [];
  const drag = all.find((e) => e.id === dragId)!, target = all.find((e) => e.id === targetId)!;
  const parentId = where === 'in' ? target.id : parentOf(target);
  const row = all.filter((e) => e.id !== dragId && parentOf(e) === parentId).sort((a, b) => orderOf(a) - orderOf(b));
  const at = where === 'in' ? row.length : row.findIndex((e) => e.id === targetId) + (where === 'nach' ? 1 : 0);
  row.splice(at, 0, drag);
  return row.map((e, n) => ({ id: e.id, parentId, order: n + 1 }));
}

// ------------------------------------------------------------------ triggers

/** Chance in percent per ingame hour, for any stretch of time. */
export const hitChance = (percent: number, minutes: number) => 1 - (1 - Math.max(0, Math.min(100, percent)) / 100) ** (Math.max(0, minutes) / 60);
/** Scenes that begin by themselves between two moments of ingame time. */
export function dueScenes(scenes: Scene[], from: number, to: number, random: () => number = Math.random): Scene[] {
  if (to <= from) return [];
  return scenes.filter((s) => {
    const t = s.data.trigger;
    if (!t || s.data.done) return false;
    if (t.kind === 'zeit') return t.at !== undefined && t.at > from && t.at <= to;
    return t.kind === 'zufall' && random() < hitChance(t.chance ?? 0, to - from);
  });
}

// ------------------------------------------------------------------ texts

export type SceneState = 'offen' | 'laeuft' | 'erledigt';
export const sceneState = (s: Pick<Scene, 'id' | 'data'>, running?: Id | null): SceneState => (running === s.id ? 'laeuft' : s.data.done ? 'erledigt' : 'offen');
/** First sentences up to a length, never cut in the middle of a word. */
export function teaser(text: string | undefined, max = 180): string {
  const t = (text ?? '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a).replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max), stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop >= max * 0.4 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))} …`;
}
/** Story order: breadth first from the start, then what is left from left to right. */
export function storyOrder(scenes: Scene[], chosen?: Id | null): Scene[] {
  const byId = new Map(scenes.map((s) => [s.id, s])), out: Scene[] = [], seen = new Set<Id>();
  const rest = [startScene(scenes, chosen), ...[...scenes].sort((a, b) => a.data.x - b.data.x || a.data.y - b.data.y)].filter(Boolean) as Scene[];
  for (const first of rest) for (const queue = [first]; queue.length; ) {
    const s = queue.shift()!;
    if (seen.has(s.id)) continue;
    seen.add(s.id); out.push(s);
    queue.push(...(s.data.next ?? []).map((n) => byId.get(n.to)).filter((x): x is Scene => !!x));
  }
  return out;
}
export const TYPE_NAMES: Record<SceneType, string> = { szene: 'Szene', begegnung: 'Begegnung', ereignis: 'Ereignis', dialog: 'Dialog', entscheidung: 'Entscheidung', ende: 'Ende' };
export const sumMinutes = (scenes: { data: SceneData }[]) => scenes.reduce((s, x) => s + (Number(x.data.minutes) || 0), 0);

/** The whole adventure as Markdown. `secrets: false` leaves out everything for the game master. */
export function toMarkdown(adventure: Adventure, scenes: Scene[], name: (id: Id) => string | undefined, o: { secrets?: boolean } = {}): string {
  const secrets = o.secrets !== false, order = storyOrder(scenes, adventure.data.startId), nr = new Map(order.map((s, i) => [s.id, i + 1]));
  const out: string[] = [`# ${adventure.name}`, ''];
  const add = (...x: (string | false | undefined)[]) => { for (const line of x) if (line) out.push(line, ''); };
  add(adventure.summary && `*${adventure.summary}*`, adventure.data.levelRange && `**Stufe:** ${adventure.data.levelRange}`, adventure.body, secrets && adventure.secret && `**Nur für die Spielleitung**\n\n${adventure.secret}`);
  for (const s of order) {
    const d = s.data, facts = [TYPE_NAMES[d.type], d.placeId && name(d.placeId) && `Ort: ${name(d.placeId)}`, d.minutes && `etwa ${d.minutes} Min.`, d.condition && `Voraussetzung: ${d.condition}`].filter(Boolean);
    add(`## ${nr.get(s.id)}. ${s.name}`, facts.join(' · '), d.readAloud && d.readAloud.split('\n').map((l) => `> ${l}`).join('\n'), s.body);
    const people = (d.npcIds ?? []).map(name).filter(Boolean);
    add(people.length ? `**Personen:** ${people.join(', ')}` : undefined, secrets && s.secret && `**Nur für die Spielleitung**\n\n${s.secret}`);
    if (d.checklist?.length) add(d.checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`).join('\n'));
    if (d.next?.length) add(d.next.map((n) => `- ${n.label || 'Weiter'}${n.condition ? ` (nur wenn: ${n.condition})` : ''} → ${nr.has(n.to) ? `${nr.get(n.to)}. ` : ''}${name(n.to) ?? 'Szene fehlt'}`).join('\n'));
    add(d.consequence && `**Folge:** ${d.consequence}`);
  }
  return `${out.join('\n').trim()}\n`;
}

/** Notes of a scene, cut at every "> [!quote]" box: those are read aloud too. */
export function passages(body: string): { aloud: boolean; text: string }[] {
  const out: { aloud: boolean; text: string }[] = []; let last = 0;
  const push = (text: string) => { if (text.trim()) out.push({ aloud: false, text: text.trim() }); };
  for (const m of body.matchAll(/^> ?\[!quote\][^\n]*\n((?:>[^\n]*(?:\n|$))+)/gim)) { push(body.slice(last, m.index)); out.push({ aloud: true, text: m[1].replace(/^> ?/gm, '').trim() }); last = m.index + m[0].length; }
  push(body.slice(last)); return out;
}
