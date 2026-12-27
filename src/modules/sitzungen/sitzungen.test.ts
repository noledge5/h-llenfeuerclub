import { beforeEach, describe, expect, it } from 'vitest';
import { on } from '@/core/bus';
import { createEntity, db } from '@/core/db';
import type { Entity, LogEntry } from '@/core/types';
import { fold, toIcs } from './ics';
import { breakTime, byOrder, carryOver, clock, createSession, daysUntil, endSession, needsOf, openXp, orderAt, played, type Session, startSession, whenText, xCard } from './logic';
import { sentence } from './sentences';
import { countNames, summarize } from './summary';

let at = 0;
const ev = (type: string, payload: any = {}, marked?: boolean): LogEntry => ({ at: ++at, campaignId: 'c', type, payload, marked });
beforeEach(async () => { await db.entities.clear(); await db.log.clear(); await db.kv.clear(); });

describe('sentences', () => {
  it('has readable German for the events', () => {
    const names = new Map([['h', 'Runa']]);
    expect(sentence(ev('creature.damaged', { name: 'Goblin', amount: 7, type: 'feuer', by: 'Runa' }))).toBe('Goblin erleidet 7 Schaden (Feuer) durch Runa.');
    expect(sentence(ev('creature.defeated', { name: 'Bodo', side: 'held' }))).toBe('Bodo geht zu Boden.');
    expect(sentence(ev('combat.ended', { rounds: 1, victory: true }))).toBe('Der Kampf endet nach 1 Runde mit einem Sieg.');
    expect(sentence(ev('quest.completed', { name: 'Die Mine', xp: 1200, gold: 40 }))).toBe('Die Quest „Die Mine“ ist geschafft. Belohnung: 1.200 EP und 40 GM.');
    expect(sentence(ev('gold.changed', { amount: -5, reason: 'Zimmer' }))).toBe('Die Gruppe gibt 5 GM aus (Zimmer).');
    expect(sentence(ev('dice.rolled', { expr: '1d20+3', total: 23, crit: 'treffer', characterId: 'h', label: 'Angriff', dice: [] }), names)).toBe('Runa: Angriff, 1W20+3 ergibt 23, eine natürliche 20!');
    expect(sentence(ev('item.gained', { name: 'Seil' }))).toBe('Die Gruppe erhält Seil.');
    expect(sentence(ev('session.ended', { number: 3, minutes: 190 }))).toBe('Sitzung 3 endet nach 3 Std. 10 Min.');
    expect(sentence(ev('note.logged', { text: 'Alwine lügt' }))).toBe('Alwine lügt');
    expect(sentence(ev('fx.play'))).toBeNull();
    expect(sentence({ type: 'neu.unbekannt', payload: {}, text: 'Text' })).toBe('Text');
  });
});

describe('summary', () => {
  const log = () => [
    ev('scene.started', { sceneId: 's1', name: 'Ankunft im Dorf' }), ev('party.moved', { name: 'Eichental' }), ev('note.logged', { text: 'Alwine lügt über den Schlüssel' }),
    ev('scene.completed', { sceneId: 's1', name: 'Ankunft im Dorf' }), ev('scene.started', { sceneId: 's2', name: 'Die Mine' }),
    ev('combat.started', { combatId: 'k' }), ev('creature.defeated', { name: 'Goblin 1', side: 'gegner', xp: 50, combatId: 'k' }), ev('creature.defeated', { name: 'Goblin 2', side: 'gegner', xp: 50, combatId: 'k' }), ev('creature.defeated', { name: 'Bodo', side: 'held', combatId: 'k' }), ev('combat.ended', { rounds: 4, victory: true }),
    ev('note.logged', { text: 'Entscheidung in „Die Mine“: Den Vorarbeiter verschonen. Folge: Er warnt die Gilde' }, true), ev('note.logged', { text: 'Folge aus „Die Mine“: Geheim' }, true),
    ev('quest.completed', { name: 'Licht in der Mine' }), ev('item.gained', { name: 'Seil' }), ev('gold.changed', { amount: 40 }),
  ];
  it('tells the evening in order, without secrets', () => {
    const t = summarize({ log: log(), heroes: ['Runa', 'Bodo'], style: 'erzaehlt' });
    expect(t).toContain('Runa und Bodo nahmen den Faden wieder auf. Alles begann mit „Ankunft im Dorf“. Die Gruppe erreichte Eichental.');
    expect(t).toContain('Es kam zum Kampf. Besiegt wurden 2 × Goblin, nach 4 Runden war alles vorbei. Bodo ging dabei zu Boden.');
    expect(t).toContain('Bei „Die Mine“ entschied sich die Gruppe: Den Vorarbeiter verschonen.');
    expect(t).toContain('Zur Beute gehört Seil. 40 GM wanderten in die Kasse.');
    expect(t).not.toMatch(/Gilde|Geheim|lügt/);
    expect(t.match(/Ankunft im Dorf/g)).toHaveLength(1);
  });
  it('makes bullet points and takes notes only on request', () => {
    const t = summarize({ log: log(), heroes: [], style: 'stichpunkte', notes: true });
    expect(t).toContain('### Kämpfe\n- Besiegt: 2 × Goblin, 4 Runden, zu Boden: Bodo'); expect(t).toContain('### Notizen\n- Alwine lügt'); expect(t).toContain('- Quest geschafft: Licht in der Mine');
  });
  it('says nothing about an empty evening', () => { expect(summarize({ log: [ev('session.started')], heroes: ['Runa'], style: 'erzaehlt' })).toBe(''); });
  it('counts names', () => { expect(countNames(['Wolf 1', 'Wolf 2', 'Orkboss'])).toEqual(['2 × Wolf', 'Orkboss']); });
});

