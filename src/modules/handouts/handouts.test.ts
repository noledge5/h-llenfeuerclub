import { describe, expect, it } from 'vitest';
import { decode, drawWord, encode, knows, LETTERS, normalize, SCRIPTS } from './cipher';
import { available, type DialogueData, layout, problems, resolve, skillBonus, tidy } from './dialogue';
import { linesOf, splitPages } from './pages';

describe('cipher', () => {
  it('goes there and back, with umlauts, digits and signs', () => { const t = 'Fünf Zwölfe jagen Größe 1290, Straße ß! Äther\nÖl'; expect(decode(encode(t))).toBe(normalize(t)); });
  it('has a different glyph for every letter in every script', () => { for (const s of SCRIPTS) expect(new Set(LETTERS.map((l) => JSON.stringify(drawWord(l, s.id).parts[0]))).size).toBe(LETTERS.length); });
  it('knows who can read', () => { expect(knows(['Gemeinsprache', 'Elfisch'], 'elfisch')).toBe(true); expect(knows(['Zwergisch'], 'elfisch')).toBe(false); expect(knows(undefined, 'runen')).toBe(false); expect(knows([], '')).toBe(true); });
});
describe('pages', () => {
  const size = { chars: 30, lines: 8 };
  it('keeps every word and never overfills', () => { const t = `${Array.from({ length: 160 }, (_, i) => `Wort${i}${i % 9 === 8 ? '.' : ''}`).join(' ')}\n\nEnde.`; const p = splitPages(t, size); expect(p.join(' ').split(/\s+/)).toEqual(t.split(/\s+/)); expect(p.length).toBeGreaterThan(3); for (const x of p) expect(linesOf(x, size.chars)).toBeLessThanOrEqual(size.lines); });
  it('starts a new page at ---', () => { expect(splitPages('A\n---\nB\n\nC', size)).toEqual(['A', 'B\n\nC']); expect(splitPages('', size)).toEqual(['']); });
  it('copes with one endless word', () => expect(splitPages('x'.repeat(900), size).join('')).toHaveLength(900));
});
describe('dialogue', () => {
  const d: DialogueData = { start: 'a', nodes: [
    { id: 'a', text: 'Hallo', choices: [{ id: '1', text: 'Bitte!', to: 'b', failTo: 'c', condition: { type: 'probe', skill: 'ueberzeugen', dc: 13 }, effects: [{ id: 'x', type: 'haltung', delta: 5 }] }, { id: '2', text: 'Freund', to: 'b', condition: { type: 'haltung', min: 20 } }, { id: '3', text: 'Losung', to: 'b', once: true, condition: { type: 'merkmal', flag: 'Losung' } }] },
    { id: 'b', text: 'Gern', choices: [{ id: '4', text: 'Zurück', to: 'a' }] }, { id: 'c', text: 'Nein', choices: [] }, { id: 'z', text: 'Verloren', choices: [] }] };
  const ctx = { attitude: 0, flags: new Set<string>(), quests: { q: 'aktiv' }, used: new Set<string>() };
  const [probe, friend, word] = d.nodes[0].choices;
  it('checks conditions', () => { expect([probe, friend, word].map((c) => available(c, ctx))).toEqual([true, false, false]); expect(available(friend, { ...ctx, attitude: 20 })).toBe(true); expect(available(word, { ...ctx, flags: new Set(['losung']) })).toBe(true); expect(available(word, { ...ctx, flags: new Set(['losung']), used: new Set(['3']) })).toBe(false); expect(available({ id: 'q', text: '', condition: { type: 'quest', questId: 'q', status: 'erledigt' } }, ctx)).toBe(false); });
  it('branches on the check', () => { expect(resolve(probe, 13)).toMatchObject({ success: true, to: 'b' }); expect(resolve(probe, 12)).toEqual({ success: false, to: 'c', effects: [] }); });
  it('finds lost answers and lays out loops', () => { expect(problems(d)).toHaveLength(1); const l = layout(d); expect(l.placed).toHaveLength(4); expect(l.placed.find((p) => p.node.id === 'z')!.depth).toBe(2); });
  it('repairs incomplete data', () => { const t = tidy({}); expect(t.nodes.some((n) => n.id === t.start)).toBe(true); });
  it('adds the skill bonus', () => { const c: any = { abilities: { cha: 16 }, skills: { ueberzeugen: 2 }, classes: [{ level: 5 }] }; expect(skillBonus(c, 'ueberzeugen')).toBe(9); expect(skillBonus(c, 'cha')).toBe(3); });
});
