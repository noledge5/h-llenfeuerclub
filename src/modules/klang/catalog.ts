import type { WeatherKind } from '@/core/types';

/** Everything built in: moods (music), ambience layers, effects, scene plates. Pure data, no audio code. */

export type Channel = 'music' | 'ambience' | 'effects' | 'voice';
export const CHANNELS: { id: Channel | 'master'; name: string }[] = [
  { id: 'music', name: 'Musik' }, { id: 'ambience', name: 'Umgebung' }, { id: 'effects', name: 'Effekte' }, { id: 'voice', name: 'Stimme' }, { id: 'master', name: 'Gesamt' },
];

export interface Mood {
  id: string; name: string; hint: string; color: string;
  /** recording in public/klang/musik, `trim` brings all pieces to the same loudness */
  file?: string; trim?: number; piece?: string;
}
export const MOODS: Mood[] = [
  { id: 'dorf', name: 'Dorf', hint: 'Fest, Markt, Wirtshaus', color: 'var(--gold)', file: 'day', trim: 0.35, piece: 'Village Consort' },
  { id: 'reise', name: 'Reise', hint: 'Straße, Weite, Aufbruch', color: 'var(--gut)' },
  { id: 'staunen', name: 'Staunen', hint: 'Magie, Feenlicht, Entdeckung', color: 'var(--amethyst)', file: 'wonder', trim: 0.78, piece: 'Frost Waltz' },
  { id: 'geheimnis', name: 'Geheimnis', hint: 'Spuren, Nacht, Schleichen', color: 'var(--arkan)', file: 'night', trim: 1.4, piece: 'The Path of the Goblin King' },
  { id: 'unheimlich', name: 'Unheimlich', hint: 'Gruft, Ahnung, Stille davor', color: 'var(--gruenspan)', file: 'tension', trim: 3.5, piece: 'Lost Frontier' },
  { id: 'kampf', name: 'Kampf', hint: 'Klingen, Tempo, Gefahr', color: 'var(--blut)', file: 'fight', trim: 0.43, piece: 'Clash Defiant' },
  { id: 'boss', name: 'Boss', hint: 'Endgegner, alles oder nichts', color: 'var(--glut)' },
  { id: 'sieg', name: 'Sieg', hint: 'Triumph, Belohnung, Heimkehr', color: 'var(--glut-hell)' },
  { id: 'ruhe', name: 'Ruhe', hint: 'Rast, Trauer, Gespräch', color: 'var(--text-2)' },
];
export const moodById = (id: string) => MOODS.find((m) => m.id === id);

export interface AmbienceDef { id: string; name: string; hint: string; color: string }
export const AMBIENCE: AmbienceDef[] = [
  { id: 'taverne', name: 'Taverne', hint: 'Stimmen, Krüge, Lachen', color: 'var(--gold)' },
  { id: 'stadt', name: 'Markt', hint: 'Menge, Karren, Hämmern', color: 'var(--glut-hell)' },
  { id: 'wald', name: 'Wald', hint: 'Vögel und Blätter', color: 'var(--gut)' },
  { id: 'nacht', name: 'Nacht', hint: 'Grillen und Eule', color: 'var(--arkan)' },
  { id: 'wind', name: 'Wind', hint: 'Böen in den Bäumen', color: 'var(--text-2)' },
  { id: 'regen', name: 'Regen', hint: 'Dichter Landregen', color: 'var(--arkan)' },
  { id: 'gewitter', name: 'Gewitter', hint: 'Regen, Donner, Sturm', color: 'var(--amethyst)' },
  { id: 'meer', name: 'Meer', hint: 'Brandung und Möwen', color: 'var(--gruenspan)' },
  { id: 'hoehle', name: 'Höhle', hint: 'Tropfen, tiefer Hall', color: 'var(--amethyst)' },
  { id: 'verlies', name: 'Verlies', hint: 'Ketten, Schritte, Zugluft', color: 'var(--gruenspan)' },
  { id: 'feuer', name: 'Feuer', hint: 'Kamin oder Lagerfeuer', color: 'var(--glut)' },
  { id: 'schlachtfeld', name: 'Schlacht', hint: 'Trommeln, Klingen, Rufe', color: 'var(--blut)' },
  { id: 'magisch', name: 'Magie', hint: 'Summen, Glanz, fremde Luft', color: 'var(--amethyst)' },
];
export const ambienceById = (id: string) => AMBIENCE.find((a) => a.id === id);

