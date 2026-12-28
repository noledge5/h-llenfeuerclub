import { describe, expect, it } from 'vitest';
import { AIMS, atLeast, cupCount, type Cups, foolTaker, GAMES, type GameId, higher, RULES, run, type Rng, type Seat, soupDc, TOADS, TRACK } from './regeln';

/** Same numbers every time. */
const seeded = (a: number): Rng => (min, max) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min + 1)); };
const fixed = (...v: number[]): Rng => () => { const x = v.shift(); if (x === undefined) throw new Error('Würfel leer'); return x; };
const seats = (n: number): Seat[] => ['Mira', 'Borin', 'Lia', 'Wirt', 'Tarek', 'Nell'].slice(0, n).map((name, i) => ({ id: `s${i}`, name, auto: true, mut: String(i % 3) as Seat['mut'], bonus: i, guard: 10 + i }));
function play(game: GameId, n: number, seed: number) {
  const r = RULES[game], p = seats(n), rng = seeded(seed); let s = r.start(p, rng), steps = 0;
  while (!r.ends(s, p)) {
    if (++steps > 4000) throw new Error(`${game} endet nicht`);
    const t = r.turn(s, p);
    if (t.length) {
      const who = t[rng(0, t.length - 1)], me = p.find((x) => x.id === who)!, m = r.bot(r.view(s, p, me.id), p, me, rng), x = r.move(s, p, me.id, m, rng);
      if (!x) throw new Error(`${game}: Zug abgelehnt ${JSON.stringify(m)}`);
      s = x.s;
    }
    if (!t.length || (game === 'rennen' && s.off && !r.ends(s, p))) { const x = r.tick?.(s, p, rng); if (!x) throw new Error(`${game} hängt ${JSON.stringify(s)}`); s = x.s; }
  }
  return { s, p, won: r.ends(s, p)!, steps };
}

