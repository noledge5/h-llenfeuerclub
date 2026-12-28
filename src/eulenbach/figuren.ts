import { type Design, preset } from '@/modules/figuren/design';
import { make } from './basis';

const G: Partial<Design> = { spezies: 'goblin', ausdruck: 'ruhig', links: 'nichts', zubehoer: ['beutel'], sockel: 'gras', stoff: '#7d5330', stoff2: '#3c2a22', umhang: 'keiner', kopf: 'nichts', rechts: 'nichts' };
/** Wood instead of skin: a skeleton in bark colours with antlers of twigs. */
const HOLZ: Partial<Design> = { spezies: 'skelett', haut: '#4a3626', hoerner: 'geweih', hornFarbe: '#2f2219', kleidung: 'lumpen', stoff: '#3b4630', stoff2: '#241d18', umhang: 'keiner', kopf: 'nichts', links: 'nichts', rechts: 'nichts', zubehoer: [], wappen: 'keins', augen: '#8fe0d0', effektFarbe: '#8fb8b0', sockel: 'gras' };

const FIGURES: Record<string, [name: string, design: Partial<Design>]> = {
  kranich: ['Meisterin Odalie Kranich', { spezies: 'mensch', koerper: 'schmal', gesicht: 'alt', frisur: 'dutt', haar: '#8c8794', kleidung: 'robe', stoff: '#235a72', stoff2: '#25243a', akzent: '#e5bd68', umhang: 'schulter', umhangFarbe: '#2f4488', rechts: 'stab', links: 'nichts', ausdruck: 'ruhig', wappen: 'stern', zubehoer: ['brille', 'amulett'], sockel: 'stein' }],
  bror: ['Bror Eisenfaust', { spezies: 'zwerg', koerper: 'kraeftig', kleidung: 'schuerze', stoff: '#6b2f27', stoff2: '#3c2a22', rechts: 'hammer', links: 'nichts', umhang: 'keiner', kopf: 'nichts', ausdruck: 'froh', bart: 'geflochten', haar: '#6b3f22', wappen: 'keins', zubehoer: ['gurt'], sockel: 'stein' }],
  mirelle: ['Mirelle Tannhain', { spezies: 'mensch', koerper: 'kurvig', kleidung: 'robe', stoff: '#5d7a35', stoff2: '#24402f', akzent: '#e5bd68', umhang: 'schulter', umhangFarbe: '#7c2230', frisur: 'zopf', haar: '#a3632c', haut: '#f6d3b3', rechts: 'nichts', links: 'nichts', ausdruck: 'ruhig', wappen: 'baum', zubehoer: ['amulett', 'schal'], sockel: 'holz' }],
  pip: ['Pip', { spezies: 'halbling', groesse: 0.8, koerper: 'schmal', kleidung: 'tunika', stoff: '#c98a2b', stoff2: '#5b3a24', umhang: 'keiner', rechts: 'nichts', links: 'nichts', ausdruck: 'ruhig', frisur: 'locken', wappen: 'keins', zubehoer: ['schal'], sockel: 'gras' }],
  hedda: ['Hedda Eulenfeder', { spezies: 'mensch', koerper: 'schmal', gesicht: 'alt', kleidung: 'robe', stoff: '#efe5cd', stoff2: '#8b8072', akzent: '#e5bd68', umhang: 'lang', umhangFarbe: '#56348a', frisur: 'lang', haar: '#e9e4dc', rechts: 'nichts', links: 'laterne', ausdruck: 'froh', effekt: 'glut', effektFarbe: '#ffd76b', wappen: 'stern', zubehoer: ['brille'], sockel: 'stein' }],
  snirk: ['Snirk', { ...G, ausdruck: 'grimmig', kopf: 'schlapphut', rechts: 'schwert', kleidung: 'leder', stoff: '#7c2230', umhang: 'zerrissen', umhangFarbe: '#4e3c2c', pose: 'verteidigung' }],
  grizzel: ['Grizzel', { ...G, rechts: 'speer', ausdruck: 'froh', stoff: '#8b8072', zubehoer: ['schal'] }],
  mok: ['Mok', { ...G, koerper: 'rund', rechts: 'speer', kopf: 'kapuze', stoff: '#4e5136' }],
  oma: ['Oma Wurzelzahn', { ...G, gesicht: 'alt', frisur: 'dutt', haar: '#e9e4dc', rechts: 'stab', umhang: 'schulter', umhangFarbe: '#5d7a35', zubehoer: ['amulett'] }],
  goblin: ['Goblin-Krieger', { ...G, rechts: 'schwert', kleidung: 'leder', ausdruck: 'entschlossen', pose: 'verteidigung' }],
  kind: ['Goblin-Kind mit Fackel', { ...G, groesse: 0.75, links: 'fackel', ausdruck: 'froh', effekt: 'glut', effektFarbe: '#ff9a3c' }],
  zweigling: ['Zweigling', { ...HOLZ, groesse: 0.8, pose: 'schleichen' }],
  rankenhirte: ['Rankenhirte', { ...HOLZ, koerper: 'kraeftig', groesse: 1.15, haut: '#33402b', kleidung: 'felle', stoff: '#2c3a26', umhang: 'zerrissen', umhangFarbe: '#26331f', effekt: 'schatten', effektFarbe: '#8fb8b0', pose: 'angriff' }],
};
export const figureId = (key: string) => `eul-figur-${key}`;
export const figures = () => Object.entries(FIGURES).map(([key, [name, design]]) => make('figure', figureId(key), { name, data: { design: preset(design) } }));
