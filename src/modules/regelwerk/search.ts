import MiniSearch from 'minisearch';
import { fold } from './fold';
import type { Rule } from './types';

/** What people type and what the book calls it. Values are words of the index. */
export const SYNONYMS: Record<string, string[]> = {
  flanke: ['flankieren'], umzingeln: ['flankieren'], greifen: ['packen', 'gepackt'], festhalten: ['packen', 'gepackt'], ringen: ['packen'], ringkampf: ['packen'],
  ohnmacht: ['bewusstlos'], ohnmachtig: ['bewusstlos'], ko: ['bewusstlos', 'niederschlagen'], schlafend: ['bewusstlos'], schlaft: ['bewusstlos'],
  tot: ['todesrettungswurf', 'sterben'], sterbend: ['todesrettungswurf'], schleichen: ['heimlichkeit', 'verstecken'], tarnen: ['verstecken'], aufstehen: ['liegend'], hingefallen: ['liegend'], stolpern: ['liegend', 'umstossen'], schubsen: ['umstossen'], stossen: ['umstossen'],
  ertrinken: ['ersticken'], atem: ['ersticken'], luft: ['ersticken'], hunger: ['nahrung'], durst: ['wasser', 'nahrung'], hinfallen: ['liegend'], sturz: ['sturz', 'fallen'], absturz: ['sturz'],
  angst: ['verangstigt'], furcht: ['verangstigt'], mude: ['erschopft'], mudigkeit: ['erschopft'], stein: ['versteinert'], gefesselt: ['festgesetzt'], netz: ['festgesetzt'], charme: ['bezaubert'], verfuhrt: ['bezaubert'], stun: ['betaubt'],
  schlaf: ['rast'], pause: ['rast'], schlafen: ['rast'], camp: ['rast'], heilen: ['heilung', 'heiltrank'], tranke: ['heiltrank'], pferd: ['berittener'], reiten: ['berittener'], tauchen: ['unterwasserkampf', 'ersticken'], feuer: ['brennen', 'feuer'],
  schloss: ['schlosser', 'turen'], tur: ['turen'], handel: ['munzen', 'uberzeugen'], lugen: ['tauschen'], bluffen: ['tauschen'], uberreden: ['uberzeugen'], drohen: ['einschuchtern'], knacken: ['fingerfertigkeit', 'schlosser'], klettern: ['klettern', 'athletik'],
  initiativ: ['initiative'], hinterhalt: ['uberraschung'], uberrascht: ['uberraschung'], level: ['stufe', 'stufenaufstieg'], erfahrung: ['erfahrungspunkte'], ep: ['erfahrungspunkte'], xp: ['erfahrungspunkte'], hp: ['trefferpunkte'], lp: ['trefferpunkte'], leben: ['trefferpunkte'], ac: ['rustungsklasse'], rk: ['rustungsklasse'], dc: ['schwierigkeitsgrad'], sg: ['schwierigkeitsgrad'], tp: ['trefferpunkte'],
  dunkel: ['dunkelheit', 'licht'], nacht: ['dunkelheit', 'licht'], fackel: ['lichtquellen'], doppelwurf: ['vorteil'], crit: ['kritischer'], krit: ['kritischer'], patzer: ['naturliche'], slot: ['zauberplatze'], slots: ['zauberplatze'], mana: ['zauberplatze'],
};

/** Parts at the end of German compounds, so that "Angriff" finds "Gelegenheitsangriff". */
const PARTS = ['angriff', 'wurf', 'wurfe', 'probe', 'treffer', 'schaden', 'aktion', 'waffe', 'waffen', 'zauber', 'punkte', 'platz', 'platze', 'klasse', 'bonus', 'kampf', 'licht', 'sicht', 'gift', 'bereich', 'fokus', 'trank', 'gelande', 'kunde', 'rustung', 'grad', 'quellen', 'tempo', 'marsch'];
const indexTerms = (term: string) => { const f = fold(term); const part = PARTS.find((p) => f.length > p.length + 2 && f.endsWith(p)); return f.length < 2 && !/\d/.test(f) ? null : part ? [f, part] : f; };

const strip = (s?: string) => (s ?? '').replace(/[*#>|_`\[\]]/g, ' ');
export interface Hit { rule: Rule; score: number; /** words of the document that matched */ words: string[]; snippet: string }
export interface RuleSearch { find: (q: string, limit?: number) => Hit[] }

export function createSearch(rules: Rule[]): RuleSearch {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const ms = new MiniSearch({
    fields: ['title', 'keywords', 'english', 'short', 'text'],
    tokenize: (s) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean),
    processTerm: indexTerms,
    searchOptions: { boost: { title: 8, keywords: 5, english: 4, short: 2 }, prefix: (t) => t.length > 1, fuzzy: (t) => (t.length > 7 ? 2 : t.length > 3 ? 1 : false), weights: { prefix: 0.6, fuzzy: 0.3 }, processTerm: (t) => fold(t) },
  });
  ms.addAll(rules.map((r) => ({ id: r.id, title: r.name, keywords: (r.data.keywords ?? []).join(' '), english: r.data.english ?? '', short: r.data.short ?? r.summary ?? '', text: strip(`${r.data.text2024 ?? ''} ${r.data.text2014 ?? ''} ${r.data.example ?? ''}`) })));

  return {
    find(q, limit = 40) {
      const words = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(fold);
      if (!words.length) return [];
      const want = fold(q.trim());
      // each word or one of its synonyms; all words must hit, else any of them
      const query = (combineWith: 'AND' | 'OR') => ({ combineWith, queries: words.map((w) => ({ combineWith: 'OR' as const, queries: [w, ...(SYNONYMS[w] ?? []).map((s) => ({ queries: [s], combineWith: 'OR' as const, prefix: false, fuzzy: false as const, boost: { title: 14, keywords: 6 } }))] })) });
      let hits = ms.search(query('AND'));
      if (!hits.length) hits = ms.search(query('OR'));
      return hits.map((h) => {
        const rule = byId.get(h.id)!, title = fold(rule.name);
        const bonus = title === want ? 6 : title.startsWith(want) ? 2.4 : (rule.data.keywords ?? []).some((k: string) => fold(k) === want) || fold(rule.data.english ?? '') === want ? 3 : 1;
        return { rule, score: h.score * bonus, words: h.terms, snippet: '' };
      }).sort((a, b) => b.score - a.score).slice(0, limit).map((h) => ({ ...h, snippet: snippet(h.rule, h.words) }));
    },
  };
}

/** The place of the hit in the text, or the short sentence when the hit is there already. */
function snippet(rule: Rule, words: string[]): string {
  const short = rule.data.short ?? rule.summary ?? '';
  const has = (s: string) => s.split(/[^\p{L}\p{N}]+/u).some((w) => { const f = fold(w); return words.some((x) => f === x || (x.length > 4 && f.endsWith(x))); });
  if (has(short) || has(rule.name)) return short;
  const text = strip(rule.data.text2024).replace(/\s+/g, ' ');
  const line = text.split(/(?<=[.!?:])\s/).find(has);
  return line ? (line.length > 170 ? `${line.slice(0, 168)} …` : line) : short;
}

/** Cuts a text into plain and highlighted pieces. */
export function highlight(text: string, words: string[]): { text: string; hit: boolean }[] {
  if (!words.length) return [{ text, hit: false }];
  const set = new Set(words);
  return text.split(/([\p{L}\p{N}]+)/u).filter(Boolean).map((w) => { const f = fold(w); return { text: w, hit: f.length > 1 && (set.has(f) || words.some((x) => x.length > 4 && f.endsWith(x))) }; });
}
