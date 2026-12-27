import { expect, it } from 'vitest';
import { createEntity, db } from '@/core/db';
import { on } from '@/core/bus';
import { armsOf, contrasts, seededArms } from './arms';
import { changeReputation, createClock, type Faction, rankAt, setClock, setRelation, stance } from './ranks';

it('finds rank and distance to the next one', () => { expect(rankAt(-100).rank.name).toBe('Todfeind'); expect(rankAt(0).rank.name).toBe('Unbekannt'); expect(rankAt(39)).toMatchObject({ missing: 1 }); expect(rankAt(40).rank.name).toBe('Angesehen'); expect(rankAt(100)).toMatchObject({ missing: 0, next: undefined }); });
it('clamps the reputation, keeps history and tells the bus', async () => {
  const f = await createEntity('faction', { name: 'Gilde' }), heard: number[] = []; on('faction.reputation', (p) => heard.push(p.delta));
  await changeReputation(f.id, 130, 'Rettung'); await changeReputation(f.id, 5); const g = (await db.entities.get(f.id)) as Faction;
  expect(g.data.reputation).toBe(100); expect(heard).toEqual([100]); expect(g.data.history).toHaveLength(1);
});
it('sets diplomacy on both sides', async () => { const [a, b] = [await createEntity('faction', { name: 'A' }), await createEntity('faction', { name: 'B' })]; await setRelation(a.id, b.id, -80, undefined, true); expect(((await db.entities.get(b.id)) as Faction).data.relations).toMatchObject([{ to: a.id, value: -80 }]); expect(stance(-70).label).toBe('Krieg'); });
it('reports a full clock once', async () => { const f = await createEntity('faction', { name: 'Kult' }), t = await createClock(f, 'Ritual', 4), hits: string[] = []; on('tracker.reached', (p) => hits.push(p.text)); await setClock(t.id, 4); await setClock(t.id, 4); expect(hits).toHaveLength(1); });
it('arms keep the rule of tincture and the seed', () => { for (let i = 0; i < 300; i++) { const a = seededArms(`s${i}`); expect(contrasts(a.a, a.chargeColor)).toBe(true); } expect(armsOf({ id: 'x', name: 'n', data: { arms: { charge: 'wolf' } } })).toMatchObject({ charge: 'wolf', division: seededArms('x', ' n').division }); });
