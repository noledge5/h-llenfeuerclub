import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import type { DicePresetData } from './types';

const P: [string, string, string, string, Partial<DicePresetData>?][] = [
  ['initiative', 'Initiative', '1d20', '#8fb6ff'],
  ['attribute', 'Attribut auswürfeln', '4d6kh3', '#e5bd68'],
  ['heiltrank', 'Heiltrank', '2d4+2', '#74d39a'],
  ['feuerball', 'Feuerball', '8d6', '#ff8a3c'],
  ['todesrettung', 'Rettungswurf gegen den Tod', '1d20', '#f0585c'],
  ['prozent', 'Zufall in Prozent', '1d100', '#b9a1ff'],
];
export const presets = async (): Promise<Entity<any>[]> => P.map(([id, name, formula, color, more], i) =>
  draftEntity('dicepreset', { id: `wuerfel-${id}`, name, campaignId: null, source: 'beispiel', visibility: 'players', data: { formula, color, order: i, ...more } }));
