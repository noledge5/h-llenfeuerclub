import type { InventoryEntry, ItemData } from '@/core/types';
import { random } from './geo';

export type Pose = 'stand' | 'angriff' | 'zaubern' | 'verteidigung' | 'schleichen' | 'gefallen';
export interface Design {
  spezies: string; koerper: string; groesse: number; pose: Pose; spiegeln: boolean;
  haut: string; gesicht: string; ausdruck: string; augen: string; narbe: string; tattoo: string; tattooFarbe: string;
  frisur: string; haar: string; bart: string;
  hoerner: string; hornFarbe: string; fluegel: string; fluegelFarbe: string; schwanz: string;
  kleidung: string; stoff: string; stoff2: string; leder: string; metall: string; akzent: string;
  umhang: string; umhangFarbe: string; kopf: string;
  rechts: string; links: string; wappen: string; zubehoer: string[];
  effekt: string; effektFarbe: string; sockel: string; ring: string;
  /** own picture instead of the drawn figure: asset id, centre 0..1, zoom */
  bild?: string | null; bildX?: number; bildY?: number; bildZoom?: number;
  /** states of the table, set by withState() */
  verwundet?: boolean; bewusstlos?: boolean; unsichtbar?: boolean; vergroessert?: boolean;
}
export type Key = keyof Design;
type O = [string, string][];
export const OPTIONS: Partial<Record<Key, O>> = {
  spezies: [['mensch', 'Mensch'], ['elf', 'Elf'], ['zwerg', 'Zwerg'], ['halbling', 'Halbling'], ['gnom', 'Gnom'], ['ork', 'Ork'], ['tiefling', 'Tiefling'], ['drachenbluetig', 'Drachenblütig'], ['goliath', 'Goliath'], ['goblin', 'Goblin'], ['skelett', 'Skelett'], ['wolf', 'Wolf'], ['drache', 'Drache'], ['spinne', 'Spinne']],
  koerper: [['schmal', 'Schmal'], ['sportlich', 'Sportlich'], ['kraeftig', 'Kräftig'], ['rund', 'Rund'], ['kurvig', 'Kurvig']],
  pose: [['stand', 'Stand'], ['angriff', 'Angriff'], ['zaubern', 'Zaubern'], ['verteidigung', 'Verteidigung'], ['schleichen', 'Schleichen'], ['gefallen', 'Gefallen']],
  gesicht: [['oval', 'Oval'], ['kantig', 'Kantig'], ['rund', 'Rund'], ['schmal', 'Schmal'], ['alt', 'Alt']],
  ausdruck: [['ruhig', 'Ruhig'], ['entschlossen', 'Entschlossen'], ['grimmig', 'Grimmig'], ['froh', 'Froh']],
  narbe: [['keine', 'Keine'], ['auge', 'Über dem Auge'], ['wange', 'Wange'], ['lippe', 'Lippe']],
  tattoo: [['keins', 'Keins'], ['band', 'Augenband'], ['linien', 'Linien'], ['stamm', 'Stammeszeichen'], ['runen', 'Runen']],
  frisur: [['glatze', 'Glatze'], ['stoppel', 'Stoppeln'], ['kurz', 'Kurz'], ['seite', 'Seitenscheitel'], ['wild', 'Wild'], ['bob', 'Bob'], ['wellen', 'Wellen'], ['lang', 'Lang und glatt'], ['locken', 'Locken'], ['dreads', 'Dreads'], ['zopf', 'Zopf'], ['zoepfe', 'Zwei Zöpfe'], ['pferd', 'Pferdeschwanz'], ['dutt', 'Dutt'], ['iro', 'Iro'], ['knoten', 'Kriegerknoten'], ['undercut', 'Undercut'], ['kranz', 'Haarkranz']],
  bart: [['keiner', 'Keiner'], ['stoppel', 'Dreitagebart'], ['schnurr', 'Schnurrbart'], ['kinn', 'Kinnbart'], ['voll', 'Vollbart'], ['lang', 'Langer Bart'], ['geflochten', 'Geflochten']],
  hoerner: [['keine', 'Keine'], ['widder', 'Widder'], ['spitz', 'Spitz'], ['geschwungen', 'Geschwungen'], ['kurz', 'Kurz'], ['geweih', 'Geweih']],
  fluegel: [['keine', 'Keine'], ['feder', 'Gefiedert'], ['leder', 'Ledrig'], ['fee', 'Feenflügel']],
  schwanz: [['keiner', 'Keiner'], ['teufel', 'Teufel'], ['drache', 'Drache'], ['wolf', 'Buschig']],
  kleidung: [['tunika', 'Tunika'], ['wams', 'Wams'], ['robe', 'Robe'], ['leder', 'Leder'], ['kette', 'Kette'], ['platte', 'Platte'], ['felle', 'Felle'], ['schuerze', 'Schürze'], ['lumpen', 'Lumpen']],
  umhang: [['keiner', 'Keiner'], ['lang', 'Lang'], ['zerrissen', 'Zerrissen'], ['schulter', 'Schultertuch'], ['fell', 'Mit Fellkragen']],
  kopf: [['nichts', 'Nichts'], ['helm', 'Helm'], ['vollhelm', 'Vollhelm'], ['hornhelm', 'Hörnerhelm'], ['kapuze', 'Kapuze'], ['krone', 'Krone'], ['stirnreif', 'Stirnreif'], ['hut', 'Zauberhut'], ['schlapphut', 'Schlapphut'], ['maske', 'Tuchmaske']],
  rechts: [['nichts', 'Leer'], ['schwert', 'Schwert'], ['grossschwert', 'Großschwert'], ['axt', 'Axt'], ['hammer', 'Hammer'], ['streitkolben', 'Streitkolben'], ['dolch', 'Dolch'], ['speer', 'Speer'], ['stab', 'Stab'], ['zauberstab', 'Zauberstab'], ['bogen', 'Bogen'], ['krug', 'Krug']],
  links: [['nichts', 'Leer'], ['schild', 'Schild'], ['rundschild', 'Rundschild'], ['dolch', 'Dolch'], ['buch', 'Buch'], ['laute', 'Laute'], ['fackel', 'Fackel'], ['laterne', 'Laterne'], ['kugel', 'Kristallkugel'], ['trank', 'Trank']],
  wappen: [['keins', 'Keins'], ['flamme', 'Flamme'], ['stern', 'Stern'], ['krone', 'Krone'], ['baum', 'Baum'], ['mond', 'Mond'], ['kreuz', 'Klingen']],
  zubehoer: [['beutel', 'Beutel'], ['gurt', 'Schultergurt'], ['koecher', 'Köcher'], ['rucksack', 'Rucksack'], ['amulett', 'Amulett'], ['brille', 'Brille'], ['augenklappe', 'Augenklappe'], ['ohrring', 'Ohrring'], ['schal', 'Schal'], ['schulterplatte', 'Schulterplatte']],
  effekt: [['keiner', 'Keiner'], ['glut', 'Leuchten'], ['flammen', 'Flammen'], ['frost', 'Frost'], ['runen', 'Runenkreis'], ['heilig', 'Heiliges Licht'], ['schatten', 'Schatten']],
  sockel: [['stein', 'Stein'], ['gras', 'Gras'], ['holz', 'Holz'], ['lava', 'Lava'], ['schnee', 'Schnee'], ['knochen', 'Knochen']],
};
/** species drawn as an animal: no clothes, hair or gear */
export const KREATUREN = ['wolf', 'drache', 'spinne'];
export const labelOf = (k: Key, v: string) => OPTIONS[k]?.find(([id]) => id === v)?.[1] ?? v;

