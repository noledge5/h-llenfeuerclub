import { newId } from '@/core/db';
import { SKILLS, abilityName, mod, signed } from '@/core/rules';
import type { Ability, CharacterData, Id, QuestData } from '@/core/types';

export type DialogueCondition =
  | { type: 'probe'; /** skill id or ability id */ skill: string; dc: number }
  | { type: 'haltung'; min?: number; max?: number }
  | { type: 'quest'; questId: Id; status: QuestData['status'] }
  | { type: 'merkmal'; flag: string; not?: boolean };
export type DialogueEffect =
  | { id: Id; type: 'haltung'; delta: number }
  | { id: Id; type: 'hinweis'; text: string }
  | { id: Id; type: 'quest'; questId: Id; status: QuestData['status'] }
  | { id: Id; type: 'merkmal'; flag: string };
export interface DialogueChoice { id: Id; text: string; to?: Id | null; /** target of a failed check */ failTo?: Id | null; condition?: DialogueCondition | null; effects?: DialogueEffect[]; /** effects of a failed check */ failEffects?: DialogueEffect[]; once?: boolean }
export interface DialogueNode { id: Id; text: string; /** stage direction, only for the game master */ note?: string; choices: DialogueChoice[] }
export interface DialogueData {
  npcId?: Id | null;
  /** name of the speaker without an entity */
  speaker?: string;
  start: Id;
  nodes: DialogueNode[];
  voice?: Voice;
  /** last time at the table */
  protocol?: { who: string; text: string }[];
}
export interface Voice { pitch: number; rate: number; name?: string }
export interface Context { attitude: number; flags: Set<string>; quests: Record<Id, string | undefined>; used: Set<Id> }

export function newDialogue(greeting = 'Guten Abend. Was führt euch zu mir?'): DialogueData {
  const a = newId(), b = newId();
  return { start: a, nodes: [
    { id: a, text: greeting, choices: [{ id: newId(), text: 'Wir suchen Arbeit.', to: b, effects: [] }, { id: newId(), text: 'Nur auf der Durchreise.', to: null, effects: [] }] },
    { id: b, text: 'Arbeit? Vielleicht habe ich da etwas für euch …', choices: [] },
  ] };
}
/** Data from imports or generators may lack parts. */
export function tidy(d: Partial<DialogueData> | undefined): DialogueData {
  const nodes = (d?.nodes ?? []).map((n) => ({ ...n, text: n.text ?? '', choices: n.choices ?? [] }));
  // fixed ids: an empty dialogue must look the same on every call, else edits miss their target
  if (!nodes.length) return { ...d, start: 'anfang', nodes: [{ id: 'anfang', text: 'Guten Abend. Was führt euch zu mir?', choices: [{ id: 'wahl-1', text: 'Nur auf der Durchreise.', to: null, effects: [] }] }] };
  return { ...d, nodes, start: nodes.some((n) => n.id === d!.start) ? d!.start! : nodes[0].id };
}
export const nodeById = (d: DialogueData, id?: Id | null) => d.nodes.find((n) => n.id === id);

/** Can the choice be taken right now? Checks are always possible, the dice decide. */
export function available(c: DialogueChoice, ctx: Context): boolean {
  if (c.once && ctx.used.has(c.id)) return false;
  const k = c.condition;
  if (!k || k.type === 'probe') return true;
  if (k.type === 'haltung') return ctx.attitude >= (k.min ?? -100) && ctx.attitude <= (k.max ?? 100);
  if (k.type === 'quest') return ctx.quests[k.questId] === k.status;
  return ctx.flags.has(k.flag.trim().toLowerCase()) !== !!k.not;
}
export interface Outcome { success: boolean; to: Id | null; effects: DialogueEffect[] }
/** `total` is the result of the check, if the choice has one. A failed check without its own branch ends in the normal one, but without the effects. */
export function resolve(c: DialogueChoice, total?: number): Outcome {
  const success = c.condition?.type === 'probe' ? (total ?? 0) >= c.condition.dc : true;
  return success ? { success, to: c.to ?? null, effects: c.effects ?? [] } : { success, to: c.failTo ?? null, effects: c.failEffects ?? [] };
}

