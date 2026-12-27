import { emit, on } from '@/core/bus';
import { DAY, formatDuration } from '@/core/clock';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { XP_BY_LEVEL } from '@/core/rules';
import type { Entity, Id, InventoryEntry, QuestData } from '@/core/types';

export type QuestType = QuestData['type'];
export type QuestStatus = QuestData['status'];
export type Quest = Entity<'quest'>;

export const QUEST_TYPES: { id: QuestType; label: string; color: string }[] = [
  { id: 'haupt', label: 'Hauptquest', color: '#b3262e' },
  { id: 'neben', label: 'Nebenquest', color: '#b5792a' },
  { id: 'persoenlich', label: 'Persönlich', color: '#6d4fc2' },
  { id: 'geheim', label: 'Geheim', color: '#2b2338' },
  { id: 'fraktion', label: 'Fraktion', color: '#1f7d66' },
  { id: 'wiederkehrend', label: 'Wiederkehrend', color: '#3560a8' },
];
export const typeInfo = (t: QuestType) => QUEST_TYPES.find((x) => x.id === t) ?? QUEST_TYPES[1];

export const QUEST_STATUS: { id: QuestStatus; label: string; color: string }[] = [
  { id: 'aktiv', label: 'Aktiv', color: 'var(--glut)' },
  { id: 'offen', label: 'Offen', color: 'var(--gold)' },
  { id: 'geruecht', label: 'Gerücht', color: 'var(--text-3)' },
  { id: 'erledigt', label: 'Erledigt', color: 'var(--gut)' },
  { id: 'gescheitert', label: 'Gescheitert', color: 'var(--blut)' },
];
export const statusInfo = (s: QuestStatus) => QUEST_STATUS.find((x) => x.id === s) ?? QUEST_STATUS[1];
export const isClosed = (s: QuestStatus) => s === 'erledigt' || s === 'gescheitert';

const rank = (q: Quest) => QUEST_STATUS.findIndex((s) => s.id === q.data.status) * 10 + QUEST_TYPES.findIndex((t) => t.id === q.data.type);
export const byImportance = (a: Quest, b: Quest) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'de');

/** Only the goals that must be done count. Without any, the optional ones do. */
export function progress(d: Pick<QuestData, 'goals' | 'status'>) {
  const goals = d.goals ?? [];
  const must = goals.filter((g) => !g.optional);
  const list = must.length ? must : goals;
  const done = list.filter((g) => g.done).length;
  return { done, total: list.length, ratio: d.status === 'erledigt' ? 1 : list.length ? done / list.length : 0, ready: list.length > 0 && done === list.length };
}

export function countdown(deadline: number | null | undefined, now: number) {
  if (deadline == null) return null;
  const left = deadline - now;
  return { left, overdue: left < 0, soon: left >= 0 && left <= DAY, text: left < 0 ? `${formatDuration(-left)} überfällig` : left === 0 ? 'jetzt fällig' : `noch ${formatDuration(left)}` };
}

export function rewardText(r: QuestData['reward']): string {
  const parts = [r?.xp ? `${r.xp} EP` : '', r?.gold ? `${r.gold} GM` : '', r?.itemIds?.length ? `${r.itemIds.length} ${r.itemIds.length === 1 ? 'Gegenstand' : 'Gegenstände'}` : '', r?.text ?? ''];
  return parts.filter(Boolean).join(' · ');
}

// ------------------------------------------------------------------ completing

export interface CompletionPlan {
  questId: Id;
  name: string;
  campaignId: Id | null;
  /** already divided: each hero gets this */
  heroes: { id: Id; name: string; xp: number; before: number }[];
  xpTotal: number;
  gold: number;
  items: { id: Id; name: string; to: Id | null }[];
  unlocks: { id: Id; name: string; on: boolean }[];
  /** the players see the unlocked quests at once */
  reveal: boolean;
  /** recurring quests go back on the board after this many days; null = stays done */
  repeatDays: number | null;
}

export const shareXp = (total: number, heads: number) => (heads > 0 ? Math.floor(Math.max(0, total) / heads) : 0);
export const levelForXp = (xp: number) => { let l = 1; for (let i = 0; i < XP_BY_LEVEL.length; i++) if (xp >= XP_BY_LEVEL[i]) l = i + 1; return l; };

export async function partyOf(campaignId: Id | null): Promise<Entity<'character'>[]> {
  if (!campaignId) return [];
  const c = (await db.entities.get(campaignId)) as Entity<'campaign'> | undefined;
  const listed = ((await db.entities.bulkGet(c?.data.party ?? [])) as (Entity<'character'> | undefined)[]).filter((e): e is Entity<'character'> => !!e && !e.deletedAt);
  if (listed.length) return listed;
  return (await db.entities.where('[campaignId+kind]').equals([campaignId, 'character']).toArray()).filter((e) => !e.deletedAt) as Entity<'character'>[];
}

