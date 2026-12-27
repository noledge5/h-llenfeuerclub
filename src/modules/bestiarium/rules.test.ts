import { describe, expect, it } from 'vitest';
import type { MonsterData } from '@/core/types';
import { avgDice, CRS, estimateCr, expected, hitDiceFor, rewriteText, routine, scaleDice, scaleMonster, stepOf, TEMPLATES } from './rules';
import srd from './srd.json';

const all = srd as unknown as { id: string; name: string; data: MonsterData }[];
const by = (slug: string) => all.find((m) => m.id === `srd-monster-${slug}`)!.data;

describe('damage per round', () => {
  it('reads the multiattack', () => {
    const r = routine(by('adult-red-dragon'));
    expect(r.find((x) => x.name === 'Biss')?.count).toBe(1);
    expect(r.find((x) => x.name === 'Klauen')?.count).toBe(2);
  });
  it('counts alternatives once', () => { expect(routine(by('goblin-boss'))).toHaveLength(1); expect(stepOf(estimateCr(by('goblin-boss')).cr)).toBeLessThanOrEqual(stepOf(2)); });
  it('averages dice', () => { expect(avgDice('2d6+3')).toBe(10); expect(avgDice('2W10 + 8')).toBe(19); expect(avgDice('1')).toBe(1); });
});

describe('library content', () => {
  it('has unique ids, German texts and complete numbers', () => {
    expect(all.length).toBeGreaterThanOrEqual(336); expect(new Set(all.map((m) => m.id)).size).toBe(all.length); expect(new Set(all.map((m) => m.name)).size).toBe(all.length);
    for (const m of all) { expect(m.data.hp, m.name).toBeGreaterThan(0); expect(m.data.xp, m.name).toBeGreaterThanOrEqual(0); expect(m.data.speed.gehen, m.name).toBeDefined(); expect([...(m.data.actions ?? []), ...(m.data.traits ?? [])].map((a) => a.text).join(' '), m.name).not.toMatch(/\bthe\b|\bfeet\b|saving throw/i); }
  });
  it('separates bite and poison', () => { const b = by('giant-spider').actions!.find((a) => a.name === 'Biss')!; expect(b.damage).toHaveLength(1); expect(b.save?.ability).toBe('con'); expect(b.saveDamage?.[0].type).toBe('gift'); });
});

describe('CR estimate', () => {
  it('is close to the SRD for most monsters without spells', () => {
    const plain = all.filter((m) => !(m.data.traits ?? []).some((t) => /Zauberwirken/.test(t.name)));
    const off = plain.map((m) => Math.abs(stepOf(estimateCr(m.data).cr) - stepOf(m.data.cr)));
    const near = off.filter((x) => x <= 2).length / off.length;
    if (process.env.ZEIG) {
      const rows: Record<string, number[]> = {}, hp: Record<string, number[]> = {};
      for (const m of plain) { (rows[m.data.cr] ??= []).push(estimateCr(m.data).dpr); (hp[m.data.cr] ??= []).push(estimateCr(m.data).hp); }
      const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
      console.log(near, Object.keys(rows).map(Number).sort((a, b) => a - b).map((k) => `${k}: dpr ${Math.round(med(rows[k]))} hp ${med(hp[k])}`).join('\n'));
    }
    expect(near).toBeGreaterThan(0.75);
  });
  it('explains itself', () => { const e = estimateCr(by('ogre')); expect(e.lines.join(' ')).toMatch(/Verteidigung.*Angriff/s); expect(stepOf(e.cr)).toBeGreaterThanOrEqual(stepOf(1)); });
});

describe('scaling', () => {
  it('moves dice up and down', () => {
    expect(avgDice(scaleDice('2d6+3', 2))).toBeGreaterThan(17);
    expect(scaleDice('1d8', 0.5)).toMatch(/^1d4$/);
    expect(scaleDice('1', 3)).toBe('3');
  });
  it('writes the new numbers into the text', () => {
    const t = rewriteText('*Nahkampfwaffenangriff:* +4 auf Treffer, Reichweite 1,5 m, ein Ziel. *Treffer:* 5 (1W6+2) Hiebschaden. SG-11-Stärkerettungswurf', { factor: 2, hit: 2, dc: 3 });
    expect(t).toContain('+6 auf Treffer'); expect(t).toContain('SG-14-Stärke'); expect(t).toMatch(/\d+ \(\dW6\+2\) Hiebschaden/); expect(t).not.toContain('5 (1W6+2)');
  });
  it('keeps text and numbers in step for every SRD monster', () => {
    for (const m of all) for (const cr of [m.data.cr, CRS[Math.min(CRS.length - 1, stepOf(m.data.cr) + 3)]]) {
      const s = scaleMonster(m.data, cr);
      expect(s.cr).toBe(cr); expect(s.hp).toBeGreaterThan(0);
      for (const a of s.actions ?? []) if (a.attack && a.text.includes('auf Treffer')) expect(a.text.replace('−', '-')).toContain(`${a.attack.bonus < 0 ? '' : '+'}${a.attack.bonus} auf Treffer`);
    }
  });
  it('goblin at CR 3 is clearly stronger', () => { const g = by('goblin'), s = scaleMonster(g, 3); expect(s.hp).toBeGreaterThan(g.hp * 3); expect(s.xp).toBe(700); expect(s.ac).toBeGreaterThanOrEqual(g.ac); });
  it('hit dice give the hit points', () => { const h = hitDiceFor(59, 'gross', 16); expect(Math.floor(avgDice(h.hitDice))).toBe(h.hp); });
  it('expected values rise', () => { for (let i = 1; i < CRS.length; i++) { expect(expected(CRS[i]).hp).toBeGreaterThan(expected(CRS[i - 1]).hp); expect(expected(CRS[i]).dpr).toBeGreaterThan(expected(CRS[i - 1]).dpr); } });
});

describe('templates', () => {
  it('boss gets legendary actions, resistance and a phase', () => { const b = TEMPLATES.find((t) => t.id === 'boss')!.apply(by('ogre')); expect(b.legendary?.count).toBe(3); expect(b.phases?.length).toBe(1); expect(b.traits?.[0].name).toBe('Legendäre Resistenz'); expect(b.hp).toBeGreaterThan(by('ogre').hp * 2); });
  it('minion falls fast', () => { const b = TEMPLATES.find((t) => t.id === 'schwach')!.apply(by('ogre')); expect(b.hp).toBeLessThan(by('ogre').hp / 2); });
});
