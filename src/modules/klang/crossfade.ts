/**
 * Cross-fade as a pure model. Every piece of music is a deck with a position 0…1, its gain is sin(p·π/2), so two pieces
 * that cross keep the same loudness. The engine asks `request()` what to do and draws the gain with `ramp()`.
 * One key exists at most once: asking again for a piece that is still fading out turns it around, nothing plays twice.
 */
export interface Deck { key: string; /** position at `at` */ p0: number; at: number; to: 0 | 1; /** seconds for a full 0…1 way */ dur: number }
export interface Change { decks: Deck[]; start?: string; turned: string[]; ends: { key: string; at: number }[] }

export const positionAt = (d: Deck, now: number) => {
  const way = d.dur <= 0 ? 1 : Math.max(0, now - d.at) / d.dur;
  return d.to === 1 ? Math.min(1, d.p0 + way) : Math.max(0, d.p0 - way);
};
export const gainAt = (d: Deck, now: number) => Math.sin((positionAt(d, now) * Math.PI) / 2);
export const doneAt = (d: Deck) => d.at + (d.to === 1 ? 1 - d.p0 : d.p0) * d.dur;

/** `key` = what shall play from now on, null = silence. */
export function request(decks: Deck[], key: string | null, now: number, dur: number): Change {
  const alive = decks.filter((d) => d.to === 1 || positionAt(d, now) > 0);
  const turned: string[] = [], ends: Change['ends'] = [];
  let start: string | undefined;
  const next = alive.map((d): Deck => {
    const want = d.key === key ? 1 : 0;
    if (want === d.to) return d;
    turned.push(d.key);
    return { key: d.key, p0: positionAt(d, now), at: now, to: want as 0 | 1, dur };
  });
  if (key !== null && !next.some((d) => d.key === key)) { start = key; next.push({ key, p0: 0, at: now, to: 1, dur: next.length ? dur : Math.min(dur, 1.2) }); }
  for (const d of next) if (d.to === 0) ends.push({ key: d.key, at: doneAt(d) });
  return { decks: next, start, turned, ends };
}
/** Points [time, gain] for linear ramps that follow the curve closely. */
export function ramp(d: Deck, now: number, points = 12): [number, number][] {
  const end = doneAt(d);
  if (end <= now) return [[now, gainAt(d, now)]];
  return Array.from({ length: points + 1 }, (_, i) => { const t = now + ((end - now) * i) / points; return [t, gainAt(d, t)] as [number, number]; });
}

/** Order of a playlist. Shuffle never starts with the piece that just ended. */
export function nextOrder(count: number, shuffle: boolean, last: number | undefined, random: () => number = Math.random): number[] {
  const list = Array.from({ length: count }, (_, i) => i);
  if (!shuffle) return list;
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  if (count > 1 && list[0] === last) [list[0], list[count - 1]] = [list[count - 1], list[0]];
  return list;
}
