import type { HandoutData, Id } from '@/core/types';
import type { DialogueData } from './dialogue';
import type { ScriptId } from './cipher';

declare module '@/core/types' { interface DataMap { dialogue: DialogueData } }

export type HandoutStyle = HandoutData['style'];
export type FontId = 'hand' | 'schoen' | 'druck' | 'gotisch';
export type CameraMove = 'ruhig' | 'rein' | 'raus' | 'links' | 'rechts';
export interface SequenceStep { id: Id; assetId?: Id | null; title?: string; text?: string; /** playlist or mood id, '' = keep, 'stille' = silence */ music?: string; /** seconds */ duration: number; move: CameraMove; black?: boolean }

/** Everything the handout module keeps in `data`, on top of the shared HandoutData. */
export interface HandoutFull extends HandoutData {
  form?: 'blatt' | 'buch' | 'sequenz';
  title?: string;
  /** 0 … 100 */
  age?: number;
  damage?: number;
  initial?: 'keine' | 'schlicht' | 'verziert';
  sealColor?: string;
  /** own alphabet, '' = plain */
  language?: ScriptId | '';
  /** the DM shows the translation to everybody */
  translated?: boolean;
  picture?: Id | null;
  /** wanted poster */
  subline?: string;
  reward?: string;
  /** newspaper */
  masthead?: string;
  dateLine?: string;
  ads?: string;
  /** contract */
  signatures?: string[];
  stamp?: string;
  /** map fragment, cells */
  mapId?: Id | null;
  crop?: { x: number; y: number; w: number; h: number };
  mark?: { x: number; y: number } | null;
  /** secret message is fully visible */
  revealed?: boolean;
  steps?: SequenceStep[];
}
