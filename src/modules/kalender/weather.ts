import { DAY, gameDate, type Season } from '@/core/clock';
import type { CalendarData, Weather, WeatherKind } from '@/core/types';

declare module '@/core/types' {
  interface Weather {
    /** 0 light … 1 heavy */
    strength?: number;
    /** id of a natural disaster of this day */
    disaster?: string | null;
    /** set by hand, stays until the next day */
    manual?: boolean;
    /** ingame day it belongs to */
    day?: number;
  }
}

export type ClimateId = 'gemaessigt' | 'kalt' | 'arktisch' | 'kueste' | 'gebirge' | 'wueste' | 'steppe' | 'tropisch' | 'sumpf' | 'vulkan' | 'unterirdisch';
interface Climate { id: ClimateId; name: string; /** mean temperature */ temp: Record<Season, number>; swing: number; /** 0 dry … 1 wet */ wet: Record<Season, number>; /** km/h */ wind: number; fog: number; words: RegExp }
const c = (id: ClimateId, name: string, t: [number, number, number, number], swing: number, w: [number, number, number, number], wind: number, fog: number, words: RegExp): Climate => ({
  id, name, swing, wind, fog, words,
  temp: { fruehling: t[0], sommer: t[1], herbst: t[2], winter: t[3] }, wet: { fruehling: w[0], sommer: w[1], herbst: w[2], winter: w[3] },
});
export const CLIMATES: Climate[] = [
  c('gemaessigt', 'Gemäßigt', [11, 22, 10, 0], 7, [.42, .34, .48, .4], 18, .35, /gem(ä|ae)(ß|ss)igt|mild|wald/i),
  c('kalt', 'Kalt', [3, 14, 3, -11], 7, [.36, .36, .44, .4], 20, .25, /kalt|nord|taiga|frost/i),
  c('arktisch', 'Arktisch', [-12, 2, -10, -27], 8, [.3, .3, .34, .3], 26, .25, /arkt|polar|eis|tundra/i),
  c('kueste', 'Küste', [10, 20, 12, 5], 5, [.42, .34, .54, .52], 28, .45, /k(ü|ue)ste|meer|marit|insel|hafen|see/i),
  c('gebirge', 'Gebirge', [3, 13, 4, -10], 8, [.46, .42, .44, .46], 28, .4, /gebirg|alpin|berg|hoch/i),
  c('wueste', 'Wüste', [27, 38, 28, 17], 7, [.06, .02, .05, .1], 22, .02, /w(ü|ue)st|arid|trocken|d(ü|ue)rr/i),
  c('steppe', 'Steppe', [14, 27, 12, -3], 8, [.24, .16, .2, .2], 26, .12, /stepp|savann|gras|pr(ä|ae)rie/i),
  c('tropisch', 'Tropisch', [28, 31, 28, 26], 4, [.6, .72, .58, .4], 14, .3, /trop|dschungel|regenwald|feucht/i),
  c('sumpf', 'Sumpf', [12, 23, 11, 2], 5, [.52, .44, .56, .5], 9, .8, /sumpf|moor|marsch/i),
  c('vulkan', 'Vulkanisch', [22, 31, 21, 13], 7, [.24, .16, .24, .3], 18, .2, /vulkan|asche|lava|feuer/i),
  c('unterirdisch', 'Unterirdisch', [12, 12, 12, 12], 1, [0, 0, 0, 0], 2, 0, /unter|h(ö|oe)hle|tiefe/i),
];
export const climateById = (id: ClimateId) => CLIMATES.find((x) => x.id === id) ?? CLIMATES[0];
/** `place.data.climate` is free text: find the climate that fits. */
export function climateFrom(text?: string | null): ClimateId | null {
  const s = text?.trim();
  if (!s) return null;
  return (CLIMATES.find((x) => x.id === s || x.name.toLowerCase() === s.toLowerCase()) ?? [...CLIMATES].reverse().find((x) => x.words.test(s)))?.id ?? null;
}

// ------------------------------------------------------------------ fixed chance: same seed and day, same number
export function hash(seed: number, n: number) {
  let x = (seed ^ Math.imul(n | 0, 0x9e3779b1)) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}
/** Smooth curve through fixed random points, so that weather lasts for a few days. */
const wave = (seed: number, t: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(seed, i) * (1 - u) + hash(seed, i + 1) * u; };
export const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };

