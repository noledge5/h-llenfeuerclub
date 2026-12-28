import { tokenImageOf } from '@/core/portrait';
import { SIZES } from '@/core/rules';
import type { Entity, MapData, Token } from '@/core/types';
import { generatorById, type GenResult } from './gen';
import { compile, storeDoc, type Spawn } from './model';
import { makeRng } from './rng';

/** Generator result as map data for the table, without the picture. Pure. */
export function mapDataOf(res: GenResult): MapData {
  const { doc } = res, g = generatorById(doc.gen?.type ?? '')!, hex = !!doc.gen?.opts.hex, { ambient, vision } = res.view ?? g;
  return { type: hex ? 'hex' : g.type, w: doc.w, h: doc.h, cell: cellFor(doc.w, doc.h), grid: { type: hex ? 'hex' : g.grid, visible: hex || g.grid !== 'keins', unit: g.unit }, background: {}, editor: storeDoc(doc), ...compile(doc), tokens: [], fog: { enabled: vision, ops: [] }, ambient, vision };
}
/** pixels per cell so that the picture stays within 4096 px */
export const cellFor = (w: number, h: number) => Math.max(8, Math.min(80, Math.floor(4096 / Math.max(w, h))));

/** Hidden figures on the places the generator chose. Bosses are the strongest that fit, one kind per room. */
export function tokensFor(spawns: Spawn[], monsters: Entity<any>[], cr: [number, number], seed = 1, folk?: string[]): Token[] {
  const any = monsters.filter((m) => m.data.cr >= cr[0] && m.data.cr <= cr[1]).sort((a, b) => a.data.cr - b.data.cr || a.name.localeCompare(b.name)); if (!any.length) return [];
  const own = folk ? any.filter((m) => folk.some((f) => String(m.data.type ?? '').toLowerCase().startsWith(f.toLowerCase()))) : any, fit = own.length ? own : any;
  const r = makeRng(seed), max = fit[fit.length - 1].data.cr, strong = fit.filter((m) => m.data.cr >= max * 0.7), weak = fit.filter((m) => m.data.cr <= Math.max(cr[0], max * 0.5)), rooms = new Map<string, Entity<any>>(), n = new Map<string, number>();
  return spawns.map((s, i) => { const key = `${s.room}-${s.role}`, m = rooms.get(key) ?? r.pick(s.role === 'boss' ? strong : weak.length ? weak : fit); rooms.set(key, m); const k = (n.get(m.id) ?? 0) + 1; n.set(m.id, k); return monsterToken(m, `g${i + 1}`, `${m.name} ${k}`, s.x, s.y); });
}
export const monsterToken = (m: Entity<any>, id: string, name: string, x: number, y: number): Token => ({ id, name, x, y, size: SIZES.find((q) => q.id === m.data.size)?.cells ?? 1, side: 'gegner', entityId: m.id, image: tokenImageOf(m), figureId: m.data.figureId, hp: m.data.hp, maxHp: m.data.hp, hidden: true, vision: { range: 60, dark: (m.data.senses?.dunkelsicht ?? 0) / 1.5 } });