export interface EffectDef { id: string; name: string; /** words that lead here from effect, spell and file names */ words: string[] }
export const EFFECTS: EffectDef[] = [
  { id: 'schwert', name: 'Schwert', words: ['schwert', 'hieb', 'klinge', 'sword', 'slash', 'saebel', 'axt', 'dolch', 'schnitt'] },
  { id: 'pfeil', name: 'Pfeil', words: ['pfeil', 'bogen', 'bolzen', 'arrow', 'bow', 'geschoss', 'stich'] },
  { id: 'treffer', name: 'Treffer', words: ['treffer', 'hit', 'schlag', 'wucht', 'punch', 'aufprall', 'impact', 'blut'] },
  { id: 'feuerball', name: 'Feuerball', words: ['feuerball', 'feuer', 'explosion', 'flamme', 'fireball', 'fire', 'brand', 'glut', 'lava', 'meteor'] },
  { id: 'blitz', name: 'Blitz', words: ['blitz', 'lightning', 'funke', 'strom', 'elektr'] },
  { id: 'eis', name: 'Eis', words: ['eis', 'frost', 'kaelte', 'ice', 'schnee', 'hagel', 'cold'] },
  { id: 'heilung', name: 'Heilung', words: ['heil', 'heal', 'segen', 'strahlend', 'heilig', 'kur', 'holy', 'bless', 'licht'] },
  { id: 'teleport', name: 'Teleport', words: ['teleport', 'portal', 'nebelschritt', 'warp', 'beschwoer', 'tor der'] },
  { id: 'tuer', name: 'Tür', words: ['tuer', 'door', 'knarr'] },
  { id: 'truhe', name: 'Truhe', words: ['truhe', 'chest', 'kiste', 'schatz', 'schloss'] },
  { id: 'muenzen', name: 'Münzen', words: ['muenz', 'gold', 'coin', 'geld', 'beutel'] },
  { id: 'wuerfel', name: 'Würfel', words: ['wuerfel', 'dice', 'wurf'] },
  { id: 'bruellen', name: 'Gebrüll', words: ['bruell', 'roar', 'monster', 'drache', 'knurr', 'growl', 'dragon'] },
  { id: 'herzschlag', name: 'Herzschlag', words: ['herz', 'heart', 'puls'] },
  { id: 'glocke', name: 'Glocke', words: ['glocke', 'bell', 'gong', 'laeut'] },
  { id: 'fanfare', name: 'Fanfare', words: ['fanfare', 'trompet', 'sieg', 'victory', 'triumph', 'horn', 'levelup', 'aufstieg', 'erfolg'] },
  { id: 'donner', name: 'Donner', words: ['donner', 'thunder', 'schall'] },
  { id: 'schritte', name: 'Schritte', words: ['schritt', 'steps', 'footstep', 'lauf'] },
  { id: 'magie', name: 'Magie', words: ['magie', 'zauber', 'magic', 'spell', 'arkan', 'energie', 'psychisch', 'sparkle', 'glitzer', 'rune', 'saeure', 'gift'] },
  { id: 'falle', name: 'Falle', words: ['falle', 'trap', 'stachel', 'knack', 'snap'] },
];
export const effectById = (id: string) => EFFECTS.find((e) => e.id === id);

/** The five looping and nine short recordings (CC0) and what they are used for. */
export const LOOPS: Record<string, string> = { wind: 'wind', feuer: 'fire', regen: 'rain', magisch: 'hum', hoehle: 'drops' };
export const SHOTS: Record<string, { file: string; gain: number }> = {
  treffer: { file: 'hit', gain: 1 }, tuer: { file: 'door', gain: 1 }, glocke: { file: 'bell', gain: 0.9 }, donner: { file: 'thunder', gain: 1 }, magie: { file: 'sparkle', gain: 0.8 },
  falle: { file: 'crack', gain: 0.8 }, feuerball: { file: 'hiss', gain: 0.9 }, fanfare: { file: 'fanfare', gain: 0.8 },
};