export const HAUT = ['#f6d3b3', '#eab78f', '#d39a6a', '#b0744a', '#8a5433', '#5e3823', '#3f271c', '#8fae62', '#5f8a4c', '#5e7d86', '#7f93b5', '#b0474a', '#8d3553', '#7a5aa8', '#c9a13f', '#b7c4cf', '#8d8a92', '#e5dcc3'];
export const HAAR = ['#1d1620', '#3a2519', '#6b3f22', '#a3632c', '#d9a441', '#f0dba0', '#b13f22', '#e9e4dc', '#8c8794', '#3f5fae', '#7a49b5', '#2f8f77', '#c2447e'];
export const STOFF = ['#7c2230', '#b0442b', '#c98a2b', '#5d7a35', '#2c5a45', '#235a72', '#2f4488', '#56348a', '#8a3f78', '#efe5cd', '#8b8072', '#4c4350', '#241d2c'];
export const LEDER = ['#5b3a24', '#7d5330', '#3c2a22', '#94713f', '#2a2228', '#6b2f27', '#4e5136'];
export const METALL = ['#b9c0cc', '#8b93a3', '#d9b25a', '#a8713f', '#4d4f5e', '#e7ecf2', '#7f9a8c'];
export const LICHT = ['#ff9a3c', '#ffd76b', '#ff5a4a', '#74e0a0', '#6fc8ff', '#a98bff', '#ff8ad4', '#f4f0ff'];
/** colour that fits an effect, chosen together with it */
export const EFFEKTFARBE: Record<string, string> = { glut: '#ff9a3c', flammen: '#ff9a3c', frost: '#6fc8ff', runen: '#6fc8ff', heilig: '#ffd76b', schatten: '#a98bff' };
export const PALETTEN: { name: string; w: Partial<Design> }[] = [
  { name: 'Glut', w: { stoff: '#7c2230', stoff2: '#2f2430', akzent: '#e5a545', umhangFarbe: '#4a1622', leder: '#5b3a24', metall: '#b9c0cc' } },
  { name: 'Wald', w: { stoff: '#4d6b32', stoff2: '#4a3a28', akzent: '#c9a24a', umhangFarbe: '#24402f', leder: '#5b3a24', metall: '#8b93a3' } },
  { name: 'Königlich', w: { stoff: '#2f4488', stoff2: '#25243a', akzent: '#e5bd68', umhangFarbe: '#56348a', leder: '#3c2a22', metall: '#e7ecf2' } },
  { name: 'Nacht', w: { stoff: '#2c2838', stoff2: '#1d1a26', akzent: '#8a7bd0', umhangFarbe: '#1c1626', leder: '#2a2228', metall: '#6d7284' } },
  { name: 'Frost', w: { stoff: '#7f9fb8', stoff2: '#3b4a60', akzent: '#e7f3ff', umhangFarbe: '#dfe7ee', leder: '#4b4450', metall: '#cfdbe8' } },
  { name: 'Wüste', w: { stoff: '#d3b07a', stoff2: '#8a6238', akzent: '#b0442b', umhangFarbe: '#c98a2b', leder: '#7d5330', metall: '#d9b25a' } },
  { name: 'Tempel', w: { stoff: '#efe5cd', stoff2: '#8b8072', akzent: '#e5bd68', umhangFarbe: '#7c2230', leder: '#7d5330', metall: '#d9b25a' } },
  { name: 'Gift', w: { stoff: '#3f5a2c', stoff2: '#2a2430', akzent: '#b7e04a', umhangFarbe: '#2c2140', leder: '#3c2a22', metall: '#7f9a8c' } },
];

