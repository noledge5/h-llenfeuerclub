/** Materials of the dice. `paint` picks the pattern in textures.ts, the rest are surface values for three.js. */
export type SkinId = 'obsidian' | 'elfenbein' | 'drachenblut' | 'smaragd' | 'silber' | 'gold' | 'frost' | 'sterne' | 'amethyst' | 'knochen';
export interface Skin {
  id: SkinId; name: string; text: string;
  paint: 'glut' | 'marmor' | 'schlieren' | 'kristall' | 'metall' | 'eis' | 'sterne' | 'knochen';
  /** main colour, second colour, digits, bevelled edges */
  base: string; vein: string; ink: string; edge: string;
  metal: number; rough: number; coat: number;
  /** glow of the digits (and of the veins for glut) */
  glow?: string; glowPower?: number;
  /** light that shines through, 0…1 */
  inner?: number;
}
export const SKINS: Skin[] = [
  { id: 'obsidian', name: 'Obsidian mit Glut', text: 'Schwarzes Glas, in den Rissen glimmt es noch.', paint: 'glut', base: '#2a2136', vein: '#ff6a1f', ink: '#ffb46a', edge: '#6b5470', metal: 0.05, rough: 0.24, coat: 1, glow: '#ff7a2a', glowPower: 1.05 },
  { id: 'elfenbein', name: 'Elfenbein', text: 'Warm und glatt, mit eingeriebener Tinte.', paint: 'marmor', base: '#dcc79c', vein: '#c7a873', ink: '#3a1f12', edge: '#fbf3dd', metal: 0, rough: 0.38, coat: 0.45 },
  { id: 'drachenblut', name: 'Drachenblut', text: 'Tiefrot mit dunklen Schlieren und goldenen Ziffern.', paint: 'schlieren', base: '#7a0a14', vein: '#2b0308', ink: '#ffd98a', edge: '#c22a30', metal: 0.12, rough: 0.2, coat: 1, inner: 0.06 },
  { id: 'smaragd', name: 'Smaragd', text: 'Geschliffener Stein, das Licht bricht darin.', paint: 'kristall', base: '#0c7a50', vein: '#6ff0b4', ink: '#f6ffe9', edge: '#4fd79b', metal: 0.1, rough: 0.1, coat: 1, inner: 0.16 },
  { id: 'silber', name: 'Silber', text: 'Gebürstet, die Ziffern sind geschwärzt.', paint: 'metall', base: '#c9ced8', vein: '#8d94a3', ink: '#15161c', edge: '#f4f6fb', metal: 0.95, rough: 0.3, coat: 0.1 },
  { id: 'gold', name: 'Gold', text: 'Schwer und satt, gut für den großen Wurf.', paint: 'metall', base: '#e6b04a', vein: '#9c6a1c', ink: '#2c1605', edge: '#ffe2a0', metal: 0.95, rough: 0.26, coat: 0.15 },
  { id: 'frost', name: 'Frost', text: 'Altes Eis mit feinen Sprüngen.', paint: 'eis', base: '#a9d8ee', vein: '#ffffff', ink: '#0d2f4c', edge: '#eefaff', metal: 0.05, rough: 0.14, coat: 1, inner: 0.12 },
  { id: 'sterne', name: 'Sternenhimmel', text: 'Eine klare Nacht, in Glas gegossen.', paint: 'sterne', base: '#0f1238', vein: '#6d4bd0', ink: '#fff2c9', edge: '#3a3f8f', metal: 0.1, rough: 0.16, coat: 1, glow: '#cfd6ff', glowPower: 0.55 },
  { id: 'amethyst', name: 'Amethyst', text: 'Violetter Kristall mit silbernen Ziffern.', paint: 'kristall', base: '#5a2fa3', vein: '#d3b4ff', ink: '#fbf7ff', edge: '#a883ea', metal: 0.1, rough: 0.1, coat: 1, inner: 0.16 },
  { id: 'knochen', name: 'Alter Knochen', text: 'Rau, vergilbt, von wem auch immer.', paint: 'knochen', base: '#cdbb95', vein: '#6b5433', ink: '#3d0d0d', edge: '#e6d8b6', metal: 0, rough: 0.72, coat: 0 },
];
export const skinById = (id?: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];
