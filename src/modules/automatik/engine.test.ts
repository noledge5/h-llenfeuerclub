import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createExample } from '@/beispiel';
import { emit, on } from '@/core/bus';
import { createEntity, db, updateEntity } from '@/core/db';
import { setOwnDamage, setPowers } from '@/core/homebrew';
import type { Entity, Id } from '@/core/types';
import { setTracker, startTracker } from '@/modules/tracker/service';
import { completeQuest, planCompletion } from '@/modules/quests/logic';
import { beendeKampf, bereiteKampf, tu } from '@/modules/kampf/aktionen';
import * as K from '@/modules/kampf/logik';
import { change } from '@/modules/charaktere/teile';
import { listenLiving } from '@/modules/personen/living';
import { kannAusfuehren, useZettel } from './aktionen';
import { type Automatik, lehneAb, macheRueckgaengig, nimmAn, probelauf, ruhe, schalte, setzeAn, startEngine, type Vorschlag } from './engine';
import { AKTIONEN, AUSLOESER, luecken, satz } from './katalog';
import { FERTIG, fertigeRegeln, fertigId } from './vorlagen';

let cid: Id;
const get = async (id: Id) => (await db.entities.get(id)) as Entity<any>;
const warte = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 40)); await ruhe(); } };
const briefe = async (name?: string) => ((await db.entities.where('kind').equals('proposal').toArray()) as Vorschlag[]).filter((e) => e.campaignId === cid && e.data.status === 'offen' && (!name || e.name === name));
const regel = (name: string, data: any) => createEntity('automation', { name, campaignId: cid, data: { enabled: true, confirm: false, conditions: [], ...data } });

beforeAll(() => { startEngine(); startTracker(); listenLiving(); });
beforeEach(async () => { await new Promise((r) => setTimeout(r, 320)); await db.entities.clear(); await db.kv.clear(); await db.log.clear(); useZettel.setState({ zettel: [] }); await db.entities.bulkPut(fertigeRegeln()); cid = await createExample(); });

describe('catalogue', () => {
  it('every action can run, every ready-made rule is complete and reads as a sentence', () => {
    for (const a of AKTIONEN) expect(a.id === 'kette' || kannAusfuehren(a.id), a.id).toBe(true);
    expect(new Set(AUSLOESER.map((a) => a.id)).size).toBe(AUSLOESER.length);
    for (const f of FERTIG) { expect(luecken(f.data), f.id).toEqual([]); const s = satz(f.data, () => 'X'); expect(`${s.wenn}${s.dann}`).not.toMatch(/undefined|„…“/); }
    expect(luecken({ trigger: { event: 'npc.status' }, conditions: [], actions: [{ type: 'verwandeln', params: {} }] })).toHaveLength(2);
  });
});

