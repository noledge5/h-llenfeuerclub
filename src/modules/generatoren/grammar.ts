/** German noun phrases: article + adjectives + noun in the right case. Nouns are written "Turm|m", "Ruinen|p", "Bote|m|Boten" (weak). */
export type Gender = 'm' | 'f' | 'n' | 'p';
export type Case = 'nom' | 'akk' | 'dat' | 'gen';
export type Article = 'der' | 'ein' | 'kein' | 'sein' | 'ihr' | '-';
export interface Noun { text: string; g: Gender; weak?: string }

const NOUN = /^(.+?)\|([mfnp])(?:\|(.+))?$/;
export function parseNoun(row: string): Noun | null { const m = NOUN.exec(row.trim()); return m ? { text: m[1], g: m[2] as Gender, weak: m[3] } : null; }
export const plainNoun = (row: string) => parseNoun(row)?.text ?? row;

const DEF: Record<Case, Record<Gender, string>> = {
  nom: { m: 'der', f: 'die', n: 'das', p: 'die' }, akk: { m: 'den', f: 'die', n: 'das', p: 'die' },
  dat: { m: 'dem', f: 'der', n: 'dem', p: 'den' }, gen: { m: 'des', f: 'der', n: 'des', p: 'der' },
};
const INDEF: Record<Case, Record<Gender, string>> = {
  nom: { m: '', f: 'e', n: '', p: 'e' }, akk: { m: 'en', f: 'e', n: '', p: 'e' },
  dat: { m: 'em', f: 'er', n: 'em', p: 'en' }, gen: { m: 'es', f: 'er', n: 'es', p: 'er' },
};
const STRONG: Record<Case, Record<Gender, string>> = {
  nom: { m: 'er', f: 'e', n: 'es', p: 'e' }, akk: { m: 'en', f: 'e', n: 'es', p: 'e' },
  dat: { m: 'em', f: 'er', n: 'em', p: 'en' }, gen: { m: 'en', f: 'er', n: 'en', p: 'er' },
};
export function article(a: Article, c: Case, g: Gender): string {
  if (a === '-') return '';
  if (a === 'der') return DEF[c][g];
  if (a === 'ein' && g === 'p') return '';
  return a + INDEF[c][g];
}
export function ending(a: Article, c: Case, g: Gender): string {
  if (a === '-' || (a === 'ein' && g === 'p')) return STRONG[c][g];
  if (c === 'dat' || c === 'gen' || g === 'p') return 'en';
  if (a === 'der') return c === 'akk' && g === 'm' ? 'en' : 'e';
  return c === 'akk' && g === 'm' ? 'en' : STRONG[c][g];
}
/** "dunkel" -> "dunkl", "hoch" -> "hoh"; words like "lila" stay as they are. */
export function inflect(adj: string, end: string): string {
  if (/^(lila|rosa|prima|orange)$/.test(adj) || /(burger|taler|heimer)$/.test(adj)) return adj;
  if (adj === 'hoch') return `hoh${end}`;
  if (/[^aeiouäöü]el$/.test(adj) || /(sauer|teuer|heuer|euer)$/.test(adj)) return adj.slice(0, -2) + adj.slice(-1) + end;
  if (adj.endsWith('e')) return adj + end.slice(1);
  return adj + end;
}
export function declineNoun(n: Noun, c: Case): string {
  if (n.weak) return c === 'nom' ? n.text : n.weak;
  if (c === 'dat' && n.g === 'p') return /[ns]$/.test(n.text) ? n.text : `${n.text}n`;
  if (c === 'gen' && (n.g === 'm' || n.g === 'n')) return /(s|ß|x|z|tz)$/.test(n.text) ? `${n.text}es` : `${n.text}s`;
  return n.text;
}
export function phrase(a: Article, c: Case, adjectives: string[], noun: Noun): string {
  const end = ending(a, c, noun.g);
  return [article(a, c, noun.g), adjectives.map((x) => inflect(x, end)).join(', '), declineNoun(noun, c)].filter(Boolean).join(' ');
}
export const upper = (s: string) => s.replace(/^(["„»]?)(\p{L})/u, (_, q, l) => q + l.toLocaleUpperCase('de'));
