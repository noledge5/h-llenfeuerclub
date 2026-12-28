import type { Id } from '@/core/types';
import { mightOf, type StrongholdData, type Troop, unitOf } from './bau';

/** Mass combat in rounds of an hour. House rule: strength, luck of the day and tactics. Heroes tip the scales with deeds. */
export interface Regiment { id: Id; unit: string; name: string; count: number; start: number; skill: number; troopId?: Id }
export interface Side { name: string; morale: number; regiments: Regiment[]; tactic: Tactic; /** bonus of leader and heroes for the coming round */ bonus: number; /** somebody who knows what to do: counts every round */ leader?: number; roll?: number; lost?: number }
export interface Battle { kind: 'feld' | 'belagerung'; round: number; ours: Side; theirs: Side; /** who sits behind the walls */ inside: 'ours' | 'theirs' | null; walls: number; wallsStart: number; log: string[]; /** heroes who already did their deed this round */ deeds?: Id[]; over?: 'sieg' | 'niederlage' | 'patt' | null; /** the same battle as figures on the table */ mapId?: Id | null }
export type Tactic = 'angriff' | 'halten' | 'zange' | 'beschuss' | 'rueckzug';
export const TACTICS: { value: Tactic; label: string; text: string; deal: number; take: number }[] = [
  { value: 'angriff', label: 'Angreifen', text: 'Mehr Schaden, mehr Verluste', deal: 1.3, take: 1.2 }, { value: 'halten', label: 'Stellung halten', text: 'Weniger Verluste, weniger Schaden', deal: 0.75, take: 0.65 },
  { value: 'zange', label: 'In die Zange nehmen', text: 'Stark mit viel Reiterei, sonst riskant', deal: 1, take: 1.1 }, { value: 'beschuss', label: 'Pfeilhagel', text: 'Stark mit vielen Schützen', deal: 0.8, take: 0.8 }, { value: 'rueckzug', label: 'Geordneter Rückzug', text: 'Beendet die Schlacht, kostet noch einmal Leute', deal: 0.3, take: 0.8 },
];
export const tactic = (t: Tactic) => TACTICS.find((x) => x.value === t)!;
export const strength = (s: Side) => s.regiments.reduce((n, r) => n + mightOf(r), 0);
export const alive = (s: Side) => s.regiments.reduce((n, r) => n + r.count, 0);
const share = (s: Side, unit: string) => { const all = strength(s); return all ? s.regiments.filter((r) => r.unit === unit).reduce((n, r) => n + mightOf(r), 0) / all : 0; };
/** What a tactic is worth with these people. */
export function dealing(s: Side) { const t = tactic(s.tactic); return t.deal * (s.tactic === 'zange' ? 0.75 + share(s, 'reiter') * 1.4 : s.tactic === 'beschuss' ? 0.8 + share(s, 'schuetzen') * 1.1 : 1); }
const cut = (s: Side, percent: number): Side => ({ ...s, regiments: s.regiments.map((r) => ({ ...r, count: Math.max(0, r.count - Math.round((r.count * percent) / 100 + (r.count > 0 && r.count * percent < 50 && percent > 12 ? 1 : 0))) })) });
const num = (n: number) => Math.round(n).toLocaleString('de-DE');

