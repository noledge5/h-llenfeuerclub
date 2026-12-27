import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import type { Material, Terrain } from './werk';

/** Own materials and recipes, written for this app. Ids stay fixed: `hf-stoff-…`, `hf-rezept-…`. */
type Stuff = [id: string, name: string, price: number, dc: number, terrain: Terrain[], text: string];
const STUFF: Stuff[] = [
  ['mondminze', 'Mondminze', 3, 10, ['wald', 'grasland'], 'Blätter wie kleine Sicheln. Nachts gepflückt duften sie doppelt so stark.'],
  ['wundklee', 'Wundklee', 5, 12, ['grasland', 'wald'], 'Rote Blüten, klebriger Saft. Jede Dorfheilerin hat ein Bündel davon an der Tür.'],
  ['grauflechte', 'Grauflechte', 2, 10, ['gebirge', 'hoehle'], 'Wächst dort, wo sonst nichts mehr will.'],
  ['blutwurz', 'Blutwurz', 8, 14, ['wald', 'sumpf'], 'Die Wurzel ist innen dunkelrot und schmeckt nach Eisen.'],
  ['irrlichtmoos', 'Irrlichtmoos', 15, 16, ['sumpf', 'hoehle'], 'Leuchtet, solange man es nicht direkt ansieht.'],
  ['schlafmohn', 'Traummohn', 6, 13, ['grasland', 'wueste'], 'Drei Körner beruhigen, dreißig sind ein Problem.'],
  ['kroetenfett', 'Krötenfett', 1, 10, ['sumpf'], 'Hält Wasser ab, Leute auch.'],
  ['schwefelkies', 'Schwefelblüte', 4, 12, ['gebirge', 'hoehle', 'wueste'], 'Gelbes Pulver, das nach schlechten Entscheidungen riecht.'],
  ['feuersalz', 'Feuersalz', 20, 17, ['wueste', 'gebirge'], 'Knistert in der Dose. Bitte trocken lagern.'],
  ['harz', 'Bernsteinharz', 2, 10, ['wald'], 'Zäh, goldgelb und nie wieder aus dem Haar zu bekommen.'],
  ['silberdistel', 'Sternendistel', 10, 15, ['gebirge', 'grasland'], 'Schließt sich, bevor es regnet, und öffnet sich bei Lügen. Angeblich.'],
  ['perlschaum', 'Perlschaum', 7, 13, ['kueste'], 'Getrockneter Meerschaum, fein wie Mehl.'],
  ['tangseide', 'Tangseide', 5, 12, ['kueste'], 'Fäden aus Seetang, nass reißfester als Hanf.'],
  ['eisenknolle', 'Eisenknolle', 1, 10, ['gebirge', 'hoehle', 'sumpf'], 'Rostige Klumpen, aus denen gutes Eisen wird, wenn man genug Geduld und Kohle hat.'],
  ['nachtstahl', 'Nachtstahlerz', 60, 19, ['hoehle', 'gebirge'], 'Schwarzes Erz mit blauem Schimmer. Klingt beim Anschlagen wie eine ferne Glocke.'],
  ['geisterstaub', 'Geisterstaub', 40, 18, ['hoehle', 'wueste', 'sumpf'], 'Was in alten Gräbern auf den Deckeln liegt. Nicht niesen.'],
  ['kaktusbluete', 'Kaktusblüte', 9, 14, ['wueste'], 'Blüht eine Stunde im Jahr. Wer sie erwischt, hatte Glück oder sehr viel Durst.'],
  ['wildleder', 'Wildleder', 4, 12, ['wald', 'grasland', 'gebirge'], 'Eine gegerbte Haut, groß genug für ein Paar Stiefel.'],
];
export const stuffId = (id: string) => `hf-stoff-${id}`;
const own = { campaignId: null, source: 'eigen', visibility: 'players' as const, createdAt: 1, updatedAt: 1 };

