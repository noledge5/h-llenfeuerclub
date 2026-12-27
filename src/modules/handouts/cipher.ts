/**
 * Three alphabets of our own. Every letter gets one glyph, built from a few strokes in a 100 x 100 box,
 * so players can really decode a text with patience (letter frequency, short words, umlaut mark).
 */
export type ScriptId = 'runen' | 'elfisch' | 'zwergisch';
export interface Script { id: ScriptId; name: string; hint: string; /** names of languages on the character sheet that can read it */ languages: string[] }
export const SCRIPTS: Script[] = [
  { id: 'runen', name: 'Alte Runen', hint: 'Stäbe mit Ästen, in Stein geritzt', languages: ['runen', 'druidisch', 'drakonisch', 'urtümlich', 'primordial'] },
  { id: 'elfisch', name: 'Elfisch', hint: 'Bögen und Punkte, mit der Feder gezogen', languages: ['elfisch', 'elbisch', 'sylvanisch', 'elvish'] },
  { id: 'zwergisch', name: 'Zwergisch', hint: 'Kantige Zeichen, wie geschmiedet', languages: ['zwergisch', 'gnomisch', 'riesisch', 'dwarvish'] },
];
export const scriptName = (id?: string) => SCRIPTS.find((s) => s.id === id)?.name;

/** Position in this string = code of the glyph. */
const ORDER = 'etaoinsrhldcumfpgwybvkxjqzß';
export const LETTERS = [...'abcdefghijklmnopqrstuvwxyzß'];
const UMLAUT: Record<string, string> = { ä: 'a', ö: 'o', ü: 'u' };
const BACK: Record<string, string> = { a: 'ä', o: 'ö', u: 'ü' };

/** Private-use characters that stand for a glyph: a text can travel to players without its letters. */
const SEALED = 0xe000, SEALED_UMLAUT = 0xe020;
/** Letters become private-use characters, digits, signs and line breaks stay. `encode` draws both forms alike. */
export const sealText = (text: string) => encode(text).map((g) => (g.t === 'l' ? String.fromCharCode((g.u ? SEALED_UMLAUT : SEALED) + g.c) : g.t === 'n' ? String(g.c) : g.s)).join('');

/** 'l' letter code 0…26 (`u` umlaut), 'n' digit, 'z' any other sign, kept as it is */
export type Glyph = { t: 'l'; c: number; u?: boolean } | { t: 'n'; c: number } | { t: 'z'; s: string };

export const normalize = (text: string) => text.toLowerCase();
export function encode(text: string): Glyph[] {
  return [...normalize(text)].map((ch): Glyph => {
    const code = ch.charCodeAt(0), sealed = code >= SEALED_UMLAUT ? code - SEALED_UMLAUT : code - SEALED;
    if (code >= SEALED && code < SEALED_UMLAUT + ORDER.length && sealed < ORDER.length) return code >= SEALED_UMLAUT ? { t: 'l', c: sealed, u: true } : { t: 'l', c: sealed };
    const base = UMLAUT[ch] ?? ch, c = ORDER.indexOf(base);
    if (c >= 0) return UMLAUT[ch] ? { t: 'l', c, u: true } : { t: 'l', c };
    if (/[0-9]/.test(ch)) return { t: 'n', c: Number(ch) };
    return { t: 'z', s: ch };
  });
}
export const decode = (glyphs: Glyph[]) => glyphs.map((g) => (g.t === 'l' ? (g.u ? BACK[ORDER[g.c]] ?? ORDER[g.c] : ORDER[g.c]) : g.t === 'n' ? String(g.c) : g.s)).join('');

const BOWS = ['M66 44C46 26 14 38 18 60C22 82 54 82 68 64', 'M16 46C36 28 66 40 48 56C34 68 20 76 40 80C54 82 64 74 68 66', 'M42 40C68 40 68 78 42 78C16 78 16 40 42 40', 'M16 42C32 36 34 50 34 62C34 82 66 82 66 42'];
const STEMS = ['', 'M66 44C68 24 58 8 38 12', 'M42 79C50 92 36 102 20 95'];
const D_BASE = ['M28 12V88', 'M24 12V88M74 12V88', 'M28 12V88M28 50H72'];
const D_TOP = ['', 'M24 12H76', 'M22 32L50 12L78 32'], D_LOW = ['', 'M24 88H76', 'M22 68L50 88L78 68'];

/** Strokes of one glyph as path data, plus dots [x, y]. */
export function strokes(g: Glyph, script: ScriptId): { d: string; dots: [number, number][] } {
  if (g.t === 'z') return { d: '', dots: [] };
  if (g.t === 'n') {
    if (g.c === 0) return { d: 'M50 34A16 16 0 1 1 49.9 34Z', dots: [] };
    return { d: g.c >= 5 ? 'M22 76H78' : '', dots: Array.from({ length: g.c % 5 }, (_, i) => [50 + (i - ((g.c % 5) - 1) / 2) * 17, 52] as [number, number]) };
  }
  const a = Math.floor(g.c / 9), b = Math.floor(g.c / 3) % 3, c = g.c % 3;
  const dots: [number, number][] = g.u ? [[36, -2], [62, -2]] : [];
  if (script === 'runen') {
    const arm = (y: number, k: number, lift: number) => (k === 0 ? '' : k === 1 ? `M50 ${y}L78 ${y - lift}` : `M50 ${y}L22 ${y - lift}`);
    return { d: `M50 8V92${arm(16, c, -16)}${arm(54, b, 16)}${a === 0 ? '' : a === 1 ? 'M50 92L76 74' : 'M34 66L66 82'}`, dots };
  }
  if (script === 'elfisch') {
    const bow = g.c % 4, rest = Math.floor(g.c / 4), stem = rest % 3, dot = Math.floor(rest / 3);
    if (dot === 1) dots.push([42, stem === 1 ? 26 : 24]); if (dot === 2) dots.push([54, 94]);
    return { d: BOWS[bow] + STEMS[stem], dots };
  }
  return { d: D_BASE[a] + D_TOP[b] + D_LOW[c], dots };
}
/** One word as one drawing: path in a box of `width` x 112. */
export function drawWord(word: string, script: ScriptId): { width: number; parts: { x: number; d: string; dots: [number, number][]; sign?: string }[] } {
  const step = script === 'runen' ? 66 : script === 'elfisch' ? 72 : 88;
  let x = 0;
  const parts = encode(word).map((g) => { const at = x; if (g.t === 'z') { x += 34; return { x: at, d: '', dots: [], sign: g.s }; } x += step; return { x: at, ...strokes(g, script) }; });
  return { width: Math.max(1, x + 14), parts };
}
/** Does one of these languages read the script? */
export function knows(languages: string[] | undefined, script?: string): boolean {
  if (!script) return true;
  const s = SCRIPTS.find((x) => x.id === script);
  return !!s && !!languages?.some((l) => { const n = l.trim().toLowerCase(); return n === s.name.toLowerCase() || s.languages.some((k) => n.includes(k)); });
}
