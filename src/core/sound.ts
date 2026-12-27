/**
 * Facade of the sound engine. The module `klang` registers the engine at boot.
 * Everyone may call these; without an engine they do nothing.
 */
export interface SoundEngine {
  /** effect by id: 'treffer', 'feuer', 'tuer', 'glocke' … or an asset id */
  sfx: (id: string, opts?: { volume?: number; pan?: number }) => void;
  /** mood id, playlist entity id or null for silence, with cross-fade */
  music: (id: string | null) => void;
  ambience: (ids: string[]) => void;
  /** lower the music while reading aloud */
  duck: (on: boolean) => void;
  stopAll: () => void;
}
const silent: SoundEngine = { sfx() {}, music() {}, ambience() {}, duck() {}, stopAll() {} };
let engine = silent;
export const registerSoundEngine = (e: SoundEngine) => { engine = e; };
export const sound: SoundEngine = {
  sfx: (id, o) => engine.sfx(id, o), music: (id) => engine.music(id), ambience: (ids) => engine.ambience(ids), duck: (on) => engine.duck(on), stopAll: () => engine.stopAll(),
};
