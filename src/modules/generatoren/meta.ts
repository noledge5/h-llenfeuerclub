import type { Kind } from '@/core/types';

/** Light list of all generators: loaded at boot. The tables follow on first use. */
export interface OptionDef { key: string; label: string; values: { value: string; label: string }[]; start: string }
export interface GenMeta { id: string; title: string; group: Group; /** what becomes of the result */ save: Kind; /** makes sense on the players' screen */ show?: boolean; options?: OptionDef[] }
export type Group = 'Leute' | 'Orte' | 'Abenteuer' | 'Schätze' | 'Magie' | 'Wildnis';
export const GROUPS: Group[] = ['Leute', 'Orte', 'Abenteuer', 'Schätze', 'Magie', 'Wildnis'];

const opt = (key: string, label: string, start: string, values: [string, string][]): OptionDef => ({ key, label, start, values: values.map(([value, l]) => ({ value, label: l })) });
export const CULTURES: [string, string][] = [['nord', 'Nordlande'], ['kueste', 'Küste'], ['wueste', 'Wüste'], ['elfen', 'Elfen'], ['zwerge', 'Zwerge'], ['halblinge', 'Halblinge'], ['orks', 'Orks'], ['drachen', 'Drachenblütige'], ['gnome', 'Gnome'], ['hoelle', 'Tieflinge']];
const culture = opt('kultur', 'Kultur', 'nord', CULTURES);
const gender = opt('geschlecht', 'Geschlecht', 'egal', [['egal', 'egal'], ['w', 'weiblich'], ['m', 'männlich']]);
const level = opt('stufe', 'Stufe der Gruppe', '3', [['1', '1–2'], ['3', '3–4'], ['6', '5–8'], ['10', '9–12'], ['14', '13–16'], ['18', '17–20']]);
const terrain = opt('gelaende', 'Gelände', 'wald', [['wald', 'Wald'], ['gebirge', 'Gebirge'], ['sumpf', 'Sumpf'], ['stadt', 'Stadt'], ['strasse', 'Straße'], ['kueste', 'Küste'], ['wueste', 'Wüste'], ['untergrund', 'Unter der Erde'], ['eis', 'Eis']]);
const season = opt('jahreszeit', 'Jahreszeit', 'herbst', [['fruehling', 'Frühling'], ['sommer', 'Sommer'], ['herbst', 'Herbst'], ['winter', 'Winter']]);
const rarity = opt('seltenheit', 'Seltenheit', 'egal', [['egal', 'egal'], ['ungewoehnlich', 'ungewöhnlich'], ['selten', 'selten'], ['sehr-selten', 'sehr selten']]);
const shop = opt('laden', 'Laden', 'gemischt', [['gemischt', 'Gemischtwaren'], ['schmiede', 'Schmiede'], ['alchemie', 'Alchemie'], ['magie', 'Zauberbedarf'], ['fahrend', 'Fahrender Händler']]);

/** Generators whose tables exist. A new pack in data/ adds its ids here, everything else stays invisible. */
export const READY = new Set([
  'npc name persoenlichkeit hintergrund geruecht geheimnis beleidigung', // leute
  'taverne speisekarte gericht dorf stadt koenigreich religion fraktion haendler schiff', // orte
  'abenteuer quest dungeon raum boss begegnung hinterhalt falle raetsel konflikt', // abenteuer
  'schatz gegenstand taschen buch brief', // dinge
  'wildmagie magie-ereignis fluch traum', // magie
  'wetter naturereignis krankheit', // natur
].flatMap((s) => s.split(' ')));