describe('real chains in the example campaign', () => {
  it('tracker passes a threshold: the chronicle grows only after the yes', async () => {
    const events = () => db.entities.where('[campaignId+kind]').equals([cid, 'event']).filter((e) => !e.deletedAt).count(), vorher = await events();
    await setTracker('bsp-tracker-ritual', 8); await warte();
    expect(await events()).toBe(vorher);
    const [b] = await briefe('Ein Maß ist voll'); expect(b.data.actions[0].params.name).toContain('Raben vom Himmel');
    expect(await nimmAn(b.id)).toBe(1); expect(await events()).toBe(vorher + 1);
    expect(await macheRueckgaengig(b.id)).toBe(true); expect(await events()).toBe(vorher); expect((await get(b.id)).data.status).toBe('offen');
  });
  it('quest finished in the quest module: the letter of the module Personen runs here, reputation reaches the next rule', async () => {
    const f = await get('bsp-fraktion-kult'), marke = (await get('bsp-fraktion-graukappen')).data.reputation + 5;
    await regel('Graukappen melden sich', { trigger: { event: 'faction.reputation', filter: { factionId: 'bsp-fraktion-graukappen', richtung: 'auf', wert: marke } }, actions: [{ type: 'meldung', params: { text: 'Ruf jetzt {stand}' } }, { type: 'quest.neu', params: { name: 'Ein Auftrag der Graukappen' } }] });
    await completeQuest((await planCompletion('bsp-quest-siegel'))!); await warte();
    const dank = (await briefe()).find((b) => b.name.startsWith('Dank für'))!; expect(dank.data.actions.some((a) => a.type === 'ruf')).toBe(true);
    await nimmAn(dank.id); await warte();
    expect((await get('bsp-fraktion-graukappen')).data).toMatchObject({ reputation: marke }); expect((await get('bsp-fraktion-graukappen')).data.history[0].delta).toBe(5);
    expect(useZettel.getState().zettel.some((z) => z.text === `Ruf jetzt ${marke}`)).toBe(true);
    const [neu] = await briefe('Graukappen melden sich'); await nimmAn(neu.id);
    expect(await db.entities.where('name').equals('Ein Auftrag der Graukappen').count()).toBe(1);
    expect((await get(f.id)).data.reputation).toBe(f.data.reputation);
  });
  it('fight won: time and journal are proposed, single lines can be switched off', async () => {
    const zeit = (await get(cid)).data.time;
    emit('combat.ended', { combatId: 'k', rounds: 3, victory: false }, cid); await warte(); expect(await briefe('Nach dem Sieg')).toHaveLength(0);
    emit('combat.ended', { combatId: 'k', rounds: 3, victory: true }, cid); await warte();
    const [b] = await briefe('Nach dem Sieg'); expect((await get(cid)).data.time).toBe(zeit);
    await updateEntity<'proposal'>(b.id, (e) => { e.data.actions[0].on = false; }); await nimmAn(b.id);
    const c = await get(cid); expect(c.data.time).toBe(zeit); expect(c.data.journal.at(-1).text).toContain('Sieg in');
  });
  it('the boss is hit below half: the phase of the monster is announced once', async () => {
    const treffer = (hp: number, amount: number) => emit('creature.damaged', { entityId: 'bsp-monster-ashvarra', name: 'Ashvarra', amount, hp, maxHp: 127 }, cid);
    treffer(70, 57); treffer(60, 10); treffer(40, 20); await warte();
    expect(useZettel.getState().zettel.map((z) => z.text.split(':')[0])).toEqual(['Die Glut erwacht']); expect(await briefe()).toHaveLength(0);
  });
  it('a whole fight in the combat module: phase, fall of the boss, victory; what Kampf hands out itself is not ticked', async () => {
    const enc = (await get('bsp-begegnung-boss')) as Entity<'encounter'>, k = await bereiteKampf({ campaignId: cid, encounter: enc, gegner: enc.data.foes, party: ['bsp-held-thora', 'bsp-held-lioba'] });
    await tu(k.id, (s) => K.starte(s));
    const boss = async () => (await get(k.id)).data.combatants.find((c: any) => c.entityId === 'bsp-monster-ashvarra');
    const b0 = await boss(); await tu(k.id, (s) => K.schaden(s, b0.id, 80)); await warte();
    expect(useZettel.getState().zettel).toHaveLength(1); expect(await briefe()).toHaveLength(0);
    await tu(k.id, (s) => K.schaden(s, b0.id, 80)); await warte();
    const [b] = await briefe('Ashvarra ist gefallen'), an = (t: string) => b.data.actions.filter((a) => a.type === t).map((a) => a.on);
    expect(an('ep')).toEqual([false]); expect(an('gegenstand')).toEqual([false, false]); expect(an('besiegt')).toEqual([true]);
    await beendeKampf(k.id, true); await warte(); expect(await briefe('Nach dem Sieg')).toHaveLength(1);
  });
  it('the dragon falls: everything linked is suggested, accepted and taken back', async () => {
    const vorher = await db.entities.where('campaignId').equals(cid).toArray(), heldXp = (await get('bsp-held-thora')).data.xp;
    emit('creature.defeated', { entityId: 'bsp-monster-ashvarra', name: 'Ashvarra', side: 'gegner', boss: true, xp: 3900 }, cid); await warte();
    const [b] = await briefe('Ashvarra ist gefallen'), typen = b.data.actions.map((a) => a.type);
    for (const t of ['musik', 'ep', 'gegenstand', 'besiegt', 'quest.ziel', 'quest.status', 'szene.fertig', 'freischalten', 'ruf', 'chronik', 'notiz', 'ort']) expect(typen, t).toContain(t);
    expect(b.data.actions.find((a) => a.type === 'ruf' && a.params.id === 'bsp-fraktion-kult')!.params.delta).toBeLessThan(0);
    expect(b.data.actions.every((a) => !a.text.includes('„…“'))).toBe(true);
    expect((await get('bsp-quest-drache')).data.goals[2].done).toBe(false);
    await nimmAn(b.id);
    expect((await get('bsp-monster-ashvarra')).tags).toContain('Besiegt'); expect((await get('bsp-szene-boss')).data.done).toBe(true); expect((await get('bsp-held-thora')).data.xp).toBe(heldXp + 780); expect((await get(cid)).data.nextSceneId).toBe('bsp-szene-gerettet');
    expect((await get('bsp-quest-drache')).data.goals[2].done).toBe(true); expect((await get('bsp-ort-glutkammer')).data.state).toBe('befreit von Ashvarra'); expect((await get('bsp-held-thora')).data.inventory.some((x: any) => x.itemId === 'bsp-item-hammer')).toBe(true);
    await updateEntity<'character'>('bsp-held-thora', (e) => { e.data.xp += 20; });
    await macheRueckgaengig(b.id);
    expect((await get('bsp-held-thora')).data.xp).toBe(heldXp + 20);
    for (const alt of vorher.filter((e) => e.id !== 'bsp-held-thora' && e.kind !== 'proposal')) expect((await get(alt.id)).data, alt.name).toEqual(alt.data);
  });
});

