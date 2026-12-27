/** Built-in effects and the resolver for the short names other modules use. Sizes are radii in cells, times in ms. */
import { DAMAGE_TYPES } from '@/core/rules';
import { draftEntity } from '@/core/db';
import type { DamageType, EffectData, Entity } from '@/core/types';
import type { Step } from './engine';
import { newStep } from './steps';

export const damageColor = (t?: string) => DAMAGE_TYPES.find((d) => d.id === t)?.color ?? '#f3eada';
const C = Object.fromEntries(DAMAGE_TYPES.map((d) => [d.id, d.color])) as Record<DamageType, string>;

export const CATEGORIES: { id: string; name: string; color: string }[] = [
  { id: 'feuer', name: 'Feuer', color: C.feuer }, { id: 'frost', name: 'Frost und Sturm', color: C.kaelte }, { id: 'heilig', name: 'Licht und Schutz', color: C.strahlend },
  { id: 'arkan', name: 'Arkane Magie', color: C.energie }, { id: 'schatten', name: 'Gift und Schatten', color: C.gift }, { id: 'waffen', name: 'Waffen', color: C.hieb }, { id: 'gelaende', name: 'Gelände', color: '#d2a26a' },
];
export interface Builtin { id: string; name: string; summary: string; data: EffectData & { radius: number; category: string } }
const s = (type: string, delay: number, duration: number, patch: Partial<Step> = {}) => newStep(type, { delay, duration, ...patch });
const fx = (id: string, name: string, category: string, radius: number, sound: string, summary: string, steps: Step[]): Builtin => ({ id, name, summary, data: { category, radius, sound, steps } });
const FIRE = '#ff6a1f', EMBER = '#ffe9a8', DEEP = '#ff4a12';

