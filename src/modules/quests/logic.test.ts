import { beforeEach, describe, expect, it } from 'vitest';
import { on } from '@/core/bus';
import { createEntity, db } from '@/core/db';
import type { Entity } from '@/core/types';
import { completeQuest, countdown, expired, layoutChains, levelForXp, planCompletion, progress, shareXp } from './logic';

const goal = (done: boolean, extra = {}) => ({ id: Math.random().toString(36), text: 'x', done, ...extra });
const get = async (id: string) => (await db.entities.get(id)) as Entity<any>;

beforeEach(async () => { await db.entities.clear(); await db.log.clear(); await db.versions.clear(); });

describe('progress and deadline', () => {
  it('counts only the goals that must be done', () => {
    expect(progress({ status: 'aktiv', goals: [goal(true), goal(false), goal(false, { optional: true })] })).toMatchObject({ done: 1, total: 2, ratio: 0.5, ready: false });
    expect(progress({ status: 'aktiv', goals: [goal(true), goal(false, { optional: true })] }).ready).toBe(true);
    expect(progress({ status: 'aktiv', goals: [] })).toMatchObject({ ratio: 0, ready: false });
    expect(progress({ status: 'erledigt', goals: [] }).ratio).toBe(1);
  });
  it('speaks about the deadline', () => {
    expect(countdown(null, 0)).toBeNull();
    expect(countdown(1440 * 3, 0)).toMatchObject({ text: 'noch 3 Tage', overdue: false, soon: false });
    expect(countdown(600, 0)).toMatchObject({ text: 'noch 10 Std.', soon: true });
    expect(countdown(0, 1440)).toMatchObject({ text: '1 Tag überfällig', overdue: true });
  });
  it('finds quests that ran out in the span', () => {
    const q = (id: string, deadline: number, status = 'aktiv') => ({ id, data: { deadline, status, goals: [], type: 'neben' } }) as any;
    expect(expired([q('a', 100), q('b', 500), q('c', 100, 'erledigt'), q('d', 50)], 50, 200).map((x) => x.id)).toEqual(['a']);
  });
  it('shares xp and knows the level', () => {
    expect(shareXp(500, 3)).toBe(166); expect(shareXp(100, 0)).toBe(0);
    expect(levelForXp(0)).toBe(1); expect(levelForXp(300)).toBe(2); expect(levelForXp(899)).toBe(2); expect(levelForXp(900)).toBe(3);
  });
});

describe('completing a quest', () => {
  async function world() {
    const a = await createEntity('character', { name: 'Runa', campaignId: 'c', data: { xp: 250 } });
    const b = await createEntity('character', { name: 'Bodo', campaignId: 'c', data: { xp: 0 } });
    await createEntity('campaign', { id: 'c', campaignId: 'c', name: 'K', data: { party: [a.id, b.id], gold: 10, time: 5000 } });
    const sword = await createEntity('item', { name: 'Flammenklinge', campaignId: 'c' });
    const next = await createEntity('quest', { name: 'Die Gilde', campaignId: 'c', data: { status: 'geruecht' } });
    const q = await createEntity('quest', { name: 'Die Mine', campaignId: 'c', visibility: 'players', data: { status: 'aktiv', goals: [goal(true), goal(false, { hidden: true }), goal(false, { optional: true })], reward: { xp: 201, gold: 40, itemIds: [sword.id] }, nextQuestIds: [next.id] } });
    return { a, b, sword, next, q };
  }
  it('does everything at once and tells the bus', async () => {
    const { a, b, sword, next, q } = await world();
    const heard: [string, any][] = [];
    const off = on('*', (p, m) => heard.push([m.type, p]));
    const plan = (await planCompletion(q.id))!;
    expect(plan.heroes.map((h) => h.xp)).toEqual([100, 100]);
    plan.items[0].to = b.id;
    await completeQuest(plan); off();
    expect((await get(q.id)).data.status).toBe('erledigt');
    expect((await get(q.id)).data.goals.map((g: any) => g.done)).toEqual([true, true, false]);
    expect((await get(a.id)).data.xp).toBe(350);
    expect((await get(b.id)).data.inventory[0]).toMatchObject({ itemId: sword.id, name: 'Flammenklinge', qty: 1 });
    expect((await get('c')).data.gold).toBe(50);
    expect(await get(next.id)).toMatchObject({ visibility: 'players', data: { status: 'offen' } });
    expect(heard.find((h) => h[0] === 'quest.completed')![1]).toEqual({ questId: q.id, name: 'Die Mine', xp: 200, gold: 40 });
    expect(heard.find((h) => h[0] === 'gold.changed')![1].amount).toBe(40);
    expect(heard.some((h) => h[0] === 'item.gained' && h[1].characterId === b.id)).toBe(true);
  });
  it('can be taken back completely, later changes stay', async () => {
    const { a, b, next, q } = await world();
    const plan = (await planCompletion(q.id))!;
    plan.items[0].to = b.id;
    const undo = await completeQuest(plan);
    await db.log.bulkAdd([{ at: Date.now(), campaignId: 'c', type: 'quest.completed', payload: { questId: q.id } }, { at: Date.now(), campaignId: 'c', type: 'gold.changed', payload: { amount: 5, reason: 'Fund' } }]);
    await db.entities.update('c', { 'data.gold': 60 } as any);
    await undo();
    expect((await get(q.id)).data).toMatchObject({ status: 'aktiv', goals: [{ done: true }, { done: false, hidden: true }, { done: false }] });
    expect((await get(a.id)).data.xp).toBe(250);
    expect((await get(b.id)).data.inventory).toEqual([]);
    expect((await get('c')).data.gold).toBe(20);
    expect(await get(next.id)).toMatchObject({ visibility: 'dm', data: { status: 'geruecht' } });
    expect((await db.log.toArray()).map((r) => r.type)).toEqual(['gold.changed']);
  });
  it('puts a recurring quest back on the board', async () => {
    const { q } = await world();
    await db.entities.update(q.id, { 'data.type': 'wiederkehrend', 'data.repeatDays': 2 } as any);
    await completeQuest((await planCompletion(q.id))!);
    expect((await get(q.id)).data).toMatchObject({ status: 'offen', deadline: 5000 + 2880, timesDone: 1 });
  });
});

describe('chains', () => {
  const q = (id: string, ...nextQuestIds: string[]) => ({ id, data: { nextQuestIds, goals: [], type: 'neben', status: 'offen' } }) as any;
  it('orders by dependency and leaves loose quests out', () => {
    const l = layoutChains([q('a', 'b', 'c'), q('b', 'd'), q('c', 'd'), q('d'), q('allein')]);
    expect(Object.fromEntries(l.nodes.map((n) => [n.id, n.col]))).toEqual({ a: 0, b: 1, c: 1, d: 2 });
    expect(l.edges).toHaveLength(4);
    expect(new Set(l.nodes.filter((n) => n.col === 1).map((n) => n.row)).size).toBe(2);
  });
  it('survives a circle', () => {
    const l = layoutChains([q('a', 'b'), q('b', 'a')]);
    expect(l.nodes).toHaveLength(2);
    expect(l.nodes.every((n) => n.row >= 0 && Number.isFinite(n.col))).toBe(true);
  });
});
