/** Everything between the bus and the engine: relay to other windows, names to effects, tokens to positions. */
import { emit, on, type BusEvents } from '@/core/bus';
import { db } from '@/core/db';
import type { EffectData, Id, MapData, Token } from '@/core/types';
import { damageColor, resolveBuiltin } from './builtin';
import { DEFAULT_RADIUS, type Engine, type Vec } from './engine';
import { newStep } from './steps';

export type FxEvent = 'fx.play' | 'spell.cast' | 'creature.damaged' | 'creature.healed' | 'creature.defeated';
export const FX_EVENTS: FxEvent[] = ['fx.play', 'spell.cast', 'creature.damaged', 'creature.healed', 'creature.defeated'];
export interface FxMessage { type: FxEvent; payload: any }
export const fxChannel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hfc-fx');
/** What a picture needs. Names and hit points stay out of the message. */
const strip = (p: any) => Object.fromEntries(['effect', 'spellId', 'casterId', 'mapId', 'from', 'to', 'size', 'entityId', 'tokenId', 'amount', 'type', 'crit', 'boss', 'side'].filter((k) => p[k] !== undefined).map((k) => [k, p[k]]));
/** The bus lives in one page, so the beamer window gets the effects over a channel. */
export function relayEffects() { if (fxChannel) for (const type of FX_EVENTS) on(type, (payload) => fxChannel.postMessage({ type, payload: strip(payload) } satisfies FxMessage)); }

/** Pictures only: a replay shows effects without telling the app that something happened. Goes to the layers with this map id, not over the bus. */
const leinwaende = new Set<(type: FxEvent, p: any) => void>();
export const showOnly = (type: FxEvent, p: any) => leinwaende.forEach((f) => f(type, p));
export const onShowOnly = (f: (type: FxEvent, p: any) => void) => { leinwaende.add(f); return () => { leinwaende.delete(f); }; };

/** "Am Spieltisch abspielen": plays where the table is open and once more as soon as it opens. */
let waiting: { p: BusEvents['fx.play']; at: number } | null = null;
export function playAtTable(p: BusEvents['fx.play']) { waiting = { p, at: Date.now() }; emit('fx.play', p); }
export const takeWaiting = (mapId: Id) => { const w = waiting; if (!w || w.p.mapId !== mapId || Date.now() - w.at > 20_000) return null; waiting = null; return w.p; };

export async function resolveEffect(name: string, size?: number): Promise<{ id: string; data: EffectData; size?: number } | undefined> {
  // own entities first, but the shipped version of a built-in always wins over a stale copy in the database
  const b = resolveBuiltin(name, size);
  if (b) return { id: b.effect.id, data: b.effect.data, size: b.size };
  const e = await db.entities.get(name);
  return e?.kind === 'effect' && !e.deletedAt ? { id: e.id, data: e.data as EffectData, size } : undefined;
}
export const tokenOf = (map: MapData | undefined, p: { tokenId?: Id | null; entityId?: Id | null }): Token | undefined => map?.tokens?.find((t) => t.id === p.tokenId) ?? (p.tokenId ? undefined : map?.tokens?.find((t) => !!p.entityId && t.entityId === p.entityId));

/** Drops an effect that arrives twice: the combat reports the spell and the picture. */
export class Echo {
  private last = new Map<string, number>();
  fresh(id: string, to: Vec | undefined, now: number, gap = 260) {
    const key = `${id}:${to ? to.map((v) => v.toFixed(1)).join() : ''}`, old = this.last.get(key);
    if (this.last.size > 60) this.last.clear();
    this.last.set(key, now);
    return old === undefined || now - old > gap;
  }
}

const step = newStep;
export function damageShow(e: Engine, t: Token, p: BusEvents['creature.damaged'], at: Vec, stack: number) {
  const c = damageColor(p.type), r = (t.size || 1) / 2, big = p.crit ? 1.6 : 1;
  if (!e.reduced) e.play({ radius: 1, steps: [
    step('leuchten', { duration: 240, size: 1.5 * big, color: c, color2: '#ffffff' }), step('ausbruch', { form: 'funken', size: 1.5 * big, count: 20 * big, color: c, color2: '#ffffff' }),
    ...(p.crit ? [step('schockwelle', { duration: 460, size: 2.2, count: 2, color: c, color2: '#ffffff', shake: 7 })] : []),
  ] }, { to: at, size: r * 2 });
  e.text(at[0], at[1] - r * 0.5 - stack * 0.55, `−${p.amount}`, { color: c, size: Math.min(1.5, (p.crit ? 0.95 : 0.62) * Math.max(1, r * 1.5)), crit: p.crit, note: p.crit ? 'Kritisch!' : undefined, life: p.crit ? 1900 : 1500 });
}
export function healShow(e: Engine, t: Token, amount: number, at: Vec) {
  const r = (t.size || 1) / 2;
  if (!e.reduced) e.play({ radius: 1, steps: [step('leuchten', { duration: 700, size: 1.3, color: '#4fcf86', color2: '#eafff2' }), step('symbole', { form: 'plus', size: 0.9, count: 7, duration: 700, color: '#74d39a', color2: '#eafff2' })] }, { to: at, size: r * 2 });
  e.text(at[0], at[1] - r * 0.5, `+${amount}`, { color: '#8df0b3', size: 0.62 * Math.max(1, r * 1.5) });
}
/** Heroes leave light behind, everybody else falls to ash and lets a soul go. */
export function defeatShow(e: Engine, t: Token, p: { side?: string; boss?: boolean }, at: Vec) {
  const hero = (p.side ?? t.side) === 'held', r = Math.max(0.5, (t.size || 1) / 2);
  const steps = hero ? [step('saeule', { duration: 1600, size: 0.9, color: '#8fb6ff', color2: '#ffffff' }), step('symbole', { form: 'feder', duration: 1600, count: 9, size: 1, speed: 0.6, color: '#8fb6ff', color2: '#ffffff' })]
    : [step('ausbruch', { form: 'rauch', duration: 900, size: 1.5, count: 18, color: '#2b2733', color2: '#8d8799' }), step('wolke', { form: 'glut', duration: 1100, size: 0.9, count: 14, color: '#3a3543', color2: '#76707f' }), step('geister', { delay: 160, duration: 1700, size: 0.6, count: p.boss ? 5 : 1, color: '#8a7ba6', color2: '#ece6ff' })];
  if (p.boss) steps.push(step('schockwelle', { duration: 1000, size: 4, count: 3, color: '#ff8a3c', color2: '#ffffff', shake: 16 }), step('explosion', { duration: 900, size: 2, count: 80, color: '#8a4be0', color2: '#ffe9ff' }));
  e.play({ radius: 1, steps }, { to: at, size: r * 2 });
}
/** Small flourish at the caster when a spell has no target on the map. */
export const flourish = (data: EffectData): EffectData => {
  const main = data.steps.find((s) => s.type !== 'leuchten' && s.type !== 'sog') ?? data.steps[0], c = main?.color ?? '#d18cff', c2 = main?.color2 ?? '#ffffff';
  return { radius: DEFAULT_RADIUS, sound: data.sound, steps: [step('runen', { duration: 1200, size: 0.95, count: 5, speed: 2, color: c, color2: c2 }), step('funkeln', { duration: 1000, size: 0.8, count: 26, color: c, color2: c2 }), step('schockwelle', { delay: 300, duration: 520, size: 1.5, color: c, color2: c2 })] };
};
