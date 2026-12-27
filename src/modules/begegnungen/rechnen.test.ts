import { describe, expect, it } from 'vitest';
import { formel, simBeispiel, simGegner, simuliere } from './probelauf';
import { beurteile, faktor2014 } from './rechnen';

const goblin = { cr: 0.25, xp: 50, name: 'Goblin' };
describe('Schwierigkeit', () => {
  it('2024 adds up the budget of the party', () => {
    const u = beurteile([1, 1, 1, 1], [{ ...goblin, count: 4 }], '2024'); expect(u.marken.map((m) => m.xp)).toEqual([200, 300, 400]); expect(u).toMatchObject({ xp: 200, stufe: 'Leicht' });
    expect(beurteile([1, 1, 1, 1], [{ ...goblin, count: 6 }], '2024').stufe).toBe('Mittel'); expect(beurteile([1, 1, 1, 1], [{ ...goblin, count: 9 }], '2024').grad).toBe(4);
  });
  it('2014 multiplies by the number of foes', () => {
    expect([1, 2, 3, 7, 11, 15].map((n) => faktor2014(n, 4))).toEqual([1, 1.5, 2, 2.5, 3, 4]); expect(faktor2014(1, 6)).toBe(0.5); expect(faktor2014(15, 2)).toBe(5);
    expect(beurteile([1, 1, 1, 1], [{ ...goblin, count: 4 }], '2014')).toMatchObject({ gewertet: 400, stufe: 'Tödlich' });
  });
  it('mixed levels, empty lists and warnings', () => { expect(beurteile([1, 3], [], '2024')).toMatchObject({ grad: 0 }); expect(beurteile([1, 3], [], '2024').marken[0].xp).toBe(200); expect(beurteile([2, 2], [{ cr: 5, xp: 1800, count: 1, name: 'Troll' }], '2024').warnungen[0]).toContain('Troll'); expect(beurteile([1, 1], [{ ...goblin, count: 5 }], '2024').warnungen).toHaveLength(1); });
});
describe('Probelauf', () => {
  const m = (p: any = {}) => simGegner('Goblin', { size: 'klein', type: 'Humanoid', ac: 15, hp: 7, abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 }, speed: {}, cr: 0.25, xp: 50, pb: 2, actions: [{ name: 'Säbel', text: '', attack: { bonus: 4 }, damage: [{ dice: '1d6+2', type: 'hieb' }] }], ...p });
  it('is repeatable and gets harder with more foes', () => {
    const h = simBeispiel(4, 1), a = simuliere(h, [m(), m()]); expect(simuliere(h, [m(), m()])).toEqual(a); expect(a.sieg).toBeGreaterThan(0.9);
    const b = simuliere(h, Array.from({ length: 16 }, () => m())); expect(b.sieg).toBeLessThan(0.3); expect(b.helden[0].schaden).toBeGreaterThan(a.helden[0].schaden); expect(a.runden).toBeGreaterThan(1);
  });
  it('waves come later, area attacks hit several', () => { const h = simBeispiel(4, 5); expect(simuliere(h, [m(), { ...m(), welle: 4 }]).runden).toBeGreaterThanOrEqual(4); const d = m({ hp: 200, actions: [{ name: 'Odem', text: '', save: { ability: 'dex', dc: 15, half: true }, area: { shape: 'kegel', size: 18 }, recharge: '5-6', damage: [{ dice: '10d6', type: 'feuer' }] }] }); expect(d.flaeche).toMatchObject({ ab: 5, ziele: 4 }); expect(simuliere(h, [d]).helden.every((x) => x.schaden > 10)).toBe(true); });
  it('reads formulas', () => expect(formel(['2d6+3', '1w4-1'])).toEqual([[2, 6, 0], [0, 0, 3], [1, 4, 0], [0, 0, -1]]));
});
