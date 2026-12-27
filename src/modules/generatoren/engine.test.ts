import { describe, expect, it } from 'vitest';
import { PACKS, SPECS, TABLES } from './data';
import { asRow, distribution, fitToDie, matches, parseLines, ranges, references, resolve, rollFormula, runSpec, seedRng, type Ctx, type Tables } from './engine';
import { parseNoun, phrase } from './grammar';
import { GENERATORS, READY } from './meta';
import { defaults } from './run';

const ctx = (tables: Tables, seed = 'x', vars = {}): Ctx => ({ rng: seedRng(seed), lookup: (n) => tables[n], vars, missing: new Set(), used: new Map() });

describe('engine', () => {
  it('rolls dice inside a text', () => { for (let i = 0; i < 50; i++) expect(Number(resolve('[[2W6+1]]', ctx({}, `s${i}`)))).toSatisfy((n: number) => n >= 3 && n <= 13); expect(rollFormula('3*4+1', seedRng('a'))).toBe(13); expect(rollFormula('Hallo', seedRng('a'))).toBeNull(); });
  it('follows nested tables and stops endless ones', () => {
    expect(resolve('{{A}}!', ctx({ A: ['{{B}}'], B: ['ja'] }))).toBe('ja!');
    expect(resolve('{{A}}', ctx({ A: ['x{{A}}'] })).length).toBeLessThan(40);
    const c = ctx({}); resolve('{{Fehlt}}', c); expect([...c.missing!]).toEqual(['Fehlt']);
  });
  it('weights and conditions', () => {
    const rows = [{ id: '1', text: 'a', weight: 9 }, { id: '2', text: 'b', weight: 1 }, { id: '3', text: 'c', weight: 5, condition: 'stufe>=5' }];
    const d = distribution(rows, 2000, seedRng('w'), { stufe: 3 }); expect(d[2]).toBe(0); expect(d[0]).toBeGreaterThan(d[1] * 5);
    expect(matches('stufe >= 5 und gelaende = wald oder nacht = ja', { stufe: 1, gelaende: 'wald', nacht: 'ja' })).toBe(true);
    expect(matches('stufe >= 5', { stufe: 4 })).toBe(false);
  });
  it('remembers results, same seed gives the same text', () => { const t = '{{x=N}} und {{$x}}', tab = { N: ['a', 'b', 'c'] }; const r = resolve(t, ctx(tab)); expect(r[0]).toBe(r.at(-1)); expect(resolve(t, ctx(tab))).toBe(r); });
  it('declines German phrases', () => {
    const m = parseNoun('Turm|m')!, f = parseNoun('Brücke|f')!, p = parseNoun('Ruinen|p')!, w = parseNoun('Bote|m|Boten')!;
    expect(phrase('ein', 'akk', ['alt'], m)).toBe('einen alten Turm'); expect(phrase('der', 'dat', ['dunkel'], f)).toBe('der dunklen Brücke');
    expect(phrase('-', 'nom', ['hoch'], m)).toBe('hoher Turm'); expect(phrase('der', 'dat', [], p)).toBe('den Ruinen'); expect(phrase('der', 'gen', ['alt'], m)).toBe('des alten Turms'); expect(phrase('ein', 'akk', ['teuer'], w)).toBe('einen teuren Boten');
  });
  it('dice column and pasted lines', () => {
    expect(ranges([3, 1, 2])).toEqual([{ from: 1, to: 3 }, { from: 4, to: 4 }, { from: 5, to: 6 }]);
    expect(fitToDie([1, 1, 1], 20).reduce((a, b) => a + b)).toBe(20); expect(fitToDie([100, 1, 1], 6)).toEqual([4, 1, 1]);
    expect(parseLines('1-3 Regen\n4: Nebel\n2x Sturm\n- Sonne\n96–00 Drache')).toEqual([{ weight: 3, text: 'Regen' }, { weight: 1, text: 'Nebel' }, { weight: 2, text: 'Sturm' }, { weight: 1, text: 'Sonne' }, { weight: 5, text: 'Drache' }]);
  });
});
describe('tables', () => {
  it('every nested name exists, no table twice', () => {
    const names = PACKS.flatMap((p) => Object.keys(p.tables)); expect(new Set(names).size).toBe(names.length);
    const texts = [...Object.values(TABLES).flatMap((t) => t.map((r) => asRow(r).text)), ...Object.values(SPECS).flatMap((s) => [s.title, s.pre ?? '', ...s.parts.map((p) => p.t)])];
    expect([...new Set(texts.flatMap(references))].filter((n) => !TABLES[n])).toEqual([]);
  });
  it('exactly the ready generators have a spec', () => { expect(Object.keys(SPECS).sort()).toEqual([...READY].sort()); expect(GENERATORS.length).toBe(READY.size); expect(READY.size).toBeGreaterThanOrEqual(36); });
  it('100 entries of wild magic and pocket finds', () => { expect(TABLES.Wildmagie.length).toBe(100); expect(TABLES['Fundstück'].length).toBe(100); });
  it('every generator gives clean text for every option', () => {
    for (const g of GENERATORS) {
      const variants = (g.options ?? []).flatMap((o) => o.values.map((v) => ({ ...defaults(g.id), [o.key]: v.value })));
      for (const opts of variants.length ? variants : [{}]) for (let i = 0; i < 25; i++) {
        const r = runSpec(g.id, SPECS[g.id], (n) => TABLES[n], opts, { seed: `t${i}` });
        expect(r.parts.length, `${g.id} ${JSON.stringify(opts)}`).toBe(SPECS[g.id].parts.length);
        for (const t of [r.name, ...r.parts.map((p) => p.text)]) expect(t, `${g.id}`).not.toMatch(/[{}‹›…]{2}|‹|\[\[|undefined|^\s*[,.]|, ,|\|[mfnp]\b/);
      }
    }
  });
  it('locked parts stay', () => { const run = (o: any) => runSpec('taverne', SPECS.taverne, (n) => TABLES[n], {}, o); const a = run({ seed: 'a' }), b = run({ seed: 'b', prev: a, keep: new Set(['wirt']) }); expect(b.parts[1].text).toBe(a.parts[1].text); expect(b.parts[2].text === a.parts[2].text && b.parts[0].text === a.parts[0].text).toBe(false); });
});
