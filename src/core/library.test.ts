import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db } from './db';
import { listEntities } from './hooks';
import { adoptMarks, openMonsters, setFact, setFavorite } from './library';
import { useApp } from './store';
import { forPlayers } from './visibility';

const goblin = async (c: string | null) => (await listEntities('monster', c))[0];
describe('Bibliothek je Kampagne', () => {
  beforeEach(async () => { await db.entities.clear(); await db.kv.clear(); useApp.setState({ campaignId: 'a' }); });
  it('Sterne und Monsterwissen gelten nur in ihrer Kampagne', async () => {
    await createEntity('monster', { id: 'm', name: 'Goblin', data: { lore: [{ text: 'Feige', dc: 10 }, { text: 'Hasst Sonne', dc: 14 }] } as any });
    await setFavorite(await goblin('a')); await setFact(await goblin('a'), 'Feige', true);
    const a = await goblin('a'), b = await goblin('b');
    expect(a).toMatchObject({ favorite: true, visibility: 'players' }); expect(b).toMatchObject({ favorite: false, visibility: 'dm' });
    expect(forPlayers(a)!.data.lore).toEqual([{ text: 'Feige', known: true }]); expect(forPlayers(b)).toBeNull();
    expect((await openMonsters('a')).map((e) => e.id)).toEqual(['m']); expect(await openMonsters('b')).toEqual([]);
    expect((await db.entities.get('m'))!.favorite).toBe(false);
    await setFavorite(a, false); expect((await goblin('a')).favorite).toBe(false);
  });
  it('übernimmt alte Angaben in vorhandene Kampagnen, neue beginnen leer', async () => {
    await createEntity('monster', { id: 'm', name: 'Goblin', favorite: true, visibility: 'players', data: { lore: [{ text: 'Feige', dc: 10, known: true }] } as any });
    await adoptMarks(['a']);
    expect(await goblin('a')).toMatchObject({ favorite: true, visibility: 'players', data: { lore: [{ text: 'Feige', known: true }] } });
    expect(await goblin('neu')).toMatchObject({ favorite: false, visibility: 'dm', data: { lore: [{ known: false }] } });
  });
});
