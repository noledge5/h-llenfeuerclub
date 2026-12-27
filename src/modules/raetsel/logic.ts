/** Puzzle machines without DOM: everything follows from type, level and seed, so only the players' state is stored. */
export type PuzzleType = 'zahlen' | 'kombi' | 'schiebe' | 'runen' | 'paare' | 'labyrinth' | 'spiegel' | 'hebel' | 'klang' | 'logik';
export type Level = 1 | 2 | 3;
export type State = Record<string, any>;
export interface PuzzleData { type: PuzzleType; level: Level; seed: string; state: State; solved: boolean; solvedAt?: number | null; intro?: string; consequence?: string; hints: { text: string; shown: boolean }[]; placeId?: string | null; mapId?: string | null; objectId?: string | null; picture?: string | null }
declare module '@/core/types' { interface DataMap { puzzle: PuzzleData } }

type Rng = () => number;
export function seedRng(seed: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
export function shuffle<T>(r: Rng, list: readonly T[]): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const TYPES: { id: PuzzleType; title: string; line: string; intro: string }[] = [
  { id: 'zahlen', title: 'Zahlenschloss', line: 'Hinweise lesen, Räder drehen', intro: 'Messingräder klemmen in der Tür. Darunter ist etwas eingraviert.' },
  { id: 'kombi', title: 'Edelsteinschloss', line: 'Raten, deuten, eingrenzen', intro: 'Leere Fassungen warten auf Steine. Bei jedem Versuch glimmen Funken auf.' },
  { id: 'schiebe', title: 'Schieberelief', line: 'Das Bild zusammenschieben', intro: 'Steinplatten in einem Rahmen, eine fehlt. Das Bild darauf ist durcheinander.' },
  { id: 'runen', title: 'Runenkreis', line: 'Die Folge merken', intro: 'Runen leuchten nacheinander auf. Der Kreis will, dass ihr ihm antwortet.' },
  { id: 'klang', title: 'Glockenspiel', line: 'Die Melodie nachspielen', intro: 'Glocken hängen über dem Tor. Von irgendwo klingt eine Melodie.' },
  { id: 'spiegel', title: 'Lichtspiegel', line: 'Den Strahl zum Kristall lenken', intro: 'Ein Lichtstrahl fällt durch die Mauer. Am anderen Ende wartet ein dunkler Kristall.' },
  { id: 'hebel', title: 'Flammenfeld', line: 'Alle Feuer entzünden', intro: 'Wer eine Schale berührt, weckt auch ihre Nachbarn. Oder löscht sie.' },
  { id: 'labyrinth', title: 'Irrgarten', line: 'Den Funken hinausführen', intro: 'Hinter Glas liegt ein Irrgarten. Ein Funke folgt eurem Finger.' },
  { id: 'paare', title: 'Siegelpaare', line: 'Gleiche Zeichen finden', intro: 'Steinplatten mit verdeckten Zeichen. Immer zwei gehören zusammen.' },
  { id: 'logik', title: 'Die Wächter', line: 'Wer lügt?', intro: 'Steinerne Wächter vor ihren Türen. Sie sprechen, aber nicht alle sagen die Wahrheit.' },
];
export const typeInfo = (t: PuzzleType) => TYPES.find((x) => x.id === t) ?? TYPES[0];
export const LEVELS = [{ value: '1', label: 'Leicht' }, { value: '2', label: 'Mittel' }, { value: '3', label: 'Schwer' }];

// ---------------------------------------------------------------- number lock
const ORD = ['erste', 'zweite', 'dritte', 'vierte'];
export interface Clue { text: string; test: (c: number[]) => boolean }
export const allCodes = (n: number) => Array.from({ length: 10 ** n }, (_, i) => String(i).padStart(n, '0').split('').map(Number));
const locks = new Map<string, { code: number[]; clues: Clue[] }>();
/** Finding clues tries every code, and a round with phones asks again after every touch. */
export function numberLock(level: Level, seed: string): { code: number[]; clues: Clue[] } {
  const key = level + seed, known = locks.get(key);
  if (known) return known;
  const made = makeLock(level, seed);
  if (locks.size > 40) locks.clear();
  locks.set(key, made);
  return made;
}
function makeLock(level: Level, seed: string): { code: number[]; clues: Clue[] } {
  const r = seedRng(`zahlen${seed}`), n = level === 3 ? 4 : 3, code = Array.from({ length: n }, () => int(r, 0, 9));
  const strong: Clue[] = [], weak: Clue[] = [], sum = code.reduce((a, b) => a + b);
  strong.push({ text: `Alle Zahlen ergeben zusammen ${sum}.`, test: (c) => c.reduce((a, b) => a + b) === sum });
  if (new Set(code).size === n) weak.push({ text: 'Keine Zahl kommt doppelt vor.', test: (c) => new Set(c).size === n });
  for (let i = 0; i < n; i++) {
    const even = code[i] % 2 === 0, big = code[i] > 4;
    weak.push({ text: `Die ${ORD[i]} Zahl ist ${even ? 'gerade' : 'ungerade'}.`, test: (c) => (c[i] % 2 === 0) === even }, { text: `Die ${ORD[i]} Zahl ist ${big ? 'größer als vier' : 'kleiner als fünf'}.`, test: (c) => c[i] > 4 === big });
    for (let j = 0; j < n; j++) if (i !== j) {
      const d = code[i] - code[j];
      if (d > 0) strong.push({ text: `Die ${ORD[i]} Zahl ist um ${d} größer als die ${ORD[j]}.`, test: (c) => c[i] - c[j] === d });
      if (d === 0 && i < j) strong.push({ text: `Die ${ORD[i]} und die ${ORD[j]} Zahl sind gleich.`, test: (c) => c[i] === c[j] });
      if (code[j] > 0 && code[i] === 2 * code[j]) strong.push({ text: `Die ${ORD[i]} Zahl ist doppelt so groß wie die ${ORD[j]}.`, test: (c) => c[i] === 2 * c[j] });
      if (i < j) { const s = code[i] + code[j]; strong.push({ text: `Die ${ORD[i]} und die ${ORD[j]} Zahl ergeben zusammen ${s}.`, test: (c) => c[i] + c[j] === s }); }
    }
  }
  // easy locks get more direct clues, hard ones start with vague ones
  const order = level === 1 ? [...shuffle(r, strong), ...shuffle(r, weak)] : [...shuffle(r, weak).slice(0, level), ...shuffle(r, strong), ...shuffle(r, weak)];
  let left = allCodes(n); const clues: Clue[] = [];
  for (const c of order) { if (left.length === 1) break; const next = left.filter((x) => c.test(x)); if (next.length < left.length) { clues.push(c); left = next; } }
  for (const c of [...clues]) { const rest = clues.filter((x) => x !== c); if (allCodes(n).filter((x) => rest.every((k) => k.test(x))).length === 1) clues.splice(clues.indexOf(c), 1); }
  return { code, clues: shuffle(r, clues) };
}

// ---------------------------------------------------------------- gems (code breaking)
export const GEMS = ['Rubin', 'Smaragd', 'Saphir', 'Bernstein', 'Amethyst', 'Mondstein'];
export const gemLock = (level: Level, seed: string) => { const r = seedRng(`kombi${seed}`), n = level + 2, colors = level === 1 ? 4 : 6; return { n, colors, code: Array.from({ length: n }, () => int(r, 0, colors - 1)) }; };
export function feedback(code: number[], guess: number[]): { exact: number; near: number } {
  const exact = code.filter((c, i) => guess[i] === c).length;
  const both = [0, 1, 2, 3, 4, 5].reduce((s, g) => s + Math.min(code.filter((c) => c === g).length, guess.filter((c) => c === g).length), 0);
  return { exact, near: both - exact };
}

// ---------------------------------------------------------------- sliding picture
export const slideSize = (level: Level) => (level === 3 ? 4 : 3);
export const slideMoves = (tiles: number[], n: number) => { const b = tiles.indexOf(n * n - 1), x = b % n, y = Math.floor(b / n); return tiles.map((_, i) => i).filter((i) => Math.abs((i % n) - x) + Math.abs(Math.floor(i / n) - y) === 1); };
/** Tapping a tile in the row or column of the gap pushes everything between. */
export function slide(tiles: number[], n: number, i: number): number[] {
  let gap = tiles.indexOf(n * n - 1);
  if (i === gap || (i % n !== gap % n && Math.floor(i / n) !== Math.floor(gap / n))) return tiles;
  const step = i % n === gap % n ? Math.sign(i - gap) * n : Math.sign(i - gap), out = [...tiles];
  while (gap !== i) { out[gap] = out[gap + step]; gap += step; out[gap] = n * n - 1; }
  return out;
}
function slideStart(level: Level, seed: string): number[] {
  const n = slideSize(level), r = seedRng(`schiebe${seed}`); let t = Array.from({ length: n * n }, (_, i) => i), last = -1;
  for (let k = 0; k < [14, 80, 200][level - 1] || t.every((x, i) => x === i); k++) { const gap = t.indexOf(n * n - 1), m = slideMoves(t, n).filter((i) => i !== last); last = gap; t = slide(t, n, m[Math.floor(r() * m.length)]); }
  return t;
}
export const slideSolvable = (tiles: number[], n: number) => { let inv = 0; const a = tiles.filter((x) => x !== n * n - 1); a.forEach((x, i) => { for (const y of a.slice(i + 1)) if (y < x) inv++; }); return n % 2 ? inv % 2 === 0 : (inv + (n - 1 - Math.floor(tiles.indexOf(n * n - 1) / n))) % 2 === 0; };

// ---------------------------------------------------------------- sequences
export const RUNES = ['ᚠ', 'ᚱ', 'ᛉ', 'ᛟ', 'ᛏ', 'ᛒ'];
export function sequence(type: 'runen' | 'klang', level: Level, seed: string): number[] { const r = seedRng(type + seed), n = type === 'runen' ? 6 : 5, out: number[] = []; while (out.length < [4, 6, 8][level - 1]) { const x = int(r, 0, n - 1); if (x !== out.at(-1) || r() < .25) out.push(x); } return out; }
export const NOTES = [392, 440, 523.25, 587.33, 659.25];
export const NOTE_NAMES = ['G', 'A', 'C', 'D', 'E'];

// ---------------------------------------------------------------- pairs
export const pairCards = (level: Level, seed: string) => { const n = [6, 8, 10][level - 1]; return shuffle(seedRng(`paare${seed}`), Array.from({ length: n * 2 }, (_, i) => i >> 1)); };

// ---------------------------------------------------------------- maze: bit 1 up, 2 right, 4 down, 8 left = open
export const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]] as const;
export function maze(level: Level, seed: string): { n: number; cells: number[] } {
  const n = [8, 12, 16][level - 1], r = seedRng(`labyrinth${seed}`), cells = Array(n * n).fill(0), stack = [0], seen = new Set([0]);
  while (stack.length) {
    const c = stack.at(-1)!, x = c % n, y = Math.floor(c / n);
    const next = DIRS.filter(([dx, dy]) => x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n && !seen.has(c + dx + dy * n));
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy, out, back] = next[Math.floor(r() * next.length)], to = c + dx + dy * n;
    cells[c] |= out; cells[to] |= back; seen.add(to); stack.push(to);
  }
  return { n, cells };
}
export function mazePath({ n, cells }: { n: number; cells: number[] }, from = 0, to = n * n - 1): number[] {
  const prev = new Map<number, number>([[from, -1]]), queue = [from];
  while (queue.length) { const c = queue.shift()!; if (c === to) break; for (const [dx, dy, bit] of DIRS) { const t = c + dx + dy * n; if (cells[c] & bit && !prev.has(t)) { prev.set(t, c); queue.push(t); } } }
  if (!prev.has(to)) return [];
  const path = [to]; while (path[0] !== from) path.unshift(prev.get(path[0])!); return path;
}

