import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db } from '@/core/db';
import { darfBild } from './bildwunsch';
import { ausschnittAus, bildFuer, BYTES, Empfang, STUECK } from './portraet';

const teil = (o: object = {}) => ({ a: 'bild' as const, id: 'x', fuer: 'h', i: 0, n: 2, type: 'image/webp', b: btoa('abc'), ...o });
describe('Bilder vom Handy', () => {
  it('setzt die Stücke der Reihe nach zusammen', async () => {
    const e = new Empfang(); expect(e.add('p', teil())).toBeNull(); const r = e.add('p', teil({ i: 1, b: btoa('de') }))!;
    expect(r).toMatchObject({ id: 'x', fuer: 'h' }); expect(r.blob.type).toBe('image/webp'); expect(await r.blob.text()).toBe('abcde');
  });
  it('trennt Spielende voneinander und vergisst ein abgebrochenes Bild', () => {
    const e = new Empfang(); e.add('p', teil()); expect(e.add('q', teil({ i: 1 }))).toBeNull(); e.add('p', teil({ id: 'y' })); expect(e.add('p', teil({ i: 1 }))).toBeNull(); expect(e.add('p', teil({ id: 'y', i: 1 }))).not.toBeNull();
  });
  it('nimmt nichts, was kein Bild in Handygröße ist', () => {
    for (const o of [{ type: 'image/svg+xml' }, { type: 'text/html' }, { n: 5000 }, { n: 0 }, { n: 1.5 }, { b: '<script>' }, { b: 'abc' }, { b: 'A'.repeat(STUECK + 4) }, { b: '' }, { fuer: 7 }, { id: 'x'.repeat(99) }]) expect(new Empfang().add('p', teil({ n: 1, ...o }) as any), JSON.stringify(o).slice(0, 60)).toBeNull();
    expect(new Empfang().add('p', teil({ n: Math.ceil((BYTES * 4) / 3 / STUECK) }))).toBeNull(); // big enough for the largest allowed picture, still waiting for the rest
  });
  it('hält den Ausschnitt in den Grenzen', () => { expect(ausschnittAus({ x: 9, y: -1, zoom: 99 })).toEqual({ x: 1, y: 0, zoom: 5 }); expect(ausschnittAus('quatsch')).toEqual({ x: 0.5, y: 0.4, zoom: 1 }); });
  it('sagt dem Handy nur, was mit dem eigenen Bild ist', () => { const b = { id: 'a', at: 1, von: 'p', spieler: 'Lea', fuer: 'h', name: 'Mira', cut: { x: 0, y: 0, zoom: 1 }, stand: 'offen' as const }; expect(bildFuer(b)).toEqual({ id: 'a', fuer: 'h', name: 'Mira', stand: 'offen' }); expect(bildFuer(undefined)).toBeNull(); });
});
describe('Für wen ein Bild sein darf', () => {
  beforeEach(async () => { await db.entities.clear(); });
  it('nur für die eigene Figur und wer ihr folgt', async () => {
    const h = await createEntity('character', { name: 'Mira' }), fremd = await createEntity('character', { name: 'Tarek' }), eule = await createEntity('npc', { name: 'Eule', data: { begleiter: { von: h.id } } as any }), wirt = await createEntity('npc', { name: 'Wirt' }), hund = await createEntity('npc', { name: 'Hund', data: { begleiter: { von: fremd.id } } as any });
    expect((await darfBild(h, h.id))?.name).toBe('Mira'); expect((await darfBild(h, eule.id))?.name).toBe('Eule');
    for (const x of [fremd.id, wirt.id, hund.id, 'gibtsnicht']) expect(await darfBild(h, x)).toBeNull(); expect(await darfBild(undefined, h.id)).toBeNull();
  });
});
