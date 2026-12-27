import type { Id } from '@/core/types';
import type { LayerSetting } from './catalog';
import type { FileChannel } from './names';

/** An own audio file, or a saved atmosphere (music, layers, levels) that places and scenes can call. */
export interface SoundData {
  type: 'datei' | 'stimmung';
  assetId?: Id; channel?: FileChannel; volume?: number; /** built-in mood, layer or effect this file replaces */ slot?: string | null; seconds?: number;
  music?: string | null; musicLevel?: number; layers?: LayerSetting[]; placeIds?: Id[]; sceneIds?: Id[];
}
declare module '@/core/types' { interface DataMap { sound: SoundData } }