// ---------------------------------------------------------------- mirrors: 0 = "/", 1 = "\"
export interface Mirrors { n: number; row: number; target: number; mirrors: Record<number, number>; start: Record<number, number> }
const turn = (dx: number, dy: number, m: number): [number, number] => (m ? [dy, dx] : [-dy, -dx]);
export function trace(p: Pick<Mirrors, 'n' | 'row' | 'target'>, m: Record<number, number>): { points: [number, number][]; hit: boolean } {
  let x = -1, y = p.row, dx = 1, dy = 0; const points: [number, number][] = [[-1, p.row]];
  for (let i = 0; i < 400; i++) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= p.n || y >= p.n) { points.push([x, y]); return { points, hit: false }; }
    const c = x + y * p.n;
    if (c === p.target) { points.push([x, y]); return { points, hit: true }; }
    if (c in m) { points.push([x, y]); [dx, dy] = turn(dx, dy, m[c]); }
  }
  return { points, hit: false };
}
export function mirrorPuzzle(level: Level, seed: string): Mirrors {
  const n = 4 + level, want = [3, 5, 7][level - 1], r = seedRng(`spiegel${seed}`);
  for (;;) {
    const row = int(r, 0, n - 1), used = new Set<number>(), mirrors: Record<number, number> = {};
    let x = -1, y = row, dx = 1, dy = 0, ok = true, target = -1;
    for (let k = 0; k <= want && ok; k++) {
      const steps = int(r, 1, 3);
      for (let s = 0; s < steps && ok; s++) { x += dx; y += dy; const c = x + y * n; if (x < 0 || y < 0 || x >= n || y >= n || used.has(c)) ok = false; else used.add(c); }
      if (!ok) break;
      if (k === want) target = x + y * n; else { const m = int(r, 0, 1); mirrors[x + y * n] = m; [dx, dy] = turn(dx, dy, m); }
    }
    if (!ok) continue;
    const free = shuffle(r, Array.from({ length: n * n }, (_, i) => i).filter((i) => !used.has(i))).slice(0, level + 1);
    const all = { ...mirrors }; for (const c of free) all[c] = int(r, 0, 1);
    const start: Record<number, number> = {}; for (const c of Object.keys(all)) start[+c] = int(r, 0, 1);
    if (!trace({ n, row, target }, start).hit) return { n, row, target, mirrors: all, start };
  }
}