export const BASIS: Design = {
  spezies: 'mensch', koerper: 'sportlich', groesse: 1, pose: 'stand', spiegeln: false,
  haut: '#d39a6a', gesicht: 'oval', ausdruck: 'entschlossen', augen: '#5c3d23', narbe: 'keine', tattoo: 'keins', tattooFarbe: '#7c2230',
  frisur: 'seite', haar: '#3a2519', bart: 'keiner', hoerner: 'keine', hornFarbe: '#4d4048', fluegel: 'keine', fluegelFarbe: '#8d3553', schwanz: 'keiner',
  kleidung: 'leder', stoff: '#7c2230', stoff2: '#2f2430', leder: '#5b3a24', metall: '#b9c0cc', akzent: '#e5a545',
  umhang: 'lang', umhangFarbe: '#4a1622', kopf: 'nichts', rechts: 'schwert', links: 'nichts', wappen: 'flamme', zubehoer: ['beutel'],
  effekt: 'keiner', effektFarbe: '#ff9a3c', sockel: 'stein', ring: '#e5bd68',
};
/** Fills gaps, so old or foreign designs always draw. */
export const complete = (d?: Record<string, any> | null): Design => ({ ...BASIS, ...(d ?? {}), zubehoer: Array.isArray(d?.zubehoer) ? d!.zubehoer : BASIS.zubehoer });

