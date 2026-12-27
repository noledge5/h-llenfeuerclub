import { describe, expect, it } from 'vitest';
import { readResult } from './result';
import { cheatSheet, searchSheet } from './spickzettel';
import { clockText, elapsed, isOver, reset, shown, toggle, WATCH } from './watch';

describe('stopwatch', () => {
  it('counts down, pauses and is over once', () => {
    let w = toggle({ ...WATCH, target: 60_000 }, 1000);
    expect(shown(w, 31_000)).toBe(30_000);
    w = toggle(w, 31_000);
    expect(shown(w, 99_000)).toBe(30_000);
    w = toggle(w, 100_000);
    expect(isOver(w, 129_000)).toBe(false);
    expect(isOver(w, 130_000)).toBe(true);
    expect(shown(w, 999_000)).toBe(0);
    expect(elapsed(toggle(w, 999_000), 999_000)).toBe(999_000 - 100_000 + 30_000);
  });
  it('starts again from zero after the end', () => {
    const w = toggle({ ...WATCH, target: 10, acc: 10 }, 50);
    expect(w).toMatchObject({ running: true, acc: 0, since: 50 });
    expect(reset(w).running).toBe(false);
  });
  it('writes readable times', () => { expect(clockText(299_100)).toBe('5:00'); expect(clockText(299_100, true)).toBe('4:59'); expect(clockText(3_725_000)).toBe('1:02:05'); });
});
describe('cheat sheet', () => {
  it('differs between the rule sets', () => {
    const neu = JSON.stringify(cheatSheet('2024')), alt = JSON.stringify(cheatSheet('2014'));
    expect(neu).toContain('Beeinflussen'); expect(alt).not.toContain('Beeinflussen'); expect(alt).toContain('Gegenstand benutzen');
  });
  it('finds a condition by any word', () => { const hit = searchSheet(cheatSheet(), 'aufstehen halbe'); expect(hit.flatMap((s) => s.rows.map((r) => r.name))).toContain('Liegend'); expect(searchSheet(cheatSheet(), 'xyzxyz')).toEqual([]); });
});
describe('generator results', () => {
  it('reads text, drafts and lists', () => {
    expect(readResult('Zum Anker', 'Taverne')).toEqual({ title: 'Taverne', text: 'Zum Anker' });
    expect(readResult({ name: 'Mira', summary: 'Wirtin', data: { job: 'Wirtin', attitude: 0 }, secret: 'Schmuggelt' }, 'Person')).toEqual({ title: 'Mira', text: 'Wirtin\nBeruf: Wirtin\nGeheimnis: Schmuggelt' });
    expect(readResult(['a', 'b'], 'Liste').text).toBe('a\nb');
    expect(readResult(undefined, 'Leer').title).toBe('Leer');
  });
});
