import { hasGenerator, registerGenerator } from '@/core/generate';
import { db } from '@/core/db';
import type { Entity } from '@/core/types';
import { drawIndex, newSeed, resolve, runSpec, seedRng, type Ctx, type GenResult, type RowIn, type Vars } from './engine';
import { GENERATORS, metaOf } from './meta';

const load = () => import('./data');
export const defaults = (id: string): Vars => Object.fromEntries((metaOf(id)?.options ?? []).map((o) => [o.key, o.start]));

export async function runGenerator(id: string, opts: Vars = {}, o: { seed?: string; prev?: GenResult; keep?: Set<string> } = {}): Promise<GenResult> {
  const { TABLES, SPECS } = await load();
  return runSpec(id, SPECS[id], (n) => TABLES[n], { ...defaults(id), ...opts }, o);
}
/** Called once at boot. The big tables stay in their own chunk until somebody rolls. */
export function registerAll() {
  for (const g of GENERATORS) {
    if ((g.id === 'npc' || g.id === 'name' || g.id === 'monster') && hasGenerator(g.id)) continue;
    registerGenerator({ id: g.id, title: g.title, group: g.group, run: (opts) => runGenerator(g.id, opts) });
  }
}

/** Own tables of the campaign and the library by name, built-in tables behind them. */
export async function ownLookup(campaignId: string | null): Promise<Ctx['lookup']> {
  const [{ TABLES }, own] = await Promise.all([load(), db.entities.where('kind').equals('table').toArray() as Promise<Entity<'table'>[]>]);
  const map = new Map<string, RowIn[]>();
  for (const t of own) if (!t.deletedAt && (t.campaignId === null || t.campaignId === campaignId)) map.set(t.name.trim().toLowerCase(), t.data.rows);
  return (n) => map.get(n.trim().toLowerCase()) ?? TABLES[n];
}
export interface OwnRoll { index: number; text: string; missing: string[] }
export async function rollOwn(table: Entity<'table'>, vars: Vars = {}, seed = newSeed()): Promise<OwnRoll> {
  const lookup = await ownLookup(table.campaignId ?? null), missing = new Set<string>();
  const ctx: Ctx = { rng: seedRng(seed), lookup, vars: { ...vars }, missing, used: new Map() };
  const index = drawIndex(table.data.rows, ctx, table.name.toLowerCase());
  const text = index < 0 ? '' : resolve(table.data.rows[index].text, ctx);
  return { index, text, missing: [...missing] };
}