// ---------------------------------------------------------------- fire bowls (lights out)
export const fireSize = (level: Level) => (level === 3 ? 4 : 3);
export const neighbours = (i: number, n: number) => [i, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < n * n);
export function firePresses(level: Level, seed: string): number[] { const n = fireSize(level), r = seedRng(`hebel${seed}`), k = [2, 4, 6][level - 1]; for (;;) { const p = Array(n * n).fill(0); for (const i of shuffle(r, p.map((_, i) => i)).slice(0, k)) p[i] = 1; if (burning(p, n).some((b) => !b)) return p; } }
/** Which bowls burn when `open` presses are still missing. */
export const burning = (open: number[], n: number) => { const lit = Array(n * n).fill(true); open.forEach((p, i) => { if (p) for (const j of neighbours(i, n)) lit[j] = !lit[j]; }); return lit as boolean[]; };

// ---------------------------------------------------------------- guards
export const GUARDS = [{ name: 'Löwe', akk: 'den Löwen', dat: 'dem Löwen' }, { name: 'Eule', akk: 'die Eule', dat: 'der Eule' }, { name: 'Schlange', akk: 'die Schlange', dat: 'der Schlange' }, { name: 'Bär', akk: 'den Bären', dat: 'dem Bären' }];
export type Say = { k: 'hier'; at: number } | { k: 'nicht'; at: number } | { k: 'luegt'; who: number } | { k: 'wahr'; who: number };
const holds = (s: Say, door: number, liars: number[]) => (s.k === 'hier' ? door === s.at : s.k === 'nicht' ? door !== s.at : s.k === 'luegt' ? liars.includes(s.who) : !liars.includes(s.who));
export function worlds(says: Say[], liarCount: number): { door: number; liars: number[] }[] {
  const n = says.length, out: { door: number; liars: number[] }[] = [];
  for (let mask = 0; mask < 1 << n; mask++) { const liars = says.map((_, i) => i).filter((i) => mask & (1 << i)); if (liars.length === liarCount) for (let door = 0; door < n; door++) if (says.every((s, i) => holds(s, door, liars) !== liars.includes(i))) out.push({ door, liars }); }
  return out;
}
export function guards(level: Level, seed: string): { says: Say[]; liarCount: number; rule: string; door: number; liars: number[] } {
  const r = seedRng(`logik${seed}`), n = level === 3 ? 4 : 3, liarCount = level === 1 ? 1 : 2;
  for (;;) {
    const says = Array.from({ length: n }, (_, i): Say => { const other = (i + int(r, 1, n - 1)) % n; return (r() < .55 ? { k: r() < .5 ? 'hier' : 'nicht', at: r() < .4 ? i : other } : { k: r() < .65 ? 'luegt' : 'wahr', who: other }) as Say; });
    const w = worlds(says, liarCount);
    if (w.length === 1 && says.some((s) => 'at' in s)) return { says, liarCount, ...w[0], rule: liarCount === 1 ? 'Genau ein Wächter lügt.' : n === 3 ? 'Genau zwei Wächter lügen.' : 'Genau zwei der vier Wächter lügen.' };
  }
}
export const sayText = (s: Say, self: number) => (s.k === 'hier' ? (s.at === self ? 'Der Weg liegt hinter mir.' : `Der Weg liegt hinter ${GUARDS[s.at].dat}.`) : s.k === 'nicht' ? (s.at === self ? 'Hinter mir liegt nur Dunkelheit.' : `Hinter ${GUARDS[s.at].dat} kommt ihr nicht weiter.`) : s.k === 'luegt' ? `${GUARDS[s.who].name === 'Löwe' || GUARDS[s.who].name === 'Bär' ? 'Der' : 'Die'} ${GUARDS[s.who].name} lügt.` : `${GUARDS[s.who].name === 'Löwe' || GUARDS[s.who].name === 'Bär' ? 'Der' : 'Die'} ${GUARDS[s.who].name} sagt die Wahrheit.`);

