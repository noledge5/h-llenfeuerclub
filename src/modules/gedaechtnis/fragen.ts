import { formatDate } from '@/core/clock';
import type { Entity, Id, Kind } from '@/core/types';
import { chain, type File, lastSeen, plain, sentences } from './akte';

/** Finds entries for a question in everyday German. No model behind it: word stems, places with everything they lie in, and rare words count more. */
export interface Hit { entity: Entity<any>; score: number; /** best sentence, with the words that matched */ quote?: string; from?: string; secret?: boolean; facts: string[] }
interface Doc { entity: Entity<any>; fields: { w: number; words: string[] }[]; lines: { text: string; from: string; secret?: boolean }[] }

export const fold = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
export const stem = (w: string) => { let s = w; for (const e of ['innen', 'in', 'ern', 'en', 'er', 'es', 'em', 'e', 'n', 's']) if (s.endsWith(e) && s.length - e.length >= 4) { s = s.slice(0, -e.length); break; } return s; };
const STOP = new Set('wer wo wann was wie warum wieso weshalb welche welcher welches welchen wem wen wessen wohin woher ist war waren sind hat hatte haben hatten wird wurde wurden heisst hiess heissen nochmal noch mal eigentlich gleich denn doch da der die das den dem des ein eine einer eines einen einem und oder in im an am auf aus bei beim mit von vom zu zum zur nach fur uber unter vor hinter um wir uns unser unsere unserem ihr sie er es ich du man sich nicht kein keine gab gibt mir mich dir dich als so ob dass wenn wo gewesen macht machte tut tat sagte gesagt passiert damals letztes letzte letzten mal etwas alles schon steht stand liegt lag weiss wisst bitte sag'.split(' '));
export const words = (s?: string) => fold(plain(s)).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
const stems = (s?: string) => words(s).map(stem);
const WANT: [RegExp, Kind[]][] = [[/\b(wer|wem|wen|wessen)\b/, ['npc', 'character', 'faction', 'monster']], [/\b(wo|wohin|woher)\b/, ['place', 'npc', 'shop']], [/\bwann\b/, ['event', 'session']], [/\b(auftrag|quest|aufgabe)\b/, ['quest']]];

