import type { Entity, SceneData } from '@/core/types';
import { DAWN, make, NOW } from './basis';
import { MAP } from './karten';
import { KNOWLEDGE, parts, SCENES, section } from './texte';

export const ADVENTURE = 'eul-abenteuer';
export const adventures = () => [
  make('adventure', ADVENTURE, { name: 'Kapitel 1: Die Laterne von Eulenbach', tags: ['Einstieg', 'Schule'], summary: 'Eine gestohlene Laterne, ein Nebel, der Wärme frisst, und ein Dieb mit gutem Grund', body: 'Ein Abenteuer für **fünf Heldinnen der Stufe 1**, drei Sitzungen von je einer Stunde.', secret: KNOWLEDGE['Die Zeit drängt'], data: { level: 'abenteuer', parentId: null, order: 1, startId: 'eul-szene-0', status: 'bereit', levelRange: '1' }, links: [{ to: 'eul-ort-dorf', rel: 'Schauplatz' }] }),
];

let way = 0;
const go = (...to: [string, string, string?][]): SceneData['next'] => to.map(([id, label, condition]) => ({ id: `eul-weg-${++way}`, to: `eul-szene-${id}`, label, condition }));
/** Scene ids carry the number of the old helper, so that its save finds them. The cellar was a part of scene 4. */
interface Setup { x: number; y: number; type: SceneData['type']; next: [string, string, string?][]; map?: string; fight?: string; place: string; people?: string[]; handouts?: string[]; summary: string; more?: Partial<SceneData> }
const SETUP: Setup[] = [
  { x: 0, y: 216, type: 'szene', next: [['1', 'Auf nach Eulenbach']], place: 'eul-ort-weidenfurt', people: ['kranich'], summary: 'Die Heldinnen stellen sich vor' },
  { x: 300, y: 216, type: 'begegnung', next: [['2', 'Der Kampf ist vorbei']], map: MAP.dorf, fight: 'eul-kampf-fest', place: 'eul-ort-dorf', people: ['bror'], summary: 'Der Haken im Turm ist leer, und Nebel quillt auf den Platz' },
  { x: 600, y: 216, type: 'szene', next: [['3', 'Im Morgengrauen in den Wald']], map: MAP.dorf, place: 'eul-ort-dorf', people: ['mirelle', 'bror', 'pip'], summary: 'Wer stiehlt eine Laterne? Drei Hinweise reichen' },
  { x: 900, y: 216, type: 'szene', next: [['4', 'Zum Turm auf dem Hügel']], map: MAP.gegend, place: 'eul-ort-wald', summary: 'Drei Stationen in beliebiger Reihenfolge' },
  { x: 1200, y: 216, type: 'entscheidung', next: [['5', 'A · Durch das Tor'], ['6', 'B · Über die Efeumauer', 'Athletik gelingt'], ['keller', 'C · Durch die Abflussrinne', 'Rinne im Bachbett entdeckt']], map: MAP.halle, fight: 'eul-kampf-tor', place: 'eul-ort-turm', people: ['grizzel'], summary: 'Drei Zugänge, die Gruppe plant' },
  { x: 1960, y: 0, type: 'dialog', next: [['6', 'Hinauf zur Eulentür'], ['7', 'Die Laterne von der Kette nehmen']], map: MAP.halle, fight: 'eul-kampf-halle', place: 'eul-ort-halle', people: ['snirk', 'oma', 'grizzel'], summary: 'Der Dieb hat Angst, keinen Hass' },
  { x: 2360, y: 300, type: 'entscheidung', next: [['5', 'Hinunter in die Halle'], ['7', 'Das Licht teilen', 'Zwillingslaterne und Spruch gefunden']], map: MAP.stube, place: 'eul-ort-stube', people: ['hedda'], handouts: ['eul-handout-raetsel', 'eul-handout-tagebuch'], summary: 'Eine Tür mit Eulengesicht stellt eine Frage' },
  { x: 2760, y: 120, type: 'begegnung', next: [['8', 'Nach Hause mit dem Licht']], map: MAP.halle, fight: 'eul-kampf-finale', place: 'eul-ort-halle', people: ['snirk', 'oma'], summary: 'Jemand nimmt die Laterne von der Kette, und das Tor splittert', more: { consequence: 'Zwischen den Ranken liegt ein schwarzer Samen.' } },
  { x: 3080, y: 216, type: 'ende', next: [], map: MAP.dorf, place: 'eul-ort-dorf', people: ['mirelle', 'bror', 'kranich'], summary: 'Die Laterne hängt wieder am Haken' },
];
export const HANDOUT: Record<string, string> = { 'Das Rätsel der Eulentür': 'eul-handout-raetsel', 'Heddas Tagebuch': 'eul-handout-tagebuch' };

