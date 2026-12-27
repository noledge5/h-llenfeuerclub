import type { IconType } from '@/core/registry';
import Compass from '~icons/game-icons/spyglass';
import Fight from '~icons/game-icons/crossed-swords';
import Talk from '~icons/game-icons/conversation';
import Travel from '~icons/game-icons/treasure-map';
import type { PresetId, Win } from './types';

export interface Slot { /** widget ids in order of preference; '@modul' = any widget of that module */ want: string[]; x: number; y: number; w: number; h: number }
export interface Preset { id: PresetId; name: string; icon: IconType; slots: Slot[] }
/** Slots lie on 12 columns and 10 rows, together they fill the screen. */
export const PRESETS: Preset[] = [
  { id: 'erkundung', name: 'Erkundung', icon: Compass, slots: [
    { want: ['szenennotizen', 'weiter', '@abenteuer'], x: 0, y: 0, w: 4, h: 5 }, { want: ['geheimnisse'], x: 0, y: 5, w: 4, h: 5 },
    { want: ['spielerbildschirm'], x: 4, y: 0, w: 4, h: 4 }, { want: ['regel-spickzettel'], x: 4, y: 4, w: 4, h: 6 },
    { want: ['uhr', '@kalender', 'runde', '@spieler'], x: 8, y: 0, w: 4, h: 3 }, { want: ['quests', '@quests', 'tracker'], x: 8, y: 3, w: 4, h: 4 }, { want: ['schnellwuerfel', '@wuerfel', 'notizzettel'], x: 8, y: 7, w: 4, h: 3 }] },
  { id: 'kampf', name: 'Kampf', icon: Fight, slots: [
    { want: ['initiative', '@kampf'], x: 0, y: 0, w: 4, h: 7 }, { want: ['stoppuhr'], x: 0, y: 7, w: 4, h: 3 },
    { want: ['gruppe', '@charaktere', 'runde', '@spieler'], x: 4, y: 0, w: 4, h: 4 }, { want: ['schnellwuerfel', '@wuerfel', 'zufall'], x: 4, y: 4, w: 4, h: 3 }, { want: ['@klang', 'spielerbildschirm'], x: 4, y: 7, w: 4, h: 3 },
    { want: ['regel-spickzettel'], x: 8, y: 0, w: 4, h: 6 }, { want: ['tracker'], x: 8, y: 6, w: 4, h: 4 }] },
  { id: 'gespraech', name: 'Gespräch', icon: Talk, slots: [
    { want: ['@personen', 'szenennotizen'], x: 0, y: 0, w: 4, h: 6 }, { want: ['zufall', '@generatoren'], x: 0, y: 6, w: 4, h: 4 },
    { want: ['szenennotizen', 'weiter', '@abenteuer', 'spielerbildschirm'], x: 4, y: 0, w: 4, h: 5 }, { want: ['geheimnisse'], x: 4, y: 5, w: 4, h: 5 },
    { want: ['handouts', '@handouts', 'spielerbildschirm'], x: 8, y: 0, w: 4, h: 4 }, { want: ['notizzettel'], x: 8, y: 4, w: 4, h: 3 }, { want: ['@fraktionen', 'schnellwuerfel', 'tracker'], x: 8, y: 7, w: 4, h: 3 }] },
  { id: 'reise', name: 'Reise', icon: Travel, slots: [
    { want: ['@reisen', '@kalender', 'spielerbildschirm'], x: 0, y: 0, w: 5, h: 6 }, { want: ['gruppe', '@charaktere', 'runde', 'notizzettel'], x: 0, y: 6, w: 5, h: 4 },
    { want: ['uhr', '@kalender', 'stoppuhr'], x: 5, y: 0, w: 4, h: 4 }, { want: ['zufallstabelle', 'zufall'], x: 5, y: 4, w: 4, h: 6 },
    { want: ['tracker'], x: 9, y: 0, w: 3, h: 6 }, { want: ['@klang', 'notizzettel'], x: 9, y: 6, w: 3, h: 4 }] },
];
export const presetById = (id: string) => PRESETS.find((p) => p.id === id);
const SPARE = ['regel-spickzettel', 'geheimnisse', 'zufall', 'tracker', 'notizzettel', 'spielerbildschirm', 'stoppuhr'];

/** Fills the slots with what is installed. A widget appears once; slots without a match are left out. */
export function fillPreset(preset: Preset, widgets: { id: string; moduleId: string }[]): Win[] {
  const used = new Set<string>(), out: Win[] = [];
  // widgets a later slot names first are not taken as a substitute by an earlier one
  const reserved = new Set(preset.slots.map((s) => s.want[0]));
  const take = (want: string[], strict: boolean) => {
    for (const w of want) { const hit = widgets.find((x) => (w[0] === '@' ? x.moduleId === w.slice(1) : x.id === w) && !used.has(x.id) && (!strict || w === want[0] || !reserved.has(x.id))); if (hit) return hit.id; }
    return undefined;
  };
  preset.slots.forEach((s, i) => {
    const id = take(s.want, true) ?? take(SPARE, true) ?? take(SPARE, false);
    if (!id) return;
    used.add(id);
    out.push({ key: `${preset.id}-${id}`, widget: id, x: s.x / 12, y: s.y / 10, w: s.w / 12, h: s.h / 10, z: i + 1 });
  });
  return out;
}