function near(a: string, b: string): boolean { // one slip of the finger
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
const fit = (q: string, w: string) => (q === w ? 1 : q.length > 3 && w.startsWith(q) ? 0.7 : w.length > 3 && q.startsWith(w) ? 0.6 : q.length > 4 && w.includes(q) ? 0.5 : w.length > 4 && q.includes(w) ? 0.4 : q.length > 4 && near(q, w) ? 0.4 : 0);

const SKIP = new Set(['layout', 'figure', 'effect', 'sound', 'playlist', 'table', 'dicepreset', 'automation', 'proposal', 'template', 'campaign', 'combat']);
export function buildIndex(f: File) {
  const name = (id?: Id | null) => f.by.get(id ?? '')?.name ?? '', docs: Doc[] = [];
  for (const e of f.all) {
    if (SKIP.has(e.kind)) continue; const d = e.data ?? {}, places = chain(f, e.kind === 'place' ? d.parentId : d.placeId).map(name).join(' ');
    const rel = [...(d.relations ?? []).map((r: any) => `${name(r.to)} ${r.type ?? ''} ${r.note ?? ''}`), ...e.links.map((l) => `${name(l.to)} ${l.rel}`), name(d.giverId), name(d.factionId), name(d.leaderId), name(d.ownerId), name(d.characterId)].join(' ');
    const goals = (d.goals && Array.isArray(d.goals) ? d.goals.map((g: any) => g.text) : [d.goals]).filter(Boolean).join('. ');
    const lines: Doc['lines'] = []; const say = (text: any, from: string, secret?: boolean) => { if (typeof text === 'string') for (const s of sentences(text)) if (!/^siehe /i.test(s)) lines.push({ text: s, from, secret }); };
    say(e.summary, 'Kurzfassung'); say(e.body, 'Eintrag'); say(d.recap, `Bericht zu Sitzung ${d.number}`); say(d.readAloud, 'Vorlesetext'); say(d.text, 'Text'); say(goals, 'Ziele'); say(d.consequence, 'Folge'); say(d.motivation, 'Motivation'); say(d.fears, 'Angst'); for (const m of d.memories ?? []) say(m.text, 'Erinnerung'); for (const r of d.relations ?? []) if (r.note) say(`${name(r.to)}: ${r.note}`, 'Beziehung'); for (const c of d.checklist ?? []) say(c.text, 'Checkliste'); for (const i of d.inventory ?? []) say(i.name, 'Inventar'); for (const j of d.journal ?? []) say(j.text, 'Tagebuch'); say(e.secret, 'Nur für dich', true);
    docs.push({ entity: e, lines, fields: [{ w: 8, words: stems(e.name) }, { w: 6, words: stems(d.nickname) }, { w: 5, words: stems([d.job, d.type, d.species, d.subtitle].filter((x) => typeof x === 'string').join(' ')) }, { w: 4, words: stems(e.tags.join(' ')) }, { w: 3, words: stems(e.summary) }, { w: 3, words: stems(`${places} ${d.origin ?? ''}`) }, { w: 2, words: stems(rel) }, { w: 1.5, words: stems(lines.map((l) => l.text).join(' ')) }] });
  }
  const df = new Map<string, number>(); for (const d of docs) for (const w of new Set(d.fields.flatMap((x) => x.words))) df.set(w, (df.get(w) ?? 0) + 1);
  return { f, docs, df };
}
export type Index = ReturnType<typeof buildIndex>;

export function ask(ix: Index, question: string, max = 8): Hit[] {
  const raw = words(question), q = [...new Set(raw.filter((w) => !STOP.has(w)).map(stem))]; if (!q.length) return [];
  const want = WANT.find(([r]) => r.test(fold(question)))?.[1] ?? [], N = ix.docs.length, idf = (w: string) => { let n = 0; for (const [k, c] of ix.df) if (k === w || (w.length > 3 && k.startsWith(w))) n += c; return Math.log(1 + N / (1 + n)); }, rare = q.map(idf);
  const hits: Hit[] = [];
  for (const d of ix.docs) {
    let score = 0, met = 0;
    q.forEach((w, i) => { let best = 0; for (const x of d.fields) { let m = 0; for (const y of x.words) { const v = fit(w, y); if (v > m) m = v; if (m === 1) break; } best = Math.max(best, m * x.w); } if (best) { met++; score += best * rare[i]; } });
    if (!met) continue; score *= (met / q.length) ** 1.6 * (want.includes(d.entity.kind) ? 1.7 : 1) * (['scene', 'todo', 'encounter', 'map', 'tracker'].includes(d.entity.kind) ? 0.75 : 1);
    let top = 0, line: Doc['lines'][number] | undefined; for (const l of d.lines) { const ws = stems(l.text); let v = 0; q.forEach((w, i) => { let m = 0; for (const y of ws) m = Math.max(m, fit(w, y)); v += m * rare[i]; }); if (v > top) { top = v; line = l; } }
    // everything asked for in one sentence beats the same words scattered over an entry
    const all = rare.reduce((a, b) => a + b, 0); if (q.length > 1) score *= 1 + 1.3 * (top / all) ** 2; if (want[0] === 'npc' && !want.includes(d.entity.kind)) score *= 0.35;
    line ??= d.lines[0]; hits.push({ entity: d.entity, score, quote: line?.text, from: line?.from, secret: line?.secret, facts: factsOf(ix.f, d.entity) });
  }
  hits.sort((a, b) => b.score - a.score); const floor = (hits[0]?.score ?? 0) * 0.22; return hits.filter((h) => h.score >= floor).slice(0, max);
}
/** Splits a sentence so that the words of the question can be marked. */
export function marked(text: string, question: string): { t: string; hit: boolean }[] {
  const q = words(question).filter((w) => !STOP.has(w)).map(stem); return text.split(/([\p{L}\d]+)/u).filter(Boolean).map((t) => { const w = stem(fold(t)); return { t, hit: /[\p{L}\d]/u.test(t) && w.length > 1 && !STOP.has(fold(t)) && q.some((x) => fit(x, w) >= 0.4) }; });
}
function factsOf(f: File, e: Entity<any>): string[] {
  const d = e.data ?? {}, name = (id?: Id | null) => f.by.get(id ?? '')?.name, out: (string | undefined | false)[] = [], at = lastSeen(f, e.id);
  if (e.kind === 'npc') out.push(d.job, d.status === 'tot' ? 'tot' : d.status === 'vermisst' ? 'vermisst' : name(d.placeId) && `in ${name(d.placeId)}`); else if (e.kind === 'place') out.push(name(d.parentId) && `in ${name(d.parentId)}`); else if (e.kind === 'quest') out.push({ geruecht: 'Gerücht', offen: 'offen', aktiv: 'aktiv', erledigt: 'erledigt', gescheitert: 'gescheitert' }[d.status as string], name(d.giverId) && `von ${name(d.giverId)}`); else if (e.kind === 'event') out.push(formatDate(d.time, f.cal)); else if (e.kind === 'session') out.push(d.date ? new Date(d.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : undefined);
  if (at >= 0 && e.kind !== 'session') out.push(`zuletzt in Sitzung ${f.played[at].data.number}`); return out.filter((x): x is string => !!x);
}