/** What completing would do. The game master sees and changes it before anything happens. */
export async function planCompletion(questId: Id): Promise<CompletionPlan | undefined> {
  const q = (await db.entities.get(questId)) as Quest | undefined;
  if (!q) return undefined;
  const party = await partyOf(q.campaignId), r = q.data.reward ?? {};
  const each = shareXp(r.xp ?? 0, party.length);
  const items = ((await db.entities.bulkGet(r.itemIds ?? [])) as (Entity | undefined)[]).filter((e): e is Entity => !!e);
  const next = ((await db.entities.bulkGet(q.data.nextQuestIds ?? [])) as (Quest | undefined)[]).filter((e): e is Quest => !!e && !e.deletedAt && e.data.status === 'geruecht');
  return {
    questId, name: q.name, campaignId: q.campaignId, xpTotal: r.xp ?? 0, gold: r.gold ?? 0,
    heroes: party.map((h) => ({ id: h.id, name: h.name, xp: each, before: h.data.xp ?? 0 })),
    items: items.map((i) => ({ id: i.id, name: i.name, to: null })),
    unlocks: next.map((n) => ({ id: n.id, name: n.name, on: true })),
    reveal: q.visibility === 'players',
    repeatDays: q.data.type === 'wiederkehrend' ? (q.data.repeatDays ?? 7) : null,
  };
}

/** Does everything in one go and returns the way back. */
export async function completeQuest(plan: CompletionPlan): Promise<() => Promise<void>> {
  const before = (await db.entities.get(plan.questId)) as Quest | undefined;
  if (!before) return async () => {};
  const cid = plan.campaignId, from = Date.now();
  const campaign = cid ? ((await db.entities.get(cid)) as Entity<'campaign'> | undefined) : undefined;
  const now = campaign?.data.time ?? 0;
  await updateEntity<'quest'>(plan.questId, (q) => {
    q.data.status = 'erledigt';
    q.data.goals = q.data.goals.map((g) => (g.optional ? g : { ...g, done: true, hidden: false }));
    q.data.completedAt = now;
    q.data.timesDone = (q.data.timesDone ?? 0) + 1;
    if (plan.repeatDays) { q.data.status = 'offen'; q.data.goals = q.data.goals.map((g) => ({ ...g, done: false })); q.data.deadline = now + plan.repeatDays * DAY; }
  });
  const heroes = plan.heroes.filter((h) => h.xp > 0);
  for (const h of heroes) await updateEntity<'character'>(h.id, (e) => { e.data.xp = (e.data.xp ?? 0) + h.xp; });
  if (plan.gold && cid) await updateEntity<'campaign'>(cid, (c) => { c.data.gold = (c.data.gold ?? 0) + plan.gold; });
  const given: { hero: Id; entry: Id }[] = [];
  for (const i of plan.items) if (i.to) {
    const entry: InventoryEntry = { id: newId(), itemId: i.id, name: i.name, qty: 1 };
    given.push({ hero: i.to, entry: entry.id });
    await updateEntity<'character'>(i.to, (e) => { e.data.inventory = [...(e.data.inventory ?? []), entry]; });
  }
  const opened = plan.unlocks.filter((u) => u.on);
  const old = (await db.entities.bulkGet(opened.map((u) => u.id))) as (Quest | undefined)[];
  for (const u of opened) {
    await updateEntity<'quest'>(u.id, (q) => { q.data.status = 'offen'; if (plan.reveal && q.data.type !== 'geheim') q.visibility = 'players'; });
    emit('quest.updated', { questId: u.id, name: u.name, status: 'offen' }, cid);
  }
  const xp = heroes.reduce((s, h) => s + h.xp, 0);
  emit('quest.updated', { questId: plan.questId, name: plan.name, status: 'erledigt' }, cid);
  emit('quest.completed', { questId: plan.questId, name: plan.name, xp: xp || undefined, gold: plan.gold || undefined }, cid);
  if (plan.gold) emit('gold.changed', { amount: plan.gold, reason: `Quest „${plan.name}“` }, cid);
  for (const i of plan.items) emit('item.gained', { itemId: i.id, name: i.name, characterId: i.to ?? undefined }, cid);

  return async () => {
    await updateEntity<'quest'>(plan.questId, (q) => { q.data = structuredClone(before.data); });
    for (const h of heroes) await updateEntity<'character'>(h.id, (e) => { e.data.xp = Math.max(0, (e.data.xp ?? 0) - h.xp); });
    if (plan.gold && cid) await updateEntity<'campaign'>(cid, (c) => { c.data.gold = (c.data.gold ?? 0) - plan.gold; });
    for (const g of given) await updateEntity<'character'>(g.hero, (e) => { e.data.inventory = e.data.inventory.filter((x) => x.id !== g.entry); });
    for (const q of old) if (q) await updateEntity<'quest'>(q.id, (e) => { e.data.status = q.data.status; e.visibility = q.visibility; });
    // the report and the statistics must not count what was taken back
    const items = new Set(plan.items.map((i) => i.id));
    await db.log.where('at').aboveOrEqual(from).filter((r) => (r.type === 'quest.completed' && r.payload?.questId === plan.questId) || (r.type === 'gold.changed' && r.payload?.reason === `Quest „${plan.name}“`) || (r.type === 'item.gained' && items.has(r.payload?.itemId))).delete();
    emit('quest.updated', { questId: plan.questId, name: plan.name, status: before.data.status }, cid);
  };
}

