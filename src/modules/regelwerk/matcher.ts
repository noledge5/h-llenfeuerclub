import { fold } from './fold';

/** One linkable expression. Upper case = noun and matches only capitalised words; lower case = adjective. */
export interface Term { text: string; id: string }
export interface Segment { text: string; id?: string }
export type Matcher = (text: string) => Segment[];

const WORD = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu;
const ENDINGS = ['en', 'em', 'er', 'es', 'e', 's', 'n'];
const isUpper = (c: string) => c !== c.toLowerCase();
/** Abbreviations like SG, RK, TP are compared letter by letter. */
const isShort = (w: string) => w.length <= 3 && w === w.toUpperCase();
const key = (w: string) => { if (isShort(w)) return `=${w}`; const f = fold(w); return f.length > 4 && f.endsWith('e') ? f.slice(0, -1) : f; };

/** Every key a word of the text can stand for: itself and itself without a German ending. */
export function forms(word: string): string[] {
  if (isShort(word)) return [`=${word}`];
  const f = fold(word), out = [f];
  for (const e of ENDINGS) {
    const stem = f.slice(0, -e.length);
    // "Zauberer" is a person, not a form of "Zauber"
    if (f.endsWith(e) && stem.length >= 3 && !(e === 'er' && stem.endsWith('er'))) out.push(stem);
  }
  return out;
}

interface Compiled { id: string; words: { key: string; noun: boolean; adjective: boolean; raw: string }[]; length: number }

/**
 * Finds rule terms in running text: longest match first, inflected forms ("kurzen Rast", "Rettungswürfe"),
 * never inside a word ("Giftzahn" is not "Gift").
 */
export function createMatcher(terms: Term[]): Matcher {
  const index = new Map<string, Compiled[]>();
  for (const t of terms) {
    const raw = t.text.match(WORD) ?? [];
    if (!raw.length) continue;
    const last = raw.length - 1;
    const c: Compiled = { id: t.id, length: t.text.length, words: raw.map((w, i) => ({ key: key(w), noun: i === last && isUpper(w[0]), adjective: raw.length === 1 && !isUpper(w[0]), raw: fold(w) })) };
    const list = index.get(c.words[0].key) ?? [];
    list.push(c);
    index.set(c.words[0].key, list);
  }
  for (const list of index.values()) list.sort((a, b) => b.words.length - a.words.length || b.length - a.length);

  const fits = (w: Compiled['words'][number], text: string) => {
    if (!forms(text).includes(w.key)) return false;
    if (w.noun && !isUpper(text[0])) return false;
    // "Taube" is a bird: an adjective may only start a sentence in its basic form
    if (w.adjective && isUpper(text[0]) && fold(text) !== w.raw) return false;
    return true;
  };

  return (text) => {
    const tokens = [...text.matchAll(WORD)].map((m) => ({ t: m[0], at: m.index, end: m.index + m[0].length }));
    const out: Segment[] = [];
    let done = 0;
    const plain = (to: number) => { if (to > done) out.push({ text: text.slice(done, to) }); };
    for (let i = 0; i < tokens.length; i++) {
      const candidates = [...new Set(forms(tokens[i].t).flatMap((k) => index.get(k) ?? []))].sort((a, b) => b.words.length - a.words.length || b.length - a.length);
      const hit = candidates.find((c) => c.words.every((w, j) => {
        const tok = tokens[i + j];
        return !!tok && fits(w, tok.t) && (j === 0 || /^\s+$/.test(text.slice(tokens[i + j - 1].end, tok.at)));
      }));
      if (!hit) continue;
      const end = tokens[i + hit.words.length - 1].end;
      plain(tokens[i].at);
      out.push({ text: text.slice(tokens[i].at, end), id: hit.id });
      done = end;
      i += hit.words.length - 1;
    }
    plain(text.length);
    return out;
  };
}