export const BUILTINS: Builtin[] = [
  fx('feuerball', 'Feuerball', 'feuer', 4, 'feuerball', 'Glühende Kugel, gewaltige Explosion, brennender Boden', [
    s('projektil', 0, 520, { path: 'bogen', size: 1.5, color: FIRE, color2: EMBER }),
    s('explosion', 520, 900, { size: 4, count: 150, color: FIRE, color2: EMBER, shake: 9 }), s('schockwelle', 530, 620, { size: 5, color: '#ffb066', color2: '#fff6e0' }),
    s('ausbruch', 540, 900, { form: 'funken', size: 4.6, count: 70, color: FIRE, color2: EMBER }), s('boden', 560, 3000, { form: 'brand', size: 3.4, color: DEEP }),
    s('flammen', 820, 1700, { size: 2.8, count: 46, color: DEEP, color2: '#ffc45c' }), s('funkeln', 900, 1800, { size: 3.4, count: 60, color: FIRE, color2: '#ffe2a0' }),
  ]),
  fx('feuerpfeil', 'Feuerpfeil', 'feuer', 1, 'feuerball', 'Schneller Funke, der am Ziel aufflammt', [
    s('projektil', 0, 340, { size: 1.05, color: FIRE, color2: EMBER }), s('explosion', 340, 420, { size: 0.95, count: 34, color: FIRE, color2: EMBER, shake: 2 }),
    s('ausbruch', 340, 600, { form: 'funken', size: 1.7, count: 30, color: FIRE, color2: EMBER }), s('flammen', 420, 700, { size: 0.45, count: 16, color: DEEP, color2: '#ffd77a' }),
  ]),
  fx('explosion', 'Explosion', 'feuer', 3, 'feuerball', 'Druckwelle mit Trümmern und dichtem Rauch', [
    s('leuchten', 0, 260, { size: 4, color: '#ffd9a0', color2: '#ffffff' }), s('explosion', 0, 700, { size: 2.5, count: 90, color: '#ff8a3c', color2: '#fff3cf', shake: 14 }),
    s('schockwelle', 0, 560, { size: 4.4, count: 2, color: '#d9c7b0', color2: '#ffffff' }), s('ausbruch', 20, 900, { form: 'steine', size: 3.6, count: 34, color: '#4b3f45', color2: '#9a8878' }),
    s('ausbruch', 160, 1200, { form: 'rauch', size: 2.4, count: 34, color: '#2b2530', color2: '#6d6470' }), s('boden', 40, 2800, { form: 'brand', size: 2.6, color: DEEP }),
  ]),
  fx('blitz', 'Blitz', 'frost', 1, 'blitz', 'Greller Bogen vom Zaubernden zum Ziel', [
    s('sog', 0, 200, { at: 'start', size: 0.8, count: 60, color: C.blitz }), s('blitz', 180, 560, { size: 1.1, count: 2, color: C.blitz, shake: 6 }),
    s('schockwelle', 200, 420, { size: 1.8, color: C.blitz }), s('boden', 220, 1700, { form: 'brand', size: 0.9, color: C.blitz }), s('funkeln', 500, 800, { size: 0.9, count: 20, color: C.blitz, color2: '#ffffff' }),
  ]),
  fx('kettenblitz', 'Kettenblitz', 'frost', 3, 'blitz', 'Springt von Ziel zu Ziel', [
    s('kette', 0, 1150, { size: 3, count: 5, color: C.blitz, shake: 6 }), s('leuchten', 60, 700, { size: 3.6, color: C.blitz }), s('funkeln', 400, 900, { size: 2.6, count: 40, color: C.blitz, color2: '#ffffff' }),
  ]),
  fx('eisstrahl', 'Eisstrahl', 'frost', 1.2, 'eis', 'Frostiger Strahl, Kristalle am Ziel', [
    s('strahl', 0, 900, { form: 'frost', size: 0.85, color: C.kaelte, color2: '#f2fbff' }), s('boden', 180, 2600, { form: 'frost', size: 1.5, color: C.kaelte, color2: '#f2fbff' }),
    s('kristalle', 320, 1700, { size: 1, count: 11, color: '#6cc4f5', color2: '#f2fbff' }),
  ]),
  fx('eissturm', 'Eissturm', 'frost', 4, 'eis', 'Hagel schlägt ein, der Boden gefriert', [
    s('wolke', 0, 1700, { size: 3.6, count: 40, color: '#8fb4c9', color2: '#dcecf5' }), s('hagel', 150, 1700, { form: 'eis', size: 3.8, count: 80, color: C.kaelte, color2: '#f2fbff', shake: 5 }),
    s('boden', 350, 2900, { form: 'frost', size: 4, color: C.kaelte, color2: '#f2fbff' }), s('kristalle', 1500, 1400, { size: 2.8, count: 18, color: '#6cc4f5', color2: '#f2fbff' }),
  ]),
  fx('donnerwelle', 'Donnerwelle', 'frost', 3, 'donner', 'Schallringe werfen alles zurück', [
    s('sog', 0, 260, { size: 1.6, count: 90, color: C.donner }), s('schockwelle', 240, 760, { size: 3.6, count: 4, color: C.donner, color2: '#f4efff', shake: 12 }),
    s('leuchten', 240, 420, { size: 2.4, color: C.donner }), s('ausbruch', 250, 800, { form: 'steine', size: 3, count: 24, color: '#4b3f52', color2: '#9d93ad' }), s('ausbruch', 280, 1000, { form: 'rauch', size: 3, count: 26, color: '#4c4458', color2: '#978da6' }),
  ]),
  fx('tornado', 'Tornado', 'frost', 2, 'donner', 'Trichter aus Staub und Trümmern', [
    s('tornado', 0, 3000, { size: 2, color: '#8f8a9e', color2: '#ece7f4', shake: 4 }), s('schockwelle', 100, 900, { size: 2.6, count: 2, color: '#8f8a9e', color2: '#d9d3e3' }), s('ausbruch', 2500, 900, { form: 'rauch', size: 2, count: 18, color: '#4c4858', color2: '#918b9e' }),
  ]),
  fx('heilung', 'Heilung', 'heilig', 1, 'heilung', 'Warmes Grün, aufsteigende Lebenskraft', [
    s('leuchten', 0, 1300, { size: 1.5, color: '#4fcf86', color2: '#eafff2' }), s('runen', 0, 1500, { size: 1, count: 4, color: '#4fcf86', color2: '#eafff2' }),
    s('symbole', 150, 1300, { form: 'plus', size: 0.9, count: 13, color: '#74d39a', color2: '#eafff2' }), s('funkeln', 100, 1300, { size: 1, count: 50, color: '#74d39a', color2: '#f5ffd9' }), s('schockwelle', 200, 700, { size: 1.6, color: '#74d39a', color2: '#eafff2' }),
  ]),
  fx('segen', 'Segen', 'heilig', 1.4, 'heilung', 'Goldene Federn und Sterne senken sich', [
    s('saeule', 0, 1700, { size: 1.1, color: C.strahlend }), s('symbole', 200, 1700, { form: 'feder', size: 1.3, count: 14, speed: 0.6, color: '#e5bd68', color2: '#fffbe9' }), s('symbole', 350, 1500, { form: 'stern', size: 1.3, count: 12, color: C.strahlend, color2: '#ffffff' }),
  ]),
  fx('schutzschild', 'Schutzschild', 'heilig', 1.1, 'magie', 'Wabenkuppel, die kurz aufleuchtet', [
    s('sog', 0, 260, { size: 1.6, count: 70, color: '#79b8ff' }), s('kuppel', 200, 2300, { size: 1.1, color: '#79b8ff', color2: '#eaf5ff' }), s('schockwelle', 220, 480, { size: 1.9, color: '#79b8ff', color2: '#ffffff' }),
  ]),
  fx('lichtstrahl', 'Lichtstrahl', 'heilig', 1.2, 'heilung', 'Säule aus Licht fällt vom Himmel', [
    s('leuchten', 0, 1700, { size: 2.2, color: C.strahlend }), s('saeule', 120, 1500, { size: 1.3, color: C.strahlend, color2: '#fffbe9', shake: 3 }), s('schockwelle', 280, 620, { size: 2.4, count: 2, color: C.strahlend }), s('ausbruch', 280, 700, { form: 'funken', size: 1.8, count: 34, color: '#e5bd68', color2: '#ffffff' }),
  ]),
  fx('strahlendes-leuchten', 'Strahlendes Leuchten', 'heilig', 3, 'heilung', 'Strahlenkranz blendet alles im Umkreis', [
    s('sog', 0, 320, { size: 1.8, count: 90, color: C.strahlend }), s('strahlen', 280, 1700, { size: 3, count: 18, color: C.strahlend, color2: '#ffffff' }), s('leuchten', 280, 900, { size: 3.4, color: C.strahlend }),
    s('schockwelle', 300, 800, { size: 3.6, color: C.strahlend }), s('funkeln', 500, 1500, { size: 2.6, count: 50, color: C.strahlend }),
  ]),
  fx('magisches-geschoss', 'Magisches Geschoss', 'arkan', 1, 'magie', 'Drei Sterne finden immer ihr Ziel', [
    s('leuchten', 0, 380, { at: 'start', size: 0.9, color: C.energie }), s('projektil', 60, 800, { form: 'stern', path: 'bogen', count: 3, size: 0.95, color: C.energie, color2: '#fbeeff' }),
    s('ausbruch', 600, 600, { form: 'sterne', size: 1.2, count: 18, color: C.energie, color2: '#ffffff' }), s('schockwelle', 690, 420, { size: 1.3, count: 3, color: C.energie, shake: 3 }), s('ausbruch', 860, 700, { form: 'funken', size: 1.5, count: 30, color: C.energie, color2: '#ffffff' }),
  ]),
  fx('arkaner-ausbruch', 'Arkaner Ausbruch', 'arkan', 3, 'magie', 'Violette Kraft bricht aus einem Siegel', [
    s('runen', 0, 1700, { size: 2.6, count: 7, speed: 3, color: C.energie, color2: '#fff3ff' }), s('sog', 200, 500, { size: 2.6, count: 130, color: C.energie }), s('explosion', 690, 700, { size: 2.6, count: 80, color: '#a14be0', color2: '#ffd9ff', shake: 8 }),
    s('schockwelle', 700, 640, { size: 3.6, count: 2, color: C.energie }), s('ausbruch', 720, 900, { form: 'sterne', size: 3, count: 30, color: C.energie, color2: '#ffffff' }),
  ]),
  fx('runenkreis', 'Runenkreis', 'arkan', 1.6, 'magie', 'Siegel zeichnet sich in den Boden', [
    s('runen', 0, 2600, { size: 1.6, count: 6, color: C.energie, color2: '#fff3ff' }), s('symbole', 500, 1700, { form: 'rune', size: 1.4, count: 12, color: C.energie, color2: '#fff3ff' }), s('leuchten', 900, 1300, { size: 1.5, color: C.energie }),
  ]),
  fx('teleport', 'Teleport', 'arkan', 1.1, 'teleport', 'Hier verschwinden, dort erscheinen', [
    s('sog', 0, 480, { at: 'start', size: 1.6, count: 120, color: '#7a9cff', color2: '#ffffff' }), s('ausbruch', 480, 600, { at: 'start', form: 'sterne', size: 1.3, count: 22, color: '#7a9cff', color2: '#ffffff' }),
    s('leuchten', 560, 560, { size: 1.9, color: '#7a9cff', color2: '#ffffff' }), s('schockwelle', 580, 560, { size: 2, count: 2, color: '#7a9cff' }), s('ausbruch', 580, 800, { form: 'sterne', size: 1.7, count: 34, color: '#7a9cff', color2: '#ffffff' }), s('runen', 520, 900, { size: 1, count: 3, speed: 4, color: '#7a9cff', color2: '#ffffff' }),
  ]),
  fx('portal', 'Portal', 'arkan', 1.5, 'teleport', 'Wirbelnder Riss in eine andere Ebene', [
    s('risse', 0, 2900, { size: 1.7, count: 6, color: '#7a5cff' }), s('portal', 150, 2900, { size: 1.5, color: '#7a5cff', color2: '#c9f2ff', shake: 4 }), s('schockwelle', 300, 700, { size: 2.4, color: '#7a5cff', color2: '#c9f2ff' }),
  ]),
  fx('beschwoerung', 'Beschwörung', 'arkan', 1.8, 'teleport', 'Siegel, Sog, etwas tritt hervor', [
    s('runen', 0, 2400, { size: 1.8, count: 5, speed: 1.6, color: '#e5a03c', color2: '#fff3cf' }), s('sog', 700, 700, { size: 2, count: 100, color: '#ff9d4a', color2: '#fff3cf' }), s('saeule', 1350, 900, { size: 0.9, color: '#ff9d4a', color2: '#fff3cf', shake: 6 }),
    s('ausbruch', 1400, 1100, { form: 'rauch', size: 1.9, count: 26, color: '#3b2a3a', color2: '#8d6a58' }), s('schockwelle', 1400, 600, { size: 2.8, color: '#ff9d4a' }),
  ]),
  fx('nekromantie', 'Nekromantie', 'schatten', 1.4, 'herzschlag', 'Seelen lösen sich aus dem Boden', [
    s('boden', 0, 2600, { form: 'pfuetze', size: 1.5, color: '#2d1f42', color2: '#7de0b0' }), s('wolke', 0, 1900, { size: 1.4, count: 32, color: '#2a2036', color2: '#574a70' }), s('geister', 250, 2100, { size: 1.4, count: 5, color: '#7de0b0', color2: '#e4fff2' }),
    s('symbole', 500, 1500, { form: 'schaedel', size: 1, count: 7, color: C.nekrotisch, color2: '#d8cdf0' }), s('leuchten', 200, 1500, { size: 1.6, color: '#5fbf95', color2: '#cbb8f5' }),
  ]),
  fx('verdunkelung', 'Verdunkelung', 'schatten', 3, 'herzschlag', 'Schwarze Kugel verschluckt das Licht', [
    s('sog', 0, 420, { size: 2.6, count: 80, color: '#6b45b0', color2: '#c39bff' }), s('finsternis', 300, 3000, { size: 3, color: '#5a3d8f', color2: '#c39bff' }),
  ]),
  fx('giftwolke', 'Giftwolke', 'schatten', 3, 'falle', 'Brodelnder Nebel mit Blasen', [
    s('ausbruch', 0, 700, { form: 'rauch', size: 2.4, count: 24, color: '#4f7d2a', color2: '#a9dd6a' }), s('wolke', 100, 2900, { form: 'blasen', size: 3, count: 90, color: '#5b8f30', color2: '#a7d94f' }), s('symbole', 700, 1600, { form: 'schaedel', size: 2, count: 6, color: '#8fd35f', color2: '#e3ffc4' }),
  ]),
  fx('saeure', 'Säure', 'schatten', 1.2, 'falle', 'Ätzender Spritzer, der weiterfrisst', [
    s('projektil', 0, 460, { form: 'tropfen', path: 'bogen', size: 1.1, color: '#a9c42f', color2: '#f3ffa8' }), s('ausbruch', 460, 800, { form: 'tropfen', size: 1.8, count: 34, color: C.saeure, color2: '#efff9a', shake: 2 }),
    s('boden', 470, 2600, { form: 'pfuetze', size: 1.4, color: '#8fae1e', color2: '#f3ffa8' }), s('wolke', 520, 1700, { form: 'blasen', size: 1, count: 18, color: '#7d9130', color2: '#cfe070' }),
  ]),
  fx('ranken', 'Ranken', 'gelaende', 2.5, 'falle', 'Dornige Triebe greifen nach allem', [
    s('risse', 0, 1500, { size: 2, count: 7, color: '#5c3d22' }), s('ausbruch', 60, 800, { form: 'steine', size: 1.8, count: 18, color: '#4a3323', color2: '#8a6a48' }), s('ranken', 120, 3000, { size: 2.5, count: 12, color: '#4d8a35', color2: '#9ad75f' }), s('funkeln', 600, 1700, { size: 2.2, count: 30, color: '#9ad75f', color2: '#f0ffd0' }),
  ]),
  fx('erdbeben', 'Erdbeben', 'gelaende', 5, 'donner', 'Der Boden reißt, Trümmer springen', [
    s('risse', 0, 3200, { size: 5, count: 11, color: '#ff8a3c', shake: 16 }), s('hagel', 200, 1300, { form: 'stein', size: 4.4, count: 26, color: '#5b4b48', color2: '#a08d80' }), s('wolke', 300, 2300, { size: 4.2, count: 50, color: '#5e5048', color2: '#a39080' }), s('schockwelle', 0, 1000, { size: 5.6, count: 3, color: '#a88a68', color2: '#e8d8c0' }),
  ]),
  fx('rauch', 'Rauch', 'gelaende', 2, 'magie', 'Dichter Qualm nimmt die Sicht', [
    s('ausbruch', 0, 700, { form: 'rauch', size: 1.9, count: 30, color: '#4a4552', color2: '#a7a1b0' }), s('wolke', 100, 2800, { size: 2, count: 95, color: '#5c5766', color2: '#b0aaba' }),
  ]),
  fx('schwerthieb', 'Schwerthieb', 'waffen', 1.1, 'schwert', 'Doppelter Klingenbogen mit Funken', [
    s('hieb', 0, 520, { size: 1.15, count: 2, color: C.hieb, color2: '#ffffff', shake: 3 }),
  ]),
  fx('pfeil', 'Pfeil', 'waffen', 0.8, 'pfeil', 'Zischt heran und schlägt ein', [
    s('projektil', 0, 330, { form: 'pfeil', size: 0.75, color: '#d8d3e2', color2: '#b0413f' }), s('ausbruch', 325, 500, { form: 'funken', size: 1.1, count: 24, color: '#e5bd68', color2: '#ffffff', shake: 2 }), s('schockwelle', 325, 280, { size: 0.9, color: C.stich }),
  ]),
  fx('biss', 'Biss', 'waffen', 1, 'bruellen', 'Kiefer schnappen zu', [
    s('gebiss', 0, 820, { size: 1.05, color: '#fff4dc', color2: '#a63a48' }), s('leuchten', 260, 300, { size: 1.5, color: '#f0585c', color2: '#ffe0d6', shake: 5 }),
  ]),
];