/** What makes a species recognisable. Applied when the species changes. */
export const SPEZIES: Record<string, Partial<Design>> = {
  mensch: { hoerner: 'keine', schwanz: 'keiner', fluegel: 'keine' },
  elf: { hoerner: 'keine', schwanz: 'keiner', koerper: 'schmal', gesicht: 'schmal', haut: '#f6d3b3', haar: '#f0dba0', frisur: 'lang', bart: 'keiner', augen: '#2f8f77' },
  zwerg: { hoerner: 'keine', schwanz: 'keiner', koerper: 'kraeftig', gesicht: 'kantig', haut: '#eab78f', haar: '#b13f22', frisur: 'zopf', bart: 'geflochten' },
  halbling: { hoerner: 'keine', schwanz: 'keiner', koerper: 'sportlich', gesicht: 'rund', haut: '#eab78f', haar: '#6b3f22', frisur: 'locken', bart: 'keiner', ausdruck: 'froh' },
  gnom: { hoerner: 'keine', schwanz: 'keiner', koerper: 'schmal', gesicht: 'rund', haut: '#eab78f', haar: '#e9e4dc', frisur: 'wild', bart: 'kinn', ausdruck: 'froh' },
  ork: { hoerner: 'keine', schwanz: 'keiner', koerper: 'kraeftig', gesicht: 'kantig', haut: '#8fae62', haar: '#1d1620', frisur: 'knoten', ausdruck: 'grimmig', augen: '#c98a2b' },
  tiefling: { hoerner: 'widder', hornFarbe: '#3a2a35', schwanz: 'teufel', gesicht: 'schmal', haut: '#b0474a', haar: '#1d1620', frisur: 'wellen', augen: '#ffd76b' },
  drachenbluetig: { hoerner: 'geschwungen', hornFarbe: '#d8c79a', schwanz: 'drache', koerper: 'kraeftig', haut: '#c9a13f', frisur: 'glatze', bart: 'keiner', augen: '#ff5a4a' },
  goliath: { hoerner: 'keine', schwanz: 'keiner', koerper: 'kraeftig', gesicht: 'kantig', haut: '#8d8a92', frisur: 'glatze', tattoo: 'stamm', tattooFarbe: '#3b3a4a', ausdruck: 'ruhig' },
  goblin: { hoerner: 'keine', schwanz: 'keiner', koerper: 'schmal', gesicht: 'schmal', haut: '#5f8a4c', frisur: 'glatze', bart: 'keiner', augen: '#ffd76b', ausdruck: 'froh', kleidung: 'lumpen' },
  wolf: { haut: '#7d7686', augen: '#ffd76b', schwanz: 'keiner', fluegel: 'keine', hoerner: 'keine' },
  drache: { haut: '#a8323a', augen: '#ffd76b', hoerner: 'geschwungen', hornFarbe: '#d8c79a', schwanz: 'keiner', fluegel: 'keine', fluegelFarbe: '#7c2230' },
  spinne: { haut: '#4c4350', augen: '#ff5a4a', stoff: '#b0442b', schwanz: 'keiner', fluegel: 'keine', hoerner: 'keine' },
  skelett: { hoerner: 'keine', schwanz: 'keiner', koerper: 'schmal', haut: '#e5dcc3', frisur: 'glatze', bart: 'keiner', augen: '#6fc8ff', kleidung: 'lumpen', tattoo: 'keins', narbe: 'keine' },
};
/** Gear by class (names as in the character sheet, also English ids). */
export const KLASSEN: { id: string; name: string; w: Partial<Design> }[] = [
  { id: 'barbar', name: 'Barbar', w: { kleidung: 'felle', rechts: 'axt', links: 'nichts', umhang: 'fell', kopf: 'nichts', koerper: 'kraeftig', frisur: 'wild', ausdruck: 'grimmig', tattoo: 'stamm', stoff: '#7d5330', stoff2: '#3c2a22', umhangFarbe: '#6b2f27', akzent: '#c98a2b', pose: 'angriff', sockel: 'gras', zubehoer: ['gurt'] } },
  { id: 'barde', name: 'Barde', w: { kleidung: 'wams', rechts: 'dolch', links: 'laute', umhang: 'schulter', kopf: 'schlapphut', stoff: '#8a3f78', stoff2: '#2f4488', akzent: '#ffd76b', umhangFarbe: '#235a72', ausdruck: 'froh', pose: 'stand', sockel: 'holz', zubehoer: ['beutel', 'ohrring'] } },
  { id: 'druide', name: 'Druide', w: { kleidung: 'robe', rechts: 'stab', links: 'nichts', umhang: 'fell', kopf: 'nichts', hoerner: 'geweih', hornFarbe: '#94713f', stoff: '#4d6b32', stoff2: '#4a3a28', umhangFarbe: '#24402f', akzent: '#c9a24a', effekt: 'keiner', effektFarbe: '#74e0a0', frisur: 'dreads', sockel: 'gras', zubehoer: ['amulett', 'beutel'], pose: 'stand' } },
  { id: 'hexenmeister', name: 'Hexenmeister', w: { kleidung: 'robe', rechts: 'zauberstab', links: 'buch', umhang: 'zerrissen', kopf: 'kapuze', stoff: '#2c2838', stoff2: '#1d1a26', akzent: '#a98bff', umhangFarbe: '#3a1d52', effekt: 'schatten', effektFarbe: '#a98bff', augen: '#a98bff', sockel: 'knochen', zubehoer: ['amulett'], pose: 'zaubern' } },
  { id: 'kaempfer', name: 'Kämpfer', w: { kleidung: 'platte', rechts: 'schwert', links: 'schild', umhang: 'lang', kopf: 'nichts', stoff: '#2f4488', stoff2: '#25243a', akzent: '#e5bd68', umhangFarbe: '#2f4488', koerper: 'kraeftig', wappen: 'krone', sockel: 'stein', zubehoer: [], pose: 'stand' } },
  { id: 'kleriker', name: 'Kleriker', w: { kleidung: 'kette', rechts: 'streitkolben', links: 'rundschild', umhang: 'lang', kopf: 'nichts', stoff: '#efe5cd', stoff2: '#8b8072', akzent: '#e5bd68', umhangFarbe: '#7c2230', wappen: 'stern', effekt: 'heilig', effektFarbe: '#ffd76b', sockel: 'stein', zubehoer: ['amulett'], pose: 'verteidigung' } },
  { id: 'magier', name: 'Magier', w: { kleidung: 'robe', rechts: 'stab', links: 'buch', umhang: 'lang', kopf: 'hut', stoff: '#2f4488', stoff2: '#25243a', akzent: '#e5bd68', umhangFarbe: '#56348a', effekt: 'runen', effektFarbe: '#6fc8ff', bart: 'lang', haar: '#e9e4dc', frisur: 'lang', gesicht: 'alt', sockel: 'stein', zubehoer: ['beutel'], pose: 'stand' } },
  { id: 'moench', name: 'Mönch', w: { kleidung: 'tunika', rechts: 'stab', links: 'nichts', umhang: 'keiner', kopf: 'nichts', frisur: 'glatze', stoff: '#c98a2b', stoff2: '#7c2230', akzent: '#7c2230', ausdruck: 'ruhig', sockel: 'holz', zubehoer: ['schal'], pose: 'verteidigung' } },
  { id: 'paladin', name: 'Paladin', w: { kleidung: 'platte', rechts: 'hammer', links: 'schild', umhang: 'lang', kopf: 'helm', stoff: '#efe5cd', stoff2: '#8b8072', akzent: '#e5bd68', metall: '#e7ecf2', umhangFarbe: '#b0442b', wappen: 'stern', effekt: 'glut', effektFarbe: '#ffd76b', koerper: 'kraeftig', sockel: 'stein', zubehoer: [], pose: 'stand' } },
  { id: 'schurke', name: 'Schurke', w: { kleidung: 'leder', rechts: 'dolch', links: 'dolch', umhang: 'lang', kopf: 'kapuze', stoff: '#2c2838', stoff2: '#1d1a26', akzent: '#8a7bd0', umhangFarbe: '#1c1626', leder: '#2a2228', koerper: 'schmal', sockel: 'holz', zubehoer: ['gurt', 'beutel'], pose: 'schleichen' } },
  { id: 'waldlaeufer', name: 'Waldläufer', w: { kleidung: 'leder', rechts: 'bogen', links: 'nichts', umhang: 'lang', kopf: 'kapuze', stoff: '#4d6b32', stoff2: '#4a3a28', akzent: '#c9a24a', umhangFarbe: '#24402f', sockel: 'gras', zubehoer: ['koecher', 'gurt'], pose: 'stand' } },
  { id: 'zauberer', name: 'Zauberer', w: { kleidung: 'wams', rechts: 'zauberstab', links: 'nichts', umhang: 'schulter', kopf: 'nichts', stoff: '#b0442b', stoff2: '#2f2430', akzent: '#ffd76b', umhangFarbe: '#7c2230', effekt: 'flammen', effektFarbe: '#ff9a3c', frisur: 'wild', haar: '#b13f22', sockel: 'lava', zubehoer: ['amulett'], pose: 'zaubern' } },
];
export const TYPEN: { id: string; name: string; w: Partial<Design> }[] = [
  { id: 'wache', name: 'Wache', w: { spezies: 'mensch', kleidung: 'kette', rechts: 'speer', links: 'schild', kopf: 'helm', umhang: 'keiner', stoff: '#7c2230', stoff2: '#4c4350', akzent: '#e5bd68', wappen: 'krone', bart: 'schnurr', haar: '#6b3f22', frisur: 'kurz', zubehoer: ['beutel'] } },
  { id: 'kultist', name: 'Kultist', w: { spezies: 'mensch', kleidung: 'robe', rechts: 'dolch', links: 'nichts', kopf: 'kapuze', umhang: 'keiner', stoff: '#5a1622', stoff2: '#241d2c', akzent: '#c98a2b', effekt: 'runen', effektFarbe: '#ff5a4a', ausdruck: 'grimmig', haut: '#e5cdb8', augen: '#ff5a4a', sockel: 'knochen', pose: 'zaubern', zubehoer: ['amulett'] } },
  { id: 'bandit', name: 'Bandit', w: { spezies: 'mensch', kleidung: 'leder', rechts: 'schwert', links: 'nichts', kopf: 'maske', umhang: 'zerrissen', stoff: '#5d5a35', stoff2: '#3c3230', akzent: '#b0442b', umhangFarbe: '#4e3c2c', frisur: 'wild', haar: '#3a2519', narbe: 'auge', ausdruck: 'grimmig', pose: 'verteidigung', zubehoer: ['gurt'], sockel: 'gras' } },
  { id: 'adlige', name: 'Adlige', w: { spezies: 'mensch', kleidung: 'robe', koerper: 'kurvig', rechts: 'nichts', links: 'nichts', kopf: 'krone', umhang: 'fell', stoff: '#56348a', stoff2: '#241d2c', akzent: '#e5bd68', umhangFarbe: '#7c2230', frisur: 'wellen', haar: '#a3632c', haut: '#f6d3b3', ausdruck: 'ruhig', zubehoer: ['amulett', 'ohrring'] } },
  { id: 'wirt', name: 'Wirt', w: { spezies: 'mensch', kleidung: 'schuerze', koerper: 'rund', rechts: 'krug', links: 'nichts', kopf: 'nichts', umhang: 'keiner', stoff: '#5d7a35', stoff2: '#4a3a28', akzent: '#efe5cd', frisur: 'kranz', haar: '#a3632c', bart: 'schnurr', gesicht: 'rund', ausdruck: 'froh', haut: '#eab78f', sockel: 'holz', zubehoer: [] } },
  { id: 'goblin', name: 'Goblin', w: { ...{}, spezies: 'goblin', kleidung: 'lumpen', rechts: 'dolch', links: 'fackel', kopf: 'nichts', umhang: 'keiner', stoff: '#7d5330', stoff2: '#3c2a22', akzent: '#c98a2b', pose: 'schleichen', zubehoer: ['schulterplatte'], sockel: 'gras' } },
  { id: 'skelett', name: 'Skelett', w: { spezies: 'skelett', kleidung: 'lumpen', rechts: 'schwert', links: 'rundschild', kopf: 'helm', umhang: 'zerrissen', stoff: '#4c4350', stoff2: '#241d2c', metall: '#7f9a8c', umhangFarbe: '#3a2f3f', effekt: 'keiner', sockel: 'knochen', pose: 'verteidigung', wappen: 'keins', zubehoer: [] } },
  { id: 'geist', name: 'Geist', w: { spezies: 'mensch', kleidung: 'robe', koerper: 'schmal', rechts: 'nichts', links: 'nichts', kopf: 'nichts', umhang: 'zerrissen', haut: '#b7d4dc', haar: '#dfeef2', frisur: 'lang', stoff: '#7fa3b0', stoff2: '#4c6a78', akzent: '#dff6ff', umhangFarbe: '#5a7f90', augen: '#e8fbff', effekt: 'glut', effektFarbe: '#6fc8ff', unsichtbar: true, pose: 'zaubern', sockel: 'stein', zubehoer: [] } },
];
export const TIERE: { id: string; name: string; w: Partial<Design> }[] = [
  { id: 'wolf', name: 'Wolf', w: { spezies: 'wolf', sockel: 'gras' } }, { id: 'drache', name: 'Drache', w: { spezies: 'drache', sockel: 'lava', vergroessert: true } }, { id: 'spinne', name: 'Riesenspinne', w: { spezies: 'spinne', sockel: 'knochen' } },
];
export function preset(w: Partial<Design>, base: Partial<Design> = {}): Design {
  const s = w.spezies ?? base.spezies ?? 'mensch';
  return complete({ ...SPEZIES[s], ...base, ...w, spezies: s });
}

