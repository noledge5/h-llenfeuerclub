import { draftEntity } from '@/core/db';
import type { AutomationData, Entity } from '@/core/types';

/** Ready-made rules. Library entities, every campaign has its own switch for them. */
interface Fertig { id: string; name: string; summary: string; an: boolean; data: Omit<AutomationData, 'enabled'> }
const r = (id: string, name: string, summary: string, an: boolean, event: string, filter: Record<string, any>, conditions: AutomationData['conditions'], actions: AutomationData['actions'], confirm = false): Fertig => ({ id, name, summary, an, data: { confirm, trigger: { event, filter }, conditions, actions } });
const a = (type: string, params: Record<string, any> = {}, delay?: number) => ({ type, params, delay });

export const FERTIG: Fertig[] = [
  r('kette', 'Der Fall eines Mächtigen', 'Sammelt alles, was am Gefallenen hängt: Beute, Quests, Ruf, Szenen, Weltgeschichte und Orte', true, 'creature.defeated', { wichtig: true, side: 'gegner' }, [], [a('kette')], true),
  r('schwelle', 'Ein Maß ist voll', 'Meldet jede Schwelle eines Trackers und bietet einen Eintrag in der Weltgeschichte an', true, 'tracker.reached', {}, [], [a('meldung', { text: '{name}: {text}' }), a('klang', { sound: 'glocke' }), a('chronik', { name: '{name}: {text}', text: 'Am {datum} in {ort}.', tage: 0 })]),
  r('phase', 'Boss: Phase 2', 'Bei halber Lebenskraft sagt Dir ein Zettel die nächste Phase an, dazu bebt die Erde', true, 'creature.hp', { percent: 50, boss: true, side: 'gegner' }, [], [a('phase', { text: '{name} ist schwer getroffen. Phase 2 beginnt!' }), a('effekt', { effect: 'erdbeben', size: 6 }), a('klang', { sound: 'bruellen' })]),
  r('sieg', 'Nach dem Sieg', 'Nach einem gewonnenen Kampf: zehn Minuten vergehen, und das Journal bekommt eine Zeile', true, 'combat.ended', { ausgang: 'sieg' }, [], [a('zeit', { minuten: 10 }), a('notiz', { name: 'Sieg in {ort}', text: 'Am {datum} gegen {uhrzeit} Uhr hat die Gruppe einen Kampf gewonnen.', journal: true })]),
  r('gilde', 'Tote reden in der Gilde', 'Stirbt ein Mitglied einer Fraktion, sinkt dort der Ruf der Gruppe', true, 'npc.status', { status: 'tot' }, [], [a('ruf', { id: '$wesen', delta: -10 })]),
  r('quest-ruf', 'Guter Name nach einer Quest', 'Sind alle Ziele erreicht, steigt der Ruf bei der Fraktion der Quest. Lebendige Personen schlagen schon +5 vor', false, 'quest.completed', {}, [{ left: 'event.ziele', op: '=', right: true }], [a('ruf', { id: '$wesen', delta: 10 }), a('notiz', { name: '{name} ist geschafft', text: 'Die Gruppe hat Wort gehalten.', journal: true })]),
  r('tuer', 'Wer lauert hinter der Tür?', 'Geht eine Tür auf, werden verborgene Gegner dahinter zum Aufdecken vorgelegt', false, 'map.door', { art: 'auf' }, [], [a('figur.zeigen', { wo: 'nahe', radius: 6 })]),
  r('truhe', 'Truhe geöffnet', 'Eine geöffnete Truhe klirrt und würfelt ihren Schatz aus', false, 'map.object', { type: 'truhe' }, [], [a('klang', { sound: 'truhe' }), a('tabelle')]),
  r('falle', 'Falle ausgelöst', 'Eine ausgelöste Falle sagt sofort den Rettungswurf an', false, 'map.object', { type: 'falle' }, [], [a('klang', { sound: 'falle' }), a('rettungswurf', { ability: 'dex', dc: 13, wer: 'gruppe', folge: '2W6 Stichschaden, bei Erfolg die Hälfte' })]),
  r('vollmond', 'Vollmond um Mitternacht', 'Ein Heulen in der Nacht, und Du wirst an alles erinnert, was sich verwandelt', false, 'time.midnight', { mond: 'voll' }, [], [a('klang', { sound: 'bruellen' }), a('meldung', { text: 'Mitternacht in {ort}, und der Mond ist voll. Wer verwandelt sich heute?' })]),
  r('bossmusik', 'Bossmusik', 'Beginnt ein Bosskampf, spielt die Bossmusik. Nur nötig, wenn Musik & Klang nicht selbst wechselt', false, 'combat.started', { boss: true }, [], [a('musik', { id: 'boss' })]),
  r('zauber', 'Magie liegt in der Luft', 'Jeder gewirkte Zauber hinterlässt am Ziel einen Runenkreis', false, 'spell.cast', {}, [], [a('effekt', { effect: 'runenkreis', size: 3 }, 1)]),
];
export const fertigId = (id: string) => `automatik-${id}`;
export const fertigeRegeln = (): Entity<'automation'>[] => FERTIG.map((f) => draftEntity('automation', { id: fertigId(f.id), name: f.name, summary: f.summary, source: 'eigen', tags: ['Mitgeliefert'], data: { ...structuredClone(f.data), enabled: f.an } }));
