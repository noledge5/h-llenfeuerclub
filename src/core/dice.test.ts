import { afterEach, describe, expect, it } from 'vitest';
import { on } from './bus';
import { average, doubleDice, evaluate, isDice, parseDice, range, roll, setRandom, showDice } from './dice';

/** Feeds fixed results: each entry is [value, sides]. */
const feed = (...rolls: [number, number][]) => { let i = 0; setRandom(() => { const [v, s] = rolls[i++ % rolls.length]; return (v - 0.5) / s; }); };
afterEach(() => setRandom(null));

describe('notation', () => {
  it('understands German and English dice', () => {
    for (const ok of ['W20', '2w6+3', '2d6 + 3', '1W%', '3W8−2', '4d6kh3', '4d6dl1', '2W20kl1', '6d6!', '1d6r1', '1d6rr2', '4d6!kh3', '4d6kh3!', '2d6+1d8-1d4+3', '-1d4+10', '7', 'd2', '1d7']) expect(isDice(ok), ok).toBe(true);
    for (const bad of ['', '  ', 'abc', '2d', 'd0', '2d6 3', '2d6++3', '2d6+', 'feuer 2d6', '2d6d8']) expect(isDice(bad), bad).toBe(false);
  });
  it('reads every part', () => {
    expect(parseDice('4w6kh3+2')).toEqual([{ sign: 1, count: 4, sides: 6, keep: 'kh', keepN: 3 }, { sign: 1, flat: 2, count: 0, sides: 0, keepN: 0 }]);
    expect(parseDice('2d6kh')![0].keepN).toBe(1);
  });
  it('writes it for people', () => {
    expect(showDice('2d6+3')).toBe('2W6+3');
    expect(showDice('d20-1')).toBe('1W20−1');
    expect(showDice('2d6 + 1d8')).toBe('2W6+1W8');
    expect(showDice('Feuerball')).toBe('Feuerball');
  });
  it('throws a readable error', () => { expect(() => evaluate('quatsch')).toThrow(/nicht verstanden/); });
});

describe('fixed random numbers', () => {
  it('adds and subtracts groups', () => {
    feed([3, 6], [5, 6], [7, 8], [2, 4]);
    const r = evaluate('2d6+1d8-1d4+3');
    expect(r.dice.map((d) => d.value)).toEqual([3, 5, 7, 2]);
    expect(r.total).toBe(3 + 5 + 7 - 2 + 3);
    expect(r.bonus).toBe(3);
    expect(r.dice[3].minus).toBe(true);
  });
  it('keeps and drops', () => {
    for (const [expr, total] of [['4d6kh3', 13], ['4d6kl1', 1], ['4d6dl1', 13], ['4d6dh1', 8], ['4d6', 14]] as const) { feed([6, 6], [1, 6], [4, 6], [3, 6]); expect(evaluate(expr).total, expr).toBe(total); }
  });
  it('rolls advantage and disadvantage on the first d20 only', () => {
    feed([7, 20], [15, 20], [2, 4]);
    const v = evaluate('1d20+1d4+5', 'vorteil');
    expect(v.total).toBe(15 + 2 + 5);
    expect(v.dice.map((d) => !!d.dropped)).toEqual([true, false, false]);
    feed([7, 20], [15, 20]);
    expect(evaluate('1d20+5', 'nachteil').total).toBe(12);
    feed([7, 20], [15, 20]);
    expect(evaluate('2d20kh1+5', 'vorteil').dice).toHaveLength(2);
  });
  it('explodes and stops', () => {
    feed([6, 6], [6, 6], [2, 6], [3, 6]);
    const r = evaluate('2d6!');
    expect(r.dice.map((d) => d.value)).toEqual([6, 6, 2, 3]);
    expect(r.total).toBe(17);
    setRandom(() => 0.9999);
    expect(evaluate('1d6!').dice.length).toBeLessThanOrEqual(500);
  });
  it('rerolls once or until it is above', () => {
    feed([1, 6], [1, 6]);
    expect(evaluate('1d6r1').total).toBe(1);
    feed([1, 6], [2, 6], [5, 6]);
    const r = evaluate('1d6rr2');
    expect(r.total).toBe(5);
    expect(r.dice[0].before).toBe(1);
  });
  it('knows critical hits and fumbles', () => {
    feed([20, 20]); expect(evaluate('1d20+3').crit).toBe('treffer');
    feed([1, 20]); expect(evaluate('1d20+3').crit).toBe('patzer');
    feed([20, 20], [4, 20]); expect(evaluate('1d20', 'nachteil').crit).toBeUndefined();
    feed([20, 20], [20, 20]); expect(evaluate('2d20').crit).toBeUndefined();
  });
  it('takes the results of real dice', () => {
    expect(evaluate('1d20+4', 'normal', [17]).total).toBe(21);
    expect(evaluate('1d20', 'vorteil', [3, 18]).total).toBe(18);
    expect(evaluate('2d6', 'normal', [9, 0]).total).toBe(7);
    expect(evaluate('1d6r1', 'normal', [1]).total).toBe(1);
  });
});

