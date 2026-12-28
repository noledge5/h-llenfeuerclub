import type { Entity } from '@/core/types';
import { daysAgo, make, yearsAgo } from './basis';
import { figureId } from './figuren';
import { MAP } from './karten';
import { KNOWLEDGE, VOICES } from './texte';

const K = KNOWLEDGE;
/** text of one line "- **Name:** text" out of a knowledge section */
const line = (section: string, name: string) => { const hit = K[section].split('\n').find((l) => l.replace(/^[-\d.]+ /, '').startsWith(`**${name}`)); return hit ? hit.replace(/^[-\d.]+ /, '').replace(/^\*\*[^*]+\*\*\s*/, '').trim() : ''; };
const pub = { visibility: 'players' as const };

export const places = () => [
  make('place', 'eul-ort-weidenfurt', { ...pub, name: 'Weidenfurt', tags: ['Stadt'], summary: 'Stadt mit der Abenteuerschule, einen halben Tagesmarsch südlich vom Nebelwald', body: 'Hier steht die [[Abenteuerschule Weidenfurt]].', data: { type: 'stadt', discovered: true } }),
  make('place', 'eul-ort-dorf', { ...pub, name: 'Eulenbach', tags: ['Dorf'], summary: 'Dorf mit einem Laternenturm mitten auf dem Platz', body: line('Orte', 'Eulenbach'), data: { type: 'dorf', population: 200, mapId: MAP.dorf, discovered: true } }),
  make('place', 'eul-ort-wald', { name: 'Nebelwald', tags: ['Wald'], summary: 'Wald zwischen Eulenbach und dem Moor', body: line('Orte', 'Nebelwald'), data: { type: 'wildnis', mapId: MAP.gegend } }),
  make('place', 'eul-ort-turm', { name: 'Heddas Wachturm', tags: ['Turm'], summary: 'Runder Turm auf dem Hügel am Waldrand', body: line('Orte', 'Heddas Wachturm'), data: { type: 'gebaeude', parentId: 'eul-ort-wald', mapId: MAP.halle } }),
  make('place', 'eul-ort-halle', { name: 'Halle des Wachturms', summary: 'Hier lagern die Goblins um die Eulenlaterne', data: { type: 'gebaeude', parentId: 'eul-ort-turm', mapId: MAP.halle } }),
  make('place', 'eul-ort-keller', { name: 'Keller des Wachturms', summary: 'Wurzeln brechen durch die Nordwand', data: { type: 'dungeon', parentId: 'eul-ort-turm', mapId: MAP.keller } }),
  make('place', 'eul-ort-stube', { name: 'Turmstube', summary: 'Heddas Werkstatt hinter der Eulentür', data: { type: 'gebaeude', parentId: 'eul-ort-turm', mapId: MAP.stube } }),
  make('place', 'eul-ort-damm', { name: 'Wurzeldamm und Goblinhöhle', tags: ['Kapitel 2'], summary: 'Nördlich vom Turm im Moor', body: line('Orte', 'Wurzeldamm und Goblinhöhle'), data: { type: 'geheim' } }),
];
export const factions = () => [
  make('faction', 'eul-fraktion-schule', { ...pub, name: 'Abenteuerschule Weidenfurt', tags: ['Schule'], summary: 'Jugendliche lernen hier Kämpfen, Zaubern, Spurenlesen, Heilen und Verhandeln', body: line('Die Abenteuerschule', 'Abenteuerschule Weidenfurt'), secret: K['Die Abenteuerschule'], data: { type: 'Schule', leaderId: 'eul-npc-kranich', seatId: 'eul-ort-weidenfurt', reputation: 60, influence: 30 } }),
  make('faction', 'eul-fraktion-goblins', { name: 'Snirks Goblins', tags: ['Goblins'], summary: 'Ein Dutzend Goblins, die meisten davon Kinder', secret: line('Was wirklich passiert ist', 'Vor 4 Tagen.'), data: { type: 'Sippe', leaderId: 'eul-npc-snirk', seatId: 'eul-ort-halle', goals: 'Die Kinder warm und sicher halten', reputation: 0, influence: 5 } }),
  make('faction', 'eul-fraktion-wurzelmutter', { name: 'Wurzelmutter', tags: ['Kapitel 2'], summary: 'Uralter, kranker Baum im Moor. Ihr Atem ist der Nebel', secret: line('Was wirklich passiert ist', 'Seitdem.'), data: { type: 'Bedrohung', reputation: -80, influence: 50 } }),
];