const SPOT = /\*\*Spotlight:\*\*[^\n]*/;
/** "clue" ids of the helper become ids of the checklist. */
export const scenes = (): Entity<'scene'>[] => {
  way = 0;
  const out = SCENES.map((s, i) => {
    const p = parts(s.md), u = SETUP[i]; let body = p.body;
    if (i === 4) { let rest: string; [, rest] = section(p.body, '## C · Die Abflussrinne'); body = `${rest}\n\n## C · Die Abflussrinne in den Keller\n\nWeiter in der Szene [[Der Keller]].\n\n${SPOT.exec(p.body)?.[0] ?? ''}`.trim(); }
    return make('scene', `eul-szene-${i}`, {
      name: s.name, tags: [`Sitzung ${s.session}`], summary: u.summary, body, secret: p.cliffhanger,
      data: { type: u.type, adventureId: ADVENTURE, x: u.x, y: u.y, next: go(...u.next), readAloud: p.readAloud, minutes: s.minutes, placeId: u.place, mapId: u.map ?? null, encounterId: u.fight ?? null, music: `eul-klang-${i}`, npcIds: (u.people ?? []).map((k) => `eul-npc-${k}`), handoutIds: u.handouts ?? [], checklist: (s.clues ?? []).map((c) => ({ ...c, done: false })), ...(s.clueTitle ? { checklistName: s.clueTitle } : {}), done: false, ...u.more },
    });
  });
  const cellar = section(parts(SCENES[4].md).body, '## C · Die Abflussrinne')[0].replace(SPOT, '').trim();
  const keller = make('scene', 'eul-szene-keller', { name: 'Der Keller', tags: ['Sitzung 2'], summary: 'Kriechen, leise sein und eine alte Truhe', body: cellar, data: { type: 'begegnung', adventureId: ADVENTURE, x: 1580, y: 520, next: go(['5', 'Durch die Falltür in die Halle']), placeId: 'eul-ort-keller', mapId: MAP.keller, encounterId: 'eul-kampf-keller', music: 'eul-klang-4', npcIds: [], handoutIds: [], checklist: [], done: false } });
  out.splice(5, 0, keller as (typeof out)[number]);
  return out as Entity<'scene'>[];
};
export const handouts = () => SCENES.flatMap((s, i) => parts(s.md).handouts.map((h) => make('handout', HANDOUT[h.title], { name: h.title, tags: ['Turmstube'], summary: h.title.includes('Rätsel') ? 'Eine dünne, alte Stimme fragt' : 'Heddas letzter Eintrag', data: h.title.includes('Rätsel') ? { style: 'pergament', text: h.text } : { style: 'tagebuch', font: 'hand', text: h.text }, links: [{ to: `eul-szene-${i}`, rel: 'Szene' }] })));

