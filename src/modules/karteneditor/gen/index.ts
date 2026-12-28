import type { MapData } from '@/core/types';
import { cave } from './cave';
import { ort, wald } from './draussen';
import { dungeon } from './dungeon';
import { haus } from './haus';
import { PLANS, schiff } from './schiff';
import { welt } from './welt';
import type { GenResult } from './common';

export type { GenResult } from './common';
export interface GenOption { key: string; label: string; type: 'wahl' | 'schalter'; values?: { value: string; label: string }[]; initial: string | boolean }
export interface GenType { id: string; title: string; text: string; run: (seed: number, o?: any) => GenResult; options: GenOption[]; ambient: number; unit: number; grid: MapData['grid']['type']; type: MapData['type']; vision: boolean }
const size: GenOption = { key: 'groesse', label: 'Größe', type: 'wahl', initial: 'mittel', values: [{ value: 'klein', label: 'Klein' }, { value: 'mittel', label: 'Mittel' }, { value: 'gross', label: 'Groß' }] };
const danger: GenOption = { key: 'gefahr', label: 'Gegner, Beute und Fallen verstecken', type: 'schalter', initial: true };
export const GENERATORS: GenType[] = [
  { id: 'dungeon', title: 'Dungeon', text: 'Säle, Gänge, Geheimtüren', run: dungeon, ambient: 0.12, unit: 1.5, grid: 'quadrat', type: 'dungeon', vision: true, options: [size, { key: 'stil', label: 'Art', type: 'wahl', initial: 'verlies', values: [{ value: 'verlies', label: 'Verlies' }, { value: 'gruft', label: 'Gruft' }, { value: 'tempel', label: 'Tempel' }] }, { key: 'wasser', label: 'Unterirdisches Wasser', type: 'schalter', initial: true }, danger] },
  { id: 'hoehle', title: 'Höhle und Mine', text: 'Gewachsener Fels, Schienen, Lava', run: cave, ambient: 0.1, unit: 1.5, grid: 'quadrat', type: 'hoehle', vision: true, options: [size, { key: 'art', label: 'Art', type: 'wahl', initial: 'hoehle', values: [{ value: 'hoehle', label: 'Höhle' }, { value: 'mine', label: 'Mine' }, { value: 'lava', label: 'Lava' }] }, danger] },
  { id: 'welt', title: 'Weltkarte', text: 'Küsten, Gebirge, Städte mit Namen', run: welt, ambient: 1, unit: 10_000, grid: 'keins', type: 'welt', vision: false, options: [{ key: 'art', label: 'Ausschnitt', type: 'wahl', initial: 'insel', values: [{ value: 'insel', label: 'Insel' }, { value: 'kontinent', label: 'Kontinent' }, { value: 'region', label: 'Region' }] }, { key: 'hex', label: 'Hexfelder für Reisen', type: 'schalter', initial: false }] },
  { id: 'ort', title: 'Dorf und Stadt', text: 'Straßen, Dächer, Marktplatz', run: ort, ambient: 1, unit: 1.5, grid: 'quadrat', type: 'stadt', vision: false, options: [{ key: 'groesse', label: 'Größe', type: 'wahl', initial: 'dorf', values: [{ value: 'dorf', label: 'Dorf' }, { value: 'stadt', label: 'Stadt mit Mauer' }] }, { key: 'wasser', label: 'Fluss', type: 'schalter', initial: true }] },
  { id: 'wald', title: 'Lichtung im Wald', text: 'Lagerplatz, Weg und Fluss', run: wald, ambient: 0.9, unit: 1.5, grid: 'quadrat', type: 'battlemap', vision: false, options: [{ key: 'art', label: 'Landschaft', type: 'wahl', initial: 'lichtung', values: [{ value: 'lichtung', label: 'Laubwald' }, { value: 'schnee', label: 'Winter' }, { value: 'sumpf', label: 'Moor' }] }, { key: 'fluss', label: 'Fluss mit Brücke', type: 'schalter', initial: true }, danger] },
  { id: 'schiff', title: 'Schiff und Wagen', text: 'Alle Decks, vom Mast bis zur Bilge', run: schiff, ambient: 1, unit: 1.5, grid: 'quadrat', type: 'schiff', vision: false, options: [{ key: 'art', label: 'Bauart', type: 'wahl', initial: 'segler', values: Object.entries(PLANS).map(([value, p]) => ({ value, label: p.title })) }, { key: 'zustand', label: 'Zustand', type: 'wahl', initial: 'heil', values: [{ value: 'heil', label: 'Heil' }, { value: 'zerschossen', label: 'Zerschossen' }] }, { key: 'ladung', label: 'Laderaum', type: 'wahl', initial: 'halb', values: [{ value: 'leer', label: 'Leer' }, { value: 'halb', label: 'Halb voll' }, { value: 'voll', label: 'Voll' }] }, danger] },
  { id: 'haus', title: 'Taverne und Haus', text: 'Gaststube, Küche, Kammern', run: haus, ambient: 0.55, unit: 1.5, grid: 'quadrat', type: 'innenraum', vision: false, options: [{ key: 'art', label: 'Gebäude', type: 'wahl', initial: 'taverne', values: [{ value: 'taverne', label: 'Taverne' }, { value: 'wohnhaus', label: 'Wohnhaus' }] }, danger] },
];
export const generatorById = (id: string) => GENERATORS.find((g) => g.id === id);
export const initialOptions = (g: GenType): Record<string, any> => Object.fromEntries(g.options.map((o) => [o.key, o.initial]));