describe('every game', () => {
  for (const { id } of GAMES) it(`${id} runs to its end with any number of seats`, () => {
    const [min, max] = RULES[id].seats;
    for (let n = min; n <= max; n++) for (let k = 0; k < 60; k++) { const { won, p, s } = play(id, n, k * 7 + n); expect(won.every((w) => p.some((x) => x.id === w))).toBe(true); if (id !== 'rennen') expect(won.length).toBeGreaterThan(0); expect(RULES[id].turn(s, p)).toEqual([]); expect(RULES[id].tick?.(s, p, seeded(1)) ?? null).toBe(null); }
  });
  it('refuses nonsense and moves out of turn', () => {
    for (const { id } of GAMES) { const p = seats(2), r = RULES[id], s = r.start(p, seeded(3)); for (const m of [{}, { t: 'x' }, { t: 'bieten', n: 1e9, face: 3 }, { t: 'bieten', n: 1.5, face: 3 }, { t: 'karte', k: 99 }, { t: 'karte', k: '1' }, { t: 'wette', k: -1 }, { t: 'wette', k: 'pos' }, { t: '__proto__' }]) expect(r.move(s, p, 's0', m, seeded(1)), `${id} ${JSON.stringify(m)}`).toBe(null); expect(r.move(s, p, 'fremd', { t: 'wurf' }, seeded(1))).toBe(null); }
    const p = seats(2), s = RULES.auge.start(p, seeded(1)); expect(RULES.auge.move(s, p, 's1', { t: 'wurf' }, seeded(1))).toBe(null);
  });
});
it('dragon eye', () => {
  const p = seats(2), r = RULES.auge, go = (s: any, by: string, m: any, ...d: number[]) => r.move(s, p, by, m, fixed(...d))!.s;
  let s = go(r.start(p, fixed()), 's0', { t: 'wurf' }, 4, 5); expect(s.pot).toBe(9); expect(r.move(r.start(p, fixed()), p, 's0', { t: 'sichern' }, fixed())).toBe(null);
  s = go(s, 's0', { t: 'sichern' }); expect(s).toMatchObject({ at: 's1', pot: 0, score: { s0: 9 } });
  expect(go(s, 's1', { t: 'wurf' }, 1, 5)).toMatchObject({ at: 's0', pot: 0, score: { s0: 9 } });
  expect(go({ ...s, at: 's0', pot: 20 }, 's0', { t: 'wurf' }, 1, 1)).toMatchObject({ at: 's1', score: { s0: 0 } });
  expect(r.ends(go({ ...s, at: 's0', pot: 41 }, 's0', { t: 'sichern' }), p)).toEqual(['s0']);
});
describe('Lügenbecher', () => {
  const p = seats(3), r = RULES.becher, s: Cups = { dice: { s0: [1, 3, 5], s1: [3, 3], s2: [6] }, at: 's0', bid: null, open: null, round: 1, read: {}, hint: {} };
  it('counts dragons and orders bids', () => { expect(cupCount([1, 3, 5], 3)).toBe(2); expect(higher({ by: 'a', n: 3, face: 4 }, 3, 5)).toBe(true); expect(higher({ by: 'a', n: 3, face: 4 }, 3, 4)).toBe(false); expect(higher({ by: 'a', n: 3, face: 4 }, 4, 2)).toBe(true); expect(atLeast(1, 1)).toBeCloseTo(1 / 3); expect(atLeast(0, 0)).toBe(1); expect(atLeast(2, 2)).toBeCloseTo(1 / 9); });
  it('the one who is wrong loses a die, whoever has none is out', () => {
    const bid = r.move(s, p, 's0', { t: 'bieten', n: 4, face: 3 }, fixed())!.s, wrong = r.move(bid, p, 's1', { t: 'luege' }, fixed())!.s; expect(wrong.open).toMatchObject({ count: 4, loser: 's1' });
    const next = r.tick!(wrong, p, seeded(1))!.s; expect(next.dice.s1).toHaveLength(1); expect(next.at).toBe('s1');
    const big = r.move({ ...s, at: 's2' }, p, 's2', { t: 'bieten', n: 5, face: 6 }, fixed())!.s, out = r.tick!(r.move(big, p, 's0', { t: 'luege' }, fixed())!.s, p, seeded(1))!; expect(out.s.dice.s2).toEqual([]); expect(out.s.at).toBe('s0'); expect(r.turn(out.s, p)).toEqual(['s0']);
  });
  it('shows each seat only its own dice', () => {
    const bid = r.move(s, p, 's0', { t: 'bieten', n: 2, face: 3 }, fixed())!.s, v = r.view(bid, p, 's1'); expect(v.mine).toEqual([3, 3]); expect(v.open).toBe(null); expect(JSON.stringify(r.view(bid, p, null))).not.toMatch(/\[1,3,5\]|\[3,3\]/); expect(JSON.stringify(v)).not.toContain('[1,3,5]');
    const read = r.move(bid, p, 's1', { t: 'lesen' }, fixed(18))!; expect(r.view(read.s, p, 's1').hint).toEqual({ of: 's0', face: 3, n: 2 }); expect(r.view(read.s, p, 's2').hint).toBe(null); expect(read.say).not.toMatch(/2/); expect(r.move(read.s, p, 's1', { t: 'lesen' }, fixed(18))).toBe(null);
    expect(r.view(r.move(bid, p, 's1', { t: 'lesen' }, fixed(2))!.s, p, 's1').hint).toEqual({ of: 's0', failed: true });
  });
});
describe('Narrenkönig', () => {
  it('equal cards cancel, a single fool beats the king', () => { expect(foolTaker({ a: 6, b: 6, c: 3 })).toBe('c'); expect(foolTaker({ a: 6, b: 0, c: 3 })).toBe('b'); expect(foolTaker({ a: 6, b: 0, c: 0 })).toBe('a'); expect(foolTaker({ a: 0, b: 2 })).toBe('b'); expect(foolTaker({ a: 4, b: 4 })).toBe(null); expect(foolTaker({ a: 6, b: 6, c: 0 })).toBe('c'); });
  it('covered cards stay covered, loot stays when nobody takes it', () => {
    const p = seats(2), r = RULES.narr; let s = r.start(p, seeded(5)); const first = s.on[0], one = r.move(s, p, 's0', { t: 'karte', k: 4 }, fixed())!; expect(one.say).not.toMatch(/Ritter/); expect(r.view(one.s, p, 's1')).toMatchObject({ ready: { s0: true, s1: false }, mine: null, open: null }); expect(JSON.stringify(r.view(one.s, p, null))).not.toMatch(/deck|played|hands/);
    s = r.move(one.s, p, 's1', { t: 'karte', k: 4 }, fixed())!.s; expect(s.open).toEqual({ taker: null, loot: first }); s = r.tick!(s, p, fixed())!.s; expect(s.on).toHaveLength(2); expect(r.move(s, p, 's0', { t: 'karte', k: 4 }, fixed())).toBe(null);
  });
});
it('arm wrestling: all or nothing is countered by holding', () => {
  const p = seats(2), r = RULES.arm, s = r.start(p, fixed()), one = r.move(s, p, 's0', { t: 'alles' }, fixed())!; expect(one.say).toBe('Mira ist bereit.'); expect(JSON.stringify(r.view(one.s, p, 's1'))).not.toContain('alles');
  expect(r.move(one.s, p, 's1', { t: 'halten' }, fixed(5, 15))!.s).toMatchObject({ pos: -1, power: { s0: 3, s1: 6 } }); expect(r.move(one.s, p, 's1', { t: 'druecken' }, fixed(18, 2))!.s.pos).toBe(3); expect(r.move({ ...s, power: { s0: 2, s1: 6 } }, p, 's0', { t: 'alles' }, fixed())).toBe(null);
  expect(r.ends({ ...s, pos: -5 }, p)).toEqual(['s1']); expect(r.ends({ ...s, round: 12, open: {} }, p)).toEqual(['s0', 's1']);
});
it('soup: the round is eaten to its end', () => {
  const p = seats(2), r = RULES.suppe, s = { ...r.start(p, fixed()), heat: { s0: 2, s1: 2 } }; expect(soupDc(1)).toBe(10);
  const a = r.move(s, p, 's0', { t: 'essen' }, fixed(2, 0))!.s; expect(r.ends(a, p)).toBe(null); expect(a.out).toEqual({ s0: 1 });
  expect(r.ends(r.move(a, p, 's1', { t: 'essen' }, fixed(15, 0))!.s, p)).toEqual(['s1']); expect(r.ends(r.move(a, p, 's1', { t: 'essen' }, fixed(2, 0))!.s, p)).toEqual(['s0', 's1']);
  expect(r.move(s, p, 's0', { t: 'brot' }, fixed(3, 20))!.s).toMatchObject({ heat: { s0: 1 }, bread: { s0: 1 } });
});
it('knives: near misses, rising stakes, a draw goes on', () => {
  const p = seats(2), r = RULES.messer, s = r.start(p, fixed()); expect(r.move(s, p, 's0', { t: 'ring' }, fixed(13, 20, 0))!.s.sum.s0).toBe(3); expect(r.move(s, p, 's0', { t: 'ring' }, fixed(10, 60, 0))!.s.sum.s0).toBe(1); expect(r.move(s, p, 's0', { t: 'auge' }, fixed(1, 110, 0))!.s.sum.s0).toBe(0); expect(r.move(s, p, 's0', { t: 'brett' }, fixed(20, 5, 0))!.s.sum.s0).toBe(5);
  const end = { ...s, round: 3, at: 's1', done: ['s0'], sum: { s0: 3, s1: 0 } }, draw = r.move(end, p, 's1', { t: 'brett' }, fixed(15, 60, 0))!.s; expect(draw).toMatchObject({ over: null, round: 4, still: ['s0', 's1'] }); expect(AIMS).toHaveLength(3);
});
it('toads: the house keeps a little, never the shirt', () => {
  const rng = seeded(42), wins = TOADS.map(() => 0), n = 30000; for (let i = 0; i < n; i++) { let pos = TOADS.map(() => 0), first: number | null = null; while (first === null) ({ pos, first } = run(pos, rng)); wins[first]++; }
  TOADS.forEach((t, i) => { const back = (wins[i] / n) * t.odds; expect(back, t.name).toBeGreaterThan(0.8); expect(back, t.name).toBeLessThan(1); }); expect(TRACK).toBeGreaterThan(20);
  const r = RULES.rennen, p = seats(2); expect(r.pays!({ bets: { s0: 1 }, first: 1 }, 's0')).toBe(TOADS[1].odds); expect(r.pays!({ bets: { s0: 1 }, first: 2 }, 's0')).toBe(0); expect(r.ends({ ...r.start(p, rng), bets: { s0: 1, s1: 2 }, first: 3 }, p)).toEqual([]);
});
it('the house plays decently', () => {
  // a bold guest who always calls or always eats must not beat it every time
  const won: Record<string, number> = {}; for (let k = 0; k < 300; k++) for (const w of play('becher', 3, k + 1000).won) won[w] = (won[w] ?? 0) + 1; for (const id of ['s0', 's1', 's2']) expect(won[id]).toBeGreaterThan(50);
});
