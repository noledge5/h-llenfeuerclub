import { db, draftEntity } from '@/core/db';
import { RULES } from './data';
import type { RuleDef } from './data/def';
import { type Rule, chapterOf, ruleId } from './types';

/** Text for the quick look, which only knows `body`. */
const body = (d: RuleDef) => [d.text, d.old && `**Fassung 2014:** ${d.old}`, d.example && `> ${d.example}`].filter(Boolean).join('\n\n');

export const toEntity = (d: RuleDef): Rule => draftEntity('rule', {
  id: ruleId(d.slug), name: d.title, summary: d.short, tags: [chapterOf(d.chapter).title], visibility: 'players', body: body(d), source: d.source ?? 'srd-5.2', createdAt: 0, updatedAt: 0,
  data: { category: d.chapter, short: d.short, short2014: d.oldShort, text2024: d.text, text2014: d.old, change: d.change, example: d.example, related: d.related ?? [], keywords: d.keywords ?? [], english: d.english, terms: d.terms },
});

/** Favourites and own comments live on the entry itself and survive a new version of the texts. */
export async function loadRules(): Promise<Rule[]> {
  const rows = RULES.map(toEntity);
  const old = await db.entities.bulkGet(rows.map((r) => r.id));
  return rows.map((r, i) => ({ ...r, favorite: old[i]?.favorite ?? false, secret: old[i]?.secret }));
}