const plain = (t: string) => t.toLowerCase().trim().replace(/^fx-/, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[\s_]+/g, '-');
/** Short names of the bestiarium and the damage types: [one target, area, radius for one target]. */
const SHORT: Record<string, [string, string, number?]> = {
  feuer: ['feuerpfeil', 'feuerball'], frost: ['eisstrahl', 'eissturm'], kaelte: ['eisstrahl', 'eissturm'], eis: ['eisstrahl', 'eissturm'], blitz: ['blitz', 'kettenblitz'], gift: ['giftwolke', 'giftwolke', 1.1], saeure: ['saeure', 'saeure'],
  licht: ['lichtstrahl', 'strahlendes-leuchten'], strahlend: ['lichtstrahl', 'strahlendes-leuchten'], schatten: ['nekromantie', 'nekromantie'], nekrotisch: ['nekromantie', 'nekromantie'], schall: ['donnerwelle', 'donnerwelle', 1.4], donner: ['donnerwelle', 'donnerwelle', 1.4],
  arkan: ['magisches-geschoss', 'arkaner-ausbruch'], energie: ['magisches-geschoss', 'arkaner-ausbruch'], psychisch: ['runenkreis', 'arkaner-ausbruch'], hieb: ['schwerthieb', 'schwerthieb'], stich: ['pfeil', 'pfeil'], wucht: ['explosion', 'explosion', 1], heil: ['heilung', 'heilung'],
};
/** Accepts 'feuerball', 'fx-feuerball', 'Feuerball' and short names like 'feuer'. undefined = no built-in, maybe an own entity. */
export function resolveBuiltin(name: string, size?: number): { effect: Builtin; size?: number } | undefined {
  const key = plain(name), area = !!size && size >= 1.5, short = SHORT[key];
  if (short && (key !== 'blitz' || area)) return { effect: BUILTINS.find((b) => b.id === short[area ? 1 : 0])!, size: size ?? short[2] };
  const b = BUILTINS.find((x) => x.id === key);
  return b && { effect: b, size };
}
export const isBuiltin = (id: string) => id.startsWith('fx-') && BUILTINS.some((b) => `fx-${b.id}` === id);
export const seedEffects = async (): Promise<Entity<'effect'>[]> => BUILTINS.map((b) => draftEntity('effect', { id: `fx-${b.id}`, name: b.name, summary: b.summary, source: 'eigen', tags: ['eingebaut'], data: structuredClone(b.data) }));
