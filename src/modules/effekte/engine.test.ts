import { describe, expect, it } from 'vitest';
import { boltPath, clamp01, ease, effectLength, Engine, mix, ParticlePool, rng, RUNNERS } from './engine';
import { BUILTINS, resolveBuiltin, seedEffects } from './builtin';
import { Echo } from './fx';
import { STEP_DEFS } from './steps';
import { WEATHER_KINDS, WeatherField } from './weather';

/** Swallows every canvas call, but refuses NaN and negative radii like a browser does. */
const bad: string[] = [];
const fakeCtx = (): any => new Proxy({}, { get: (t: any, k: string) => k in t ? t[k] : k === 'getTransform' ? () => ({ a: 1, b: 0 }) : (...a: any[]) => { if (a.some((x) => typeof x === 'number' && !Number.isFinite(x))) bad.push(`${k}(${a})`); if (k === 'arc' && a[2] < 0 || k === 'ellipse' && (a[2] < 0 || a[3] < 0) || k === 'createRadialGradient' && (a[2] < 0 || a[5] < 0)) bad.push(`${k}(${a})`); return { addColorStop: (o: number, c: string) => { if (!(o >= 0 && o <= 1) || /NaN/.test(c)) bad.push(`stop ${o} ${c}`); } }; }, set: (t, k, v) => { t[k] = v; return true; } });

describe('engine', () => {
  it('reuses particles and never exceeds the pool', () => {
    const p = new ParticlePool(10);
    for (let i = 0; i < 25; i++) p.spawn({ life: i % 2 ? 100 : 300 });
    expect(p.live).toBe(10);
    p.step(150); expect(p.live).toBe(5);
    p.step(200); expect(p.live).toBe(0);
    p.spawn({ life: 50 }); expect(p.items.length).toBe(10);
  });
  it('lands falling particles once', () => {
    const p = new ParticlePool(), hits: number[] = [];
    p.spawn({ z: 2, vz: -4, g: 9, life: 5000, land: (q) => hits.push(q.z) });
    for (let i = 0; i < 100; i++) p.step(16);
    expect(hits).toEqual([0]); expect(p.live).toBe(0);
  });
  it('has easings from 0 to 1 and repeatable chance', () => {
    for (const f of [ease.out, ease.in, ease.inOut, ease.outExpo, ease.back]) { expect(f(0)).toBeCloseTo(0, 1); expect(f(1)).toBeCloseTo(1, 5); }
    expect(ease.hump(0)).toBe(0); expect(ease.hump(1)).toBe(0); expect(clamp01(7)).toBe(1);
    const a = rng(5), b = rng(5); expect([a(), a()]).toEqual([b(), b()]);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('keeps the ends of a bolt', () => { const [main] = boltPath([0, 0], [10, 0], rng(1)); expect(main[0]).toEqual([0, 0]); expect(main[main.length - 1]).toEqual([10, 0]); expect(main.length).toBeGreaterThan(30); });
  it('plays a calm fade with reduced motion', () => { const e = new Engine({ reduced: true, onShake: () => { throw new Error('no shake'); } }); e.play(BUILTINS[0].data, { to: [3, 3] }); expect(e.pool.live).toBe(0); expect(e.actors.length).toBe(1); e.step(1200); expect(e.busy).toBe(false); });
  it('stops one effect and leaves the other', () => { const e = new Engine({ seed: 2 }); const a = e.play(BUILTINS[0].data); e.play(BUILTINS[1].data); e.stop(a); expect(e.queue.length).toBeGreaterThan(0); expect(e.queue.every((q) => q.run !== a)).toBe(true); });
});

describe('built-in effects', () => {
  it('are at least 29 with plain ids and known steps', () => {
    expect(BUILTINS.length).toBeGreaterThanOrEqual(29);
    for (const b of BUILTINS) { expect(b.id).toMatch(/^[a-z-]+$/); for (const s of b.data.steps) expect(RUNNERS[s.type], `${b.id} ${s.type}`).toBeTypeOf('function'); }
    expect(STEP_DEFS.length).toBeGreaterThan(20);
  });
  it.each(BUILTINS.map((b) => [b.id, b] as const))('%s runs, paints valid shapes and ends', (_, b) => {
    const e = new Engine({ seed: 11, quality: 'mittel' }), ctx = fakeCtx(); let most = 0; bad.length = 0;
    e.play(b.data, { from: [2, 5], to: [9, 6] });
    for (let t = 0; t < effectLength(b.data) + 3500; t += 33) { e.step(33); e.draw(ctx, { x: 0, y: 0, zoom: 60 }); most = Math.max(most, e.pool.live); }
    expect(bad.slice(0, 3)).toEqual([]); expect(most).toBeGreaterThan(5); expect(e.busy).toBe(false);
  });
  it('resolves plain ids, entity ids, German names and the short names of the bestiary', () => {
    for (const n of ['feuerball', 'fx-feuerball', 'Feuerball']) expect(resolveBuiltin(n)?.effect.id).toBe('feuerball');
    expect(resolveBuiltin('Säure')?.effect.id).toBe('saeure');
    expect(resolveBuiltin('feuer')?.effect.id).toBe('feuerpfeil'); expect(resolveBuiltin('feuer', 4)).toMatchObject({ effect: { id: 'feuerball' }, size: 4 });
    for (const n of ['feuer', 'frost', 'blitz', 'gift', 'saeure', 'licht', 'schatten', 'schall', 'arkan']) { expect(resolveBuiltin(n), n).toBeTruthy(); expect(resolveBuiltin(n, 3), n).toBeTruthy(); }
    expect(resolveBuiltin('abc123')).toBeUndefined();
  });
  it('become library entities', async () => { const r = await seedEffects(); expect(r[0]).toMatchObject({ id: 'fx-feuerball', kind: 'effect', campaignId: null }); });
  it('drops the echo of the same picture', () => { const e = new Echo(); expect(e.fresh('a', [1, 1], 0)).toBe(true); expect(e.fresh('a', [1, 1], 100)).toBe(false); expect(e.fresh('a', [2, 1], 100)).toBe(true); expect(e.fresh('a', [1, 1], 900)).toBe(true); });
});

describe('weather', () => {
  it.each([...WEATHER_KINDS])('%s stays in its field and paints valid shapes', (k) => {
    const f = new WeatherField(k, 1200, 800, 'hoch', 1, 3), ctx = fakeCtx(); bad.length = 0;
    expect(f.bits.length).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) { f.step(33); if (i % 5 === 0) f.draw(ctx, { x: i / 10, y: -3, zoom: 60 }); }
    expect(bad.slice(0, 3)).toEqual([]); expect(f.bits.every((b) => b.x >= 0 && b.x < 1 && b.y >= 0 && b.y < 1)).toBe(true);
  });
});
