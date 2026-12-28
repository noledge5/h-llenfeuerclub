import type { Action, MonsterData } from '@/core/types';
import inhalt from './inhalt.json';
import { make } from './basis';
import { figureId } from './figuren';
import { at, MAP } from './karten';

type Key = keyof typeof inhalt.mon;
const M = inhalt.mon, dice = (s: string) => s.replace(/W/g, 'd').replace('−', '-'), feet = (s: string) => parseFloat(s.replace(',', '.'));
const [STR, DEX, CON, INT, WIS, CHA] = [0, 1, 2, 3, 4, 5];
const abilities = (a: number[]) => ({ str: a[STR], dex: a[DEX], con: a[CON], int: a[INT], wis: a[WIS], cha: a[CHA] });
const TYPE = { Stich: 'stich', Wucht: 'wucht', Hieb: 'hieb' } as const, SOUND = { Stich: 'pfeil', Wucht: 'treffer', Hieb: 'schwert' } as const;
const average = (d: string) => { const m = d.match(/(\d+)W(\d+)\+?(\d*)/)!; return Math.floor((+m[1] * (+m[2] + 1)) / 2) + (+m[3] || 0); };
type Act = { n: string; hit: number; dmg: string; t: string; reach: string; extra?: string };
const action = (a: Act): Action => {
  const range = a.reach.match(/(\d+)\/(\d+)/), t = a.t as keyof typeof TYPE;
  return { name: a.n, text: `${range ? 'Fernkampfangriff' : 'Nahkampfangriff'}: +${a.hit}, Reichweite ${a.reach}, ein Ziel. Treffer: ${average(a.dmg)} (${a.dmg}) ${a.t}schaden.${a.extra ? ` ${a.extra}` : ''}`, attack: range ? { bonus: a.hit, range: [+range[1], +range[2]], kind: 'fern' } : { bonus: a.hit, reach: feet(a.reach), kind: 'nah' }, damage: [{ dice: dice(a.dmg), type: TYPE[t] }], sound: SOUND[t] };
};
/** "Name: text" becomes a trait, everything else is a note under "Gut zu wissen". */
const traits = (notes: string[]) => notes.map((n) => { const i = n.indexOf(': '); return i > 0 ? { name: n.slice(0, i), text: n.slice(i + 2, i + 3).toUpperCase() + n.slice(i + 3) } : { name: 'Gut zu wissen', text: n }; });
const block = (k: Key, more: Partial<MonsterData>): MonsterData => {
  const m = M[k], multi = m.notes.find((n) => n.startsWith('Mehrfachangriff')), acts = m.acts.map((a) => action(a as Act));
  return { size: 'klein', type: 'Pflanze', ac: m.ac, hp: m.hp, hitDice: dice(m.hd), speed: { gehen: feet(m.speed) }, abilities: abilities(m.ab), cr: 1, xp: 200, pb: 2, figureId: figureId(k), traits: traits(m.notes.filter((n) => n !== multi)), actions: [...(multi ? [{ name: 'Mehrfachangriff', text: multi.slice(multi.indexOf(': ') + 2).replace(/^z/, 'Z') }] : []), ...acts], ...more } as MonsterData;
};

export const monsters = () => [
  make('monster', 'eul-monster-zweigling', { name: 'Zweigling', tags: ['Pflanze', 'Nebel'], summary: M.zweigling.typ, body: 'Triebe der [[Wurzelmutter]]. Sie stehlen Wärme, lieben Feuer, und Feuer verbrennt sie.', secret: M.zweigling.tac, data: block('zweigling', { cr: 0.125, xp: 25, vulnerabilities: ['feuer'], senses: { blindsicht: 18, passiv: 9 }, family: 'Geschöpfe der Wurzelmutter', habitat: ['wald', 'sumpf'], behaviour: 'aggressiv', morale: 100, lore: [{ text: 'Ohne Nebel können sie sich wohl nicht bewegen.', dc: 12 }, { text: 'Sie laufen auf Feuer zu, und Feuer verbrennt sie.', dc: 10 }] }) }),
  make('monster', 'eul-monster-rankenhirte', { name: 'Rankenhirte', tags: ['Pflanze', 'Nebel', 'Finale'], summary: M.rankenhirte.typ, body: 'Eine Gestalt aus nassen, verknoteten Ranken, eingehüllt in ihren eigenen Nebel.', secret: M.rankenhirte.tac, data: block('rankenhirte', { size: 'mittel', senses: { blindsicht: 18, passiv: 10 }, family: 'Geschöpfe der Wurzelmutter', habitat: ['sumpf'], behaviour: 'aggressiv', morale: 100, music: 'kampf', lore: [{ text: 'Er ist nass vom Moor. Feuer schadet ihm nicht mehr als alles andere.', dc: 12 }] }) }),
  make('monster', 'eul-monster-goblin', { name: 'Goblin-Krieger', tags: ['Goblin'], summary: M.goblin.typ, secret: M.goblin.tac, data: block('goblin', { type: 'Feenwesen', cr: 0.25, xp: 50, skills: { heimlichkeit: 6 }, senses: { dunkelsicht: 18, passiv: 9 }, languages: 'Gemeinsprache, Goblinisch', family: 'Goblinoide', habitat: ['wald', 'huegel'], behaviour: 'aengstlich', morale: 30 }) }),
  make('monster', 'eul-monster-snirk', { name: 'Snirk', tags: ['Goblin', 'Anführer'], summary: M.snirk.typ, secret: M.snirk.tac, data: block('snirk', { type: 'Feenwesen', skills: { heimlichkeit: 6 }, senses: { dunkelsicht: 18, passiv: 9 }, languages: 'Gemeinsprache, Goblinisch', family: 'Goblinoide', behaviour: 'beschuetzend', morale: 40, phases: [{ atHpPercent: 48, name: 'Snirk gibt auf', text: 'Bei 10 TP gibt Snirk auf, die Goblins fliehen mit den Kindern nach Süden. Im Finale keine Verbündeten.' }] }), links: [{ to: 'eul-npc-snirk', rel: 'Person' }] }),
];

