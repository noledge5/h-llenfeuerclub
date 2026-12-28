import { CONDITIONS } from '@/core/rules';
import type { RuleProfile } from '@/core/types';

/** Short reminders for the table. Facts from SRD 5.1 / 5.2 (CC BY 4.0), own wording. */
export interface CheatRow { name: string; text: string; value?: string; color?: string }
export interface CheatSection { id: string; title: string; rows: CheatRow[] }

const ACTIONS_2024: CheatRow[] = [
  { name: 'Angriff', text: 'Mit Waffe oder waffenlos. Je Angriff darfst du eine Waffe ziehen oder wegstecken.' },
  { name: 'Spurt', text: 'Zusätzliche Bewegung in Höhe der Bewegungsrate.' },
  { name: 'Rückzug', text: 'Bis Zugende keine Gelegenheitsangriffe durch die eigene Bewegung.' },
  { name: 'Ausweichen', text: 'Angriffe gegen dich mit Nachteil, GES-Rettungswürfe mit Vorteil. Bis zum nächsten eigenen Zug.' },
  { name: 'Helfen', text: 'Vorteil für die nächste Probe eines Verbündeten oder den nächsten Angriff auf ein Ziel in 1,5 m.' },
  { name: 'Verstecken', text: 'Heimlichkeit gegen SG 15, außer Sicht und in Deckung. Das Ergebnis ist der SG, dich zu finden.', value: 'SG 15' },
  { name: 'Magie', text: 'Zauber wirken, magischen Gegenstand oder magisches Merkmal nutzen. Nur ein Zauberplatz pro Zug.' },
  { name: 'Bereithalten', text: 'Auslöser und Handlung festlegen, sie kostet dann die Reaktion. Zauber brauchen Konzentration.' },
  { name: 'Beeinflussen', text: 'CHA-Probe oder Mit Tieren umgehen. SG 15 oder INT-Wert des Gegenübers, das Höhere zählt.', value: 'SG 15+' },
  { name: 'Suchen', text: 'WEI-Probe: Wahrnehmung, Motiv erkennen, Heilkunde oder Überleben.' },
  { name: 'Studieren', text: 'INT-Probe: Arkane Kunde, Geschichte, Nachforschungen, Naturkunde oder Religion.' },
  { name: 'Gebrauchen', text: 'Einen nichtmagischen Gegenstand benutzen, der eine Aktion verlangt.' },
];
const ACTIONS_2014: CheatRow[] = [
  { name: 'Angriff', text: 'Ein Angriff im Nah- oder Fernkampf. Mit Extraangriff mehrere.' },
  { name: 'Zauber wirken', text: 'Mit Bonusaktionszauber im selben Zug nur noch ein Zaubertrick als Aktion.' },
  { name: 'Spurt', text: 'Zusätzliche Bewegung in Höhe der Bewegungsrate.' },
  { name: 'Rückzug', text: 'Bis Zugende keine Gelegenheitsangriffe durch die eigene Bewegung.' },
  { name: 'Ausweichen', text: 'Angriffe gegen dich mit Nachteil, GES-Rettungswürfe mit Vorteil. Bis zum nächsten eigenen Zug.' },
  { name: 'Helfen', text: 'Vorteil für die nächste Probe eines Verbündeten oder den nächsten Angriff auf ein Ziel in 1,5 m.' },
  { name: 'Verstecken', text: 'Heimlichkeit gegen die passive Wahrnehmung der Gegner.' },
  { name: 'Bereithalten', text: 'Auslöser und Handlung festlegen, sie kostet dann die Reaktion. Zauber brauchen Konzentration.' },
  { name: 'Suchen', text: 'Wahrnehmung oder Nachforschungen.' },
  { name: 'Gegenstand benutzen', text: 'Ein Gegenstand pro Zug ist frei, der zweite kostet die Aktion.' },
];
const COMBAT = (neu: boolean): CheatRow[] => [
  { name: 'Gelegenheitsangriff', text: 'Reaktion, wenn ein sichtbarer Gegner die eigene Reichweite verlässt.' },
  { name: 'Packen und Schubsen', text: neu ? 'Waffenloser Angriff: STR- oder GES-Rettungswurf gegen 8 + STR-Modifikator + Übungsbonus.' : 'Athletik gegen Athletik oder Akrobatik des Ziels. Ersetzt einen Angriff.' },
  { name: 'Zwei leichte Waffen', text: 'Ein Zusatzangriff, ohne Attributsmodifikator auf den Schaden.' },
  { name: 'Konzentration', text: `KON-Rettungswurf bei Schaden: SG 10 oder halber Schaden${neu ? ', höchstens 30' : ''}.`, value: 'SG 10+' },
  { name: 'Todesrettungswurf', text: 'Ab 10 Erfolg, 3 Erfolge stabil, 3 Fehlschläge tot. Eine 1 zählt doppelt, eine 20 bringt 1 TP.', value: '10+' },
  { name: 'Kritischer Treffer', text: 'Alle Schadenswürfel doppelt, Boni nur einmal.', value: '20' },
  { name: 'Aufstehen', text: 'Kostet die halbe Bewegungsrate.' },
  { name: 'Schwieriges Gelände', text: 'Jeder Meter zählt doppelt. Klettern und Schwimmen ohne eigene Rate ebenso.' },
  { name: 'Überrascht', text: neu ? 'Nachteil auf die Initiative.' : 'In der ersten Runde keine Bewegung, Aktion oder Reaktion.' },
];
export function cheatSheet(rules: RuleProfile = '2024'): CheatSection[] {
  const neu = rules !== '2014';
  return [
    { id: 'zustaende', title: 'Zustände', rows: CONDITIONS.map((c) => ({ name: c.name, text: c.short, color: c.color })) },
    { id: 'aktionen', title: 'Aktionen', rows: neu ? ACTIONS_2024 : ACTIONS_2014 },
    { id: 'kampf', title: 'Kampf', rows: COMBAT(neu) },
    { id: 'sg', title: 'SG und Schaden', rows: [
      { name: 'Sehr leicht', value: '5', text: 'Gelingt fast immer.' }, { name: 'Leicht', value: '10', text: 'Mit etwas Können kein Problem.' }, { name: 'Mittel', value: '15', text: 'Der übliche Wert.' }, { name: 'Schwer', value: '20', text: 'Braucht Talent oder Glück.' }, { name: 'Sehr schwer', value: '25', text: 'Nur für echte Könner.' }, { name: 'Fast unmöglich', value: '30', text: 'Der Stoff von Legenden.' },
      { name: 'Schaden, Stufe 1 bis 4', value: '1W10', text: 'Gefährlich 2W10, tödlich 4W10.' }, { name: 'Schaden, Stufe 5 bis 10', value: '2W10', text: 'Gefährlich 4W10, tödlich 10W10.' }, { name: 'Schaden, Stufe 11 bis 16', value: '4W10', text: 'Gefährlich 10W10, tödlich 18W10.' }, { name: 'Schaden, Stufe 17 bis 20', value: '10W10', text: 'Gefährlich 18W10, tödlich 24W10.' },
      { name: 'Sturz', value: '1W6', text: 'Je 3 m Fall, höchstens 20W6 Wucht. Danach liegend.' },
    ] },
    { id: 'deckung', title: 'Deckung und Licht', rows: [
      { name: 'Halbe Deckung', value: '+2', text: 'Auf RK und GES-Rettungswürfe. Niedrige Mauer, Möbel, andere Kreatur.' }, { name: 'Dreivierteldeckung', value: '+5', text: 'Auf RK und GES-Rettungswürfe. Schießscharte, dicker Baum.' }, { name: 'Volle Deckung', value: 'kein Ziel', text: 'Kann nicht direkt angegriffen oder verzaubert werden.' },
      { name: 'Dämmriges Licht', text: 'Leicht verhüllt: Nachteil auf Wahrnehmung mit den Augen.' }, { name: 'Dunkelheit', text: 'Stark verhüllt: wie blind gegenüber allem darin.' }, { name: 'Dunkelsicht', text: 'Dämmrig wird hell, dunkel wird dämmrig. Nur Grautöne.' },
      { name: 'Kerze', value: '1,5 m', text: 'Weitere 1,5 m dämmrig, 1 Stunde.' }, { name: 'Fackel', value: '6 m', text: 'Weitere 6 m dämmrig, 1 Stunde.' }, { name: 'Lampe', value: '4,5 m', text: 'Weitere 9 m dämmrig, 6 Stunden je Flasche Öl.' }, { name: 'Laterne', value: '9 m', text: 'Weitere 9 m dämmrig, 6 Stunden. Abgedeckt nur 1,5 m dämmrig.' },
    ] },
    { id: 'erschoepfung', title: 'Erschöpfung und Rast', rows: [
      ...(neu ? [{ name: 'Je Stufe', value: '−2', text: 'Auf alle W20-Würfe, dazu 1,5 m weniger Bewegungsrate.' }, { name: 'Stufe 6', value: 'Tod', text: 'Eine lange Rast nimmt eine Stufe.' }]
        : [{ name: 'Stufe 1', text: 'Nachteil auf Attributsproben.' }, { name: 'Stufe 2', text: 'Bewegungsrate halbiert.' }, { name: 'Stufe 3', text: 'Nachteil auf Angriffe und Rettungswürfe.' }, { name: 'Stufe 4', text: 'TP-Maximum halbiert.' }, { name: 'Stufe 5', text: 'Bewegungsrate 0.' }, { name: 'Stufe 6', value: 'Tod', text: 'Eine lange Rast mit Essen und Trinken nimmt eine Stufe.' }]),
      { name: 'Kurze Rast', value: '1 Std.', text: 'Trefferwürfel ausgeben: Wurf + KON-Modifikator.' }, { name: 'Lange Rast', value: '8 Std.', text: neu ? 'Alle TP, alle Trefferwürfel, alle Zauberplätze.' : 'Alle TP, die Hälfte der Trefferwürfel, alle Zauberplätze.' },
    ] },
    { id: 'reise', title: 'Reise', rows: [
      { name: 'Schnell', value: '45 km', text: '6 km je Stunde. Schlechter im Wahrnehmen.' }, { name: 'Normal', value: '36 km', text: '4,5 km je Stunde, 8 Stunden am Tag.' }, { name: 'Langsam', value: '27 km', text: '3 km je Stunde. Schleichen ist möglich.' }, { name: 'Gewaltmarsch', text: 'Jede Stunde über 8: KON-Rettungswurf SG 10 + 1 je Stunde, sonst eine Stufe Erschöpfung.', value: 'SG 11+' }, { name: 'Vorräte', text: 'Am Tag etwa 1 Ration und 4 Liter Wasser je Person, bei Hitze doppelt so viel Wasser.' },
    ] },
  ];
}
export function searchSheet(sections: CheatSection[], q: string): CheatSection[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return sections;
  return sections.map((s) => ({ ...s, rows: s.rows.filter((r) => { const t = `${r.name} ${r.text} ${r.value ?? ''} ${s.title}`.toLowerCase(); return words.every((w) => t.includes(w)); }) })).filter((s) => s.rows.length);
}