export const WEATHER_KINDS: { id: WeatherKind; name: string }[] = [
  { id: 'klar', name: 'Klar' }, { id: 'wolkig', name: 'Wolkig' }, { id: 'regen', name: 'Regen' }, { id: 'gewitter', name: 'Gewitter' },
  { id: 'schnee', name: 'Schnee' }, { id: 'nebel', name: 'Nebel' }, { id: 'sturm', name: 'Sturm' }, { id: 'asche', name: 'Ascheregen' },
];
export const weatherName = (w: Pick<Weather, 'kind' | 'strength'>) => {
  const s = w.strength ?? .5, name = WEATHER_KINDS.find((k) => k.id === w.kind)?.name ?? w.kind;
  if (w.kind === 'regen') return s < .3 ? 'Leichter Regen' : s > .7 ? 'Starkregen' : name;
  if (w.kind === 'schnee') return s < .3 ? 'Leichter Schneefall' : s > .7 ? 'Dichter Schneefall' : name;
  if (w.kind === 'nebel') return s > .7 ? 'Dichter Nebel' : name;
  return name;
};

const SKY: Record<WeatherKind, [string[], string[]]> = {
  klar: [['Der Himmel ist wolkenlos.', 'Kein Wölkchen steht am Himmel.', 'Die Luft ist klar, man sieht weit ins Land.'], ['Hoch oben ziehen ein paar Schleierwolken.', 'Die Sonne hat freie Bahn.', 'Ein heller Tag, wie gemacht für die Straße.']],
  wolkig: [['Weiße Wolken ziehen gemächlich vorbei.', 'Sonne und Wolken wechseln sich ab.', 'Der Himmel ist grau, aber es bleibt trocken.'], ['Eine tiefe, graue Decke hängt über dem Land.', 'Die Wolken sind schwer, doch noch fällt kein Tropfen.', 'Es riecht nach Regen, der nicht kommen will.']],
  regen: [['Feiner Nieselregen legt sich auf die Mäntel.', 'Es tröpfelt, mal mehr, mal weniger.', 'Leichter Regen klopft auf die Kapuzen.'], ['Der Regen fällt in Schnüren, die Wege werden zu Bächen.', 'Es gießt, und jeder Stiefel steht im Wasser.', 'Dicke Tropfen prasseln herab, die Sicht ist schlecht.']],
  gewitter: [['Dunkle Türme wachsen am Horizont, es grollt.', 'Schwüle Luft, dann ein erster Donnerschlag.'], ['Blitze zerreißen den Himmel, der Donner folgt sofort.', 'Ein schweres Gewitter steht genau über euch.', 'Der Regen peitscht, und jeder Blitz macht die Nacht zum Tag.']],
  schnee: [['Einzelne Flocken tanzen durch die Luft.', 'Leichter Schneefall überzuckert Wege und Dächer.'], ['Der Schnee fällt so dicht, dass die eigenen Spuren verschwinden.', 'Schwere Flocken decken alles zu, jeder Schritt kostet Kraft.', 'Schneetreiben. Der Weg ist nur noch zu ahnen.']],
  nebel: [['Dünne Nebelschwaden liegen in den Senken.', 'Am Morgen hängt Nebel zwischen den Bäumen.'], ['Dichter Nebel verschluckt jedes Geräusch.', 'Der Nebel steht wie eine Wand, nach zehn Schritten ist alles weiß.']],
  sturm: [['Böen zerren an Mänteln und Planen.', 'Der Wind pfeift und treibt Laub vor sich her.'], ['Ein Sturm tobt, Äste brechen, wer spricht, muss schreien.', 'Der Sturm wirft sich gegen alles, was steht.']],
  asche: [['Feine Asche rieselt herab und schmeckt bitter.', 'Grauer Staub liegt auf Haaren und Schultern.'], ['Asche fällt wie schwarzer Schnee, die Sonne ist nur ein roter Fleck.', 'Die Luft brennt in der Kehle, alles ist grau.']],
};
const feel = (t: number) => (t <= -18 ? 'Die Kälte ist lebensgefährlich.' : t <= -6 ? 'Der Atem gefriert in den Bärten.' : t <= 2 ? 'Es ist bitterkalt.' : t <= 9 ? 'Es ist kühl, ein Mantel tut gut.' : t <= 19 ? 'Die Luft ist mild.' : t <= 27 ? 'Es ist warm.' : t <= 34 ? 'Es ist heiß, Schatten ist kostbar.' : 'Die Hitze flimmert über dem Boden.');
const breeze = (w: number) => (w < 6 ? 'Kein Lüftchen regt sich.' : w < 20 ? '' : w < 39 ? 'Ein frischer Wind weht.' : w < 62 ? 'Der Wind ist stark und böig.' : 'Der Wind ist so stark, dass man sich dagegenstemmen muss.');