/** Swarms follow the size of the group, bosses stay. Five heroes are the measure, as in the old helper. */
export const scaled = (count: number, monsterId: string, heroes: number) => (/zweigling|goblin/.test(monsterId) ? Math.max(1, Math.round((count * heroes) / 5)) : count);
type Foe = [monster: Key, count: number, spots: [number, number][], wave?: number];
const encounter = (id: string, name: string, summary: string, map: keyof typeof MAP, foes: Foe[], { start, ...more }: { start: [number, number]; [k: string]: any }, text: { body?: string; secret?: string } = {}) => make('encounter', id, {
  name, summary, ...text, data: {
    mapId: MAP[map], music: 'kampf', foes: foes.map(([m, count, , wave], i) => ({ id: `g${i + 1}`, monsterId: `eul-monster-${m}`, count, ...(wave ? { wave } : {}) })),
    heroStart: (() => { const [x, y] = at(map, start[0], start[1]); return { x, y }; })(), placements: foes.flatMap(([, , spots], i) => spots.map(([c, r], n) => { const [x, y] = at(map, c, r); return { foeId: `g${i + 1}`, n, x, y }; })), ...more,
  },
});
export const encounters = () => [
  encounter('eul-kampf-fest', 'Herbstfest', '3 Zweiglinge vom Waldpfad. In Runde 3 kommen 3 weitere aus der Ostgasse.', 'dorf', [['zweigling', 3, [[5, 0], [6, 1], [7, 0]]], ['zweigling', 3, [[15, 4], [14, 5], [15, 6]], 2]], { start: [8, 8], waves: [{ n: 2, round: 3, text: '3 Zweiglinge aus der Ostgasse' }], goal: 'Die Kinder auf der Bühne beschützen', hazards: ['Festfeuer: Erreicht es ein Zweigling, verbrennt er sofort.'] }, { body: 'Was sie wollen: Wärme. Sie laufen zum Festfeuer und zu den Kindern auf der Bühne und greifen an, wer im Weg steht.' }),
  encounter('eul-kampf-tor', 'Tor', 'Nur bei Gewalt: 2 Goblin-Krieger', 'halle', [['goblin', 2, [[3, 9], [6, 9]]]], { start: [4, 11], goal: 'An den Wachen vorbei', flee: 'Fällt einer, flieht der andere zu Snirk (dann Überzeugen dort SG 15).' }),
  encounter('eul-kampf-keller', 'Keller', '3 Zweiglinge (im Nebel aktiv)', 'keller', [['zweigling', 3, [[1, 1], [3, 1], [4, 2]]]], { start: [1, 4], goal: 'Durch die Falltür nach oben', hazards: ['Zweiglinge nicht erkannt? Heldinnen würfeln Initiative mit Nachteil.'] }),
  encounter('eul-kampf-halle', 'Halle', 'Nur bei Gewalt: Snirk und 2 Goblin-Krieger', 'halle', [['snirk', 1, [[5, 3]]], ['goblin', 2, [[2, 3], [2, 7]]]], { start: [4, 7], goal: 'Niemand muss hier kämpfen', flee: 'Bei 10 TP gibt Snirk auf, die Goblins fliehen mit den Kindern nach Süden. Im Finale keine Verbündeten.' }),
  encounter('eul-kampf-finale', 'Finale', 'Rankenhirte und 4 Zweiglinge am Tor', 'halle', [['rankenhirte', 1, [[5, 8]]], ['zweigling', 4, [[3, 8], [6, 8], [4, 9], [5, 9]]]], { start: [4, 4], goal: 'Die Laterne schützen', hazards: ['Am Ende jeder Runde: Steht ein Gegner direkt neben der Laterne (oder ihrer Trägerin), flackert sie einmal.', 'Nach 3 Flackern erlischt sie: Nebel in der Halle, Heldinnen mit Nachteil auf Angriffe.'] }, { secret: 'Brennt die Zwillingslaterne, sind es 4 Flackern: Stell beim Tracker „Die Eulenlaterne flackert“ das Höchste auf 4.' }),
].map((e) => ({ ...e, links: [{ to: (e.data as any).mapId, rel: 'Karte' }] }));