const OPEN = new Set(['kranich', 'bror', 'mirelle']);
const PEOPLE: [key: string, name: string, data: Record<string, any>, secret?: string][] = [
  ['kranich', 'Meisterin Odalie Kranich', { species: 'Mensch', job: 'Leiterin der Abenteuerschule', placeId: 'eul-ort-weidenfurt', factionId: 'eul-fraktion-schule', attitude: 60, personality: 'Streng, aber herzlich' }],
  ['bror', 'Bror Eisenfaust', { species: 'Zwerg', job: 'Schmied und Laternenwächter', placeId: 'eul-ort-dorf', attitude: 50, relations: [{ to: 'eul-npc-kranich', type: 'Alter Freund', value: 80, note: 'Früher zusammen auf Reisen' }] }],
  ['mirelle', 'Mirelle Tannhain', { species: 'Mensch', job: 'Bürgermeisterin', placeId: 'eul-ort-dorf', attitude: 40 }],
  ['pip', 'Pip', { species: 'Halbling', job: 'Kind aus Eulenbach', age: '9', placeId: 'eul-ort-dorf', attitude: 10 }, 'Pip hat die Diebe davonlaufen sehen und versteckt sich hinter der Bühne.'],
  ['snirk', 'Snirk', { species: 'Goblin', job: 'Anführer der Goblins', placeId: 'eul-ort-halle', factionId: 'eul-fraktion-goblins', attitude: -10, motivation: 'Er würde alles für die Kinder tun', fears: 'Dass die Kinder erfrieren' }, 'Er weiß nicht, dass die Laterne das Dorf schützt.'],
  ['grizzel', 'Grizzel & Mok', { species: 'Goblin', job: 'Torwachen', placeId: 'eul-ort-halle', factionId: 'eul-fraktion-goblins', attitude: -5 }, 'Der Rindenschuh gehört Grizzels Schwester.'],
  ['oma', 'Oma Wurzelzahn', { species: 'Goblin', job: 'Älteste der Goblins', placeId: 'eul-ort-halle', factionId: 'eul-fraktion-goblins', attitude: 10 }],
];
export const npcs = () => [
  ...PEOPLE.map(([key, name, data, secret], i) => { const v = VOICES[i], [, voice] = v.voice.split(' · '); return make('npc', `eul-npc-${key}`, { name, ...(OPEN.has(key) ? pub : {}), summary: v.voice.split(' · ')[0], body: v.quote, secret, data: { status: 'lebt', voice, quote: v.quote, figureId: figureId(key), ...data } as any }); }),
  make('npc', 'eul-npc-hedda', { name: 'Hedda Eulenfeder', summary: 'Magierin, baute vor hundert Jahren die Eulenlaterne', body: '„Geteiltes Licht wird nie weniger.“', secret: line('Was wirklich passiert ist', 'Vor 100 Jahren.'), data: { species: 'Mensch', job: 'Magierin, damals Lehrerin an der Abenteuerschule', status: 'tot', attitude: 0, figureId: figureId('hedda') } }),
];

export const lore = () => [
  make('lore', 'eul-wissen-wahrheit', { name: 'Was wirklich passiert ist', tags: ['Hintergrund'], summary: 'Die Vorgeschichte in sechs Schritten', body: K['Was wirklich passiert ist'], data: { type: 'sonstiges' } }),
  make('lore', 'eul-wissen-laterne', { name: 'Die Eulenlaterne und der Nebel', tags: ['Magie'], summary: 'Wie die Eulenflamme brennt, was sie kann und wie man sie teilt', body: K['Die Eulenlaterne'], data: { type: 'magie' }, links: [{ to: 'eul-ding-laterne', rel: 'Erklärt' }] }),
  make('lore', 'eul-wissen-nebel', { name: 'Nebel, Zweiglinge, Rankenhirte', tags: ['Nebel'], summary: 'Warum sich Zweiglinge nur im Nebel bewegen', body: K['Nebel, Zweiglinge, Rankenhirte'], data: { type: 'sonstiges' }, links: [{ to: 'eul-monster-zweigling', rel: 'Erklärt' }, { to: 'eul-monster-rankenhirte', rel: 'Erklärt' }] }),
  make('lore', 'eul-wissen-schule', { name: 'Die Abenteuerschule', tags: ['Schule'], summary: 'Treffpunkt der Gruppe und Quelle neuer Aufträge', body: K['Die Abenteuerschule'], data: { type: 'sonstiges' }, links: [{ to: 'eul-fraktion-schule', rel: 'Über' }] }),
  make('lore', 'eul-wissen-spruch', { ...pub, name: 'Das Herbstlied', tags: ['Lied'], summary: 'Die Kinder singen es jedes Jahr auf der Bühne', body: '„Ein Licht im Turm, ein Licht im Tal, wer’s teilt, hat’s doppelt, jedes Mal.“', data: { type: 'legende' } }),
];
export const events = () => [
  make('event', 'eul-ereignis-bau', { name: 'Hedda baut die Eulenlaterne', summary: 'Und einen Wachturm am Rand des Moors', data: { time: yearsAgo(100), type: 'geschichte', placeId: 'eul-ort-turm', done: true } }),
  make('event', 'eul-ereignis-damm', { name: 'Wurzeln stauen den Eulenbach', body: line('Was wirklich passiert ist', 'Vor 5 Tagen.'), data: { time: daysAgo(5), type: 'katastrophe', placeId: 'eul-ort-damm', done: true } }),
  make('event', 'eul-ereignis-einzug', { name: 'Die Goblins ziehen in Heddas Turm', body: line('Was wirklich passiert ist', 'Vor 4 Tagen.'), data: { time: daysAgo(4), type: 'geschichte', placeId: 'eul-ort-turm', done: true } }),
  make('event', 'eul-ereignis-fest', { ...pub, name: 'Herbstfest in Eulenbach', data: { time: daysAgo(0, 18), type: 'feiertag', placeId: 'eul-ort-dorf', done: false } }),
  make('event', 'eul-ereignis-diebstahl', { name: 'Die Laterne wird gestohlen', body: line('Was wirklich passiert ist', 'Heute bei Sonnenuntergang.'), data: { time: daysAgo(0, 17), type: 'geschichte', placeId: 'eul-ort-dorf', done: false } }),
];