export function describe(kind: WeatherKind, temperature: number, wind: number, strength: number, pick = 0): string {
  if (kind === 'klar' && wind < 3 && temperature === 12) return 'Hier unten gibt es kein Wetter. Die Luft steht, kühl und feucht.';
  const lines = SKY[kind][strength > .5 ? 1 : 0];
  return [lines[Math.floor(pick * lines.length) % lines.length], kind === 'sturm' ? '' : breeze(wind), feel(temperature)].filter(Boolean).join(' ');
}

// ------------------------------------------------------------------ disasters
export interface Disaster { id: string; name: string; text: string; rule: string; /** factor on travel speed */ speed: number; climates?: ClimateId[]; seasons?: Season[]; kinds?: WeatherKind[] }
export const DISASTERS: Disaster[] = [
  { id: 'hochwasser', name: 'Hochwasser', text: 'Der Fluss ist über die Ufer getreten. Brücken sind weg, Keller laufen voll, Menschen sitzen auf Dächern.', rule: 'Wege im Tal sind schwieriges Gelände. Wer ins Wasser gerät: Stärke (Athletik) SG 13, sonst 9 m abgetrieben.', speed: .5, kinds: ['regen', 'gewitter'] },
  { id: 'erdrutsch', name: 'Erdrutsch', text: 'Ein Hang ist ins Rutschen gekommen und hat den Weg verschüttet.', rule: 'Geschicklichkeits-Rettungswurf SG 13, sonst 3W6 Wuchtschaden und liegend. Umweg: ein halber Tag.', speed: .5, climates: ['gebirge', 'tropisch', 'vulkan'], kinds: ['regen', 'gewitter', 'schnee'] },
  { id: 'lawine', name: 'Lawine', text: 'Ein Grollen von oben, dann ist der ganze Berg in Bewegung.', rule: 'Geschicklichkeits-Rettungswurf SG 15, sonst 4W6 Wuchtschaden und verschüttet. Ausgraben: Stärke (Athletik) SG 13.', speed: .5, climates: ['gebirge', 'arktisch', 'kalt'], kinds: ['schnee'] },
  { id: 'waldbrand', name: 'Waldbrand', text: 'Rauch steht über den Wipfeln. Tiere fliehen quer über die Straße, und der Wind dreht.', rule: 'Leicht verdeckt durch Rauch. Wer im Feuer steht: 2W6 Feuerschaden je Runde. Konstitution SG 11 gegen Erschöpfung.', speed: .5, climates: ['gemaessigt', 'steppe', 'vulkan', 'kueste'], seasons: ['sommer', 'herbst'], kinds: ['klar', 'wolkig'] },
  { id: 'duerre', name: 'Dürre', text: 'Seit Wochen fällt kein Regen. Brunnen sind leer, Wasser wird mit Silber aufgewogen.', rule: 'Wasser suchen mit Nachteil. Preise für Lebensmittel verdoppelt.', speed: 1, climates: ['steppe', 'wueste', 'gemaessigt'], seasons: ['sommer'], kinds: ['klar'] },
  { id: 'erdbeben', name: 'Erdbeben', text: 'Der Boden bebt. Ziegel fallen, Glocken läuten von allein, dann ist es still.', rule: 'Geschicklichkeits-Rettungswurf SG 12, sonst liegend. In Gebäuden dazu 2W6 Wuchtschaden durch Trümmer.', speed: .75 },
  { id: 'sturmflut', name: 'Sturmflut', text: 'Das Meer drückt in die Gassen. Boote liegen auf der Kaimauer.', rule: 'Stark strömendes Wasser: Stärke-Rettungswurf SG 13, sonst liegend und 6 m abgetrieben. Schiffe bleiben im Hafen.', speed: .25, climates: ['kueste'], kinds: ['sturm', 'gewitter', 'regen'] },
  { id: 'schneesturm', name: 'Schneesturm', text: 'Weiß oben, weiß unten. Wer sich zehn Schritte vom Seil entfernt, ist weg.', rule: 'Stark verdeckt. Orientierung mit Nachteil. Je Stunde im Freien Konstitutions-Rettungswurf SG 10 gegen Erschöpfung.', speed: .25, climates: ['arktisch', 'kalt', 'gebirge'], seasons: ['winter', 'herbst', 'fruehling'], kinds: ['schnee', 'sturm'] },
  { id: 'sandsturm', name: 'Sandsturm', text: 'Eine braune Wand wächst am Horizont und verschluckt die Sonne.', rule: 'Stark verdeckt. Ohne Schutz am Ende jeder Runde 1W4 Hiebschaden. Reisen nur mit Orientierungswurf SG 15.', speed: .25, climates: ['wueste', 'steppe'] },
  { id: 'wirbelsturm', name: 'Wirbelsturm', text: 'Ein dunkler Trichter senkt sich aus den Wolken und zieht eine Schneise durchs Land.', rule: 'Stärke-Rettungswurf SG 15, sonst 3W10 Wuchtschaden und 9 m fortgeschleudert.', speed: .5, climates: ['steppe', 'tropisch', 'kueste', 'gemaessigt'], kinds: ['sturm', 'gewitter'] },
  { id: 'ausbruch', name: 'Vulkanausbruch', text: 'Der Berg spuckt Feuer. Glühende Brocken schlagen ein, ein roter Strom kriecht talwärts.', rule: 'Lava berühren: 6W10 Feuerschaden. Glutbrocken: Geschicklichkeits-Rettungswurf SG 13, sonst 3W6 Feuer.', speed: .5, climates: ['vulkan'] },
  { id: 'heuschrecken', name: 'Heuschreckenschwarm', text: 'Ein Summen, dann verdunkelt sich der Himmel. Was grün war, ist eine Stunde später kahl.', rule: 'Nahrung suchen misslingt. Leicht verdeckt, solange der Schwarm zieht.', speed: .75, climates: ['steppe', 'wueste', 'tropisch'], seasons: ['sommer', 'fruehling'] },
  { id: 'einsturz', name: 'Einsturz', text: 'Die Decke knirscht. Staub rieselt, dann bricht der Gang hinter euch zusammen.', rule: 'Geschicklichkeits-Rettungswurf SG 13, sonst 3W6 Wuchtschaden. Freiräumen: 1W4 Stunden.', speed: .5, climates: ['unterirdisch'] },
];
export const disasterById = (id?: string | null) => DISASTERS.find((d) => d.id === id);
const DISASTER_CHANCE = .018;

