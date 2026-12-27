import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONDITIONS, SKILLS } from '@/core/rules';
import { CHAPTERS } from '../types';
import { RULES } from '.';

describe('rule texts', () => {
  const slugs = new Set(RULES.map((r) => r.slug));
  it('has at least 150 entries with unique slugs and names', () => {
    expect(RULES.length).toBeGreaterThanOrEqual(150);
    expect(slugs.size).toBe(RULES.length);
    expect(new Set(RULES.map((r) => r.title)).size).toBe(RULES.length);
    expect([...slugs].filter((s) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))).toEqual([]);
  });
  it('covers every chapter, skill and condition', () => {
    expect(CHAPTERS.filter((c) => !RULES.some((r) => r.chapter === c.id))).toEqual([]);
    expect([...SKILLS, ...CONDITIONS].filter((x) => !slugs.has(x.id)).map((x) => x.id)).toEqual([]);
  });
  it('has only related slugs that exist, never itself', () => {
    expect(RULES.flatMap((r) => (r.related ?? []).filter((s) => !slugs.has(s) || s === r.slug).map((s) => `${r.slug} -> ${s}`))).toEqual([]);
    expect(RULES.filter((r) => !r.related?.length).map((r) => r.slug)).toEqual([]);
  });
  it('has no empty or broken texts', () => {
    const bad = RULES.filter((r) => r.short.length < 15 || r.short.length > 190 || r.text.length < 30 || !r.keywords?.length || (r.old !== undefined) !== (r.change !== undefined) || /[—]|undefined|SKILL/.test(r.short + r.text + (r.old ?? '')) || (r.oldShort && !r.old));
    expect(bad.map((r) => r.slug)).toEqual([]);
  });
  it('is referenced correctly by hints, sheets and the first page', () => {
    const used = [...readFileSync('src/modules/regelwerk/hints.ts', 'utf8').matchAll(/add\('([a-z0-9-]+)'/g)].map((m) => m[1]);
    for (const [file, name] of [['Sheets.tsx', 'ACTIONS'], ['Sheets.tsx', 'EXTRA'], ['Frontispiece.tsx', 'START']]) used.push(...[...(readFileSync(`src/modules/regelwerk/${file}`, 'utf8').match(new RegExp(`const ${name} = \\[(.*)\\]`))![1]).matchAll(/'([^']+)'/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(30);
    expect(used.filter((s) => !slugs.has(s))).toEqual([]);
    expect(readdirSync('src/modules/regelwerk/data').length).toBeGreaterThan(12);
  });
});
