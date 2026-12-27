import { AMBIENCE, EFFECTS, MOODS } from './catalog';

/** 'Höhle der Bären.MP3' -> 'hoehle der baeren' */
export const plain = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.[a-z0-9]{2,5}$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const hits = (text: string, word: string) => (word.length <= 3 ? ` ${text} `.includes(` ${word} `) : text.includes(word));

/** Sound for any effect, spell or damage name. Longest word wins, so 'Feuerball' beats 'Ball'. */
export function effectFor(name: string | undefined | null, fallback: string | null = null): string | null {
  if (!name) return fallback;
  const t = plain(name);
  let best: string | null = null, len = 0;
  for (const e of EFFECTS) for (const w of [e.id, ...e.words]) if (w.length > len && hits(t, w)) { best = e.id; len = w.length; }
  return best ?? fallback;
}

export type FileChannel = 'musik' | 'umgebung' | 'effekt' | 'stimme';
export interface FileGuess { name: string; channel: FileChannel; /** mood, layer or effect it stands for */ slot?: string }

const MUSIC_WORDS: Record<string, string[]> = {
  dorf: ['dorf', 'village', 'tavern', 'taverne', 'fest', 'folk'], geheimnis: ['geheim', 'myster', 'secret', 'stealth', 'schleich'], staunen: ['staun', 'wonder', 'fee', 'fairy', 'magic', 'magisch'],
  unheimlich: ['unheimlich', 'horror', 'creepy', 'dark', 'gruft', 'dunkel', 'tension'], kampf: ['kampf', 'battle', 'fight', 'combat', 'gefecht'], boss: ['boss', 'endgegner', 'final', 'drache', 'epic'],
  reise: ['reise', 'travel', 'journey', 'explor', 'weg'], sieg: ['sieg', 'victory', 'triumph'], ruhe: ['ruhe', 'calm', 'rast', 'peace', 'sad', 'trauer', 'rest'],
};
const LAYER_WORDS: Record<string, string[]> = {
  taverne: ['taverne', 'tavern', 'inn', 'wirtshaus'], stadt: ['stadt', 'markt', 'city', 'market', 'town', 'crowd'], wald: ['wald', 'forest', 'vogel', 'voegel', 'bird'], nacht: ['nacht', 'night', 'grille', 'cricket'], wind: ['wind'],
  regen: ['regen', 'rain'], gewitter: ['gewitter', 'storm', 'thunderstorm'], meer: ['meer', 'ocean', 'sea', 'wellen', 'waves', 'schiff'], hoehle: ['hoehle', 'cave', 'tropf'], verlies: ['verlies', 'dungeon', 'kerker'],
  feuer: ['lagerfeuer', 'campfire', 'kamin', 'feuer', 'fire'], schlachtfeld: ['schlacht', 'battlefield', 'war'], magisch: ['magisch', 'aether', 'mystic'],
};
const find = (t: string, words: Record<string, string[]>) => {
  let best: string | undefined, len = 0;
  for (const [id, list] of Object.entries(words)) for (const w of list) if (w.length > len && hits(t, w)) { best = id; len = w.length; }
  return best;
};

/**
 * Where a dropped file belongs. The folder decides first (Musik/, Umgebung/, Effekte/, Stimmen/), then words in the name,
 * then the length: up to 12 s an effect, everything longer is music.
 */
export function guessFile(path: string, seconds?: number): FileGuess {
  const parts = path.split(/[\\/]/).filter(Boolean), file = parts.pop() ?? path;
  const name = file.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/^\d{1,3}[\s.-]+/, '').trim() || file;
  const t = plain(name), dir = plain(parts.join(' '));
  const folder: FileChannel | undefined = /\b(stimme|stimmen|voice|voices|sprache)\b/.test(dir) ? 'stimme'
    : /\b(effekte?|effects?|sfx|sounds?|geraeusche?)\b/.test(dir) ? 'effekt'
    : /\b(umgebung|ambience|ambient|atmo|atmosphaere)\b/.test(dir) ? 'umgebung'
    : /\b(musik|music|soundtrack|ost)\b/.test(dir) ? 'musik' : undefined;
  const words: FileChannel | undefined = /\b(ambience|ambient|atmo|loop|umgebung)\b/.test(t) ? 'umgebung' : /\b(sfx|effekt|fx)\b/.test(t) ? 'effekt' : /\b(stimme|voice|vorlesen|erzaehler)\b/.test(t) ? 'stimme' : /\b(music|musik|theme|song|soundtrack)\b/.test(t) ? 'musik' : undefined;
  const channel = folder ?? words ?? (seconds === undefined ? (find(t, LAYER_WORDS) && !find(t, MUSIC_WORDS) ? 'umgebung' : effectFor(t) && !find(t, MUSIC_WORDS) ? 'effekt' : 'musik') : seconds <= 12 ? 'effekt' : find(t, LAYER_WORDS) && !find(t, MUSIC_WORDS) ? 'umgebung' : 'musik');
  const slot = channel === 'musik' ? find(`${t} ${dir}`, MUSIC_WORDS) : channel === 'umgebung' ? find(t, LAYER_WORDS) : channel === 'effekt' ? effectFor(t) ?? undefined : undefined;
  return { name, channel, slot };
}

/** 'eingebaut:dorf', 'Dorf', 'dorf' -> 'dorf'. Unknown ids come back unchanged (playlist, preset or asset id). */
export function normalizeMusic(id: string | null | undefined): string | null {
  if (!id) return null;
  const bare = id.replace(/^eingebaut:/, ''), p = plain(bare);
  if (p === 'stille' || p === 'keine') return null;
  return MOODS.find((m) => m.id === bare || m.id === p || plain(m.name) === p)?.id ?? bare;
}
export function normalizeLayer(id: string): string {
  const bare = id.replace(/^eingebaut:/, ''), p = plain(bare);
  return AMBIENCE.find((a) => a.id === bare || a.id === p || plain(a.name) === p)?.id ?? bare;
}
