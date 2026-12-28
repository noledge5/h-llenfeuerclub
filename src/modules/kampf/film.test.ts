import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db, purgeEntity, updateEntity } from '@/core/db';
import type { CombatState, Entity } from '@/core/types';
import { combatForPlayers, mapForPlayers } from '@/core/visibility';
import { bereiteKampf, rueckgaengig, tu } from './aktionen';
import * as F from './film';
import { film, filmFertig, filmKey, hatFilm, kulissenKey } from './filmTaten';
import * as L from './logik';

const row = (id: string, o: any = {}) => ({ id, ...o });
describe('Unterschiede', () => {
  it('nur was sich ändert, und zurück kommt genau dasselbe', () => {
    const a = [row('a', { hp: 5, z: ['x'] }), row('b', { hp: 3 }), row('c', { hp: 1 })], b = [row('c', { hp: 1 }), row('a', { hp: 4 }), row('d', { hp: 9 })];
    const z = F.vergleiche(a, b)!; expect(z).toEqual({ neu: { a: { hp: 4, z: null }, d: { hp: 9 } }, weg: ['b'], folge: ['c', 'a', 'd'] }); expect(F.wendeAn(a, z)).toEqual(b); expect(F.vergleiche(b, structuredClone(b))).toBeUndefined();
  });
  it('überlebt JSON, also auch Sicherung und Kopie', () => { const a = [row('a', { n: 1, g: { id: 'q' } })], z = JSON.parse(JSON.stringify(F.vergleiche(a, [row('a', { n: 2 })]))); expect(F.wendeAn(a, z)).toEqual([row('a', { n: 2 })]); });
});
describe('Zeit', () => {
  const bild = (o: Partial<F.Bild> = {}): F.Bild => ({ runde: 1, dran: 'a', wer: [row('a', { name: 'A', side: 'held', hp: 10, maxHp: 10 }), row('g', { name: 'G', side: 'gegner', hp: 7, maxHp: 7 })], figuren: [], tueren: {}, flaechen: [], mapId: null, ...o });
  const f = { start: bild(), schritte: [{ at: 1, w: { total: 20, von: 'A', krit: 'treffer' as const, label: 'A: Hieb gegen G' } }, { at: 2, d: { dran: 'g' } }, { at: 3, d: { wer: { neu: { g: { hp: 0, dead: true } } } }, t: [{ art: 'schaden' as const, id: 'g', name: 'G', n: 7, von: 'A' }, { art: 'tod' as const, id: 'g', name: 'G', seite: 'gegner' }] }, { at: 4, d: { fertig: true, sieg: true } }] }, b = F.bilder(f), p = F.plane(f, b);
  it('jeder Augenblick hat sein Bild', () => {
    expect(b).toHaveLength(5); expect(p.zeit).toHaveLength(5); expect(F.standBei(p, 0)).toBe(0); expect(F.standBei(p, p.zeit[0])).toBe(1); expect(F.standBei(p, p.zeit[2] - 1)).toBe(2); expect(F.standBei(p, p.zeit[3])).toBe(4); expect(F.standBei(p, p.ende)).toBe(4);
  });
  it('Kurzfassung lässt den Rest aus, ohne etwas zu verlieren', () => { const k = F.plane(f, b, new Set([2])); expect(k.ende).toBeLessThan(p.ende); expect(k.zeit[1]).toBe(k.zeit[0]); expect(F.standBei(k, k.zeit[0])).toBe(3); });
  it('Steuerung: läuft, steht, schneller, nie über das Ende', () => { const s = { ms: 100, at: 1000, an: true, tempo: 2 }; expect(F.ortBei(s, 1500, 9999)).toBe(1100); expect(F.ortBei({ ...s, an: false }, 1500, 9999)).toBe(100); expect(F.ortBei(s, 9e9, 5000)).toBe(5000); });
  it('Rückblick: Höhepunkte und wer was getan hat', () => { const r = F.rueckblick(f, b); expect(r.momente.map((m) => m.art)).toEqual(['krit', 'schlag', 'ende']); expect(r.leistung.find((l) => l.id === 'a')).toMatchObject({ aus: 7, siege: 1, krits: 1 }); expect(r.leistung.find((l) => l.id === 'g')).toMatchObject({ ein: 7 }); });
  it('Heilung zählt für die Person, die heilt, sonst für die am Zug, nie für die Gegenseite', () => {
    const heil = (von: string | undefined, dran: string) => { const s = bild({ dran, wer: [...bild().wer.map((c) => (c.id === 'a' ? { ...c, hp: 4 } : c)), row('h', { name: 'H', side: 'held', hp: 5, maxHp: 5 })] }), q = { start: s, schritte: [{ at: 1, d: { wer: { neu: { a: { hp: 9 } } } }, t: [{ art: 'heilung' as const, id: 'a', name: 'A', n: 5, ...(von ? { von } : {}) }] }] }; return F.rueckblick(q, F.bilder(q)).leistung.filter((l) => l.heil).map((l) => l.id); };
    expect(heil('H', 'a')).toEqual(['h']); expect(heil(undefined, 'h')).toEqual(['h']); expect(heil(undefined, 'g')).toEqual([]);
  });
  it('Kurven der Kräfte', () => { expect(F.kraefte(b).at(-1)).toEqual({ held: 1, gegner: 0 }); });
});