describe('switches and safety', () => {
  it('one rule off, all paused', async () => {
    const sieg = (await get(fertigId('sieg'))) as Automatik, los = async () => { emit('combat.ended', { combatId: 'k', rounds: 1, victory: true }, cid); await warte(); return (await briefe('Nach dem Sieg')).length; };
    await setzeAn(sieg, cid, false); expect(await los()).toBe(0); expect((await get(sieg.id)).data.enabled).toBe(true);
    await setzeAn(sieg, cid, true); await schalte(cid, (s) => ({ ...s, pause: true })); expect(await los()).toBe(0);
    await schalte(cid, (s) => ({ ...s, pause: false })); expect(await los()).toBe(1);
  });
  it('a rule never triggers itself, not even over a letter and another module', async () => {
    await regel('Kreis', { trigger: { event: 'tracker.reached', filter: {} }, actions: [{ type: 'tracker', params: { id: '$wesen', modus: 'plus', wert: 2 } }] });
    await setTracker('bsp-tracker-ritual', 8); await warte();
    const [b] = await briefe('Kreis'); await nimmAn(b.id); await warte();
    expect((await get('bsp-tracker-ritual')).data.value).toBe(10); expect(await briefe('Kreis')).toHaveLength(0);
    expect((await db.log.where('type').equals('automatik').toArray()).some((l) => l.payload.ergebnis === 'gestoppt' && l.payload.name === 'Kreis')).toBe(true);
  });
  it('a rule without questions still never changes anything lasting by itself, a rejected letter does nothing', async () => {
    await regel('Geld', { trigger: { event: 'rest.long' }, actions: [{ type: 'gold', params: { amount: 50 } }] });
    const gold = (await get(cid)).data.gold; emit('rest.long', { characterIds: [] }, cid); await warte();
    const [b] = await briefe('Geld'); await lehneAb(b.id); expect(await nimmAn(b.id)).toBe(0); expect((await get(cid)).data.gold).toBe(gold);
  });
  it('conditions decide', async () => {
    await regel('Nur bei Nebel', { trigger: { event: 'rest.short' }, conditions: [{ left: 'welt.wetter', op: '=', right: 'nebel' }, { left: 'fraktion.ruf:bsp-fraktion-kult', op: '<', right: 0 }, { left: 'besitz:bsp-item-krone', op: '=', right: false }], actions: [{ type: 'meldung', params: { text: 'Nebel in {ort}' } }] });
    emit('rest.short', { characterIds: [] }, cid); await warte(); const n = useZettel.getState().zettel.length;
    await updateEntity<'campaign'>(cid, { data: { weather: { kind: 'klar', temperature: 10 } } }); emit('rest.short', { characterIds: [] }, cid); await warte();
    expect([n, useZettel.getState().zettel.length]).toEqual([1, 1]);
  });
  it('the trial run of every trigger works and changes nothing', async () => {
    const heard: string[] = [], off = on('*', (_p, m) => heard.push(m.type)), vorher = JSON.stringify(await db.entities.toArray());
    for (const t of AUSLOESER) { const p = await probelauf({ enabled: true, confirm: false, trigger: { event: t.id, filter: Object.fromEntries(t.filter.filter((x) => x.std !== undefined).map((x) => [x.id, x.std])) }, conditions: [], actions: [{ type: 'meldung', params: { text: '{name}' } }] }, cid); expect(p, t.id).toBeTruthy(); if (!t.bus.startsWith('map.')) expect(p!.ausloeser.ok, t.id).toBe(true); }
    const drache = await probelauf(fertigeRegeln()[0].data, cid); expect(drache!.zeilen.length).toBeGreaterThan(8);
    off(); expect(heard).toEqual([]); expect(JSON.stringify(await db.entities.toArray())).toBe(vorher);
  });
  it('homebrew: an own power runs dry, and an own damage type hits the group', async () => {
    const party = (await get(cid)).data.party as Id[], h = await get(party[0]);
    await updateEntity(h.id, (e: Entity<any>) => { e.data.resources = [...(e.data.resources ?? []), { id: 'eigen:mut', name: 'Mut', max: 1, used: 0, per: 'lang' }]; e.data.tempHp = 0; });
    setOwnDamage([{ id: 'Heimweh', name: 'Heimweh', color: '#7d6bd6' }]); setPowers([{ id: 'eigen:mut', name: 'Mut', max: 1, per: 'lang' }]);
    expect(satz({ trigger: { event: 'power.changed', filter: { powerId: 'eigen:mut', art: 'leer' } }, conditions: [], actions: [{ type: 'schaden', params: { expr: '3', type: 'Heimweh' } }] }, () => 'X')).toMatchObject({ wenn: '„Mut“ aufgebraucht ist', dann: 'der Gruppe 3 Heimwehschaden zufügen' });
    await regel('Mutlos', { trigger: { event: 'power.changed', filter: { powerId: 'eigen:mut', art: 'leer' } }, actions: [{ type: 'schaden', params: { expr: '3', type: 'Heimweh', wer: 'ausloeser' } }, { type: 'kraft', params: { powerId: 'eigen:mut', delta: 1, wer: 'ausloeser' } }] });
    const hp = (await get(h.id)).data.hp; let art: string | undefined; const off = on('creature.damaged', (p) => { art = p.type; });
    await change(h.id, (d) => { for (const r of d.resources) if (r.id === 'eigen:mut') r.used = 1; }); await warte();
    const [b] = await briefe('Mutlos'); expect(b).toBeTruthy(); await nimmAn(b.id); off();
    expect((await get(h.id)).data.hp).toBe(hp - 3); expect(art).toBe('Heimweh'); expect((await get(h.id)).data.resources.find((r: any) => r.id === 'eigen:mut').used).toBe(0);
    setOwnDamage(); setPowers();
  });
});