const ALL: GenMeta[] = [
  { id: 'npc', title: 'Person', group: 'Leute', save: 'npc', options: [culture, gender] },
  { id: 'name', title: 'Namen', group: 'Leute', save: 'npc', options: [culture, gender] },
  { id: 'persoenlichkeit', title: 'Persönlichkeit', group: 'Leute', save: 'note' },
  { id: 'hintergrund', title: 'Vorgeschichte', group: 'Leute', save: 'note' },
  { id: 'geruecht', title: 'Gerücht', group: 'Leute', save: 'note' },
  { id: 'geheimnis', title: 'Geheimnis', group: 'Leute', save: 'note' },
  { id: 'beleidigung', title: 'Beleidigung', group: 'Leute', save: 'note', show: true },
  { id: 'taverne', title: 'Taverne', group: 'Orte', save: 'place' },
  { id: 'speisekarte', title: 'Speisekarte', group: 'Orte', save: 'handout', show: true },
  { id: 'gericht', title: 'Speise und Trank', group: 'Orte', save: 'note', show: true },
  { id: 'dorf', title: 'Dorf', group: 'Orte', save: 'place' },
  { id: 'stadt', title: 'Stadt', group: 'Orte', save: 'place' },
  { id: 'koenigreich', title: 'Königreich', group: 'Orte', save: 'place' },
  { id: 'religion', title: 'Religion', group: 'Orte', save: 'lore' },
  { id: 'fraktion', title: 'Fraktion', group: 'Orte', save: 'faction' },
  { id: 'haendler', title: 'Händler', group: 'Orte', save: 'place', options: [shop] },
  { id: 'schiff', title: 'Schiff', group: 'Orte', save: 'place' },
  { id: 'abenteuer', title: 'Abenteuer', group: 'Abenteuer', save: 'adventure' },
  { id: 'quest', title: 'Quest', group: 'Abenteuer', save: 'quest' },
  { id: 'dungeon', title: 'Dungeon', group: 'Abenteuer', save: 'place' },
  { id: 'raum', title: 'Raum', group: 'Abenteuer', save: 'note' },
  { id: 'boss', title: 'Endgegner', group: 'Abenteuer', save: 'npc', options: [level] },
  { id: 'begegnung', title: 'Begegnung', group: 'Abenteuer', save: 'note', options: [terrain] },
  { id: 'hinterhalt', title: 'Hinterhalt', group: 'Abenteuer', save: 'note', options: [terrain] },
  { id: 'falle', title: 'Falle', group: 'Abenteuer', save: 'trap', options: [level] },
  { id: 'raetsel', title: 'Rätselidee', group: 'Abenteuer', save: 'note' },
  { id: 'konflikt', title: 'Konflikt', group: 'Abenteuer', save: 'note' },
  { id: 'schatz', title: 'Schatz', group: 'Schätze', save: 'note', options: [level] },
  { id: 'gegenstand', title: 'Magischer Gegenstand', group: 'Schätze', save: 'item', options: [rarity] },
  { id: 'taschen', title: 'Tascheninhalt', group: 'Schätze', save: 'note' },
  { id: 'buch', title: 'Buch', group: 'Schätze', save: 'item', show: true },
  { id: 'brief', title: 'Brief', group: 'Schätze', save: 'handout', show: true },
  { id: 'wildmagie', title: 'Wildmagie', group: 'Magie', save: 'note', show: true },
  { id: 'magie-ereignis', title: 'Magisches Ereignis', group: 'Magie', save: 'note' },
  { id: 'fluch', title: 'Fluch', group: 'Magie', save: 'note' },
  { id: 'traum', title: 'Traum und Vision', group: 'Magie', save: 'handout', show: true },
  { id: 'wetter', title: 'Wetter', group: 'Wildnis', save: 'note', show: true, options: [season] },
  { id: 'naturereignis', title: 'Naturereignis', group: 'Wildnis', save: 'note', options: [terrain] },
  { id: 'krankheit', title: 'Krankheit', group: 'Wildnis', save: 'note' },
];
export const GENERATORS = ALL.filter((g) => READY.has(g.id));
export const metaOf = (id: string) => GENERATORS.find((g) => g.id === id);