type Made = [id: string, name: string, price: number, category: 'trank' | 'ausruestung', summary: string, body: string];
const MADE: Made[] = [
  ['wachtee', 'Wachtee', 6, 'trank', 'Hält eine Nacht lang wach', 'Wer die Kanne leert, kommt eine Nacht ohne Schlaf aus und erleidet dadurch keine Erschöpfung. In der nächsten Nacht wirkt er nicht noch einmal.'],
  ['mundstein', 'Leuchtmurmel', 12, 'ausruestung', 'Kaltes Licht zum Rollen', 'Eine Glaskugel mit Irrlichtmoos. Geschüttelt leuchtet sie eine Stunde wie eine Kerze, auch unter Wasser.'],
  ['klebtopf', 'Klebtopf', 15, 'ausruestung', 'Zerplatzt und hält fest', 'Wirf ihn bis zu 6 m weit. Ein mittleres oder kleineres Wesen dort macht einen Geschicklichkeitsrettungswurf gegen SG 12 oder ist bis zum Ende seines nächsten Zuges festgesetzt.'],
  ['rauchei', 'Rauchei', 18, 'ausruestung', 'Eine Wolke zum Verschwinden', 'Am Boden zerbrochen entsteht eine Rauchwolke mit 3 m Radius. Sie verschleiert die Sicht und verweht nach einer Minute.'],
  ['wetterwachs', 'Wetterwachs', 4, 'ausruestung', 'Macht alles wasserdicht', 'Ein Mantel, ein Rucksack oder eine Karte bleibt sieben Tage lang trocken, was auch immer vom Himmel fällt.'],
];
export const madeId = (id: string) => `hf-werk-${id}`;
export const stuffItems = (): Entity<'item'>[] => [
  ...STUFF.map(([id, name, price, dc, terrain, body]) => draftEntity('item', { ...own, id: stuffId(id), name, summary: 'Rohstoff', body, tags: ['Rohstoff'], data: { category: 'material', price, weight: 0.1, growth: { terrain, dc } } })),
  ...MADE.map(([id, name, price, category, summary, body]) => draftEntity('item', { ...own, id: madeId(id), name, summary, body, tags: ['Selbst gemacht'], data: { category, price, weight: 0.2, consumable: true } })),
];
const NAMES = new Map(STUFF.map((s) => [s[0], s[1]]));
type Plan = [id: string, name: string, craft: string, itemId: string, qty: number, days: number, dc: number, gold: number, need: Record<string, number>, text: string];
const srd = (id: string) => `srd-ding-${id}`;
const PLANS: Plan[] = [
  ['heiltrank', 'Heiltrank aus Wundklee', 'kraeuter', srd('heiltrank'), 1, 1, 12, 5, { wundklee: 3, mondminze: 1 }, 'Den Klee nie kochen, nur ziehen lassen. Rot muss er werden, nicht braun.'],
  ['grosser-heiltrank', 'Mächtiger Heiltrank', 'kraeuter', srd('maechtiger-heiltrank'), 1, 3, 15, 25, { wundklee: 5, blutwurz: 3, silberdistel: 2 }, 'Drei Tage rühren, immer in dieselbe Richtung. Wer die Richtung vergisst, fängt neu an.'],
  ['gegengift', 'Gegengift', 'kraeuter', srd('gegengift'), 1, 2, 13, 5, { grauflechte: 2, silberdistel: 1, mondminze: 2 }, 'Bitter. Wenn es nicht bitter ist, ist es Tee.'],
  ['wachtee', 'Wachtee', 'kochen', madeId('wachtee'), 2, 1, 10, 0.5, { mondminze: 2, kaktusbluete: 1 }, 'Aufkochen, abseihen, nicht nach acht Uhr abends probieren.'],
  ['saeure', 'Ätzende Säure', 'alchemie', srd('saeure'), 1, 2, 13, 4, { schwefelkies: 2, grauflechte: 1 }, 'Glas nehmen. Nur Glas. Der Löffel war auch mal länger.'],
  ['alchemistenfeuer', 'Alchemistenfeuer', 'alchemie', srd('alchemistenfeuer'), 1, 3, 15, 8, { feuersalz: 1, harz: 2, schwefelkies: 1 }, 'Zuletzt das Salz. Immer zuletzt das Salz.'],
  ['oel', 'Lampenöl', 'alchemie', srd('oel'), 10, 1, 10, 0.2, { kroetenfett: 3 }, 'Brennt sauber und riecht, als wäre es nicht sauber.'],
  ['klebtopf', 'Klebtopf', 'alchemie', madeId('klebtopf'), 2, 2, 13, 2, { harz: 3, kroetenfett: 2 }, 'Deckel sofort schließen. Wer zu langsam ist, trägt den Topf nun für immer.'],
  ['rauchei', 'Rauchei', 'alchemie', madeId('rauchei'), 2, 2, 14, 3, { schwefelkies: 2, perlschaum: 1 }, 'Ein ausgeblasenes Hühnerei, vorsichtig gefüllt. Eier von der Gans rauchen länger.'],
  ['weihwasser', 'Weihwasser', 'verzauberung', srd('weihwasser'), 1, 1, 12, 2, { perlschaum: 1, silberdistel: 1 }, 'Wasser, Sternendistel, eine Nacht unter freiem Himmel und ein ehrliches Gebet.'],
  ['leuchtmurmel', 'Leuchtmurmel', 'verzauberung', madeId('mundstein'), 2, 1, 13, 3, { irrlichtmoos: 1 }, 'Das Moos beim Einfüllen nicht ansehen, sonst geht es aus.'],
  ['klettertrank', 'Trank des Kletterns', 'alchemie', srd('trank-des-kletterns'), 1, 2, 13, 8, { grauflechte: 3, harz: 1 }, 'Schmeckt nach Wand.'],
  ['langschwert', 'Langschwert schmieden', 'schmiede', srd('langschwert'), 1, 2, 13, 3, { eisenknolle: 5, harz: 1 }, 'Sieben Mal falten reicht. Wer von hundert Mal erzählt, verkauft auch Drachenzähne.'],
  ['dolch', 'Dolch schmieden', 'schmiede', srd('dolch'), 1, 1, 10, 0.3, { eisenknolle: 1 }, 'Das erste Stück jedes Lehrlings. Das zweite wird meistens gerade.'],
  ['nachtstahl-dolch', 'Dolch aus Nachtstahl', 'schmiede', srd('dolch-plus-1'), 1, 8, 16, 60, { nachtstahl: 2, feuersalz: 1 }, 'Nur bei Neumond härten. Der Klang beim Abkühlen sagt dir, ob er hält.'],
  ['pfeile', 'Pfeile schnitzen', 'holz', srd('pfeile'), 20, 1, 10, 0.2, { eisenknolle: 1, harz: 1 }, 'Zwanzig Stück am Tag. Die mit der schiefen Feder bekommt der Nachbar.'],
  ['seil', 'Seil aus Tangseide', 'schneider', srd('seil-seide'), 1, 1, 12, 1, { tangseide: 2 }, 'Nass drehen, trocken prüfen, nie umgekehrt.'],
  ['wetterwachs', 'Wetterwachs', 'leder', madeId('wetterwachs'), 2, 1, 10, 0.2, { harz: 1, kroetenfett: 1 }, 'Mit dem Daumen einreiben, bis der Daumen glänzt.'],
  ['lederruestung', 'Lederrüstung', 'leder', srd('leder'), 1, 2, 12, 0.5, { wildleder: 2, harz: 1 }, 'In Öl gesotten, über einen Baumstamm gezogen, zwei Tage nicht daran gerochen.'],
  ['federfall', 'Ring des Federfalls', 'verzauberung', srd('ring-des-federfalls'), 1, 40, 18, 1700, { geisterstaub: 4, silberdistel: 6, perlschaum: 8 }, 'Der letzte Schritt ist eine Probe. Sie findet auf einem Dach statt.'],
];
export const recipeSeeds = (): Entity<'recipe'>[] => PLANS.map(([id, name, craft, itemId, qty, days, dc, gold, need, text]) => draftEntity('recipe', {
  ...own, id: `hf-rezept-${id}`, name, body: text, tags: [], data: { craft, itemId, qty, days, dc, gold, materials: Object.entries(need).map(([k, n]): Material => ({ itemId: stuffId(k), name: NAMES.get(k)!, qty: n })) },
}));