// ---------------------------------------------------------------- common
export function startState(type: PuzzleType, level: Level, seed: string): State {
  switch (type) {
    case 'zahlen': return { wheels: numberLock(level, seed).code.map(() => 0), tries: 0 };
    case 'kombi': return { guesses: [], cur: [] };
    case 'schiebe': return { tiles: slideStart(level, seed), moves: 0 };
    case 'runen': case 'klang': return { k: 2, misses: 0 };
    case 'paare': return { found: [], open: [], turns: 0 };
    case 'labyrinth': return { at: 0, trail: [0] };
    case 'spiegel': return { m: mirrorPuzzle(level, seed).start };
    case 'hebel': return { open: firePresses(level, seed), moves: 0 };
    case 'logik': return { wrong: [], chosen: null };
  }
}
export function isSolved(type: PuzzleType, level: Level, seed: string, s: State): boolean {
  switch (type) {
    case 'zahlen': return !!s.pulled && numberLock(level, seed).code.every((c, i) => c === s.wheels[i]);
    case 'kombi': return !!s.guesses.length && feedback(gemLock(level, seed).code, s.guesses.at(-1)).exact === gemLock(level, seed).n;
    case 'schiebe': return s.tiles.every((t: number, i: number) => t === i);
    case 'runen': case 'klang': return s.k > sequence(type, level, seed).length;
    case 'paare': return s.found.length === pairCards(level, seed).length / 2;
    case 'labyrinth': { const { n } = maze(level, seed); return s.at === n * n - 1; }
    case 'spiegel': return trace(mirrorPuzzle(level, seed), s.m).hit;
    case 'hebel': return burning(s.open, fireSize(level)).every(Boolean);
    case 'logik': return s.chosen === guards(level, seed).door;
  }
}
/** For the game master only. */
export function solution(type: PuzzleType, level: Level, seed: string, s: State): string {
  switch (type) {
    case 'zahlen': return `Der Code lautet ${numberLock(level, seed).code.join(' ')}.`;
    case 'kombi': return `Von links: ${gemLock(level, seed).code.map((c) => GEMS[c]).join(', ')}.`;
    case 'schiebe': return 'Von oben links Reihe für Reihe ordnen. Die letzten beiden Platten einer Reihe zusammen einschieben. Zur Not hilft „Als gelöst werten“.';
    case 'runen': return `Folge: ${sequence('runen', level, seed).map((i) => RUNES[i]).join(' ')}`;
    case 'klang': return `Melodie: ${sequence('klang', level, seed).map((i) => `${i + 1}. Glocke (${NOTE_NAMES[i]})`).join(', ')}`;
    case 'paare': { const c = pairCards(level, seed), n = level === 1 ? 4 : level === 2 ? 4 : 5; return [...new Set(c)].map((id) => { const at = c.map((x, i) => (x === id ? i : -1)).filter((i) => i >= 0); return at.map((i) => `Reihe ${Math.floor(i / n) + 1} Platz ${(i % n) + 1}`).join(' und '); }).join('; '); }
    case 'labyrinth': return `Kürzester Weg: ${mazePath(maze(level, seed), s.at).length - 1} Schritte. „Lösung im Gerät zeigen“ zeichnet ihn ein.`;
    case 'spiegel': { const p = mirrorPuzzle(level, seed), hit = trace(p, p.mirrors).points.slice(1, -1), bad = hit.filter(([x, y]) => s.m[x + y * p.n] !== p.mirrors[x + y * p.n]); return bad.length ? `Drehe noch: ${bad.map(([x, y]) => `Reihe ${y + 1} Spalte ${x + 1}`).join(', ')}.` : 'Alle Spiegel stehen richtig.'; }
    case 'hebel': { const n = fireSize(level); return `Noch berühren: ${s.open.map((p: number, i: number) => (p ? `Reihe ${Math.floor(i / n) + 1} Schale ${(i % n) + 1}` : '')).filter(Boolean).join(', ') || 'nichts'}. Die Reihenfolge ist egal.`; }
    case 'logik': { const g = guards(level, seed); return `Der Weg liegt hinter ${GUARDS[g.door].dat}. Es ${g.liars.length === 1 ? 'lügt' : 'lügen'}: ${g.liars.map((i) => GUARDS[i].name).join(' und ')}.`; }
  }
}
export function startHints(type: PuzzleType, level: Level, seed: string): string[] {
  switch (type) {
    case 'zahlen': { const c = numberLock(level, seed).code; return ['Sucht den Hinweis mit der größten Zahl und rechnet von dort aus.', `Die erste Zahl ist eine ${c[0]}.`]; }
    case 'kombi': { const c = gemLock(level, seed).code; return ['Heller Funke: richtiger Stein am richtigen Platz. Matter Funke: Stein kommt vor, aber woanders.', `Ganz links sitzt ein ${GEMS[c[0]]}.`]; }
    case 'schiebe': return ['Beginnt mit der oberen Reihe und lasst sie dann in Ruhe.', 'Ihr könnt mehrere Platten auf einmal schieben.'];
    case 'runen': case 'klang': return ['Sprecht die Folge laut mit.', 'Teilt euch auf: Jede Person merkt sich zwei Zeichen.'];
    case 'spiegel': return ['Geht rückwärts: Aus welcher Richtung kann der Strahl den Kristall treffen?', 'Nicht jeder Spiegel wird gebraucht.'];
    case 'hebel': return ['Zweimal berühren hebt sich auf.', 'Räumt Reihe für Reihe auf: Mit der unteren Reihe repariert ihr die obere.'];
    case 'labyrinth': return ['Sackgassen erkennt man schneller vom Ausgang her.'];
    case 'paare': return ['Merkt euch die Ecken zuerst.'];
    case 'logik': { const g = guards(level, seed); return ['Nehmt an, einer sagt die Wahrheit, und prüft, ob es aufgeht.', `Achtet auf ${GUARDS[g.liars[0]].akk}: Diese Zunge ist gespalten.`]; }
  }
}