describe('Aufzeichnung in der Datenbank', () => {
  beforeEach(async () => { await filmFertig(); await db.entities.clear(); await db.versions.clear(); await db.kv.clear(); });
  const bau = async () => {
    await createEntity('campaign', { id: 'c1', name: 'K', campaignId: 'c1' });
    const held = await createEntity('character', { name: 'Mira', campaignId: 'c1', data: { hp: 12, maxHp: 12 } }), m = await createEntity('monster', { name: 'Goblin', data: { hp: 7, cr: 0.25 } }), ork = await createEntity('monster', { name: 'Ork', data: { hp: 15, cr: 0.5 } });
    const map = await createEntity('map', { name: 'Karte', campaignId: 'c1', data: { w: 20, h: 12, walls: [{ id: 't', a: [3, 0], b: [3, 2], kind: 'tuer', open: false } as any] } });
    const k = await bereiteKampf({ campaignId: 'c1', gegner: [{ monsterId: m.id, count: 1 }, { monsterId: ork.id, count: 1, hidden: true }], party: [held.id], mapId: map.id });
    await tu(k.id, (s) => ({ ...s, combatants: s.combatants.map((c) => ({ ...c, initiative: 5 })) }), { undo: false }); await tu(k.id, (s) => L.starte(s), { undo: false }); await filmFertig();
    const lies = async () => { await filmFertig(); return (await db.kv.get(filmKey('c1', k.id)))?.value as F.Film; }, wer = async (n: string) => ((await db.entities.get(k.id)) as Entity<'combat'>).data.combatants.find((c) => c.name === n)!;
    return { k, map, held, lies, wer };
  };
  it('beginnt mit dem Kampf und trägt Karte, Zahlen und Treffer', async () => {
    const { k, map, lies, wer } = await bau(); let f = await lies(); expect(f.start.figuren).toHaveLength(3); expect(f.schritte.flatMap((s) => s.s ?? []).map((s) => s.text)).toEqual(['Der Kampf beginnt.']); expect((await db.kv.get(kulissenKey('c1', k.id)))?.value.tokens).toEqual([]);
    const g = await wer('Goblin'), mira = await wer('Mira'); await tu(k.id, (s) => L.schaden(s, g.id, [{ betrag: 4, typ: 'feuer' }], { von: 'Mira', vonId: mira.id, krit: true })); f = await lies();
    expect(f.schritte.at(-1)).toMatchObject({ t: [{ art: 'schaden', name: 'Goblin', n: 4, typ: 'feuer', krit: true, von: 'Mira' }], d: { wer: { neu: { [g.id]: { hp: 3 } } } } });
    await updateEntity<'map'>(map.id, (e) => { e.data.walls[0].open = true; }); await film(k.id); f = await lies(); expect(f.schritte.at(-1)!.d).toEqual({ tueren: { t: true } });
    const b = F.bilder(f); expect(b.at(-1)).toEqual(f.jetzt); expect(F.karteZu((await db.kv.get(kulissenKey('c1', k.id)))!.value, b.at(-1)!).walls[0].open).toBe(true);
    const n = f.schritte.length; await film(k.id); expect((await lies()).schritte).toHaveLength(n);
  });
  it('war die Datenbank schneller, steht der Treffer trotzdem nur einmal da, mit Namen', async () => {
    const { k, lies, wer } = await bau(), g = await wer('Goblin'), n = (await lies()).schritte.length; void film(k.id); const vorher = tu(k.id, (s) => L.schaden(s, g.id, 99, { von: 'Mira' })); for (let i = 0; i < 12; i++) void film(k.id); await vorher; const f = await lies(), t = f.schritte.slice(n).flatMap((s) => s.t ?? []);
    expect(t.map((x) => x.art)).toEqual(['schaden', 'tod']); expect(t[0].von).toBe('Mira');
    const roh = F.nimmAuf(f, { ...f.jetzt, wer: f.jetzt.wer.map((c) => (c.name === 'Mira' ? { ...c, hp: 5 } : c)) }), mira = await wer('Mira'); expect(roh.schritte.at(-1)).toMatchObject({ roh: true, t: [{ art: 'schaden', n: 7 }] });
    const ganz = F.nimmAuf(roh, roh.jetzt, { treffer: [{ art: 'schaden', id: mira.id, name: 'Mira', n: 7, von: 'Ork' }] }); expect(ganz.schritte).toHaveLength(roh.schritte.length); expect(ganz.schritte.at(-1)).toMatchObject({ t: [{ von: 'Ork', n: 7 }] }); expect(ganz.schritte.at(-1)!.roh).toBeUndefined(); expect(F.bilder(ganz).at(-1)).toEqual(ganz.jetzt);
  });
  it('Schritte derselben Figur werden ein Weg', async () => {
    const { k, map, lies, held } = await bau(), zieh = async (x: number, y: number) => { await updateEntity<'map'>(map.id, (e) => { const t = e.data.tokens.find((q) => q.entityId === held.id)!; t.x = x; t.y = y; }); await film(k.id); }, n = (await lies()).schritte.length;
    await zieh(4.5, 5.5); await zieh(6.5, 5.5); await zieh(6.5, 2.5); const f = await lies(); expect(f.schritte).toHaveLength(n + 1); expect(Object.values(f.schritte.at(-1)!.weg!)[0].slice(-3)).toEqual([[4.5, 5.5], [6.5, 5.5], [6.5, 2.5]]); expect(F.bilder(f).at(-1)).toEqual(f.jetzt);
  });
  it('Rückgängig nimmt den Schritt und seinen Wurf heraus', async () => {
    const { k, lies, wer } = await bau(), vor = await lies(), g = await wer('Goblin'); await new Promise((r) => setTimeout(r, 3));
    await db.kv.put({ key: filmKey('c1', k.id), value: F.nimmWurf(vor, { total: 18, von: 'Mira' }) }); await new Promise((r) => setTimeout(r, 3)); await tu(k.id, (s) => L.schaden(s, g.id, 4)); await rueckgaengig(k.id); const f = await lies();
    expect(f.schritte).toEqual(vor.schritte); expect(f.jetzt).toEqual(vor.jetzt); await tu(k.id, (s) => L.schaden(s, g.id, 2)); expect((await lies()).schritte.at(-1)!.s).toHaveLength(1);
  });
  it('Ende, Abschalten und endgültiges Löschen', async () => {
    const { k, lies } = await bau(); await tu(k.id, (s) => L.beende(s, true), { undo: false }); const f = await lies(); expect(f.jetzt).toMatchObject({ fertig: true, sieg: true }); await film(k.id); expect((await lies()).schritte).toHaveLength(f.schritte.length);
    await purgeEntity(k.id); expect(await hatFilm(k)).toBe(false); expect(await db.kv.get(kulissenKey('c1', k.id))).toBeUndefined();
    await db.kv.put({ key: 'kampf-optionen', value: { aufnehmen: false } }); const z = await bau(); expect(await z.lies()).toBeUndefined();
  });
  it('Spielende sehen nur, was sie sehen konnten', async () => {
    const { k, lies, wer } = await bau(), g = await wer('Ork'), mira = await wer('Mira'); await tu(k.id, (s) => L.schaden(s, g.id, 3, { von: 'Mira' })); const f = await lies(), b = F.bilder(f).at(-1)!, kul = (await db.kv.get(kulissenKey('c1', k.id)))!.value;
    const p = combatForPlayers({ id: 'film', data: F.standZu(b) } as Entity<'combat'>)!, ids = new Set(p.order.map((c) => c.id)); expect(p.order.map((c) => c.name).sort()).toEqual(['Goblin', 'Mira']); expect(p.order.find((c) => c.name === 'Goblin')!.hp).toBeUndefined();
    expect(mapForPlayers(F.karteZu(kul, b)).tokens.map((t) => t.name).sort()).toEqual(['Goblin', 'Mira']);
    expect(F.satz(f.schritte.at(-1), b, ids)).toBe(''); expect(F.satz(f.schritte.at(-1), b)).toMatch(/Ork/);
    expect(F.satz({ at: 1, w: { total: 9, label: 'Ork: Krummsäbel', von: 'Ork' } }, b, ids)).toBe(''); expect(F.satz({ at: 1, w: { total: 9, label: 'Mira: Rettung', von: 'Mira', geheim: true } }, b, ids)).toBe(''); expect(F.satz({ at: 1, t: [{ art: 'schaden', id: mira.id, name: 'Mira', n: 3, von: 'Ork' }] }, b, ids)).toBe('Mira: 3 Schaden.');
    expect(F.satz({ at: 1, w: { total: 9, label: 'Mira: Bogen gegen Ork', von: 'Mira' } }, b, ids)).toBe('');
    const zwilling = { ...b, wer: b.wer.map((c) => (c.name === 'Ork' ? { ...c, name: 'Goblin' } : c)) }; expect(F.satz({ at: 1, t: [{ art: 'schaden', id: g.id, name: 'Goblin', n: 3 }] }, zwilling, ids)).toBe('');
  });
});
