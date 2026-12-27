import { DEFAULT_CALENDAR } from '@/core/clock';
import { draftEntity } from '@/core/db';
import type { CalendarData, Entity } from '@/core/types';

const EARTH: CalendarData = {
  months: ([['Januar', 31, 'winter'], ['Februar', 28, 'winter'], ['März', 31, 'fruehling'], ['April', 30, 'fruehling'], ['Mai', 31, 'fruehling'], ['Juni', 30, 'sommer'], ['Juli', 31, 'sommer'], ['August', 31, 'sommer'], ['September', 30, 'herbst'], ['Oktober', 31, 'herbst'], ['November', 30, 'herbst'], ['Dezember', 31, 'winter']] as const).map(([name, days, season]) => ({ name, days, season })),
  weekdays: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  moons: [{ name: 'Mond', cycle: 29.5, shift: 0, color: '#f1ecda' }],
  holidays: [{ name: 'Neujahr', month: 0, day: 1 }, { name: 'Walpurgisnacht', month: 3, day: 30, text: 'Feuer auf den Hügeln.' }, { name: 'Sommersonnenwende', month: 5, day: 21 }, { name: 'Erntedank', month: 9, day: 4 }, { name: 'Nacht der Geister', month: 9, day: 31, text: 'Die Toten sind heute nah.' }, { name: 'Wintersonnenwende', month: 11, day: 21 }],
  yearName: 'n. Chr.', sun: { fruehling: [6, 19], sommer: [5, 21], herbst: [7, 18], winter: [8, 16] },
};
const MOONS: CalendarData = {
  months: ([['Wolfsmond', 'winter'], ['Sturmmond', 'winter'], ['Saatmond', 'fruehling'], ['Hasenmond', 'fruehling'], ['Milchmond', 'fruehling'], ['Rosenmond', 'sommer'], ['Heumond', 'sommer'], ['Kornmond', 'sommer'], ['Beerenmond', 'herbst'], ['Jägermond', 'herbst'], ['Nebelmond', 'herbst'], ['Frostmond', 'winter'], ['Dunkelmond', 'winter']] as const).map(([name, season]) => ({ name, days: 28, season })),
  weekdays: ['Sichel', 'Quell', 'Glut', 'Wind', 'Stein', 'Stern', 'Rast'],
  moons: [{ name: 'Große Schwester', cycle: 28, shift: 0, color: '#ece6ff' }, { name: 'Kleine Schwester', cycle: 11, shift: 3, color: '#ff9f7a' }],
  holidays: [{ name: 'Tag der leeren Schale', month: 0, day: 1, text: 'Neumond zum Jahresbeginn: Schulden werden erlassen.' }, { name: 'Rosennacht', month: 5, day: 15 }, { name: 'Große Jagd', month: 9, day: 15 }, { name: 'Die Stille', month: 12, day: 28, text: 'Niemand spricht bis Sonnenaufgang.' }],
  yearName: 'im Zeichen der Schwestern', sun: { fruehling: [6, 18], sommer: [5, 20], herbst: [7, 18], winter: [8, 16] },
};
export const PRESETS: { id: string; name: string; summary: string; data: CalendarData }[] = [
  { id: 'kalender-standard', name: 'Reichskalender', summary: '12 Monate zu 30 Tagen, ein Mond, 7 Wochentage', data: DEFAULT_CALENDAR },
  { id: 'kalender-irdisch', name: 'Irdisch', summary: 'Januar bis Dezember wie zu Hause, 365 Tage', data: EARTH },
  { id: 'kalender-mond13', name: 'Mondkalender', summary: '13 Monde zu 28 Tagen, zwei Mondschwestern', data: MOONS },
];
export const presetEntities = (): Entity<'calendar'>[] => PRESETS.map((p) => draftEntity('calendar', { id: p.id, name: p.name, summary: p.summary, data: p.data, campaignId: null, source: 'eigen', visibility: 'dm', tags: ['Vorlage'] }));
export const isPreset = (id?: string | null) => !!id && PRESETS.some((p) => p.id === id);
