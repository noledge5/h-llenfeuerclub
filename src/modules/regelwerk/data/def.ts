import type { ChapterId } from '../types';

/** Source form of one entry. `text` is the 2024 rule, `old` the 2014 rule when it differs. */
export interface Def {
  short: string;
  text: string;
  old?: string;
  /** short sentence for 2014 when the other one would be wrong there */
  oldShort?: string;
  /** "Was ist neu?" in one line. Required together with `old`. */
  change?: string;
  example?: string;
  related?: string[];
  keywords?: string[];
  terms?: string[];
  source?: 'srd-5.2' | 'srd-5.1' | 'eigen';
}
export interface RuleDef extends Def { slug: string; title: string; english: string; chapter: ChapterId }

export const r = (slug: string, title: string, english: string, def: Def) => ({ slug, title, english, ...def });
export const chapter = (id: ChapterId, rules: ReturnType<typeof r>[]): RuleDef[] => rules.map((x) => ({ ...x, chapter: id }));