/** Parts that belong together, also the tabs of the editor. */
export const GRUPPEN: { id: string; name: string; keys: Key[] }[] = [
  { id: 'volk', name: 'Volk', keys: ['spezies', 'koerper', 'groesse', 'haut'] },
  { id: 'gesicht', name: 'Gesicht', keys: ['gesicht', 'ausdruck', 'augen', 'narbe', 'tattoo', 'tattooFarbe'] },
  { id: 'haare', name: 'Haare', keys: ['frisur', 'haar', 'bart', 'hoerner', 'hornFarbe'] },
  { id: 'kleidung', name: 'Kleidung', keys: ['kleidung', 'stoff', 'stoff2', 'leder', 'metall', 'akzent'] },
  { id: 'kopf', name: 'Kopf & Umhang', keys: ['kopf', 'umhang', 'umhangFarbe'] },
  { id: 'waffen', name: 'Hände', keys: ['rechts', 'links', 'wappen'] },
  { id: 'extras', name: 'Extras', keys: ['zubehoer', 'fluegel', 'fluegelFarbe', 'schwanz'] },
  { id: 'magie', name: 'Magie & Sockel', keys: ['effekt', 'effektFarbe', 'sockel', 'ring'] },
];
/** the few things a beast can change */
export const TIERGRUPPEN: typeof GRUPPEN = [{ id: 'volk', name: 'Wesen', keys: ['spezies', 'groesse', 'haut', 'augen', 'hoerner', 'hornFarbe', 'fluegelFarbe', 'stoff'] }, GRUPPEN[7]];
/** Wild shape: the same person as an animal, in the colour of the hair. Pure. */
export const wildform = (design: Record<string, any>, tier: string): Design => { const d = complete(design); return KREATUREN.includes(tier) ? { ...d, ...SPEZIES[tier], spezies: tier, haut: tier === 'drache' ? d.haut : d.haar, augen: d.augen } : d; };
const pickFrom = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];
const COLORS: Partial<Record<Key, string[]>> = { haut: HAUT, haar: HAAR, stoff: STOFF, stoff2: STOFF, leder: LEDER, metall: METALL, akzent: METALL.concat(STOFF.slice(0, 4)), umhangFarbe: STOFF, augen: ['#5c3d23', '#3f6b3a', '#3f6fae', '#8b8072', '#c98a2b'], tattooFarbe: STOFF, hornFarbe: ['#3a2a35', '#d8c79a', '#6b5a4a', '#1d1620'], fluegelFarbe: STOFF, effektFarbe: LICHT, ring: ['#e5bd68', '#b9c0cc', '#f0585c', '#63cdaa', '#8fb6ff'] };
export const colorsFor = (k: Key) => COLORS[k];

