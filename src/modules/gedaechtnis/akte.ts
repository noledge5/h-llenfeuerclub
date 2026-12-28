import type { CalendarData, Entity, Id, LogEntry } from '@/core/types';

/** Where somebody or something turned up. `col` = index into the columns of the loom. */
export interface Appearance { col: number; quote?: string; how: 'bericht' | 'szene' | 'protokoll' | 'geplant' }
export interface File {
  campaign: Entity<'campaign'>;
  all: Entity<any>[];
  by: Map<Id, Entity<any>>;
  /** in the trash */
  gone: Map<Id, Entity<any>>;
  log: LogEntry[];
  /** played sessions, oldest first */
  played: Entity<'session'>[];
  next?: Entity<'session'>;
  /** played plus the next one */
  cols: Entity<'session'>[];
  seen: Map<Id, Appearance[]>;
  mentions: (text?: string) => Set<Id>;
  /** ingame minute */
  now: number;
  cal?: CalendarData;
}

const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
/** Titles are no first names. */
const TITLES = new Set('der die das könig königin bruder schwester hauptmann hauptfrau novize novizin meister meisterin lord lady herr frau graf gräfin baron baronin prinz prinzessin doktor pater mutter vater ritter ritterin magister kapitän kapitänin sir fürst fürstin herzog herzogin kaiser kaiserin abt äbtissin priester priesterin bürgermeister bürgermeisterin alte alter großer kleiner hexe onkel tante'.split(' '));
export const plain = (md?: string) => (md ?? '').replace(LINK, (_, a: string, b?: string) => b ?? a).replace(/[*_`#>]+/g, '').replace(/^\s*[-+] /gm, '');
/** Whole sentences, without markdown. */
export const sentences = (md?: string) => plain(md).split(/(?<=[.!?…]["“”»«]?)\s+(?=[\p{Lu}„"»(\d])|\n+/u).map((s) => s.trim()).filter(Boolean);

/** Finds entries in free text: by [[link]], full name, nickname, and by a first name nobody else has. */
export function nameFinder(all: Entity<any>[]) {
  const known = new Map<string, Id>(), first = new Map<string, Id | null>(), words = new Map<string, number>(), put = (s: string, id: Id) => { const k = s.trim().toLowerCase(); if (k.length > 2 && !known.has(k)) known.set(k, id); };
  const named = all.filter((e) => ['npc', 'character', 'place', 'faction', 'quest', 'item', 'event', 'lore', 'monster', 'handout', 'stronghold', 'ship', 'shop'].includes(e.kind) && e.name.trim()), people = named.filter((e) => e.kind === 'npc' || e.kind === 'character');
  // people first: a wanted poster called like a person means the person
  for (const e of [...people, ...named]) put(e.name, e.id);
  for (const e of named) for (const w of new Set(e.name.toLowerCase().split(/[^\p{L}]+/u))) words.set(w, (words.get(w) ?? 0) + (people.includes(e) ? 1 : 1.01));
  for (const e of people) {
    const nick = String(e.data?.nickname ?? '').replace(/^(der|die|das)\s+/i, ''); if (nick.length > 4) put(nick, e.id);
    const w = e.name.split(/[^\p{L}]+/u).find((x) => x.length > 3 && !TITLES.has(x.toLowerCase()))?.toLowerCase(); if (w) first.set(w, first.has(w) ? null : e.id);
  }
  for (const [w, id] of first) if (id && (words.get(w) ?? 0) < 2) put(w, id);
  // by first word, so that long lists of names stay fast
  const start = new Map<string, string[]>(); for (const k of known.keys()) { const w = /[\p{L}\d]+/u.exec(k)?.[0]; if (w) start.set(w, [...(start.get(w) ?? []), k]); } for (const l of start.values()) l.sort((a, b) => b.length - a.length);
  const memo = new Map<string, Set<Id>>();
  return (text?: string): Set<Id> => {
    const old = memo.get(text ?? ''); if (old) return old;
    const out = new Set<Id>(); if (!text) return out; memo.set(text, out);
    const rest = text.replace(LINK, (_, name: string) => { const id = known.get(name.trim().toLowerCase()); if (id) out.add(id); return ' '; }), low = rest.toLowerCase(); let end = 0;
    for (const m of rest.matchAll(/\p{Lu}[\p{L}\d]*/gu)) {
      if (m.index < end) continue; const w = m[0].toLowerCase();
      for (const k of [w, w.replace(/s$/, ''), w.replace(/(es|n)$/, '')].filter((x, i, l) => l.indexOf(x) === i).flatMap((x) => start.get(x) ?? [])) if (low.startsWith(k, m.index) && /^(e?s|n)?(?![\p{L}\d])/u.test(low.slice(m.index + k.length, m.index + k.length + 3))) { out.add(known.get(k)!); end = m.index + k.length; break; }
    }
    return out;
  };
}

export function openFile(campaign: Entity<'campaign'>, rows: Entity<any>[], log: LogEntry[] = [], cal?: CalendarData): File {
  const all = rows.filter((e) => !e.deletedAt), by = new Map(all.map((e) => [e.id, e])), gone = new Map(rows.filter((e) => e.deletedAt).map((e) => [e.id, e])), mentions = nameFinder(all);
  const sessions = (all.filter((e) => e.kind === 'session') as Entity<'session'>[]).sort((a, b) => (a.data.number ?? 0) - (b.data.number ?? 0) || (a.data.date ?? 0) - (b.data.date ?? 0));
  const played = sessions.filter((s) => s.data.status !== 'geplant'), next = sessions.find((s) => s.data.status === 'geplant'), cols = next ? [...played, next] : played;
  const seen = new Map<Id, Appearance[]>(), add = (id: Id | null | undefined, a: Appearance) => { if (!id || !by.has(id)) return; const l = seen.get(id) ?? []; const same = l.find((x) => x.col === a.col); if (!same) { l.push(a); seen.set(id, l); } else if (!same.quote && a.quote) Object.assign(same, a); };
  const fromScene = (id: Id | null | undefined, col: number, how: Appearance['how']) => { const s = id ? by.get(id) : undefined; if (s?.kind !== 'scene') return; for (const x of [...(s.data.npcIds ?? []), s.data.placeId]) add(x, { col, how, quote: `Szene „${s.name}“` }); };
  played.forEach((s, col) => {
    for (const t of sentences(s.data.recap)) for (const id of mentions(t)) add(id, { col, how: 'bericht', quote: t });
    // links carry the full name even where the sentence shows another word
    for (const id of mentions(s.data.recap)) add(id, { col, how: 'bericht', quote: sentences((s.data.recap ?? '').split(/(?<=[.!?])\s+|\n/).find((x: string) => mentions(x).has(id))).join(' ') });
    const from = s.data.startedAt, to = s.data.endedAt ?? Infinity;
    if (from) for (const l of log) {
      if (l.at < from || l.at > to) continue; const p = l.payload ?? {};
      if (l.type === 'scene.started') fromScene(p.sceneId, col, 'szene');
      else if (l.type === 'note.logged') for (const id of mentions(l.text ?? p.text)) add(id, { col, how: 'protokoll', quote: plain(l.text ?? p.text) });
      else for (const id of [p.npcId, p.placeId, p.questId, p.factionId, p.entityId]) add(id, { col, how: 'protokoll' });
    }
    for (const id of s.data.sceneIds ?? []) if (by.get(id)?.data.done) fromScene(id, col, 'szene');
  });
  if (next) for (const id of next.data.sceneIds ?? []) fromScene(id, cols.length - 1, 'geplant');
  for (const l of seen.values()) l.sort((a, b) => a.col - b.col);
  return { campaign, all, by, gone, log, played, next, cols, seen, mentions, now: campaign.data.time ?? 0, cal };
}

/** Last played session with this entry, 0-based, or -1. */
export const lastSeen = (f: File, id: Id) => (f.seen.get(id) ?? []).reduce((m, a) => (a.how !== 'geplant' && a.col < f.played.length ? Math.max(m, a.col) : m), -1);
export const planned = (f: File, id: Id) => (f.seen.get(id) ?? []).some((a) => a.how === 'geplant');
/** The place itself and everything it lies in. */
export function chain(f: Pick<File, 'by'>, id?: Id | null): Id[] { const out: Id[] = []; for (let p = id; p && !out.includes(p) && f.by.has(p); p = f.by.get(p)!.data.parentId) out.push(p); return out; }
const weights = new WeakMap<File, Map<Id, number>>();
/** How much weight somebody carries in this story, for sorting. */
export function weightOf(f: File, id: Id): number {
  let w = weights.get(f);
  if (!w) {
    w = new Map(); weights.set(f, w); const add = (i: Id | null | undefined, n: number) => { if (i) w!.set(i, (w!.get(i) ?? 0) + n); };
    for (const e of f.all) { add(e.id, (f.seen.get(e.id)?.length ?? 0) * 3 + (e.favorite ? 3 : 0)); if (e.kind === 'npc') add(e.id, (e.data.relations?.length ?? 0) + (e.data.memories?.length ?? 0) * 2 + Math.abs(e.data.attitude ?? 0) / 25); if (e.kind === 'scene') for (const n of e.data.npcIds ?? []) add(n, 1); if (e.kind === 'quest') add(e.data.giverId, 1.5); }
  }
  return w.get(id) ?? 0;
}