/** One round. The two d20 come from outside, so the table sees them roll. */
export function fight(b: Battle, d20: { ours: number; theirs: number }): Battle {
  if (b.over) return b;
  const a = b.ours, e = b.theirs, ra = d20.ours + a.bonus + (a.leader ?? 0), re = d20.theirs + e.bonus + (e.leader ?? 0), wallsUp = b.wallsStart ? b.walls / b.wallsStart : 0;
  // behind walls: up to three quarters less harm, and shooters count more
  const cover = (who: 'ours' | 'theirs') => (b.inside === who ? 1 - Math.min(0.75, 0.2 + b.wallsStart / 40) * wallsUp : 1);
  const lossOf = (me: Side, foe: Side, mine: number, his: number, who: 'ours' | 'theirs') => { const ratio = Math.max(0.2, Math.min(4, strength(foe) / Math.max(1, strength(me)))); return Math.max(0, Math.min(60, 8 * ratio ** 0.8 * dealing(foe) * tactic(me.tactic).take * cover(who) * (1 + (his - mine) / 24))); };
  const la = lossOf(a, e, ra, re, 'ours'), le = lossOf(e, a, re, ra, 'theirs'), before = { a: alive(a), e: alive(e) };
  let ours = cut(a, la), theirs = cut(e, le);
  // the besieger works on the wall
  const out = b.inside === 'ours' ? e : b.inside === 'theirs' ? a : null, ram = out ? out.regiments.reduce((n, r) => n + r.count * unitOf(r.unit).walls, 0) : 0, hit = out && out.tactic !== 'halten' && out.tactic !== 'rueckzug' ? Math.min(b.wallsStart * 0.35, (Math.sqrt(ram) / 6) * (0.6 + (b.inside === 'ours' ? d20.theirs : d20.ours) / 25)) : 0, walls = Math.max(0, Math.round((b.walls - hit) * 10) / 10);
  const drop = (l: number, mine: number, his: number) => l * 0.9 + (mine < his ? (his - mine) / 2 : -(mine - his) / 4);
  ours = { ...ours, morale: Math.max(0, Math.min(100, Math.round(a.morale - drop(la, ra, re)))), roll: d20.ours, lost: before.a - alive(ours), bonus: 0 }; theirs = { ...theirs, morale: Math.max(0, Math.min(100, Math.round(e.morale - drop(le, re, ra)))), roll: d20.theirs, lost: before.e - alive(theirs), bonus: 0 };
  const gone = (s: Side) => alive(s) <= 0 || s.morale < 15, over: Battle['over'] = a.tactic === 'rueckzug' ? (e.tactic === 'rueckzug' ? 'patt' : 'niederlage') : e.tactic === 'rueckzug' ? 'sieg' : gone(theirs) && gone(ours) ? 'patt' : gone(theirs) ? 'sieg' : gone(ours) ? 'niederlage' : null;
  const lines = [`Runde ${b.round + 1}: ${a.name} verliert ${num(ours.lost!)}, ${e.name} ${num(theirs.lost!)}.`]; if (b.walls > 0 && walls <= 0) lines.unshift('Die Mauer bricht!'); if (over) lines.unshift({ sieg: `${e.name} weicht. Das Feld gehört euch.`, niederlage: a.tactic === 'rueckzug' ? `${a.name} zieht sich zurück.` : `${a.name} hält nicht mehr stand.`, patt: 'Beide Seiten lassen voneinander ab.' }[over]);
  return { ...b, deeds: [], round: b.round + 1, ours, theirs, walls, log: [...lines, ...b.log].slice(0, 60), over };
}
/** The one in charge over there. Attack when stronger, hold when weaker, flee when lost. */
export function foeTactic(b: Battle): Tactic { const r = strength(b.theirs) / Math.max(1, strength(b.ours)); if (b.theirs.morale < 25 && r < 0.6) return 'rueckzug'; if (share(b.theirs, 'schuetzen') > 0.45) return 'beschuss'; if (share(b.theirs, 'reiter') > 0.4 && b.inside !== 'ours') return 'zange'; return r < 0.7 || b.inside === 'theirs' ? 'halten' : 'angriff'; }

export const regimentsOf = (troops: Troop[], newId: () => Id): Regiment[] => troops.filter((t) => t.count > 0).map((t) => ({ id: newId(), unit: t.unit, name: t.name || unitOf(t.unit).name, count: t.count, start: t.count, skill: t.skill, troopId: t.id }));
/** After the battle: a third of the fallen were only wounded, half of them for the winner. Survivors learn. */
export function afterBattle(d: StrongholdData, b: Battle): StrongholdData {
  const saved = b.over === 'sieg' ? 0.5 : 0.33, by = new Map(b.ours.regiments.filter((r) => r.troopId).map((r) => [r.troopId!, r]));
  const troops = d.troops.map((t) => { const r = by.get(t.id); if (!r) return t; const w = Math.round((r.start - r.count) * saved); return { ...t, count: r.count, wounded: (t.wounded ?? 0) + w, skill: b.over === 'sieg' && r.count > 0 && b.round >= 3 ? Math.min(4, t.skill + 1) : t.skill }; }).filter((t) => t.count + (t.wounded ?? 0) > 0);
  const harm = b.inside === 'ours' && b.wallsStart ? Math.round((1 - b.walls / b.wallsStart) * 100) : 0;
  return { ...d, troops, battle: null, siege: false, mood: Math.max(0, Math.min(100, d.mood + (b.over === 'sieg' ? 10 : b.over === 'niederlage' ? -12 : -3))), buildings: harm ? d.buildings.map((x) => (['mauer', 'tor', 'wachturm'].includes(x.type) ? { ...x, damage: Math.min(100, Math.max(x.damage ?? 0, harm)) } : x)) : d.buildings };
}
/** Ready-made enemies, scaled to a wanted strength. */
export const FOES: { name: string; mix: [string, number, number][] }[] = [
  { name: 'Räuberbande', mix: [['miliz', 0.5, 2], ['schuetzen', 0.3, 2], ['soeldner', 0.2, 2]] }, { name: 'Aufgebrachte Bauern', mix: [['miliz', 1, 1]] }, { name: 'Orkhorde', mix: [['fuss', 0.6, 3], ['reiter', 0.25, 2], ['miliz', 0.15, 2]] }, { name: 'Söldnerheer', mix: [['soeldner', 0.55, 3], ['schuetzen', 0.25, 3], ['geschuetz', 0.2, 2]] }, { name: 'Heer eines Fürsten', mix: [['fuss', 0.45, 2], ['reiter', 0.25, 3], ['schuetzen', 0.15, 2], ['geschuetz', 0.15, 2]] }, { name: 'Untote', mix: [['fuss', 0.8, 1], ['schuetzen', 0.2, 1]] },
];
export function makeFoe(name: string, might: number, newId: () => Id): Regiment[] { const f = FOES.find((x) => x.name === name) ?? FOES[0]; return f.mix.map(([unit, part, skill]) => { const n = Math.max(1, Math.round((might * part) / mightOf({ unit, count: 1, skill }))); return { id: newId(), unit, name: unitOf(unit).name, count: n, start: n, skill }; }); }
