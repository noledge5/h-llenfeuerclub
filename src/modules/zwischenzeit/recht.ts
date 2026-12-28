import type { Entity, Id } from '@/core/types';

/** Law and its paper. Fines, days in prison and rewards are house values. */
export interface Crime { id: string; name: string; fine: number; days: number; reward: number; line: string }
export const CRIMES: Crime[] = [
  { id: 'beleidigung', name: 'Beleidigung der Obrigkeit', fine: 15, days: 3, reward: 10, line: 'nannte den Bürgermeister eine Rübe' }, { id: 'schlaegerei', name: 'Schlägerei', fine: 25, days: 5, reward: 20, line: 'mit Stühlen, einem Schinken und Anlauf' },
  { id: 'sachbeschaedigung', name: 'Sachbeschädigung', fine: 30, days: 6, reward: 25, line: 'es war das gute Fenster' }, { id: 'diebstahl', name: 'Diebstahl', fine: 60, days: 14, reward: 50, line: 'lange Finger, kurze Beine' }, { id: 'betrug', name: 'Betrug', fine: 90, days: 20, reward: 75, line: 'verkaufte das Rathaus zweimal' },
  { id: 'schmuggel', name: 'Schmuggel', fine: 120, days: 25, reward: 100, line: 'im Käse, im Brot, in der Großmutter' }, { id: 'einbruch', name: 'Einbruch', fine: 150, days: 30, reward: 120, line: 'kam durch das Fenster und ging durch die Vorräte' }, { id: 'hexerei', name: 'Unerlaubte Hexerei', fine: 200, days: 40, reward: 180, line: 'das Huhn spricht noch immer' },
  { id: 'raub', name: 'Raub', fine: 350, days: 90, reward: 300, line: 'höflich, aber bewaffnet' }, { id: 'ausbruch', name: 'Ausbruch aus dem Kerker', fine: 250, days: 60, reward: 200, line: 'mit einem Löffel und sehr viel Zeit' }, { id: 'brandstiftung', name: 'Brandstiftung', fine: 600, days: 180, reward: 450, line: 'behauptet, es sei ein Drache gewesen' },
  { id: 'mord', name: 'Mord', fine: 3000, days: 1500, reward: 1200, line: 'gilt als gefährlich, nicht ansprechen' }, { id: 'hochverrat', name: 'Hochverrat', fine: 8000, days: 3000, reward: 4000, line: 'die Krone vergisst nicht' },
];
export const crime = (id?: string) => CRIMES.find((c) => c.id === id) ?? CRIMES[3];

export interface WarrantData { crime: string; /** somebody from the group, or prey for it */ side: 'gruppe' | 'fremd'; whoId?: Id | null; fine: number; days: number; reward: number; alive?: boolean; state: 'offen' | 'angenommen' | 'bezahlt' | 'verbuesst' | 'freigesprochen' | 'begnadigt' | 'gefasst' | 'vergessen'; placeId?: Id | null; line?: string; text?: string; day: number; hunter?: Hunter | null; tried?: boolean; [k: string]: any }
declare module '@/core/types' { interface DataMap { warrant: WarrantData } }
export type Warrant = Entity<'warrant'>;
export const freshWarrant = (id: string): WarrantData => { const c = crime(id); return { crime: c.id, side: 'fremd', fine: c.fine, days: c.days, reward: c.reward, alive: c.reward < 1000, state: 'offen', line: c.line, day: 0 }; };
export const warrantOf = (e?: { data: Partial<WarrantData> } | null): WarrantData => ({ ...freshWarrant(e?.data.crime ?? 'diebstahl'), ...(e?.data ?? {}) }) as WarrantData;
export const isOpen = (d: Pick<WarrantData, 'state'>) => d.state === 'offen' || d.state === 'angenommen';
export const STATES: Record<WarrantData['state'], string> = { offen: 'Gesucht', angenommen: 'Auf der Jagd', bezahlt: 'Bezahlt', verbuesst: 'Verbüßt', freigesprochen: 'Freigesprochen', begnadigt: 'Begnadigt', gefasst: 'Gefasst', vergessen: 'Verjährt' };

/** Before the judge: a check against 10, more for grave charges. */
export const courtDc = (d: Pick<WarrantData, 'reward'>) => (d.reward >= 1000 ? 22 : d.reward >= 300 ? 18 : d.reward >= 100 ? 15 : 12);
export interface Verdict { kind: 'frei' | 'milde' | 'schuldig' | 'hart'; text: string; factor: number }
export function judge(total: number, dc: number): Verdict {
  if (total >= dc + 5) return { kind: 'frei', factor: 0, text: 'Freispruch. Das Publikum klatscht, der Büttel nicht.' }; if (total >= dc) return { kind: 'milde', factor: 0.5, text: 'Milde Richter gibt es also doch. Strafe und Haft halbieren sich.' };
  if (total >= dc - 7) return { kind: 'schuldig', factor: 1, text: 'Schuldig. Die Strafe bleibt, wie sie ist.' }; return { kind: 'hart', factor: 1.5, text: 'Der Witz über die Perücke war ein Fehler. Anderthalbfache Strafe.' };
}
export const breakDc = (d: Pick<WarrantData, 'reward'>) => Math.min(22, courtDc(d) + 2);

export interface Hunter { name: string; text: string; bribe: number; foes: { monsterId: Id; count: number }[] }
const M = (id: string, count = 1) => ({ monsterId: `srd-monster-${id}`, count });
export const HUNTERS: { from: number; name: string; text: string; foes: Hunter['foes'] }[] = [
  { from: 0, name: 'Zwei Halbstarke mit einem Netz', text: 'Sie haben das Plakat gelesen, aber nicht bis zum Ende.', foes: [M('bandit', 2)] }, { from: 20, name: 'Der alte Brenz und sein Hund', text: 'Der Hund macht die Arbeit, Brenz macht die Bemerkungen.', foes: [M('scout'), M('mastiff', 2)] },
  { from: 60, name: 'Die Schwestern Klemm', text: 'Eine redet, eine zielt, eine zählt schon das Geld.', foes: [M('scout'), M('thug', 2)] }, { from: 150, name: 'Hauptmann Galgenvogel', text: 'Hat noch nie jemanden verloren. Nur einmal einen Zeh.', foes: [M('bandit-captain'), M('thug', 2)] },
  { from: 350, name: 'Die Dame in Grau', text: 'Sie war schon im Zimmer, als ihr hereinkamt.', foes: [M('veteran'), M('spy', 2)] }, { from: 900, name: 'Der Stille', text: 'Niemand kennt ihn. Das ist die ganze Beschreibung.', foes: [M('assassin')] },
];
export const hunterFor = (reward: number): Hunter => { const h = [...HUNTERS].reverse().find((x) => reward >= x.from)!; return { name: h.name, text: h.text, foes: h.foes, bribe: Math.max(5, Math.round((reward * 1.2) / 5) * 5) }; };
/** The higher the price on a head, the sooner somebody comes. */
export const hunterChance = (reward: number, days: number) => 1 - (1 - Math.min(0.2, 0.015 + reward / 6000)) ** days;
