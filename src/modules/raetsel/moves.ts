import type { Entity } from '@/core/types';
import { type PublicPuzzle, puzzleForPlayers } from '@/core/visibility';
import { burning, DIRS, feedback, firePresses, fireSize, gemLock, guards, type Level, maze, mirrorPuzzle, numberLock, pairCards, type PuzzleData, type PuzzleType, type Say, sequence, slide, slideSize, type State } from './logic';

/**
 * The two doors between a puzzle and the people who solve it. Whoever has the seed has the answer, so neither the seed nor
 * the stored state goes to a screen for players: `publicView` says what can be seen, `applyMove` checks what was touched.
 * The game master's own screens use the same two, there is no second way.
 */
type Core = Pick<PuzzleData, 'type' | 'level' | 'seed' | 'state'> & { solved?: boolean };
export type PuzzleView = { level: Level; done: boolean } & (
  | { type: 'zahlen'; wheels: number[]; tries: number; clues: string[] }
  | { type: 'kombi'; n: number; colors: number; /** the last six */ guesses: { gems: number[]; exact: number; near: number }[]; count: number; cur: number[]; /** once it is open */ code: number[] | null }
  | { type: 'schiebe'; n: number; tiles: number[] }
  | { type: 'runen' | 'klang'; /** only the part that is played right now */ seq: number[]; length: number; k: number }
  | { type: 'paare'; cols: number; /** null = face down */ cards: (number | null)[]; found: number[] }
  | { type: 'labyrinth'; n: number; cells: number[]; trail: number[] }
  | { type: 'spiegel'; n: number; row: number; target: number; m: Record<number, number> }
  | { type: 'hebel'; n: number; lit: boolean[] }
  | { type: 'logik'; says: Say[]; rule: string; wrong: number[]; chosen: number | null });
export type ViewOf<T extends PuzzleType> = Extract<PuzzleView, { type: T }>;

export function publicView({ type, level, seed, state: s, solved }: Core): PuzzleView {
  const base = { level, done: !!solved };
  switch (type) {
    case 'zahlen': return { ...base, type, wheels: s.wheels, tries: s.tries ?? 0, clues: numberLock(level, seed).clues.map((c) => c.text) };
    case 'kombi': { const p = gemLock(level, seed), all: number[][] = s.guesses; return { ...base, type, n: p.n, colors: p.colors, count: all.length, guesses: all.slice(-6).map((gems) => ({ gems, ...feedback(p.code, gems) })), cur: s.cur, code: solved ? p.code : null }; }
    case 'schiebe': { const n = slideSize(level); return { ...base, type, n, tiles: solved ? Array.from({ length: n * n }, (_, i) => i) : s.tiles }; }
    case 'runen': case 'klang': { const q = sequence(type, level, seed), k = Math.min(s.k, q.length); return { ...base, type, seq: solved ? q : q.slice(0, k), length: q.length, k }; }
    case 'paare': { const c = pairCards(level, seed), found: number[] = s.found, open: number[] = s.open ?? []; return { ...base, type, cols: level === 3 ? 5 : 4, cards: c.map((id, i) => (solved || found.includes(id) || open.includes(i) ? id : null)), found: solved ? [...new Set(c)] : found }; }
    case 'labyrinth': return { ...base, type, ...maze(level, seed), trail: s.trail ?? [0] };
    case 'spiegel': { const { n, row, target } = mirrorPuzzle(level, seed); return { ...base, type, n, row, target, m: s.m }; }
    // the stored state of the bowls is the answer itself: the presses that are still missing
    case 'hebel': { const n = fireSize(level); return { ...base, type, n, lit: solved ? Array(n * n).fill(true) : burning(s.open, n) }; }
    case 'logik': { const { says, rule } = guards(level, seed); return { ...base, type, says, rule, wrong: s.wrong ?? [], chosen: s.chosen ?? null }; }
  }
}
/** What „Lösung im Gerät zeigen“ draws. Never leaves the game master's screen. */
export interface Reveal { code?: number[]; seq?: number[]; cards?: number[]; mirrors?: Record<number, number>; open?: number[]; liars?: number[] }
export function revealOf({ type, level, seed, state }: Core): Reveal {
  switch (type) {
    case 'zahlen': return { code: numberLock(level, seed).code };
    case 'kombi': return { code: gemLock(level, seed).code };
    case 'runen': case 'klang': return { seq: sequence(type, level, seed) };
    case 'paare': return { cards: pairCards(level, seed) };
    case 'spiegel': return { mirrors: mirrorPuzzle(level, seed).mirrors };
    case 'hebel': return { open: state.open };
    case 'logik': return { liars: guards(level, seed).liars };
    default: return {};
  }
}
/** Everything the group may know about a puzzle, ready for any screen. */
export const publicPuzzle = (e?: Entity<any> | null): PublicPuzzle<PuzzleView> | null => (e?.kind === 'puzzle' && e.data?.type ? puzzleForPlayers(e, publicView(e.data)) : null);