// ------------------------------------------------------------------ the weather of one day
export function weatherFor(day: number, season: Season, climate: ClimateId, seed: number): Weather & { strength: number; day: number } {
  const k = climateById(climate);
  const wet = wave(seed + 11, day / 2.3) * .65 + hash(seed + 12, day) * .35;
  const gust = wave(seed + 31, day / 1.7) * .6 + hash(seed + 32, day) * .4;
  const temperature = Math.round(k.temp[season] + (climate === 'unterirdisch' ? 0 : (wave(seed + 21, day / 4.1) - .5) * 2 * k.swing + (hash(seed + 22, day) - .5) * 3));
  const wind = climate === 'unterirdisch' ? 0 : Math.round(k.wind * (.2 + 2.9 * gust ** 2.4));
  const line = .5 + (.5 - k.wet[season]) * .62;
  let kind: WeatherKind = 'klar', strength = Math.min(1, Math.max(0, wet));
  if (climate !== 'unterirdisch') {
    if (climate === 'vulkan' && hash(seed + 41, day) < .28) { kind = 'asche'; strength = hash(seed + 42, day); }
    else if (wet > line) {
      strength = Math.min(1, (wet - line) / Math.max(.08, 1 - line) * 1.5);
      kind = temperature <= 0 ? 'schnee' : wind > 58 ? 'sturm' : temperature >= 16 && gust > .52 ? 'gewitter' : 'regen';
    } else if (wind > 58) { kind = 'sturm'; strength = Math.min(1, (wind - 58) / 40 + .3); }
    else if (wind < 16 && wet > line - .2 && hash(seed + 51, day) < k.fog) { kind = 'nebel'; strength = hash(seed + 52, day); }
    else if (wet > line - .19) { kind = 'wolkig'; strength = (wet - line + .19) / .19; }
  }
  const w: Weather & { strength: number; day: number } = { kind, temperature, wind, strength: Math.round(strength * 100) / 100, day, disaster: null };
  w.text = describe(kind, temperature, wind, strength, hash(seed + 61, day));
  if (hash(seed + 71, day) < DISASTER_CHANCE) {
    const fits = DISASTERS.filter((d) => (d.climates ? d.climates.includes(climate) : climate !== 'unterirdisch') && (!d.seasons || d.seasons.includes(season)) && (!d.kinds || d.kinds.includes(kind)));
    if (fits.length) w.disaster = fits[Math.floor(hash(seed + 72, day) * fits.length)].id;
  }
  return w;
}
export function forecast(time: number, cal: CalendarData, climate: ClimateId, seed: number, days = 5) {
  const today = Math.floor(time / DAY);
  return Array.from({ length: days }, (_, i) => weatherFor(today + i, gameDate((today + i) * DAY, cal).season, climate, seed));
}