const item = (id: string, name: string, summary: string, data: Record<string, any>, body?: string, secret?: string) => make('item', id, { name, summary, body, secret, data: { category: 'quest', ...data } as any });
export const items = () => [
  item('eul-ding-laterne', 'Eulenlaterne', 'Ihre Flamme brennt ohne Brennstoff', { rarity: 'selten', weight: 1, light: { bright: 6, dim: 6 } }, K['Die Eulenlaterne']),
  item('eul-ding-zwilling', 'Zwillingslaterne', 'Genau wie die Eulenlaterne, nur ohne Flamme', { rarity: 'selten', weight: 1 }, line('Die Eulenlaterne', 'Teilen:')),
  item('eul-ding-brosche', 'Eulenbrosche', '1× pro langer Rast Licht', { category: 'schmuck', slot: 'hals', rarity: 'gewoehnlich', charges: { max: 1, recharge: 'lange Rast' }, effect: 'Wirkt einmal pro langer Rast den Zaubertrick Licht.' }),
  item('eul-ding-spiegel', 'Silberspiegel', 'Aus Heddas Truhe', { category: 'ausruestung', price: 10 }),
  item('eul-ding-schuh', 'Rindenschuh', 'Kindergroß, riecht nach nasser Höhle', { weight: 0.1 }, undefined, 'Gehört Grizzels Schwester. Wer ihn zurückgibt, kommt am Tor ohne Wurf vorbei.'),
  item('eul-ding-samen', 'Schwarzer Samen', 'Groß wie eine Faust, kalt wie Eis, pulsiert wie ein Herz', { weight: 0.5 }, undefined, 'Führt zu Kapitel 2 und zur Wurzelmutter.'),
  item('eul-ding-tagebuch', 'Heddas Tagebuch', 'Aufgeschlagen auf dem Tisch der Turmstube', { weight: 1 }, 'Der Text steht im Handout.'),
  item('eul-ding-abzeichen', 'Schulabzeichen (Lehrling)', 'Zeichen der Abenteuerschule Weidenfurt', { category: 'ausruestung', weight: 0 }),
  item('eul-ding-feldpruefung', 'Erstes Abzeichen', 'Für die bestandene Feldprüfung', { category: 'ausruestung', weight: 0 }),
].map((e) => (e.id === 'eul-ding-abzeichen' ? { ...e, visibility: 'players' as const } : e)) as Entity<'item'>[];

const note = (id: string, name: string, tags: string[], summary: string) => make('note', id, { name, tags, summary, body: K[name], data: {} });
export const notes = () => [
  note('eul-notiz-personen', 'Personen', ['Spielleitung'], 'Alle auf einen Blick, mit Stimme und Satz'),
  note('eul-notiz-hinweise', 'Hinweise im Überblick', ['Spielleitung'], 'Welche Spur zu welcher Schlussfolgerung führt'),
  note('eul-notiz-zeit', 'Die Zeit drängt', ['Spielleitung'], 'Wie lange Brors Feuerring hält'),
  note('eul-notiz-regeln', 'Regeln 2024 · Kern', ['Regeln'], 'Die wichtigsten Regeln in acht Punkten'),
  note('eul-notiz-zustaende', 'Zustände', ['Regeln'], 'Die fünf Zustände, die hier vorkommen'),
  note('eul-notiz-fertigkeiten', 'Welche Fertigkeit? · Schwierigkeitsgrade', ['Regeln'], 'Wo welche Fertigkeit gebraucht wird'),
];