describe('statistics', () => {
  it('every face of every die comes up, evenly', () => {
    for (const sides of [2, 4, 6, 8, 10, 12, 20, 100]) {
      const n = sides * 400, count = new Array(sides + 1).fill(0);
      for (let i = 0; i < n / 100; i++) for (const d of evaluate(`100d${sides}`).dice) count[d.value]++;
      const chi = count.slice(1).reduce((s, c) => s + (c - 400) ** 2 / 400, 0);
      expect(count[0]).toBe(0);
      expect(Math.min(...count.slice(1))).toBeGreaterThan(0);
      // chi square stays near the degrees of freedom; 6 sigma is far beyond bad luck
      expect(chi).toBeLessThan(sides - 1 + 6 * Math.sqrt(2 * sides) + 10);
    }
  });
  it('average() matches what is rolled', () => {
    for (const expr of ['2d6+3', '4d6kh3', '2d20kh1', '2d20kl1', '5d8dh2', '1d6r1', '1d10rr2', '3d6!', '2d8-1d4']) {
      let sum = 0; const n = 20000;
      for (let i = 0; i < n; i++) sum += evaluate(expr).total;
      expect(Math.abs(sum / n - average(expr)), expr).toBeLessThan(0.16);
    }
    expect(average('4d6kh3')).toBeCloseTo(12.2446, 3);
    expect(average('2d20kh1')).toBeCloseTo(13.825, 3);
  });
  it('range and critical dice', () => {
    expect(range('2d6+3')).toEqual([5, 15]);
    expect(range('4d6kh3')).toEqual([3, 18]);
    expect(range('1d6-1d4')).toEqual([-3, 5]);
    expect(doubleDice('2d6+1d8+3')).toBe('4d6+2d8+3');
  });
});

describe('bus', () => {
  it('tells the bus once, blind rolls are always secret', () => {
    const seen: any[] = []; const off = on('dice.rolled', (p) => seen.push(p));
    roll('1d20', { label: 'Probe', manual: [12] }); roll('1d20', { silent: true }); roll('1d20', { blind: true });
    off();
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ total: 12, label: 'Probe', dice: [{ sides: 20, value: 12 }] });
    expect(seen[1]).toMatchObject({ blind: true, secret: true });
  });
});

it('players learn nothing from secret rolls and only the fact of a blind one', async () => {
  const { rollForPlayers } = await import('./visibility');
  const base = { id: 'a', expr: '1d20', total: 17, label: 'Schleichen', by: 'Mira', dice: [{ sides: 20, value: 17 }] };
  expect(rollForPlayers({ ...base, secret: true })).toBeNull();
  expect(JSON.stringify(rollForPlayers({ ...base, secret: true, blind: true }, 0))).not.toMatch(/17|Schleichen|Mira/);
  expect(rollForPlayers(base)?.total).toBe(17);
});
