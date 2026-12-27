import type { Entity, Id, LogEntry } from '@/core/types';

/** The campaign in numbers. Pure functions: only what the event log and the sessions really hold. */
export interface Hero { id: Id; name: string }
/** 'alle', the id of a hero, or 'leitung' = everything no hero rolled */
export type Person = 'alle' | 'leitung' | (string & {});
export interface Span { from: number; to: number }
export const ALWAYS: Span = { from: -Infinity, to: Infinity };
type Row = Pick<LogEntry, 'type' | 'payload' | 'at' | 'marked' | 'text'>;

const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
/** Combat and dice name the acting creature, the character sheet also gives its id. */
export const heroOf = (heroes: Hero[], id?: Id | null, name?: string): Hero | undefined => heroes.find((h) => h.id === id) ?? heroes.find((h) => same(h.name, name));

/** Only the parts that were visible at the table. Everything for the players' screen starts here. */
export const publicLog = <T extends Row>(log: T[]): T[] => log.filter((e) => !(e.type === 'dice.rolled' && (e.payload?.secret || e.payload?.blind)) && e.type !== 'note.logged');

/** Every d20 that counted, dice dropped by advantage or disadvantage left out. */
export const d20s = (p: any): number[] => (p?.dice ?? []).filter((d: any) => d.sides === 20 && !d.dropped && d.value >= 1 && d.value <= 20).map((d: any) => d.value);
/** "Goblin 1" and "Goblin 2" are two goblins. */
const plainName = (n: string) => String(n ?? '').replace(/\s+(#?\d+|[A-Z])$/, '');
const ranked = (m: Map<string, number>) => [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de'));
const bump = (m: Map<string, number>, k: string, n = 1) => { if (k) m.set(k, (m.get(k) ?? 0) + n); };

export interface Numbers {
  rolls: number; secretRolls: number; /** index 1 … 20 */ faces: number[]; d20: number; average: number; twenties: number; ones: number;
  fights: number; rounds: number; won: number; foes: { name: string; n: number }[]; defeated: number;
  dealt: number; taken: number; healed: number; downs: number; finishers: number; hits: number;
  biggestHit: { amount: number; by?: string } | null; highest: { total: number; by?: string } | null;
  spells: { name: string; n: number }[]; casts: number; quests: string[]; gained: number; spent: number; places: { name: string; n: number }[]; scenes: number; items: number; levelups: number;
  decisions: { at: number; text: string }[];
}

export function numbers(log: Row[], heroes: Hero[], person: Person = 'alle', span: Span = ALWAYS): Numbers {
  const r: Numbers = { rolls: 0, secretRolls: 0, faces: Array(21).fill(0), d20: 0, average: 0, twenties: 0, ones: 0, fights: 0, rounds: 0, won: 0, foes: [], defeated: 0, dealt: 0, taken: 0, healed: 0, downs: 0, finishers: 0, hits: 0, biggestHit: null, highest: null, spells: [], casts: 0, quests: [], gained: 0, spent: 0, places: [], scenes: 0, items: 0, levelups: 0, decisions: [] };
  const foes = new Map<string, number>(), spells = new Map<string, number>(), places = new Map<string, number>(), scenes = new Set<string>();
  let last = '';
  const mine = (h?: Hero) => person === 'alle' || (person === 'leitung' ? !h : h?.id === person);
  for (const e of log) {
    if (e.at < span.from || e.at > span.to) continue;
    const p = e.payload ?? {};
    switch (e.type) {
      case 'dice.rolled': {
        const h = heroOf(heroes, p.characterId, p.by);
        if (!mine(h)) break;
        r.rolls++; if (p.secret || p.blind) r.secretRolls++;
        const v = d20s(p);
        v.forEach((x) => { r.faces[x]++; });
        if (v.length === 1 && Number.isFinite(p.total) && (!r.highest || p.total > r.highest.total)) r.highest = { total: p.total, by: h?.name ?? p.by };
        break;
      }
      case 'creature.damaged': {
        const target = heroOf(heroes, p.entityId, p.name), by = heroOf(heroes, null, p.by), n = Math.max(0, p.amount ?? 0);
        if (target) { if (mine(target)) { r.taken += n; if (p.hp <= 0) r.downs++; } break; }
        if (!(person === 'alle' || (by && by.id === person))) break;
        r.dealt += n; if (n) r.hits++; if (by && p.hp <= 0) r.finishers++;
        if (by && n > (r.biggestHit?.amount ?? 0)) r.biggestHit = { amount: n, by: by.name };
        break;
      }
      case 'creature.healed': { const h = heroOf(heroes, p.entityId, p.name); if (h && person !== 'leitung' && mine(h)) r.healed += Math.max(0, p.amount ?? 0); break; }
      case 'spell.cast': { const h = heroOf(heroes, p.casterId); if (mine(h)) { r.casts++; bump(spells, p.name); } break; }
      case 'item.gained': if (mine(heroOf(heroes, p.characterId)) && person !== 'leitung') r.items++; break;
      case 'character.levelup': if (mine(heroOf(heroes, p.characterId, p.name))) r.levelups++; break;
    }
    if (person !== 'alle') continue;
    switch (e.type) {
      case 'combat.started': r.fights++; break;
      case 'combat.ended': r.rounds += p.rounds ?? 0; if (p.victory) r.won++; break;
      case 'creature.defeated': if (p.side === 'gegner') { r.defeated++; bump(foes, plainName(p.name)); } break;
      case 'quest.completed': r.quests.push(p.name); break;
      case 'gold.changed': if (p.amount > 0) r.gained += p.amount; else r.spent -= p.amount ?? 0; break;
      case 'party.moved': if (p.name && p.name !== last) { bump(places, p.name); last = p.name; } break;
      case 'scene.started': case 'scene.completed': scenes.add(p.sceneId ?? p.name); break;
      case 'note.logged': if ((e.marked || p.marked) && !/^Folge aus /.test(p.text ?? '')) r.decisions.push({ at: e.at, text: p.text ?? e.text ?? '' }); break;
    }
  }
  r.d20 = r.faces.reduce((a, b) => a + b, 0);
  r.average = r.d20 ? r.faces.reduce((s, n, v) => s + n * v, 0) / r.d20 : 0;
  r.twenties = r.faces[20]; r.ones = r.faces[1];
  r.foes = ranked(foes); r.spells = ranked(spells); r.places = ranked(places); r.scenes = scenes.size;
  return r;
}

// ------------------------------------------------------------------ sessions
export type Session = Entity<'session'>;
export interface Evening { id: Id; number: number; name: string; start: number; end: number; minutes: number; live: boolean }
/** Evenings that were really played, oldest first. Breaks do not count. */
export function evenings(sessions: Session[], now = Date.now()): Evening[] {
  return sessions.filter((s) => !s.deletedAt && s.data.status !== 'geplant' && (s.data.startedAt || s.data.date)).map((s) => {
    const d = s.data, live = d.status === 'laeuft', start = d.startedAt ?? d.date!, stop = live ? (d.pausedAt ?? now) : d.endedAt;
    const minutes = d.durationMin && !live ? d.durationMin : d.startedAt && stop ? Math.max(0, Math.round((stop - d.startedAt - (d.pausedMs ?? 0)) / 60_000)) : 0;
    return { id: s.id, number: d.number, name: s.name, start, end: live ? Infinity : (d.endedAt ?? start + minutes * 60_000), minutes, live };
  }).sort((a, b) => a.start - b.start);
}
export const inSpan = (list: Evening[], s: Span) => list.filter((e) => e.start >= s.from && e.start <= s.to);
export const hours = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`; };
/** Travel days carry only ingame time, so the distance counts for the whole campaign. */
export const distance = (journeys: Pick<Entity, 'data' | 'deletedAt'>[]) => Math.round(journeys.filter((j) => !j.deletedAt).flatMap((j) => ((j.data as any).log ?? []) as any[]).reduce((s, l) => s + (Number(l.km) || 0), 0) * 10) / 10;

// ------------------------------------------------------------------ records
export interface Award { id: string; title: string; hero: string; why: string }
const times = (n: number) => (n === 1 ? 'einmal' : `${n}-mal`);
/** Titles for the end of an evening. Ties share a title, a value of 0 wins nothing, secret rolls never count. */
export function awards(log: Row[], heroes: Hero[], span: Span = ALWAYS): Award[] {
  const open = publicLog(log), per = heroes.map((h) => ({ h, n: numbers(open, heroes, h.id, span) })), out: Award[] = [];
  const give = (id: string, title: string, value: (n: Numbers) => number, why: (v: number) => string, min = 1) => {
    const best = Math.max(0, ...per.map((x) => value(x.n)));
    const who = per.filter((x) => value(x.n) === best).map((x) => x.h.name);
    if (best >= min && who.length <= 2) out.push({ id, title, hero: who.join(' und '), why: why(best) });
  };
  give('glueck', 'Liebling der Würfel', (n) => n.twenties, (v) => `${times(v)} die 20`);
  give('pech', 'Vom Schicksal geprüft', (n) => n.ones, (v) => `${times(v)} die 1, und trotzdem weitergemacht`);
  give('schaden', 'Schrecken der Feinde', (n) => n.dealt, (v) => `${v.toLocaleString('de-DE')} Schaden ausgeteilt`);
  give('treffer', 'Der härteste Schlag', (n) => n.biggestHit?.amount ?? 0, (v) => `${v} Schaden mit einem Treffer`, 5);
  give('schluss', 'Das letzte Wort', (n) => n.finishers, (v) => `${times(v)} den entscheidenden Schlag gesetzt`);
  give('fels', 'Fels in der Brandung', (n) => n.taken, (v) => `${v.toLocaleString('de-DE')} Schaden eingesteckt`);
  give('zauber', 'Meisterhaft gewirkt', (n) => n.casts, (v) => `${v} Zauber gewirkt`, 2);
  give('wurf', 'Höchster Wurf', (n) => n.highest?.total ?? 0, (v) => `ein Ergebnis von ${v}`, 15);
  give('fleiss', 'Heiße Hände', (n) => n.rolls, (v) => `${v} Würfe`, 5);
  return out;
}
/** What the players' screen gets: names of heroes and numbers, nothing else. */
export function stageText(list: Award[], minutes: number, n: Numbers): string {
  const facts = [minutes ? `${hours(minutes)} gespielt` : '', n.rolls ? `${n.rolls} ${n.rolls === 1 ? 'offener Wurf' : 'offene Würfe'}` : '', n.defeated ? `${n.defeated} ${n.defeated === 1 ? 'besiegter' : 'besiegte'} Gegner` : ''].filter(Boolean).join(' · ');
  return [facts, list.map((a) => (list.length > 4 ? `${a.title}: ${a.hero}, ${a.why}` : `${a.title}: ${a.hero}\n${a.why}`)).join(list.length > 4 ? '\n' : '\n\n')].filter(Boolean).join('\n\n');
}
