/**
 * Effects and weather on top of a map. Both layers are transparent canvases that never catch the pointer.
 *   <EffectLayer mapId camera width height />     camera = { x, y, zoom }, screen px = (cell - camera.x) * zoom
 *   <WeatherLayer kind camera width height />
 * `size` in fx.play is the radius of the area in cells. Effects of other windows arrive over a channel (see manifest boot).
 */
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { on } from '@/core/bus';
import { db } from '@/core/db';
import { useSetting } from '@/core/hooks';
import { sound } from '@/core/sound';
import type { EffectData, Id, MapData } from '@/core/types';
import { mapForPlayers } from '@/core/visibility';
import { type Camera, Engine, type Quality, QUALITY, type Vec } from './engine';
import { damageShow, defeatShow, Echo, flourish, FX_EVENTS, fxChannel, type FxEvent, type FxMessage, healShow, onShowOnly, resolveEffect, takeWaiting, tokenOf } from './fx';
import './steps';
import { WeatherField, weatherKind } from './weather';

const query = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
const watchMotion = (cb: () => void) => { query?.addEventListener('change', cb); return () => query?.removeEventListener('change', cb); };
/** System setting or the switch of the app. */
export function useReducedMotion() { const sys = useSyncExternalStore(watchMotion, () => !!query?.matches), [own] = useSetting<string>('bewegung', 'system'); return sys || own === 'ruhig'; }
export function useQuality(): Quality { const [q] = useSetting<Quality>('leistung', 'hoch'); return QUALITY[q] ? q : 'hoch'; }

const FILL = { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } as const;
export function fit(c: HTMLCanvasElement, w: number, h: number, q: Quality) {
  const dpr = Math.min(QUALITY[q].dpr, window.devicePixelRatio || 1), W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  return dpr;
}