// ------------------------------------------------------------------ rules
export interface WeatherEffects { /** factor on travel speed */ speed: number; /** added to the difficulty of finding the way */ navigation: number; /** water per person and day in portions */ water: number; travel: string[]; fight: string[] }
export function weatherEffects(w: Weather): WeatherEffects {
  const s = w.strength ?? .5, wind = w.wind ?? 0, e: WeatherEffects = { speed: 1, navigation: 0, water: 1, travel: [], fight: [] };
  const slow = (f: number) => { e.speed = Math.min(e.speed, f); };
  const heavy = s > .5;
  if (w.kind === 'regen' && heavy) { slow(.75); e.navigation = 2; e.travel.push('Aufgeweichte Wege: drei Viertel der Strecke.'); e.fight.push('Leicht verdeckt: Wahrnehmung auf Sicht mit Nachteil.', 'Offene Flammen erlöschen.'); }
  if (w.kind === 'regen' && !heavy) e.travel.push('Kein Tempoverlust, aber Spuren verwischen: Fährtenlesen mit Nachteil.');
  if (w.kind === 'gewitter') { slow(.75); e.navigation = 3; e.travel.push('Unterschlupf suchen oder drei Viertel der Strecke.'); e.fight.push('Leicht verdeckt, offene Flammen erlöschen.', 'Donner: Wahrnehmung auf Gehör mit Nachteil.'); }
  if (w.kind === 'schnee') { slow(heavy ? .5 : .75); e.navigation = heavy ? 5 : 2; e.travel.push(heavy ? 'Tiefer Schnee: halbe Strecke, dafür sind Spuren leicht zu lesen.' : 'Schnee bremst: drei Viertel der Strecke.'); e.fight.push('Schneebedeckter Boden ist schwieriges Gelände.'); if (heavy) e.fight.push('Leicht verdeckt: Wahrnehmung auf Sicht mit Nachteil.'); }
  if (w.kind === 'nebel') { slow(heavy ? .75 : 1); e.navigation = heavy ? 5 : 2; e.travel.push(heavy ? 'Man sieht den Weg kaum: drei Viertel der Strecke, Begegnungen beginnen auf kurze Entfernung.' : 'Schlechte Fernsicht, Landmarken fehlen.'); e.fight.push(heavy ? 'Ab 9 m stark verdeckt: wer dorthin schaut, gilt als blind.' : 'Ab 18 m leicht verdeckt.'); }
  if (w.kind === 'sturm') { slow(.5); e.navigation = 3; e.travel.push('Gegen den Sturm: halbe Strecke. Kleine Boote bleiben am Ufer.'); }
  if (w.kind === 'asche') { slow(.75); e.navigation = 3; e.travel.push('Tuch vor den Mund: sonst nach 1 Stunde Konstitutions-Rettungswurf SG 10 oder vergiftet bis zur nächsten Rast.'); e.fight.push('Leicht verdeckt: Wahrnehmung auf Sicht mit Nachteil.'); }
  if (wind >= 50 || w.kind === 'sturm') e.fight.push('Starker Wind: Fernangriffe mit Waffen und Wahrnehmung auf Gehör mit Nachteil.', 'Fliegende landen am Ende ihres Zuges oder stürzen ab.');
  if (w.temperature <= -18) e.travel.push('Extreme Kälte: je Stunde Konstitutions-Rettungswurf SG 10, sonst 1 Stufe Erschöpfung. Kälteresistenz schützt.');
  if (w.temperature >= 38) { slow(.75); e.travel.push('Extreme Hitze: ohne Trinken je Stunde Konstitutions-Rettungswurf SG 5 (+1 je weitere Stunde), sonst 1 Stufe Erschöpfung.'); }
  if (w.temperature >= 30) { e.water = 2; e.travel.push('Heiß: doppelte Menge Wasser.'); }
  const d = disasterById(w.disaster);
  if (d) { slow(d.speed); e.travel.unshift(`${d.name}: ${d.rule}`); }
  if (!e.travel.length) e.travel.push('Gutes Reisewetter, keine Einschränkung.');
  if (!e.fight.length) e.fight.push('Keine Auswirkung auf Kämpfe.');
  return e;
}