/** Random design that fits together: a class, a species with its traits, one palette. `keep` holds locked parts. */
export function randomDesign(opts: { spezies?: string; klasse?: string; keep?: Partial<Design>; seed?: number } = {}): Design {
  const r = random(opts.seed ?? Math.floor(Math.random() * 1e6)); r();
  const s = opts.keep?.spezies ?? findOption('spezies', opts.spezies) ?? pickFrom(['mensch', 'mensch', 'elf', 'zwerg', 'halbling', 'gnom', 'ork', 'tiefling', 'drachenbluetig', 'goliath'], r);
  const k = findClass(opts.klasse) ?? pickFrom(KLASSEN, r);
  if (KREATUREN.includes(s)) { const own = SPEZIES[s]; return complete({ ...own, spezies: s, haut: pickFrom(s === 'drache' ? ['#a8323a', '#2c5a45', '#2f4488', '#4c4350', '#dfe6ea', '#c9a13f', '#a8713f'] : s === 'wolf' ? ['#7d7686', '#3a3440', '#a08663', '#e9e4dc', '#6b4a35'] : ['#4c4350', '#3a2519', '#2c5a45', '#5a1622'], r), stoff: pickFrom(STOFF.slice(0, 9), r), fluegelFarbe: pickFrom(STOFF.slice(0, 9), r), sockel: pickFrom(OPTIONS.sockel!, r)[0], vergroessert: s === 'drache', ...opts.keep }); }
  const human = s === 'mensch' || s === 'halbling' || s === 'zwerg' || s === 'gnom' || s === 'elf';
  const base = preset(k.w, { ...SPEZIES[s], spezies: s });
  const own = SPEZIES[s];
  const d: Design = {
    ...base, ...pickFrom(PALETTEN, r).w, spezies: s,
    haut: human ? HAUT[Math.floor(r() * 7)] : s === 'tiefling' ? pickFrom(['#b0474a', '#8d3553', '#7a5aa8', '#7f93b5'], r) : s === 'drachenbluetig' ? pickFrom(['#c9a13f', '#b0474a', '#5f8a4c', '#5e7d86', '#b7c4cf', '#4b4a58'], r) : own.haut ?? base.haut,
    haar: pickFrom(HAAR.slice(0, 9), r), gesicht: pickFrom(['oval', 'kantig', 'rund', 'schmal'], r), koerper: pickFrom(['schmal', 'sportlich', 'kraeftig', 'kurvig', base.koerper], r),
    hoerner: own.hoerner && own.hoerner !== 'keine' ? pickFrom(['widder', 'spitz', 'geschwungen', 'kurz'], r) : k.id === 'druide' ? 'geweih' : 'keine', schwanz: own.schwanz ?? 'keiner',
    narbe: r() < 0.2 ? pickFrom(['auge', 'wange', 'lippe'], r) : 'keine', tattoo: r() < 0.2 ? pickFrom(['band', 'linien', 'stamm'], r) : base.tattoo, ausdruck: pickFrom(['ruhig', 'entschlossen', 'grimmig', 'froh'], r),
  };
  if (s === 'drachenbluetig') { d.frisur = 'glatze'; d.bart = 'keiner'; if (d.kopf === 'hut' || d.kopf === 'maske') d.kopf = 'nichts'; }
  else { d.frisur = pickFrom(OPTIONS.frisur!.map(([id]) => id).filter((f) => f !== 'kranz' && (f !== 'glatze' || r() < 0.4)), r); d.bart = s === 'zwerg' ? pickFrom(['voll', 'lang', 'geflochten', 'keiner'], r) : s === 'elf' || r() < 0.62 ? 'keiner' : pickFrom(['stoppel', 'schnurr', 'kinn', 'voll'], r); }
  return complete({ ...d, ...opts.keep });
}
/** For the generator list: the design plus a name and one line that says what it looks like. */
export function randomFigure(opts: Parameters<typeof randomDesign>[0] = {}): Design & { name: string; text: string } {
  const d = randomDesign(opts), l = (k: Key) => labelOf(k, d[k] as string), hands = [d.rechts !== 'nichts' && l('rechts'), d.links !== 'nichts' && l('links')].filter(Boolean).join(' und ');
  return { ...d, name: `${l('spezies')}, ${l('ausdruck').toLowerCase()}`, text: [`Kleidung: ${l('kleidung')}`, d.umhang !== 'keiner' && `Umhang: ${l('umhang')}`, d.kopf !== 'nichts' && `Kopf: ${l('kopf')}`, `Haare: ${l('frisur')}`, d.narbe !== 'keine' && `Narbe: ${l('narbe')}`, hands && `In den Händen: ${hands}`].filter(Boolean).join('\n') };
}
/** New values for some parts only. */
export function randomPart(d: Design, keys: Key[], seed = Math.random() * 1e6): Design {
  const r = random(seed), out: any = { ...d }; r();
  const src: any = randomDesign({ seed: r() * 1e6, keep: { spezies: d.spezies } });
  for (const k of keys) {
    if (k === 'spezies') { const s = pickFrom(OPTIONS.spezies!.filter(([x]) => !KREATUREN.includes(x)), r)[0]; Object.assign(out, SPEZIES[s], { spezies: s }); }
    else if (k === 'groesse') out.groesse = 0.92 + r() * 0.16;
    else if (k === 'zubehoer') out.zubehoer = OPTIONS.zubehoer!.map(([id]) => id).filter(() => r() < 0.22);
    else if (k === 'haut' || k === 'bart') out[k] = src[k];
    else if (COLORS[k]) out[k] = pickFrom(COLORS[k]!, r);
    else if (OPTIONS[k]) out[k] = pickFrom(OPTIONS[k]!, r)[0];
  }
  return complete(out);
}
const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const EN: Record<string, string> = { barbarian: 'barbar', bard: 'barde', druid: 'druide', warlock: 'hexenmeister', fighter: 'kaempfer', cleric: 'kleriker', wizard: 'magier', monk: 'moench', rogue: 'schurke', ranger: 'waldlaeufer', sorcerer: 'zauberer' };
export function findOption(k: Key, name?: string): string | undefined {
  if (!name) return undefined;
  const n = norm(name);
  const list = OPTIONS[k] ?? [];
  return (list.find(([id, l]) => id === n || norm(l) === n) ?? list.find(([id, l]) => n.includes(id) || n.includes(norm(l)) || (k === 'spezies' && ((id === 'drachenbluetig' && /drach.*blu|dragonborn/.test(n)) || (id === 'ork' && /or[ck]/.test(n)) || (id === 'elf' && /elf|elv/.test(n)) || (id === 'mensch' && /human/.test(n)) || (id === 'zwerg' && /dwarf/.test(n)) || (id === 'gnom' && /gnome/.test(n)) || (id === 'skelett' && /skelet/.test(n)) || (id === 'drache' && /drach|dragon|wyrm|wyvern/.test(n)) || (id === 'spinne' && /spider/.test(n))))))?.[0];
}
export function findClass(name?: string) {
  if (!name) return undefined;
  const n = norm(name);
  return KLASSEN.find((k) => k.id === n || k.id === EN[n] || norm(k.name) === n) ?? KLASSEN.find((k) => n.startsWith(k.id.slice(0, 6)));
}

