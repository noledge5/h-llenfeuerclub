import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db, draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { fillGaps, groupOf, randomPerson } from './generator';
import { answerProposal, afterDefeat, afterQuest, afterReputation, gossip, isOurs, listenLiving } from './living';
import { attitudeLevel, changeAttitude, type Npc, relate, scheduleAt, whereIs } from './logic';
import { lookOf } from './look';
import { makeName, NAME_STYLES } from './names';
import { advanceTime } from '@/core/clock';
import { emit } from '@/core/bus';

const npc = (id: string, data: Partial<Npc['data']> = {}): Npc => draftEntity('npc', { id, name: id, campaignId: 'c', data });

describe('names', () => {
  it('has at least 8 cultures, each with variety for both genders', () => {
    expect(NAME_STYLES.length).toBeGreaterThanOrEqual(8);
    for (const s of NAME_STYLES) for (const gender of ['weiblich', 'männlich'] as const) {
      const all = new Set(Array.from({ length: 200 }, (_, i) => makeName({ culture: s.id, gender, seed: i }).full));
      expect(all.size, s.id).toBeGreaterThan(90);
      for (const n of all) { expect(n).toMatch(/^[A-ZÄÖÜ][a-zäöüß]+/); expect(n).not.toMatch(/undefined|(.)\1\1/i); }
    }
  });
  it('is stable for the same seed', () => expect(makeName({ seed: 'x' }).full).toBe(makeName({ seed: 'x' }).full));
});
describe('generator', () => {
  it('fits species, job and day together', () => {
    const p = randomPerson({ culture: 'zwerg', gender: 'weiblich', group: 'handwerk', seed: 3 });
    expect(p.data.species).toBe('Zwerg'); expect(groupOf(p.data.job)).toBe('handwerk'); expect(p.secret).toBeTruthy();
    for (let t = 0; t < 1440; t += 30) expect(scheduleAt(p.data.schedule, t)?.what).toBeTruthy();
  });
  it('covers the whole day for every group', () => { for (let i = 0; i < 60; i++) { const p = randomPerson({ seed: i }); for (let t = 0; t < 1440; t += 60) expect(scheduleAt(p.data.schedule, t), `${p.data.job} ${t}`).toBeTruthy(); } });
  it('fills only gaps', () => {
    const e = npc('Greta', { job: 'Wirtin', fears: 'Mäuse' }), done = fillGaps(e, randomPerson({ job: 'Wirtin', seed: 1 }));
    expect(e.name).toBe('Greta'); expect(e.data.fears).toBe('Mäuse'); expect(e.data.job).toBe('Wirtin'); expect(done).toContain('voice'); expect(done).not.toContain('fears');
  });
});
describe('schedule', () => {
  const schedule = [{ from: '08:00', to: '18:00', what: 'Laden', placeId: 'laden' }, { from: '22:00', to: '06:00', what: 'Schlaf' }];
  it('finds the entry, also over midnight', () => { expect(scheduleAt(schedule, 1440 * 5 + 600)?.what).toBe('Laden'); expect(scheduleAt(schedule, 23 * 60)?.what).toBe('Schlaf'); expect(scheduleAt(schedule, 1440 + 60)?.what).toBe('Schlaf'); expect(scheduleAt(schedule, 20 * 60)).toBeUndefined(); });
  it('falls back to the usual place and knows no place for the dead', () => { expect(whereIs(npc('a', { schedule, placeId: 'haus' }), 23 * 60).placeId).toBe('haus'); expect(whereIs(npc('a', { schedule, placeId: 'haus', status: 'tot' }), 600).placeId).toBeNull(); });
});
it('names attitudes', () => { expect(attitudeLevel(-100).name).toBe('Hass'); expect(attitudeLevel(0).name).toBe('Neutral'); expect(attitudeLevel(80).name).toBe('Liebe'); });
it('draws the same face for the same id and keeps choices', () => { const a = npc('q'); expect(lookOf(a)).toEqual(lookOf(a)); a.data.look = { hat: 'krone' }; expect(lookOf(a).hat).toBe('krone'); });