export interface EffectLayerProps { mapId?: Id | null; camera: Camera; width: number; height: number; /** hidden figures stay secret; found out by itself */ players?: boolean; /** draw rings for map.ping; the virtual tabletop draws its own */ pings?: boolean; /** the map itself, when it is not an entry of the database (a replay). Then the layer listens to showOnly() alone. */ readMap?: () => MapData | undefined; /** px offsets while the table shakes. Default: moves the table element */ onShake?: (dx: number, dy: number) => void; /** the canvas after each picture, null when nothing is left to see. For views that show it elsewhere (3D). */ onFrame?: (c: HTMLCanvasElement | null) => void }
export function EffectLayer({ mapId, camera, width, height, players, pings = false, onShake, onFrame, readMap: given }: EffectLayerProps) {
  const canvas = useRef<HTMLCanvasElement>(null), quality = useQuality(), reduced = useReducedMotion();
  const live = useRef({ camera, width, height, quality, onShake, onFrame }); live.current = { camera, width, height, quality, onShake, onFrame };
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    const c = canvas.current!, ctx = c.getContext('2d')!, echo = new Echo(), hits = new Map<string, { at: number; n: number }>();
    const forPlayers = players ?? (location.hash.startsWith('#/spieler') || !!c.closest('.spieler'));
    let raf = 0, last = 0, dead = false, shake = { power: 0, until: 0, ms: 1 };
    const engine = new Engine({ quality, reduced, onSound: (id) => { if (!forPlayers) sound.sfx(id); }, onShake: (power, ms) => { shake = { power: Math.min(18, power), until: performance.now() + ms, ms }; } });
    const table = () => c.closest<HTMLElement>('.st-tisch') ?? c.parentElement;
    const move = (x: number, y: number) => { const f = live.current.onShake; if (f) f(x, y); else { const el = table(); if (el) el.style.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : ''; } };
    const frame = (now: number) => {
      const { camera: cam, width: w, height: h, quality: q } = live.current;
      raf = 0;
      if (QUALITY[q].fps < 60 && now - last < 30) { raf = requestAnimationFrame(frame); return; }
      engine.step(Math.min(50, now - last)); last = now;
      const dpr = fit(c, w, h, q);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
      if (shake.power) { const left = (shake.until - now) / shake.ms; if (left > 0) move(Math.sin(now * 0.09) * shake.power * left * 0.5, Math.cos(now * 0.113) * shake.power * left * 0.5); else { shake.power = 0; move(0, 0); } }
      if (engine.busy || shake.power) { engine.draw(ctx, cam, dpr); raf = requestAnimationFrame(frame); }
      live.current.onFrame?.(engine.busy ? c : null);
    };
    const run = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    wake.current = run;
    const readMap = async (): Promise<MapData | undefined> => { if (given) return given(); const e = mapId ? await db.entities.get(mapId) : undefined; return e?.kind === 'map' ? (forPlayers ? mapForPlayers(e.data) : e.data) : undefined; };
    const start = (data: EffectData, o: { from?: Vec; to?: Vec; size?: number }) => { if (!dead) { engine.play(data, { ...o, size: o.size && Math.min(12, o.size) }); run(); } };

    const handle = async (type: FxEvent, p: any) => {
      if ((given && p.mapId !== mapId) || (p.mapId && mapId && p.mapId !== mapId)) return;
      if (type === 'fx.play') {
        const fx = await resolveEffect(p.effect, p.size), to: Vec | undefined = p.to ?? p.from;
        if (!fx || dead) return;
        if (!to) return start(fx.data, { to: [live.current.camera.x + live.current.width / live.current.camera.zoom / 2, live.current.camera.y + live.current.height / live.current.camera.zoom / 2], size: fx.size });
        if (echo.fresh(fx.id, to, performance.now())) start(fx.data, { from: p.from, to, size: fx.size });
        return;
      }
      const map = await readMap();
      if (dead) return;
      if (type === 'spell.cast') {
        const spell = p.spellId ? await db.entities.get(p.spellId) : undefined, d = spell?.data, unit = map?.grid?.unit || 1.5;
        const name = p.effect ?? d?.effect ?? d?.damage?.[0]?.type ?? (d?.heal ? 'heilung' : 'runenkreis'), size = p.size ?? (d?.area?.size ? d.area.size / unit : undefined);
        const fx = await resolveEffect(name, size), who = p.from ? undefined : tokenOf(map, { entityId: p.casterId }), from: Vec | undefined = p.from ?? (who && [who.x, who.y]);
        if (!fx || dead) return;
        const self = !p.to && (d?.rangeM === 0 || d?.area?.shape === 'aura'), to: Vec | undefined = p.to ?? (self ? from : undefined);
        if (to) { if (echo.fresh(fx.id, to, performance.now())) start(fx.data, { from, to, size: fx.size }); return; }
        // no target yet: a sign at the caster, unless the combat sends the full picture right after
        if (from && echo.fresh(`wink-${fx.id}`, from, performance.now())) start(flourish(fx.data), { to: from });
        return;
      }
      const t = tokenOf(map, p);
      if (!t) return;
      const at: Vec = [t.x, t.y], now = performance.now();
      if (type === 'creature.damaged' && p.amount > 0) { const h = hits.get(t.id), n = h && now - h.at < 700 ? h.n + 1 : 0; hits.set(t.id, { at: now, n }); damageShow(engine, t, p, at, n % 4); }
      else if (type === 'creature.healed' && p.amount > 0) healShow(engine, t, p.amount, at);
      else if (type === 'creature.defeated') defeatShow(engine, t, p, at);
      run();
    };
    const off = given ? [onShowOnly((type, p) => void handle(type, p))] : FX_EVENTS.map((type) => on(type, (p) => void handle(type, p)));
    const far = (e: MessageEvent<FxMessage>) => { if (FX_EVENTS.includes(e.data?.type)) void handle(e.data.type, e.data.payload); };
    if (!given) fxChannel?.addEventListener('message', far);
    if (pings) off.push(on('map.ping', (p) => { if (mapId && p.mapId !== mapId) return; const c1 = p.color ?? '#ffc27a'; engine.play({ radius: 1, steps: [0, 420, 840].map((delay) => ({ type: 'schockwelle', delay, duration: 900, size: 1.8, count: 1, color: c1, color2: '#ffffff' })) }, { to: [p.x, p.y] }); if (p.by) engine.text(p.x, p.y - 0.6, p.by, { color: c1, size: 0.5, life: 2200 }); run(); }));
    const wait = setTimeout(() => { const w = !forPlayers && mapId ? takeWaiting(mapId) : null; if (w) void handle('fx.play', w); }, 700);
    return () => { dead = true; clearTimeout(wait); cancelAnimationFrame(raf); off.forEach((f) => f()); fxChannel?.removeEventListener('message', far); if (shake.power) move(0, 0); };
  }, [mapId, quality, reduced, players, pings]);
  return <canvas ref={canvas} className="fx-ebene" style={FILL} aria-hidden />;
}

export interface WeatherLayerProps { kind: string; camera: Camera; width: number; height: number; /** 0 … 1.5 */ intensity?: number }
export function WeatherLayer({ kind, camera, width, height, intensity = 1 }: WeatherLayerProps) {
  const canvas = useRef<HTMLCanvasElement>(null), quality = useQuality(), reduced = useReducedMotion();
  const view = useRef({ camera, width, height }); view.current = { camera, width, height };
  const W = Math.ceil(width / 200) * 200, H = Math.ceil(height / 200) * 200;
  const field = useMemo(() => new WeatherField(weatherKind(kind), W, H, quality, intensity), [kind, W, H, quality, intensity]);
  const paint = useRef(() => {});
  paint.current = () => { const c = canvas.current; if (!c) return; const v = view.current, dpr = fit(c, v.width, v.height, quality), ctx = c.getContext('2d')!; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.width, v.height); field.draw(ctx, v.camera); };
  useEffect(() => {
    if (reduced) { field.step(16); paint.current(); return; }
    let raf = 0, last = performance.now();
    const gap = quality === 'hoch' ? 0 : 30;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (now - last < gap) return; field.step(Math.min(60, now - last)); last = now; paint.current(); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [field, reduced, quality]);
  // a still picture follows the camera
  useEffect(() => { if (reduced) paint.current(); }, [reduced, camera, width, height]);
  return <canvas ref={canvas} className="fx-wetter" style={FILL} aria-hidden />;
}