export interface LayerSetting { id: string; volume: number }
export interface Atmosphere { music: string | null; layers: LayerSetting[]; /** relative level of the music, 1 = as set on the desk */ musicLevel?: number }
export interface Plate extends Atmosphere { id: string; name: string; art: Art; mood: string }
export type Art = 'taverne' | 'markt' | 'waldweg' | 'nachtwald' | 'see' | 'sturm' | 'hoehle' | 'verlies' | 'schlacht' | 'drache' | 'lager' | 'hain';
export const PLATES: Plate[] = [
  { id: 'taverne', name: 'Volle Taverne', art: 'taverne', mood: 'dorf', music: 'dorf', musicLevel: 0.7, layers: [{ id: 'taverne', volume: 0.75 }, { id: 'feuer', volume: 0.35 }] },
  { id: 'markt', name: 'Markttag', art: 'markt', mood: 'dorf', music: 'dorf', musicLevel: 0.55, layers: [{ id: 'stadt', volume: 0.8 }] },
  { id: 'waldweg', name: 'Auf dem Waldweg', art: 'waldweg', mood: 'reise', music: 'reise', layers: [{ id: 'wald', volume: 0.7 }, { id: 'wind', volume: 0.25 }] },
  { id: 'nachtwald', name: 'Wald bei Nacht', art: 'nachtwald', mood: 'geheimnis', music: 'geheimnis', layers: [{ id: 'nacht', volume: 0.7 }, { id: 'wind', volume: 0.35 }] },
  { id: 'see', name: 'Auf hoher See', art: 'see', mood: 'reise', music: 'reise', musicLevel: 0.8, layers: [{ id: 'meer', volume: 0.85 }, { id: 'wind', volume: 0.35 }] },
  { id: 'sturm', name: 'Sturmnacht', art: 'sturm', mood: 'unheimlich', music: 'unheimlich', layers: [{ id: 'gewitter', volume: 0.9 }, { id: 'wind', volume: 0.5 }] },
  { id: 'hoehle', name: 'Tropfsteinhöhle', art: 'hoehle', mood: 'unheimlich', music: 'unheimlich', musicLevel: 0.8, layers: [{ id: 'hoehle', volume: 0.85 }] },
  { id: 'verlies', name: 'Altes Verlies', art: 'verlies', mood: 'geheimnis', music: 'geheimnis', musicLevel: 0.8, layers: [{ id: 'verlies', volume: 0.8 }, { id: 'feuer', volume: 0.2 }] },
  { id: 'schlacht', name: 'Schlachtfeld', art: 'schlacht', mood: 'kampf', music: 'kampf', layers: [{ id: 'schlachtfeld', volume: 0.6 }] },
  { id: 'drache', name: 'Der Endgegner', art: 'drache', mood: 'boss', music: 'boss', layers: [{ id: 'feuer', volume: 0.45 }, { id: 'wind', volume: 0.3 }] },
  { id: 'lager', name: 'Lagerfeuer', art: 'lager', mood: 'ruhe', music: 'ruhe', layers: [{ id: 'feuer', volume: 0.8 }, { id: 'nacht', volume: 0.5 }] },
  { id: 'hain', name: 'Verzauberter Hain', art: 'hain', mood: 'staunen', music: 'staunen', layers: [{ id: 'magisch', volume: 0.6 }, { id: 'wald', volume: 0.35 }] },
];
export const plateById = (id: string) => PLATES.find((p) => p.id === id);

/** Layers the weather adds. Clear sky adds none. */
export const WEATHER_LAYERS: Record<WeatherKind, LayerSetting[]> = {
  klar: [], wolkig: [{ id: 'wind', volume: 0.25 }], regen: [{ id: 'regen', volume: 0.7 }], gewitter: [{ id: 'gewitter', volume: 0.85 }],
  schnee: [{ id: 'wind', volume: 0.45 }], nebel: [{ id: 'magisch', volume: 0.35 }], sturm: [{ id: 'wind', volume: 0.9 }, { id: 'regen', volume: 0.5 }], asche: [{ id: 'wind', volume: 0.4 }, { id: 'feuer', volume: 0.4 }],
};

/** What a place of a given type sounds like, as a suggestion. */
export const PLACE_PLATE: Record<string, string> = {
  stadt: 'markt', dorf: 'taverne', gebaeude: 'taverne', dungeon: 'verlies', wildnis: 'waldweg', region: 'waldweg', strasse: 'waldweg', gewaesser: 'see', geheim: 'hain', wahrzeichen: 'hain',
};

export const BOARD_DEFAULT = ['schwert', 'pfeil', 'treffer', 'bruellen', 'feuerball', 'blitz', 'eis', 'heilung', 'tuer', 'truhe', 'schritte', 'falle', 'muenzen', 'glocke', 'donner', 'fanfare'];
/** keys of the soundboard, first row 1 to 8 */
export const BOARD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', 'Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I'];

export const CREDITS = {
  music: [
    { title: 'Village Consort', mood: 'Dorf' }, { title: 'The Path of the Goblin King', mood: 'Geheimnis' }, { title: 'Frost Waltz', mood: 'Staunen' }, { title: 'Lost Frontier', mood: 'Unheimlich' }, { title: 'Clash Defiant', mood: 'Kampf' },
  ],
  sounds: [
    ['Wind', 'Wind through trees (loop)', 'NomadApe', 444921], ['Feuer', 'Hearthfire (Louder)', 'SilverIllusionist', 836535], ['Regen', 'rain_thunder_loop.flac', 'Nimlos', 423610], ['Magie', 'Enchanted cave', 'xkeril', 714699],
    ['Höhle', 'Drops in the small cave', 'Selector', 402929], ['Treffer', 'Sword Hit', 'qubodup', 442769], ['Tür', 'Heavy Door Creaking_05.wav', 'rambler52', 455324], ['Glocke', 'bec low bell solo.wav', 'HMTSCCSound', 554655],
    ['Donner', 'Thunder Clap OWB KY 441x16.wav by Dave Welsh', 'undefined', 194364], ['Funkeln', 'GLEAM-GLOW-SFX-CHIME.wav', 'newagesoup', 351408], ['Knacken', 'branch breaking forest twig snap crunch.wav', 'kyles', 452570],
    ['Zischen', 'Basic Fire Whoosh 2', 'LookIMadeAThing', 260555], ['Dumpfer Schlag', 'BODY FALL - V HVY - DIRT', 'leonelmail', 504626], ['Fanfare', 'Success Fanfare Trumpets.mp3', 'FunWithSound', 456966],
  ] as [string, string, string, number][],
};