describe('living persons', () => {
  const a = npc('Anna', { factionId: 'f', relations: [{ to: 'Bert', type: 'familie', value: 50 }] }), b = npc('Bert', { factionId: 'f' }), c = npc('Cora', { factionId: 'f' }), d = npc('Dirk', { relations: [{ to: 'Bert', type: 'feind', value: -50 }] });
  it('mourns, cheers and lowers the standing', () => {
    const s = afterDefeat([a, b, c, d], { entityId: 'Bert', name: 'Bert', side: 'gegner' });
    const by = (id: string) => s.find((x) => x.type === 'haltung' && x.params.id === id)?.params.delta;
    expect(s.some((x) => x.type === 'npc.status' && x.params.id === 'Bert')).toBe(true); expect([by('Anna'), by('Cora'), by('Dirk')]).toEqual([-30, -10, 15]); expect(s.at(-1)).toMatchObject({ type: 'ruf', params: { id: 'f', delta: -5 } });
    expect(afterDefeat([a, b], { name: 'Heldin', side: 'held' })).toEqual([]);
  });
  it('thanks for quests and follows the faction', () => { expect(afterQuest([a], { name: 'Q', giverId: 'Anna' }).map((x) => x.type)).toEqual(['haltung', 'ruf']); expect(afterReputation([a, d], { factionId: 'f', name: 'F', delta: 10 }).map((x) => x.params)).toMatchObject([{ id: 'Anna', delta: 5 }]); expect(afterReputation([a], { factionId: 'f', name: 'F', delta: 2 })).toEqual([]); });
  it('spreads news once, weaker, turned around between enemies', () => {
    const A = npc('Anna', { memories: [{ id: 'm', time: 0, text: 'Rettete die Mühle', delta: 20 }], relations: [{ to: 'Bert', type: 'freund', value: 50 }, { to: 'Dirk', type: 'feind', value: -50 }] }), B = npc('Bert'), D = npc('Dirk');
    const s = gossip([A, B, D], 1440); expect(s.map((x) => [x.params.id, x.params.delta])).toEqual([['Bert', 10], ['Dirk', -10]]);
    B.data.memories = [{ id: 'n', time: 1440, text: s[0].params.grund, delta: 10, origin: 'm' } as any]; expect(gossip([A, B], 2880)).toEqual([]);
    expect(gossip([A, npc('Bert')], 1440 * 20)).toEqual([]);
  });
});
describe('proposals in the database', () => {
  beforeEach(async () => { await db.entities.clear(); });
  it('never applies anything silently', async () => {
    listenLiving();
    const c = await createEntity('campaign', { name: 'K' }), x = await createEntity('npc', { name: 'Xaver', campaignId: c.id }), y = await createEntity('npc', { name: 'Yola', campaignId: c.id });
    await relate(x.id, y.id, 'schuld'); expect(((await db.entities.get(y.id)) as Npc).data.relations?.[0].type).toBe('glaeubiger');
    await changeAttitude(x.id, 30, 'Heilte das Pferd', { remember: true });
    emit('creature.defeated', { entityId: y.id, name: 'Yola', side: 'gegner' }, c.id); await advanceTime(c.id, 1440 * 3); await new Promise((r) => setTimeout(r, 700));
    const open = ((await db.entities.where('kind').equals('proposal').toArray()) as Entity<'proposal'>[]).filter(isOurs); expect(open.map((p) => p.name).sort()).toEqual(['Es wird geredet', 'Nach dem Tod von Yola']);
    expect(((await db.entities.get(y.id)) as Npc).data).toMatchObject({ status: 'lebt', attitude: 0 });
    await answerProposal(open.find((p) => p.name === 'Es wird geredet')!.id, true); const after = (await db.entities.get(y.id)) as Npc; expect(after.data.attitude).toBe(15); expect(after.data.memories?.[0].text).toContain('Von Xaver gehört');
    await answerProposal(open.find((p) => p.name !== 'Es wird geredet')!.id, false); expect(((await db.entities.get(y.id)) as Npc).data.status).toBe('lebt');
  });
});