describe('ics', () => {
  it('writes a valid event', () => {
    const t = toIcs({ uid: 'x', start: Date.UTC(2026, 10, 13, 18, 30), minutes: 180, title: 'Sitzung 4, Runde; Mine', location: 'Raum 12', now: 0 });
    expect(t).toContain('DTSTART:20261113T183000Z\r\nDTEND:20261113T213000Z'); expect(t).toContain('SUMMARY:Sitzung 4\\, Runde\\; Mine'); expect(t.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('folds by octets', () => { const f = fold(`DESCRIPTION:${'ä'.repeat(100)}`); for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75); expect(f.replace(/\r\n /g, '')).toHaveLength(112); });
});

describe('session', () => {
  it('measures without breaks', () => {
    expect(played({ startedAt: 1000, pausedAt: null, pausedMs: 0 }, 61000)).toBe(60000);
    expect(played({ startedAt: 0 + 1, pausedAt: 5001, pausedMs: 1000 }, 99999)).toBe(4000); expect(breakTime({ pausedAt: 5000, pausedMs: 1000 }, 7000)).toBe(3000); expect(clock(3_725_000)).toBe('1:02:05');
  });
  it('starts, ends and takes the end back', async () => {
    const s = await createSession('c', []); const heard: string[] = []; const off = on('*', (_, m) => heard.push(m.type));
    await startSession(s); const live = (await db.entities.get(s.id)) as Session; expect(live.data.status).toBe('laeuft');
    const undo = await endSession(live); expect(((await db.entities.get(s.id)) as Session).data).toMatchObject({ status: 'fertig', durationMin: 0 });
    await undo(); off(); expect(((await db.entities.get(s.id)) as Session).data.status).toBe('laeuft'); expect(heard).toEqual(['session.started', 'session.ended']);
  });
  it('collects what the scenes need', async () => {
    const e = (id: string, kind: string, data: any = {}, links: any[] = []) => ({ id, kind, data, links }) as unknown as Entity;
    const all = [e('n', 'npc'), e('m', 'map'), e('k', 'encounter', { mapId: 'm' }), e('h', 'handout'), e('q', 'quest')];
    const r = needsOf([e('s', 'scene', { npcIds: ['n', 'n'], encounterId: 'k' }, [{ to: 'h' }, { to: 'q' }])], new Map(all.map((x) => [x.id, x])));
    expect([...r]).toEqual([['npc', ['n']], ['encounter', ['k']], ['map', ['m']], ['handout', ['h']]]);
  });
  it('carries open things over', async () => {
    const s = await createSession('c', [], { date: Date.now() - 1000, sceneIds: ['a', 'b'], checklist: [{ id: '1', text: 'x', done: true }, { id: '2', text: 'y', done: false }], questions: [{ id: '3', text: 'Wer?', done: false }], participants: ['Mia'] });
    const n = carryOver(s, new Set(['a']), 2); expect(n.sceneIds).toEqual(['b']); expect(n.checklist!.map((c) => c.text)).toEqual(['y']); expect(n.questions).toHaveLength(1); expect(daysUntil(n.date!)).toBe(7); expect(n.participants).toEqual(['Mia']);
  });
  it('speaks about days', () => { const d = new Date(2026, 9, 24, 20).getTime(); expect(whenText(new Date(2026, 9, 26, 1).getTime(), d)).toBe('übermorgen'); expect(whenText(d, d)).toBe('heute'); });
  it('counts only experience nobody handed out', () => { const l = [ev('creature.defeated', { side: 'gegner', xp: 50, combatId: 'a' }), ev('creature.defeated', { side: 'gegner', xp: 25, combatId: 'b' }), ev('creature.defeated', { side: 'held', xp: 99 })]; expect(openXp(l, new Set(['a']))).toBe(25); });
  it('x card pauses the stage and the clock, and leads back', async () => {
    await db.kv.put({ key: 'stage', value: { mode: 'karte', mapId: 'm' } }); const s = await createSession('c', []); await startSession(s);
    const back = await xCard(s.id); expect((await db.kv.get('stage'))!.value.mode).toBe('pause'); expect(((await db.entities.get(s.id)) as Session).data.pausedAt).toBeTruthy();
    await back(); expect((await db.kv.get('stage'))!.value).toMatchObject({ mode: 'karte', mapId: 'm' }); expect(((await db.entities.get(s.id)) as Session).data.pausedAt).toBeNull();
  });
  it('orders todos with one write', () => {
    const t = (id: string, order: number, done = false) => ({ id, createdAt: 0, data: { order, done } }) as any; const l = [t('a', 1), t('b', 2), t('c', 3)];
    expect(orderAt(l, 2, 0)).toBeLessThan(1); expect(orderAt(l, 0, 1)).toBe(2.5); expect(orderAt(l, 0, 2)).toBeGreaterThan(3); expect([t('x', 0, true), ...l].sort(byOrder)[3].id).toBe('x');
  });
});