/** One touch. Several people may touch at once, so a move says what was meant and never carries a whole state. */
export type Move =
  | { k: 'rad'; i: number; d: 1 | -1 } | { k: 'riegel' } | { k: 'stein'; c: number } | { k: 'zurueck' } | { k: 'pruefen' } | { k: 'platte'; t: number }
  | { k: 'folge'; input: number[] } | { k: 'karte'; i: number } | { k: 'weg'; trail: number[] } | { k: 'spiegel'; i: number } | { k: 'schale'; i: number } | { k: 'tuer'; i: number };
const at = (v: unknown, n: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;
const list = (v: unknown, n: number, max: number): v is number[] => Array.isArray(v) && v.length > 0 && v.length <= max && v.every((x) => at(x, n));

/** The new state, or null when the move means nothing here. Checks everything: a move can come from any phone. */
export function applyMove({ type, level, seed, state: s, solved }: Core, move: unknown): State | null {
  const m = move as any;
  if (solved || !m || typeof m !== 'object') return null;
  switch (type) {
    case 'zahlen':
      if (m.k === 'rad' && at(m.i, s.wheels.length) && (m.d === 1 || m.d === -1)) return { ...s, pulled: false, wheels: s.wheels.map((v: number, j: number) => (j === m.i ? (v + m.d + 10) % 10 : v)) };
      return m.k === 'riegel' ? { ...s, pulled: true, tries: (s.tries ?? 0) + 1 } : null;
    case 'kombi': {
      const p = gemLock(level, seed);
      if (m.k === 'stein' && at(m.c, p.colors) && s.cur.length < p.n) return { ...s, cur: [...s.cur, m.c] };
      if (m.k === 'zurueck' && s.cur.length) return { ...s, cur: s.cur.slice(0, -1) };
      return m.k === 'pruefen' && s.cur.length === p.n ? { ...s, guesses: [...s.guesses, s.cur], cur: [] } : null;
    }
    case 'schiebe': {
      const n = slideSize(level);
      if (m.k !== 'platte' || !at(m.t, n * n - 1)) return null;
      const tiles = slide(s.tiles, n, s.tiles.indexOf(m.t));
      return tiles === s.tiles ? null : { ...s, tiles, moves: (s.moves ?? 0) + 1 };
    }
    case 'runen': case 'klang': {
      const q = sequence(type, level, seed);
      if (m.k !== 'folge' || !list(m.input, 6, q.length)) return null;
      const want = q.slice(0, s.k);
      if (m.input.some((x: number, i: number) => i < want.length && x !== want[i])) return { ...s, misses: (s.misses ?? 0) + 1 };
      // too short: somebody else was faster and the sequence has grown
      return m.input.length === want.length ? { ...s, k: s.k + 1 } : null;
    }
    case 'paare': {
      const c = pairCards(level, seed);
      if (m.k !== 'karte' || !at(m.i, c.length) || s.found.includes(c[m.i])) return null;
      // two that do not match stay open for everybody until the next one is turned
      const open: number[] = (s.open ?? []).length === 1 ? s.open : [];
      if (open.includes(m.i)) return null;
      if (!open.length) return { ...s, open: [m.i] };
      return c[open[0]] === c[m.i] ? { ...s, found: [...s.found, c[m.i]], open: [], turns: (s.turns ?? 0) + 1 } : { ...s, open: [open[0], m.i], turns: (s.turns ?? 0) + 1 };
    }
    case 'labyrinth': {
      const { n, cells } = maze(level, seed), t = m.trail;
      if (m.k !== 'weg' || !list(t, n * n, n * n * 2) || t[0] !== 0) return null;
      const free = t.every((c: number, i: number) => !i || DIRS.some(([dx, dy, bit]) => t[i - 1] + dx + dy * n === c && cells[t[i - 1]] & bit));
      return free ? { ...s, at: t.at(-1), trail: t } : null;
    }
    case 'spiegel': return m.k === 'spiegel' && typeof m.i === 'number' && Object.hasOwn(s.m, m.i) ? { ...s, m: { ...s.m, [m.i]: s.m[m.i] ? 0 : 1 } } : null;
    case 'hebel': return m.k === 'schale' && at(m.i, s.open.length) ? { ...s, open: s.open.map((v: number, j: number) => (j === m.i ? 1 - v : v)), moves: (s.moves ?? 0) + 1 } : null;
    case 'logik': {
      const g = guards(level, seed), wrong: number[] = s.wrong ?? [];
      if (m.k !== 'tuer' || !at(m.i, g.says.length) || wrong.includes(m.i)) return null;
      return m.i === g.door ? { ...s, chosen: m.i } : { ...s, wrong: [...wrong, m.i] };
    }
  }
}
