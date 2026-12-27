import type { Entity } from '@/core/types';
import { chance, mix, pick, rng } from '../personen/seed';

export type Tincture = 'gold' | 'silber' | 'rot' | 'blau' | 'gruen' | 'schwarz' | 'purpur' | 'kupfer';
export const TINCTURES: { value: Tincture; label: string; color: string; metal: boolean }[] = [
  { value: 'gold', label: 'Gold', color: '#dcae4a', metal: true }, { value: 'silber', label: 'Silber', color: '#d9d8de', metal: true }, { value: 'rot', label: 'Rot', color: '#a82f33', metal: false }, { value: 'blau', label: 'Blau', color: '#2f56a0', metal: false },
  { value: 'gruen', label: 'Grün', color: '#2f7a4c', metal: false }, { value: 'schwarz', label: 'Schwarz', color: '#26212e', metal: false }, { value: 'purpur', label: 'Purpur', color: '#6b3a94', metal: false }, { value: 'kupfer', label: 'Kupfer', color: '#b8642c', metal: false },
];
export const tincture = (t: string) => TINCTURES.find((x) => x.value === t) ?? TINCTURES[0];
export const DIVISIONS: { value: string; label: string }[] = [
  { value: 'einfarbig', label: 'Einfarbig' }, { value: 'gespalten', label: 'Gespalten' }, { value: 'geteilt', label: 'Geteilt' }, { value: 'schraeg', label: 'Schräg geteilt' }, { value: 'schraeglinks', label: 'Schräglinks geteilt' }, { value: 'geviert', label: 'Geviert' }, { value: 'sparren', label: 'Sparren' }, { value: 'andreas', label: 'Andreaskreuz' }, { value: 'kreuz', label: 'Kreuz' },
  { value: 'pfahl', label: 'Pfahl' }, { value: 'balken', label: 'Balken' }, { value: 'schraegbalken', label: 'Schrägbalken' }, { value: 'haupt', label: 'Schildhaupt' }, { value: 'bord', label: 'Schildrand' }, { value: 'streifen', label: 'Streifen' }, { value: 'schach', label: 'Schach' }, { value: 'rauten', label: 'Rauten' }, { value: 'spitze', label: 'Spitze' }, { value: 'wellen', label: 'Wellen' }, { value: 'zinnen', label: 'Zinnen' },
];
export const SHAPES: { value: string; label: string }[] = [{ value: 'halbrund', label: 'Halbrund' }, { value: 'dreieck', label: 'Dreieckschild' }, { value: 'tartsche', label: 'Tartsche' }, { value: 'rund', label: 'Rundschild' }, { value: 'spitzoval', label: 'Spitzoval' }];
/** Names of the charges, the icons are in charges.tsx. */
export const CHARGE_IDS = ['loewe', 'wolf', 'adler', 'greif', 'drache', 'hirsch', 'eber', 'baer', 'rabe', 'eule', 'schlange', 'fuchs', 'pferd', 'hydra', 'spinne', 'fisch', 'biene', 'turm', 'burg', 'schwerter', 'axt', 'hammer', 'amboss', 'anker', 'schluessel', 'krone', 'lilie', 'rose', 'eiche', 'baum', 'sonne', 'mond', 'stern', 'flamme', 'auge', 'waage', 'muenzen', 'buch', 'schaedel', 'kelch', 'aehre', 'maske', 'laterne', 'zahnrad', 'welle', 'berg'] as const;

export interface Arms { shape: string; division: string; a: Tincture; b: Tincture; charge: string; chargeColor: Tincture; count: 1 | 2 | 3; seed?: string }
/** What fits a kind of faction, so that a thieves' guild does not carry an ear of wheat by accident. */
const HINTS: [RegExp, string[]][] = [
  [/dieb|bande|unterwelt|schmugg|assass/i, ['maske', 'rabe', 'schluessel', 'fuchs', 'spinne', 'schlange', 'auge']], [/händler|handel|kauf|markt|bank/i, ['waage', 'muenzen', 'anker', 'schluessel', 'pferd', 'biene']], [/hafen|see|pirat|flotte|fischer/i, ['anker', 'fisch', 'welle', 'hydra']],
  [/tempel|orden|kirche|kult|glaube|priester/i, ['sonne', 'mond', 'flamme', 'kelch', 'auge', 'stern', 'schaedel']], [/zwerg|schmied|handwerk|berg|zunft/i, ['hammer', 'amboss', 'zahnrad', 'berg', 'axt']], [/magie|zauber|akademie|gelehrt|turm/i, ['buch', 'stern', 'eule', 'auge', 'mond', 'drache']],
  [/wald|druide|elf|jäger|natur/i, ['hirsch', 'eiche', 'baum', 'wolf', 'eule', 'baer']], [/wache|heer|ritter|garde|söldner|armee/i, ['schwerter', 'loewe', 'greif', 'turm', 'adler', 'eber']], [/adel|haus|hof|könig|reich|krone/i, ['loewe', 'adler', 'krone', 'greif', 'lilie', 'rose', 'burg', 'drache']], [/bauer|dorf|rat/i, ['aehre', 'biene', 'baum', 'laterne']],
];
/** Heraldry rule: metal on colour or colour on metal, never like on like. */
export const contrasts = (x: Tincture, y: Tincture) => tincture(x).metal !== tincture(y).metal;
export function seededArms(seed: string, hint = ''): Arms {
  const r = rng(`wappen:${seed}`);
  const metals: Tincture[] = ['gold', 'silber'], colors: Tincture[] = ['rot', 'blau', 'gruen', 'schwarz', 'purpur', 'kupfer', 'rot', 'blau'];
  const m = pick(metals, r), c = pick(colors, r), fit = HINTS.find(([re]) => re.test(hint))?.[1];
  const division = pick(['einfarbig', 'einfarbig', ...DIVISIONS.map((d) => d.value)], r);
  // the charge stands on both fields: over divided shields the ground below it is two-coloured, so it takes the colour that is missing
  const plain = ['einfarbig', 'bord', 'haupt'].includes(division), dark = chance(0.7, r);
  const c2 = pick(colors.filter((x) => x !== c), r);
  const a: Tincture = plain ? (dark ? c : m) : c, b: Tincture = plain ? (dark ? m : c) : c2;
  return { shape: pick(SHAPES, r).value, division, a, b, charge: pick(fit ?? [...CHARGE_IDS], r), chargeColor: plain ? (dark ? m : c) : m, count: chance(0.16, r) ? 3 : 1, seed };
}
export function armsOf(e: Pick<Entity<any>, 'id' | 'name' | 'data'>): Arms {
  const own: Partial<Arms> = e.data?.arms ?? {};
  return { ...seededArms(own.seed ?? e.id, `${e.data?.type ?? ''} ${e.name}`), ...own };
}
/** One colour that stands for the faction: light of the portraits, bars, chips. Bright enough for the dark ground. */
export function factionColor(e: Pick<Entity<any>, 'id' | 'name' | 'data'>): string {
  if (e.data?.color) return e.data.color;
  const a = armsOf(e), t = [a.a, a.b, a.chargeColor].map(tincture), c = t.find((x) => !x.metal && x.value !== 'schwarz') ?? t.find((x) => x.metal)!;
  return c.metal ? c.color : mix(c.color, '#ffffff', 0.22);
}