const ABILITY_IDS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? (ABILITY_IDS.includes(id as Ability) ? abilityName(id as Ability) : id);
export function skillBonus(ch: Pick<CharacterData, 'abilities' | 'skills' | 'derived' | 'classes'>, skill: string): number {
  const s = SKILLS.find((x) => x.id === skill), ability = (s?.ability ?? skill) as Ability;
  const level = ch.classes?.reduce((n, c) => n + c.level, 0) || 1, pb = ch.derived?.pb ?? 2 + Math.floor((level - 1) / 4);
  return mod(ch.abilities?.[ability] ?? 10) + (s ? Math.floor((ch.skills?.[skill] ?? 0) * pb) : 0);
}
export function describe(k: DialogueCondition | null | undefined, questName: (id: Id) => string = () => 'Quest'): string {
  if (!k) return '';
  if (k.type === 'probe') return `${skillName(k.skill)} SG ${k.dc}`;
  if (k.type === 'haltung') return k.max !== undefined && k.min === undefined ? `Haltung höchstens ${signed(k.max)}` : k.max !== undefined ? `Haltung ${signed(k.min ?? 0)} bis ${signed(k.max)}` : `Haltung ab ${signed(k.min ?? 0)}`;
  if (k.type === 'quest') return `${questName(k.questId)}: ${QUEST_STATUS.find((s) => s.value === k.status)?.label ?? k.status}`;
  return k.not ? `Ohne Merkmal „${k.flag}“` : `Merkmal „${k.flag}“`;
}
export const QUEST_STATUS: { value: QuestData['status']; label: string }[] = [{ value: 'geruecht', label: 'Gerücht' }, { value: 'offen', label: 'Offen' }, { value: 'aktiv', label: 'Aktiv' }, { value: 'erledigt', label: 'Erledigt' }, { value: 'gescheitert', label: 'Gescheitert' }];

/** Problems the author should know about. */
export function problems(d: DialogueData): string[] {
  const out: string[] = [], seen = reach(d);
  for (const n of d.nodes) {
    const short = n.text.trim().slice(0, 28) || 'Ohne Text';
    if (!n.text.trim()) out.push('Eine Antwort hat noch keinen Text.');
    if (!seen.has(n.id)) out.push(`„${short}“ ist von keiner Wahl aus erreichbar.`);
    for (const c of n.choices) if (!c.text.trim()) out.push(`In „${short}“ hat eine Wahl keinen Text.`);
  }
  return [...new Set(out)];
}
function reach(d: DialogueData) {
  const seen = new Set<Id>([d.start]), queue = [d.start];
  while (queue.length) for (const c of nodeById(d, queue.shift())?.choices ?? []) for (const t of [c.to, c.failTo]) if (t && !seen.has(t) && nodeById(d, t)) { seen.add(t); queue.push(t); }
  return seen;
}

export const NODE_W = 264, ROW_H = 30, HEAD_H = 104, GAP_X = 92, GAP_Y = 26;
export const nodeHeight = (n: DialogueNode) => HEAD_H + Math.max(1, n.choices.length) * ROW_H + 8;
export interface Placed { node: DialogueNode; x: number; y: number; h: number; depth: number }
/** Columns by distance from the start, unreachable nodes in a last column. */
export function layout(d: DialogueData): { placed: Placed[]; width: number; height: number } {
  const depth = new Map<Id, number>([[d.start, 0]]), order: Id[] = [d.start], queue = [d.start];
  while (queue.length) { const id = queue.shift()!; for (const c of nodeById(d, id)?.choices ?? []) for (const t of [c.to, c.failTo]) if (t && !depth.has(t) && nodeById(d, t)) { depth.set(t, depth.get(id)! + 1); order.push(t); queue.push(t); } }
  const last = Math.max(0, ...depth.values());
  for (const n of d.nodes) if (!depth.has(n.id)) { depth.set(n.id, last + 1); order.push(n.id); }
  const cols = new Map<number, number>(), placed: Placed[] = [];
  for (const id of order) { const n = nodeById(d, id); if (!n) continue; const k = depth.get(id)!, y = cols.get(k) ?? 0, h = nodeHeight(n); placed.push({ node: n, x: k * (NODE_W + GAP_X), y, h, depth: k }); cols.set(k, y + h + GAP_Y); }
  const height = Math.max(200, ...cols.values());
  for (const p of placed) p.y += (height - cols.get(p.depth)!) / 2;
  return { placed, width: (Math.max(0, ...placed.map((p) => p.depth)) + 1) * (NODE_W + GAP_X), height };
}