// ------------------------------------------------------------------ equipment and states

type Worn = (InventoryEntry & { item?: { name: string; data: Partial<ItemData> } | null }) | { name: string; equipped?: boolean; data?: Partial<ItemData>; slot?: string };
const WEAPON: [RegExp, string][] = [[/gro(ss|ß)schwert|zweih[aä]nder|bidenh|greatsword/i, 'grossschwert'], [/dolch|messer|dagger|kurzschwert|shortsword/i, 'dolch'], [/bogen|armbrust|bow/i, 'bogen'], [/speer|spie[sß]|lanze|dreizack|hellebarde|gleve|pike|spear/i, 'speer'], [/zauberstab|wand/i, 'zauberstab'], [/kampfstab|stab|staff/i, 'stab'], [/streitkolben|morgenstern|keule|flegel|mace|club/i, 'streitkolben'], [/hammer/i, 'hammer'], [/axt|beil|axe/i, 'axt'], [/schwert|rapier|s[aä]bel|klinge|sword/i, 'schwert']];
const ARMOR: [RegExp, string][] = [[/platte|ritter|plate/i, 'platte'], [/kette|ring|schuppe|schiene|chain|scale/i, 'kette'], [/leder|leather/i, 'leder'], [/fell|hide/i, 'felle'], [/robe|gewand/i, 'robe']];
const hit = (t: [RegExp, string][], s: string) => t.find(([re]) => re.test(s))?.[1];
/** Shows what a character has equipped: weapon, armour, shield, light, book, helmet, cloak. Pure. */
export function designFromEquipment(design: Record<string, any>, items: Worn[]): Design {
  const d = complete(design), worn = items.filter((i) => i.equipped);
  let right: string | undefined, left: string | undefined, armor: string | undefined;
  for (const i of worn) {
    const data: Partial<ItemData> = ('item' in i ? i.item?.data : undefined) ?? ('data' in i ? i.data : undefined) ?? {}, name = i.name, slot = i.slot ?? data.slot;
    if (data.category === 'schild' || data.armor?.kind === 'schild' || /schild|shield/i.test(name)) { left = /rund|buckler|holz/i.test(name) ? 'rundschild' : 'schild'; continue; }
    if (/fackel|torch/i.test(name)) { left ??= 'fackel'; continue; }
    if (/laterne|lantern/i.test(name)) { left ??= 'laterne'; continue; }
    if (/laute|leier|harfe|lute/i.test(name)) { left ??= 'laute'; continue; }
    if (/buch|foliant|grimoire/i.test(name)) { left ??= 'buch'; continue; }
    if (/kugel|orb/i.test(name) && !data.weapon) { left ??= 'kugel'; continue; }
    if (/umhang|mantel|cloak/i.test(name)) { if (d.umhang === 'keiner') d.umhang = 'lang'; continue; }
    if (slot === 'kopf' || /helm|krone|kapuze|\bhut\b|stirnreif/i.test(name)) { d.kopf = /krone/i.test(name) ? 'krone' : /kapuze/i.test(name) ? 'kapuze' : /hut/i.test(name) ? 'hut' : /reif/i.test(name) ? 'stirnreif' : /voll|visier/i.test(name) ? 'vollhelm' : 'helm'; continue; }
    if (data.armor || data.category === 'ruestung') { armor = hit(ARMOR, name) ?? (data.armor?.kind === 'schwer' ? 'platte' : data.armor?.kind === 'mittel' ? 'kette' : 'leder'); continue; }
    const w = data.weapon || data.category === 'waffe' || hit(WEAPON, name) ? hit(WEAPON, name) ?? (data.weapon?.ranged ? 'bogen' : 'schwert') : undefined;
    if (!w) continue;
    if (!right && slot !== 'nebenhand') right = w; else if (!left && w === 'dolch') left = 'dolch'; else right ??= w;
  }
  if (armor) d.kleidung = armor;
  if (right || left) { d.rechts = right ?? 'nichts'; d.links = right === 'grossschwert' || right === 'bogen' ? (left === 'schild' || left === 'rundschild' ? left : 'nichts') : left ?? 'nichts'; }
  return d;
}
/** States of the table: hit points and conditions change the look. Pure. */
export function withState(design: Record<string, any>, s: { hp?: number; maxHp?: number; conditions?: string[]; size?: number; dead?: boolean }): Design {
  const d = complete(design), has = (c: string) => !!s.conditions?.includes(c);
  const down = !!s.dead || has('bewusstlos') || (s.maxHp ? (s.hp ?? 1) <= 0 : false);
  return { ...d, pose: down ? 'gefallen' : has('liegend') ? 'gefallen' : d.pose, bewusstlos: down, verwundet: !!s.maxHp && (s.hp ?? s.maxHp) <= s.maxHp / 2, unsichtbar: d.unsichtbar || has('unsichtbar'), vergroessert: d.vergroessert || (s.size ?? 1) > 1 };
}