/** Every status except "erledigt", which goes through completeQuest(). */
export async function setQuestStatus(id: Id, status: QuestStatus): Promise<() => Promise<void>> {
  const old = (await db.entities.get(id)) as Quest | undefined;
  if (!old) return async () => {};
  await updateEntity<'quest'>(id, { data: { status } });
  emit('quest.updated', { questId: id, name: old.name, status }, old.campaignId);
  return async () => { await updateEntity<'quest'>(id, { data: { status: old.data.status } }); emit('quest.updated', { questId: id, name: old.name, status: old.data.status }, old.campaignId); };
}
export async function toggleGoal(id: Id, goalId: Id) {
  const q = await updateEntity<'quest'>(id, (e) => { e.data.goals = e.data.goals.map((g) => (g.id === goalId ? { ...g, done: !g.done, hidden: g.done ? g.hidden : false } : g)); if (e.data.status === 'offen') e.data.status = 'aktiv'; });
  if (q) emit('quest.updated', { questId: id, name: q.name, status: q.data.status }, q.campaignId);
}
export const newQuest = (campaignId: Id | null, init: Partial<QuestData> = {}, name = 'Neue Quest') => createEntity('quest', { name, campaignId, data: { type: 'neben', status: 'offen', goals: [], reward: {}, ...init } });

/** Quests whose deadline lies in the span that just passed. */
export const expired = (quests: Quest[], from: number, to: number) => quests.filter((q) => q.data.deadline != null && !isClosed(q.data.status) && q.data.deadline > from && q.data.deadline <= to);
export function watchDeadlines(tell: (q: Quest) => void) {
  return on('time.advanced', async ({ time, oldTime }, msg) => {
    if (!msg.campaignId || time <= oldTime) return;
    const all = (await db.entities.where('[campaignId+kind]').equals([msg.campaignId, 'quest']).toArray()) as Quest[];
    expired(all.filter((q) => !q.deletedAt), oldTime, time).forEach(tell);
  });
}

// ------------------------------------------------------------------ chains

export interface ChainNode { id: Id; col: number; row: number }
/** Left to right by dependency. Circles are cut where they close. Only linked quests appear. */
export function layoutChains(quests: Pick<Quest, 'id' | 'data'>[]): { nodes: ChainNode[]; edges: { from: Id; to: Id }[]; cols: number; rows: number } {
  const ids = new Set(quests.map((q) => q.id));
  const next = new Map(quests.map((q) => [q.id, (q.data.nextQuestIds ?? []).filter((n) => ids.has(n) && n !== q.id)]));
  const hasParent = new Set([...next.values()].flat());
  const linked = quests.filter((q) => next.get(q.id)!.length || hasParent.has(q.id));
  const roots = linked.filter((q) => !hasParent.has(q.id));
  const col = new Map<Id, number>(), row = new Map<Id, number>();
  const depth = (id: Id, d: number, path: Set<Id>) => {
    if (path.has(id)) return;
    if ((col.get(id) ?? -1) < d) col.set(id, d);
    else if (col.has(id) && path.size) return;
    const p = new Set(path).add(id);
    next.get(id)!.forEach((n) => depth(n, d + 1, p));
  };
  let free = 0;
  const place = (id: Id): number => {
    if (row.has(id)) return row.get(id)!;
    row.set(id, -1);
    const kids = next.get(id)!.filter((n) => !row.has(n)).map(place).filter((r) => r >= 0);
    const r = kids.length ? kids.reduce((a, b) => a + b, 0) / kids.length : free++;
    row.set(id, r);
    return r;
  };
  for (const q of [...roots, ...linked]) if (!col.has(q.id)) { depth(q.id, 0, new Set()); place(q.id); }
  for (const q of linked) if (!row.has(q.id)) place(q.id);
  return {
    nodes: linked.map((q) => ({ id: q.id, col: col.get(q.id) ?? 0, row: row.get(q.id) ?? 0 })),
    edges: linked.flatMap((q) => next.get(q.id)!.map((to) => ({ from: q.id, to }))),
    cols: Math.max(0, ...col.values()) + 1, rows: Math.max(1, free),
  };
}

/** Stable number from an id: rotation and torn edge of a note stay the same every time. */
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