export const quests = () => [
  make('quest', 'eul-quest-laterne', { name: 'Holt die Laterne zurück', visibility: 'players', tags: ['Hauptquest'], summary: 'Ohne die Eulenlaterne kommt der Nebel jede Nacht weiter', body: '[[Mirelle Tannhain]] bittet euch, die Laterne zurückzuholen. [[Bror Eisenfaust]] hält den Nebel so lange mit einem Feuerring auf. „Das Holz reicht für heute Nacht und morgen Nacht.“', secret: 'Die beste Lösung ist, das Licht zu teilen. Dann haben Dorf und Goblins eine Laterne.', data: { type: 'haupt', status: 'offen', giverId: 'eul-npc-mirelle', placeId: 'eul-ort-dorf', deadline: DAWN + 1440, goals: [{ id: 'spuren', text: 'Herausfinden, wer die Laterne hat', done: false }, { id: 'turm', text: 'Den Dieben folgen', done: false }, { id: 'zurueck', text: 'Die Laterne nach Eulenbach bringen', done: false }, { id: 'goblins', text: 'Den Goblins helfen', done: false, optional: true, hidden: true }], reward: { gold: 50, itemIds: ['eul-ding-feldpruefung'], text: 'Mirelle schreibt Meisterin Kranich einen Brief über eure Hilfe' }, consequence: 'Fällt der Feuerring, kommt der Nebel ins Dorf.' } }),
];
export const LANTERN = 'eul-tracker-laterne';
export const trackers = () => [
  make('tracker', LANTERN, { name: 'Die Eulenlaterne flackert', summary: 'Einmal je Runde, wenn ein Gegner neben ihr steht', secret: 'Brennt die Zwillingslaterne, sind es 4 Flackern: Stell das Höchste auf 4. Wieder anzünden: Aktion, Spruch und Fackel, Charisma SG 12. Danach zurück auf 0.', data: { value: 0, max: 3, style: 'punkte', color: '#ffc46b', category: 'Finale', thresholds: [{ at: 3, text: 'Die Laterne erlischt: Nebel in der Halle, Zweiglinge überall aktiv, Heldinnen mit Nachteil auf Angriffe' }] }, links: [{ to: 'eul-szene-7', rel: 'Gehört zu' }] }),
  make('tracker', 'eul-tracker-feuerring', { name: 'Brors Feuerring', summary: 'Das Holz reicht für zwei Nächte', data: { value: 0, max: 2, unit: 'Nächte', style: 'countdown', takt: 'spielzeit', schritt: 1440, dueTime: DAWN + 1440, color: '#ff8a3c', category: 'Dorf', thresholds: [{ at: 1, text: 'Die erste Nacht ist überstanden, das halbe Holz ist weg' }, { at: 2, text: 'Das Holz ist verbraucht. Der Nebel kommt ins Dorf' }] }, links: [{ to: 'eul-quest-laterne', rel: 'Gehört zu' }] }),
];
export const automations = () => [
  make('automation', 'eul-automatik-laterne', { name: 'Steht ein Gegner direkt neben der Laterne?', summary: 'Fragt im Finale am Ende jeder Runde nach und zählt das Flackern', data: { enabled: true, confirm: true, trigger: { event: 'combat.round', filter: { round: 1, jede: true, encounterId: 'eul-kampf-finale' } }, conditions: [{ left: 'event.round', op: '>', right: 1 }], actions: [{ type: 'tracker', params: { id: LANTERN, modus: 'plus', wert: 1 } }] } }),
];

const NEXT: Record<number, string[]> = { 1: ['0', '1', '2'], 2: ['3', '4', 'keller'], 3: ['5', '6', '7', '8'] };
export const sessions = () => [1, 2, 3].map((n) => make('session', `eul-sitzung-${n}`, { name: `Sitzung ${n}: ${['', 'Das Herbstfest', 'In den Nebelwald', 'Licht teilen'][n]}`, visibility: 'players', summary: '', data: { number: n, date: null, durationMin: 60, status: 'geplant', sceneIds: NEXT[n].map((k) => `eul-szene-${k}`), participants: [], checklist: [], recap: '' } }));
const PREP = ['Hintergrund einmal ganz lesen', 'Heldinnen-Bögen für 5 Spielerinnen bereitlegen', 'Würfel: pro Spielerin W20, W6, W8 (oder Apps)', 'Karte Dorfplatz auf Beamer, Fernseher oder Papier', 'Marker für Heldinnen und 6 Zweiglinge', 'Herbstlied-Zeile und Inschrift laut üben', 'Stopp-Karte und Tischregeln vorbereiten', 'Für Sitzung 3: Handouts Rätsel und Tagebuch'];
export const todos = () => PREP.map((name, i) => make('todo', `eul-aufgabe-${i}`, { name, data: { done: false, due: null, order: i } as any }));

const SOUND: [name: string, music: string, layers: [string, number][]][] = [
  ['Aufbruch', 'dorf', [['wind', 0.25]]], ['Herbstfest', 'dorf', [['feuer', 0.5]]], ['Spuren im Nebel', 'geheimnis', [['wind', 0.4], ['feuer', 0.35]]], ['Stiller Wald', 'unheimlich', [['hoehle', 0.3], ['wind', 0.35]]],
  ['Der alte Wachturm', 'geheimnis', [['magisch', 0.25], ['wind', 0.45]]], ['Goblinlager', 'geheimnis', [['feuer', 0.4], ['hoehle', 0.2]]], ['Heddas Turmstube', 'staunen', [['wind', 0.2], ['magisch', 0.35]]], ['Der Nebel kommt', 'unheimlich', [['gewitter', 0.4], ['magisch', 0.3]]], ['Heimkehr', 'dorf', [['feuer', 0.4]]],
];
export const sounds = () => SOUND.map(([name, music, layers], i) => make('sound', `eul-klang-${i}`, { name, tags: ['Eulenbach'], data: { type: 'stimmung', music, musicLevel: 1, layers: layers.map(([id, volume]) => ({ id, volume })), placeIds: [], sceneIds: i === 4 ? ['eul-szene-4', 'eul-szene-keller'] : [`eul-szene-${i}`] } as any }));
export { NOW };
