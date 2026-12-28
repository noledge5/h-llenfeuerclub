import { describe, expect, it } from 'vitest';
import type { CharacterData } from '@/core/types';
import srd from '@/modules/bestiarium/srd.json';
import { courtDc, crime, CRIMES, freshWarrant, hunterChance, hunterFor, HUNTERS, isOpen, judge } from './recht';
import { ACTIVITIES, applyResult, debt, downtimeOf, fxWords, open, resolve, type Result, tierOf, totalFx, troubleChance } from './zeit';
import { SKILLS } from '@/core/rules';

const hero = (o: Partial<CharacterData> = {}) => ({ coins: { gm: 20, sm: 0, km: 0 }, exhaustion: 2, inspiration: false, hp: 3, maxHp: 24, hitDiceUsed: 2, languages: ['Gemeinsprache'], proficiencies: [], feats: [], skills: {}, journal: [], ...o }) as unknown as CharacterData;
const go = (a: string, d20: number, days = 10, o: any = {}): Result => resolve({ heroId: 'h', activity: a, ...o }, days, 2, { d20, trouble: o.t ?? 1, which: 0 }, { id: 'r', from: 100, trouble: true });
const note = { id: 'n', at: 1 };
describe('Zwischenzeit', () => {
  it('hat zehn Beschäftigungen mit gültigen Fertigkeiten und Verbrechen', () => { expect(ACTIVITIES.length).toBe(10); for (const a of ACTIVITIES) { expect(a.tiers.length).toBe(4); expect(a.trouble.length).toBeGreaterThanOrEqual(2); for (const s of a.skills) expect(SKILLS.some((x) => x.id === s), s).toBe(true); for (const f of [...a.tiers.map((t) => t.fx), ...a.trouble.flatMap((t) => [t.fx, ...(t.ways ?? []).map((w) => w.fx)])]) if (f.crime) expect(CRIMES.some((c) => c.id === f.crime), f.crime).toBe(true); } });
  it('teilt Würfe in vier Stufen', () => { expect([9, 10, 15, 20].map(tierOf)).toEqual([0, 1, 2, 3]); expect(go('feiern', 13, 1).total).toBe(10); expect(go('feiern', 13, 2).total).toBe(15); });
  it('rechnet Lohn und Lebenshaltung, Arbeit ernährt sich selbst', () => { const r = go('arbeit', 9); expect(r.fx.gold).toBe(10); expect(r.cost).toBe(0); const s = go('forschung', 9, 10, { life: 'angenehm' }); expect(s.cost).toBe(30); expect(debt(hero(), s)).toBe(10); expect(applyResult(hero(), s, note).d.coins.gm).toBe(0); });
  it('Zwischenfälle werden mit der Zeit wahrscheinlicher und verlangen eine Entscheidung', () => { expect([troubleChance(3), troubleChance(14), troubleChance(200)]).toEqual([0.1, 0.2, 0.5]); const r = go('arbeit', 10, 10, { t: 0 }); expect(r.trouble && open(r)).toBe(true); expect(open({ ...r, way: 0 })).toBe(false); expect(totalFx({ ...r, way: 0 })).toMatchObject({ gold: 18, crime: 'schlaegerei' }); });
  it('Ausbildung zählt Lerntage und trägt das Gelernte ein', () => {
    const h = hero({ training: [{ id: 't', name: 'Elfisch', type: 'sprache', need: 12, done: 0 }] } as any), r = go('ausbildung', 10, 10, { trainingId: 't' }), a = applyResult(h, r, note); expect((a.d as any).training[0].done).toBe(10); expect(a.done).toBeUndefined();
    const b = applyResult(a.d, r, note); expect(b.done?.name).toBe('Elfisch'); expect(b.d.languages).toContain('Elfisch'); expect((b.d as any).training).toEqual([]);
  });
  it('Pflege heilt, senkt Erschöpfung und steht im Tagebuch', () => { const d = applyResult(hero(), go('genesung', 9), note).d; expect([d.hp, d.exhaustion, d.hitDiceUsed]).toEqual([24, 0, 0]); expect(d.journal?.[0].text).toContain('pflegen'); });
  it('Hinweise der Spielleitung landen im Tagebuch', () => { const d = applyResult(hero(), { ...go('forschung', 20), notes: ['Der Graf ist ein Huhn.', ''] }, note).d; expect(d.journal?.[0].text).toContain('Der Graf ist ein Huhn.'); });
  it('beschreibt Folgen in Worten', () => { expect(fxWords({ gold: -5, crime: 'raub', facts: 1 }, (x) => crime(x).name)).toEqual(['−5 GM', '1 Hinweis', 'Gesucht wegen: Raub']); expect(downtimeOf({}).days).toBe(7); });
});
describe('Recht', () => {
  it('Urteile staffeln sich', () => { const dc = courtDc(freshWarrant('einbruch')); expect(dc).toBe(15); expect([25, 16, 10, 5].map((n) => judge(n, dc).kind)).toEqual(['frei', 'milde', 'schuldig', 'hart']); });
  it('teurere Köpfe locken bessere Jäger, und alle gibt es im Bestiarium', () => { expect(hunterFor(10).name).not.toBe(hunterFor(1200).name); expect(hunterFor(100).bribe).toBe(120); const ids = new Set((srd as any[]).map((m) => m.id)); for (const h of HUNTERS) for (const f of h.foes) expect(ids.has(f.monsterId), f.monsterId).toBe(true); expect(hunterChance(1000, 1)).toBeGreaterThan(hunterChance(10, 1)); expect(hunterChance(4000, 100)).toBeLessThanOrEqual(1); });
  it('weiß, was noch offen ist', () => { expect(isOpen({ state: 'angenommen' })).toBe(true); expect(isOpen({ state: 'begnadigt' })).toBe(false); });
});
