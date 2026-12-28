import { liveQuery } from 'dexie';
import { useMemo, useSyncExternalStore } from 'react';
import { db } from '@/core/db';
import { useCampaign, useCampaignId, useSetting } from '@/core/hooks';
import { loadMarks, type Marks, withMarks } from '@/core/library';
import { useApp } from '@/core/store';
import type { Id } from '@/core/types';
import { fold } from './fold';
import { createMatcher, type Matcher, type Term } from './matcher';
import { type Condition, type Edition, type Rule, ruleId, slugOf } from './types';

/**
 * One live copy of all rules for the whole app, so that a hundred RuleTerm on a screen cost one query.
 * It starts with the first component that needs it.
 */
let rows: (Rule | Condition)[] | null = null, plain: (Rule | Condition)[] | null = null, marks: Marks | null = null;
const listeners = new Set<() => void>();
let started = false;
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    const error = (e: unknown) => console.error('regelwerk', e), tell = () => { rows = plain && plain.map((e) => withMarks(e, marks)); listeners.forEach((f) => f()); };
    liveQuery(() => db.entities.where('kind').anyOf(['rule', 'condition']).toArray()).subscribe({ next: (r) => { plain = r.filter((e) => !e.deletedAt) as (Rule | Condition)[]; tell(); }, error });
    // stars belong to the campaign, so they are watched for the active one
    let seen: Id | null | undefined, stop: { unsubscribe(): void } | undefined;
    const watch = (c: Id | null) => { if (c === seen) return; seen = c; stop?.unsubscribe(); stop = liveQuery(() => loadMarks(c)).subscribe({ next: (m) => { if (JSON.stringify(m) !== JSON.stringify(marks)) { marks = m; tell(); } }, error }); };
    watch(useApp.getState().campaignId); useApp.subscribe((s) => watch(s.campaignId));
  }
  return () => { listeners.delete(cb); };
}

export interface Book {
  /** library rules and house rules of the campaign */
  rules: Rule[];
  library: Rule[];
  house: Rule[];
  conditions: Condition[];
  byId: Map<Id, Rule | Condition>;
  /** active house rules by the rule they change */
  changes: Map<Id, Rule[]>;
  find: (term: string) => Rule | Condition | undefined;
  match: Matcher;
}

export function buildBook(all: (Rule | Condition)[], campaignId: Id | null): Book {
  const mine = all.filter((e) => e.campaignId === null || e.campaignId === campaignId);
  const rules = mine.filter((e): e is Rule => e.kind === 'rule'), conditions = mine.filter((e): e is Condition => e.kind === 'condition');
  const house = rules.filter((e) => e.campaignId !== null || e.data.house), library = rules.filter((e) => !house.includes(e));
  const byId = new Map<Id, Rule | Condition>(mine.map((e) => [e.id, e]));
  const changes = new Map<Id, Rule[]>();
  for (const h of house) if (h.data.target && !h.data.inactive && h.data.mode !== 'neu') changes.set(h.data.target, [...(changes.get(h.data.target) ?? []), h]);
  const terms: Term[] = [];
  for (const e of library) for (const t of e.data.terms ?? [e.name]) terms.push({ text: t, id: e.id });
  for (const e of house) if (!e.data.inactive && !e.data.target && e.name.length > 3) terms.push({ text: e.name, id: e.id });
  for (const e of conditions) if (e.name.length > 2) terms.push({ text: e.name.toLowerCase(), id: e.id });
  const names = new Map<string, Rule | Condition>();
  for (const e of [...house, ...conditions, ...library]) names.set(fold(e.name), e);
  const match = createMatcher(terms);
  const find = (term: string) => byId.get(term) ?? byId.get(ruleId(term)) ?? names.get(fold(term)) ?? byId.get(match(term).find((s) => s.id)?.id ?? '');
  return { rules, library, house, conditions, byId, changes, find, match };
}

type Rows = (Rule | Condition)[];
let cache: { rows: Rows; campaign: Id | null; book: Book } | null = null;
/** undefined while loading. The same object for every component until something changes. */
export function useBook(): Book | undefined {
  const campaign = useCampaignId();
  const data = useSyncExternalStore(subscribe, () => rows, () => rows);
  return useMemo(() => {
    if (!data) return undefined;
    if (cache && cache.rows === data && cache.campaign === campaign) return cache.book;
    const book = buildBook(data, campaign);
    cache = { rows: data, campaign, book };
    return book;
  }, [data, campaign]);
}

/** Edition shown: own choice for this campaign, else the rules of the campaign. */
export function useEdition(): { edition: Edition; campaign: Edition; set: (e: Edition) => void } {
  const c = useCampaign();
  const own: Edition = c?.data.rules === '2014' ? '2014' : '2024';
  const [choice, setChoice] = useSetting<Edition | null>(`regelwerk:fassung:${c?.id ?? ''}`, null);
  return { edition: choice ?? own, campaign: own, set: (e) => setChoice(e === own ? null : e) };
}
export const hrefOf = (id: Id) => `#/m/regelwerk/${encodeURIComponent(id)}`;
export { slugOf };
