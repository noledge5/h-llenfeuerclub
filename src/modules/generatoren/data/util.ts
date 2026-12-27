import type { GenSpec, RowIn, Tables } from '../engine';

export interface Pack { tables: Tables; specs: Record<string, GenSpec> }
/** One row per line. "3x " in front = weight, " ~ gelaende=wald" at the end = condition. */
export const L = (s: string): RowIn[] => s.trim().split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
  const [text, condition] = l.split(' ~ ');
  const m = /^(\d+)x (.+)$/.exec(text);
  return m || condition ? { text: m ? m[2] : text, weight: m ? Number(m[1]) : 1, condition } : text;
});
/** Words separated by commas. */
export const W = (s: string): RowIn[] => s.split(',').map((x) => x.trim()).filter(Boolean);
/** "k:Titel=Vorlage" per line, "!" in front of the key = only for the game master. */
export const P = (s: string): GenSpec['parts'] => s.trim().split('\n').map((l) => { const m = /^\s*(!?)(\w+):([^=]+)=(.+)$/.exec(l)!; return { k: m[2], l: m[3], t: m[4], ...(m[1] ? { s: true } : {}) }; });
