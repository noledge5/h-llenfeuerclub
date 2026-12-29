import { gespann, zieheMit } from '@/core/gestalt';
import { newId } from '@/core/db';
import type { FogOp, Id, Light, MapData, MapObject, Pt, Token, Wall } from '@/core/types';
import { cellsIn, hits, outline, type Shape, type Template } from './flaechen';
import { covered, paintFog, readExplored, SAMPLES, tracePolygon } from './nebel';
import { cellAt, cellCenter, hexCenter, metres, neighbours, pathLength, reachable, snap, type DiagonalRule, type Reach } from './raster';
import { blocked, DAYLIGHT, visibility, visibleFor, type Shine, type Viewer } from './sicht';
import { legeSchilder, type Wer } from './schilder';
import { canvas, clearSprites, drawDoor, drawObject, drawWallLines, grain, gridPath, ground, hexPath, lookOf, NO_LOOK, OBJECTS, pill as paintPill, rgb, rgba, SIDE, sprite, stains, textWidth, TITLE_FONT, tokenInfo, WALL_COLOR } from './zeichnen';

/** Screen px = (cell - camera) * zoom. */
export interface Camera { x: number; y: number; zoom: number }
export type Tool = 'auswahl' | 'hand' | 'zeichnen' | 'messen' | 'flaeche' | 'licht' | 'nebel' | 'wand' | 'objekt' | 'zone' | 'ping';
type ZoneType = NonNullable<MapData['zones']>[number]['type'];
export interface ToolSettings {
  fogShape: 'pinsel' | 'rechteck' | 'flaeche'; fogShow: boolean; fogSize: number;
  wallKind: Wall['kind'] | 'loeschen';
  drawColor: string; drawWidth: number; drawMode: 'fest' | 'fluechtig' | 'loeschen'; drawDm: boolean;
  shape: Shape; size: number; width: number; color: string;
  light: string; objectType: MapObject['type']; zone: ZoneType | 'loeschen';
  diagonal: DiagonalRule; snap: boolean; collide: boolean; names: boolean;
}
export const SETTINGS: ToolSettings = {
  fogShape: 'pinsel', fogShow: true, fogSize: 2, wallKind: 'wand', drawColor: '#ffc27a', drawWidth: 0.1, drawMode: 'fest', drawDm: false,
  shape: 'kegel', size: 3, width: 1, color: '#ff8a3c', light: 'fackel', objectType: 'truhe', zone: 'schwierig', diagonal: 'einfach', snap: true, collide: true, names: true,
};
/** Radii in cells: 4 = 6 m. Torch, candle and lantern follow the SRD. */
export const LIGHTS: { id: string; name: string; bright: number; dim: number; color: string; flicker: Light['flicker'] }[] = [
  { id: 'kerze', name: 'Kerze', bright: 1, dim: 2, color: '#ffc46b', flicker: 'fackel' }, { id: 'fackel', name: 'Fackel', bright: 4, dim: 8, color: '#ffab5c', flicker: 'fackel' },
  { id: 'laterne', name: 'Laterne', bright: 6, dim: 12, color: '#ffd28a', flicker: 'keins' }, { id: 'feuer', name: 'Lagerfeuer', bright: 5, dim: 9, color: '#ff8a3c', flicker: 'fackel' },
  { id: 'magie', name: 'Magisches Licht', bright: 4, dim: 8, color: '#b48cff', flicker: 'magie' }, { id: 'mond', name: 'Mondlicht', bright: 5, dim: 10, color: '#9db9ff', flicker: 'keins' }, { id: 'gift', name: 'Fauliger Schein', bright: 3, dim: 6, color: '#8fdc7a', flicker: 'magie' },
];

export interface TischEvents {
  change: (label: string, fn: (d: MapData) => void, opts?: { undo?: boolean }) => void;
  select?: (ids: Id[]) => void;
  camera?: (c: Camera) => void;
  door?: (w: Wall) => void;
  object?: (o: MapObject, fresh: boolean) => void;
  light?: (id: Id) => void;
  template?: (t: Template, hit: Token[]) => void;
  moved?: (t: Token, path: Pt[]) => void;
  ping?: (x: number, y: number) => void;
  hover?: (t: Token | null) => void;
}
/**
 * A view that puts the table into space (3D). The table then paints its layers over the whole map, as textures for the view,
 * and leaves camera, figures and labels to it. Tools, ways, sight and secrets work the same in both.
 */
export interface Space {
  /** pixels per cell of the painted layers */
  scale(m: MapData): number;
  /** cell under the pointer */
  locate(e: { clientX: number; clientY: number }): Pt;
  /** after painting: which layers are new */
  painted(d: Record<'ground' | 'figures' | 'light' | 'fog' | 'over', boolean>): void;
  look(x: number, y: number, /** cells across the window */ across?: number): void;
  fit(smooth: boolean): void;
  zoomBy(k: number): void;
  centre(): Pt;
  ping(p: { x: number; y: number; color: string; by?: string }): void;
  /** objects that the view builds itself */
  builds(o: MapObject): boolean;
}
export interface Note { x: number; y: number; text: string; color: string }
interface Ping { x: number; y: number; at: number; color: string; by?: string }
type Drag =
  | { k: 'pan'; x: number; y: number; at: Pt; cam: Camera; click?: () => void }
  | { k: 'tokens'; lead: Token; grab: Pt; ids: Id[]; from: Map<Id, Pt>; marks: Pt[]; path: Pt[]; bad: boolean; moved: boolean; wish: Pt }
  | { k: 'box'; a: Pt; b: Pt; add: boolean }
  | { k: 'fog'; op: FogOp } | { k: 'wall'; a: Pt; b: Pt; moved: boolean } | { k: 'draw'; points: Pt[] } | { k: 'messen'; points: Pt[] }
  | { k: 'flaeche'; t: Template } | { k: 'zone'; a: Pt; b: Pt } | { k: 'licht'; id: Id; at: Pt; moved: boolean } | { k: 'objekt'; o: MapObject; at: Pt; moved: boolean }
  | { k: 'pinch'; d: number; mid: Pt; cam: Camera };

const LIVE_MS = 260;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number) => 1 - (1 - t) ** 3;

/** Figures through whose eyes the players look: their own, or all heroes together. */
export function eyes(m: MapData, characterId?: Id | null): Token[] {
  const heroes = m.tokens.filter((t) => t.side === 'held' && !t.hidden);
  const own = characterId ? heroes.filter((t) => t.entityId === characterId) : [];
  const all = own.length ? own : heroes, alive = all.filter((t) => !t.dead);
  return alive.length ? alive : all;
}
const FAR = 60;
export function viewersOf(m: MapData, characterId?: Id | null, at: (t: Token) => Pt = (t) => [t.x, t.y], poly: (x: number, y: number, r: number) => Pt[] = (x, y, r) => visibility(x, y, r, m.walls)): Viewer[] {
  return eyes(m, characterId).map((t) => { const [x, y] = at(t), range = t.vision?.range || FAR; return { x, y, range, dark: t.vision?.dark ?? 0, poly: poly(x, y, Math.min(range, m.w + m.h)) }; });
}
export function shinesOf(m: MapData, at: (t: Token) => Pt = (t) => [t.x, t.y], poly: (x: number, y: number, r: number) => Pt[] = (x, y, r) => visibility(x, y, r, m.walls)): Shine[] {
  const out: Shine[] = [];
  for (const l of m.lights) {
    if (!l.on) continue;
    const t = l.tokenId ? m.tokens.find((k) => k.id === l.tokenId) : undefined;
    if (l.tokenId && !t) continue;
    const [x, y] = t ? at(t) : [l.x, l.y];
    out.push({ light: l, x, y, poly: poly(x, y, Math.max(l.dim, l.bright)) });
  }
  return out;
}

/** The interactive table: six stacked canvases, drawn only when something changes. */
export class Tisch {
  cam: Camera = { x: 0, y: 0, zoom: 40 };
  W = 1; H = 1;
  map?: MapData;
  tool: Tool = 'auswahl';
  set: ToolSettings = { ...SETTINGS };
  selection = new Set<Id>();
  /** picked light or template, for the highlight */
  picked: Id | null = null;
  showWalls = false;
  autoFit = true;
  private host: HTMLElement; private ev: TischEvents; private role: 'dm' | 'spieler'; private character?: Id | null; private interactive: boolean;
  private load: (id: Id) => Promise<string | undefined>;
  private g: HTMLCanvasElement; private f: HTMLCanvasElement; private l: HTMLCanvasElement; private w: HTMLCanvasElement; private n: HTMLCanvasElement; private o: HTMLCanvasElement;
  private dirty = { ground: true, figures: true, light: true, fog: true, over: true };
  private raf = 0; private timer: any = 0; private lastLight = 0;
  private ro: ResizeObserver;
  private back?: HTMLCanvasElement | HTMLImageElement; private backKey = '';
  private images = new Map<Id, HTMLImageElement | null>(); private pictures = new Map<Id, Id>();
  private live = new Map<Id, Pt>(); private anim = new Map<Id, { from: Pt; to: Pt; t0: number }>(); private flight?: { from: Camera; to: Camera; t0: number };
  private polys = new Map<string, { poly: Pt[]; path: Path2D }>(); private edges = new Map<string, boolean>(); private wallKey = '';
  private explored?: { text: string; c: HTMLCanvasElement };
  private pings: Ping[] = []; private active: Id | null = null; private reach: { key: string; cells: Reach[]; range: number } | null = null;
  private drag: Drag | null = null; private chain: Pt[] = []; private mouse: Pt | null = null; private pointers = new Map<number, Pt>(); private hover: Id | null = null; private space = false;
  private seen = canvas(1, 1); private lit = canvas(1, 1); private manual = canvas(1, 1); private mist?: HTMLCanvasElement; private hatch = new Map<string, CanvasPattern>();
  private off: (() => void)[] = []; private dead = false; private room?: Space;
  /** short texts on the ground (distances, sizes). Only filled in space, the view shows them upright. */
  notes: Note[] = [];

  constructor(host: HTMLElement, o: { role: 'dm' | 'spieler'; characterId?: Id | null; interactive?: boolean; events: TischEvents; loadAsset: (id: Id) => Promise<string | undefined>; space?: Space }) {
    this.room = o.space; this.host = host; this.role = o.role; this.character = o.characterId; this.interactive = o.interactive ?? true; this.ev = o.events; this.load = o.loadAsset;
    const layer = (cls: string) => { const c = document.createElement('canvas'); c.className = `st-ebene ${cls}`; c.setAttribute('aria-hidden', 'true'); if (!o.space) host.append(c); return c; };
    this.g = layer('st-boden'); this.f = layer('st-figuren'); this.l = layer('st-licht'); this.w = layer('st-glut'); this.n = layer('st-nebel'); this.o = layer('st-oben');
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, opt?: AddEventListenerOptions) => { host.addEventListener(t, f as any, opt); this.off.push(() => host.removeEventListener(t, f as any)); };
    on('wheel', this.onWheel, { passive: false }); on('pointerdown', this.onDown); on('pointermove', this.onMove); on('pointerup', this.onUp); on('pointercancel', this.onCancel);
    on('pointerleave', () => { this.mouse = null; this.mark('over'); }); on('contextmenu', (e) => e.preventDefault()); on('dblclick', () => this.finish());
    void document.fonts?.load(`600 40px ${TITLE_FONT}`, 'Aä').then(() => { clearSprites(); this.mark('figures'); }).catch(() => undefined);
    this.resize();
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.ro.disconnect(); this.off.forEach((f) => f()); for (const c of [this.g, this.f, this.l, this.w, this.n, this.o]) c.remove(); }

  // ---------------------------------------------------------------- state from outside
  setEvents(e: TischEvents) { this.ev = e; }
  setData(m: MapData) {
    const old = this.map;
    this.map = m;
    const key = JSON.stringify(m.walls);
    if (key !== this.wallKey) { this.wallKey = key; this.polys.clear(); this.edges.clear(); }
    if (old && !this.drag) for (const t of m.tokens) {
      const was = old.tokens.find((k) => k.id === t.id);
      if (!was || (was.x === t.x && was.y === t.y)) continue;
      const from = this.live.get(t.id) ?? this.at(was);
      if (!reduced() && Math.hypot(from[0] - t.x, from[1] - t.y) > 0.02) this.anim.set(t.id, { from, to: [t.x, t.y], t0: performance.now() });
    }
    if (this.drag?.k !== 'tokens') this.live.clear();
    for (const id of [...this.selection]) if (!m.tokens.some((t) => t.id === id)) this.selection.delete(id);
    const solid = JSON.stringify(m.walls.filter((w) => w.kind === 'wand' || w.kind === 'geheimtuer').map((w) => [w.a, w.b]));
    const back = `${m.background?.assetId ?? ''}|${m.w}|${m.h}`, plain = `${m.background?.color}|${m.type}|${solid}`;
    if (m.background?.assetId) { if (back !== this.backKey) { this.backKey = back; this.back = undefined; void this.picture(m.background.assetId).then((i) => { if (this.backKey === back) { this.back = i ?? ground(m); this.markAll(); } }); } }
    else if (this.backKey !== back + plain) { this.backKey = back + plain; this.back = ground(m); }
    if (!old || old.w !== m.w || old.h !== m.h) { this.sizeWorld(); if (this.room) this.fill(); if (this.autoFit || !old) this.fit(false); }
    this.reach = null;
    this.markAll();
  }
  setPictures(p: Map<Id, Id>) { this.pictures = p; this.mark('figures'); }
  setActive(id: Id | null) { if (id !== this.active) { this.active = id; this.mark('over'); } }
  /** movement of the selected figure in cells, 0 = no highlight */
  /** Reach in cells. `each` names figures that go further or less far, like a companion. */
  setSpeed(cells: number, each: Record<Id, number> = {}) { const k = JSON.stringify([cells, each]); if (k !== this.speedKey) { this.speedKey = k; this.own = cells; this.each = each; this.reach = null; this.mark('figures'); } }
  private own = 0; private each: Record<Id, number> = {}; private speedKey = '';
  /** Somebody attacks: a line to the targets, or to whoever is under the pointer. */
  private aim: { from: Id; to: Id[] } | null = null;
  setAim(a: { from: Id; to: Id[] } | null) { if (JSON.stringify(a) === JSON.stringify(this.aim)) return; this.aim = a; this.host.classList.toggle('st-zielt', !!a); this.mark('over'); }
  /** Way between two figures in cells, edge to edge the way the rules count it: neighbours are one cell apart. */
  reachTo(a: Token, b: Token) { const m = this.map!, half = (a.size + b.size) / 2 - 1, near = (d: number) => Math.max(0, Math.abs(d) - half); return Math.max(1, m.grid.type === 'quadrat' ? pathLength('quadrat', [[0, 0], [near(b.x - a.x), near(b.y - a.y)]], this.set.diagonal) : pathLength(m.grid.type, [[a.x, a.y], [b.x, b.y]], this.set.diagonal) - half); }
  private get speed() { const d = this.drag, id = d?.k === 'tokens' ? d.lead.id : this.selection.size === 1 ? [...this.selection][0] : undefined; return id ? this.each[id] ?? this.own : this.own; }
  setTool(t: Tool, s?: Partial<ToolSettings>) { if (t !== this.tool) { this.chain = []; this.drag = null; } this.tool = t; if (s) this.set = { ...this.set, ...s }; this.reach = null; this.host.dataset.werkzeug = t; this.mark('over', 'figures'); }
  select(ids: Id[]) { this.selection = new Set(ids); this.reach = null; this.mark('over', 'figures'); }
  setSpace(on: boolean) { this.space = on; this.host.classList.toggle('st-greift', on); }
  ping(p: Omit<Ping, 'at'>) { if (this.room) { this.room.ping(p); return; } const now = performance.now(); if (this.pings.some((q) => now - q.at < 500 && Math.hypot(q.x - p.x, q.y - p.y) < 0.2)) return; this.pings.push({ ...p, at: now }); this.mark('over'); }
  /** Ends a chain of walls or a polygon. */
  finish() {
    const c = this.chain; this.chain = [];
    if (this.tool === 'nebel' && c.length > 2) this.fogOp({ k: 'flaeche', v: this.set.fogShow, points: c });
    if (this.tool === 'zone' && c.length > 2) this.addZone(c);
    this.mark('over');
  }
  cancel(): boolean {
    const busy = !!this.drag || this.chain.length > 0;
    this.drag = null; this.chain = []; this.live.clear(); this.markAll();
    return busy;
  }

  // ---------------------------------------------------------------- camera
  private resize() {
    if (this.room) { if (this.map) this.fill(); return; }
    const r = this.host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), had = this.W > 1;
    if (!r.width || !r.height) return;
    const mid = this.world(this.W / 2, this.H / 2);
    this.W = r.width; this.H = r.height;
    for (const c of [this.g, this.f, this.o]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); c.style.width = `${r.width}px`; c.style.height = `${r.height}px`; }
    if (this.map) { if (this.autoFit || !had) this.fit(false); else this.setCam({ ...this.cam, x: mid[0] - this.W / 2 / this.cam.zoom, y: mid[1] - this.H / 2 / this.cam.zoom }); }
    this.markAll();
  }
  /** In space every layer covers the map exactly: one window as large as the map. */
  private fill() {
    const m = this.map!, k = this.room!.scale(m), W = Math.round(m.w * k), H = Math.round(m.h * k), half = Math.min(1, 1600 / Math.max(W, H));
    this.cam = { x: 0, y: 0, zoom: k }; this.W = m.w * k; this.H = m.h * k;
    if (this.g.width !== W || this.g.height !== H) { this.g.width = W; this.g.height = H; for (const c of [this.f, this.o]) { c.width = Math.round(W * half); c.height = Math.round(H * half); } }
    this.markAll();
  }
  private sizeWorld() {
    const m = this.map!, big = Math.max(m.w, m.h), L = Math.min(18, 1300 / big), M = Math.min(12, 1000 / big);
    for (const c of [this.l, this.w]) { c.width = Math.ceil(m.w * L); c.height = Math.ceil(m.h * L); }
    for (const c of [this.n, this.seen, this.lit, this.manual]) { c.width = Math.ceil(m.w * M); c.height = Math.ceil(m.h * M); }
  }
  world(x: number, y: number): Pt { return [x / this.cam.zoom + this.cam.x, y / this.cam.zoom + this.cam.y]; }
  private setCam(c: Camera) {
    if (this.room) return;
    const m = this.map, zoom = Math.max(4, Math.min(260, c.zoom));
    let { x, y } = c;
    // the map never leaves the window completely
    if (m) { const vw = this.W / zoom, vh = this.H / zoom, k = 2; x = Math.max(k - vw, Math.min(m.w - k, x)); y = Math.max(k - vh, Math.min(m.h - k, y)); }
    this.cam = { x, y, zoom };
    for (const e of [this.l, this.w, this.n]) { if (!m) break; e.style.width = `${m.w * zoom}px`; e.style.height = `${m.h * zoom}px`; e.style.transform = `translate(${-x * zoom}px, ${-y * zoom}px)`; }
    this.mark('ground', 'figures', 'over');
    this.ev.camera?.(this.cam);
  }
  setCamera(c: Camera) { this.autoFit = false; this.setCam(c); }
  /** The padding of the host keeps room for bars that lie over the table. */
  private rim(): [number, number, number, number] { const s = getComputedStyle(this.host), n = (v: string) => parseFloat(v) || 0, r: [number, number, number, number] = [n(s.paddingTop), n(s.paddingRight), n(s.paddingBottom), n(s.paddingLeft)]; return this.W - r[1] - r[3] > 160 && this.H - r[0] - r[2] > 160 ? r : [0, 0, 0, 0]; }
  /** Middle of the part that no bar covers, in pixels. */
  private mid(): Pt { const [t, r, b, l] = this.rim(); return [l + (this.W - l - r) / 2, t + (this.H - t - b) / 2]; }
  /** What the game master really sees between the bars, as a camera for the stage: centre and cells across. */
  section(): { x: number; y: number; zoom: number } { const [, r, , l] = this.rim(), [x, y] = this.centre(); return { x, y, zoom: (this.W - l - r) / this.cam.zoom }; }
  fitCamera(): Camera { const m = this.map!, [t, r, b, l] = this.rim(), W = this.W - l - r, H = this.H - t - b, pad = this.role === 'spieler' ? 0.2 : t ? 0.3 : 1.2, zoom = Math.min(W / (m.w + pad), H / (m.h + pad)); return { zoom, x: m.w / 2 - (l + W / 2) / zoom, y: m.h / 2 - (t + H / 2) / zoom }; }
  fit(smooth = true) { if (!this.map) return; if (this.room) { this.autoFit = true; this.room.fit(smooth); return; } this.autoFit = true; if (smooth) this.fly(this.fitCamera()); else this.setCam(this.fitCamera()); }
  /** Smooth ride. x and y are the new centre. */
  look(x: number, y: number, zoom = this.cam.zoom) { this.autoFit = false; if (this.room) { this.room.look(x, y, zoom === this.cam.zoom ? undefined : this.W / zoom); return; } const [mx, my] = this.mid(); this.fly({ zoom, x: x - mx / zoom, y: y - my / zoom }); }
  private fly(to: Camera) { if (reduced()) { this.setCam(to); return; } this.flight = { from: this.cam, to, t0: performance.now() }; this.request(); }
  /** Is this place in the free part of the window? */
  sees(x: number, y: number) { if (this.room) return false; const [t, r, b, l] = this.rim(), z = this.cam.zoom, sx = (x - this.cam.x) * z, sy = (y - this.cam.y) * z; return sx > l + z / 2 && sx < this.W - r - z / 2 && sy > t + z / 2 && sy < this.H - b - z / 2; }
  zoomBy(k: number, sx = this.W / 2, sy = this.H / 2) { if (this.room) { this.autoFit = false; this.room.zoomBy(k); return; } const [x, y] = this.world(sx, sy), zoom = Math.max(4, Math.min(260, this.cam.zoom * k)); this.autoFit = false; this.flight = undefined; this.setCam({ zoom, x: x - sx / zoom, y: y - sy / zoom }); }
  centre(): Pt { if (this.room) return this.room.centre(); return this.world(...this.mid()); }
  fromClient(x: number, y: number): Pt { if (this.room) return this.room.locate({ clientX: x, clientY: y }); const r = this.host.getBoundingClientRect(); return this.world(x - r.left, y - r.top); }

  // ---------------------------------------------------------------- lookups
  private at = (t: Token): Pt => {
    const l = this.live.get(t.id);
    if (l) return l;
    const a = this.anim.get(t.id);
    if (!a) return [t.x, t.y];
    const k = ease(Math.min(1, (performance.now() - a.t0) / LIVE_MS));
    return [a.from[0] + (a.to[0] - a.from[0]) * k, a.from[1] + (a.to[1] - a.from[1]) * k];
  };
  private poly = (x: number, y: number, r: number) => this.shape(x, y, r).poly;
  private shape(x: number, y: number, r: number) {
    const key = `${x.toFixed(2)}|${y.toFixed(2)}|${r}`;
    let p = this.polys.get(key);
    if (!p) {
      if (this.polys.size > 400) this.polys.clear();
      const poly = visibility(x, y, r, this.map!.walls), path = new Path2D();
      poly.forEach((q, i) => (i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]))); path.closePath();
      this.polys.set(key, (p = { poly, path }));
    }
    return p;
  }
  /** What players can make out. Works on geometry, not on pixels, so nothing hidden is ever drawn. */
  private shown(t: { x: number; y: number }, r: number, viewers: Viewer[], shines: Shine[], known: boolean): boolean {
    const m = this.map!;
    if (covered(m.fog, t.x, t.y)) return false;
    if (!m.vision || known) return true;
    return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => visibleFor(viewers, shines, m.ambient, t.x + dx * 0.7, t.y + dy * 0.7));
  }
  private visibleTokens(): Token[] {
    const m = this.map!;
    let list = m.tokens;
    if (this.role === 'spieler') {
      const v = m.vision ? viewersOf(m, this.character, this.at, this.poly) : [], s = m.vision ? shinesOf(m, this.at, this.poly) : [];
      const own = new Set(eyes(m, this.character).map((t) => t.id));
      list = list.filter((t) => { if (t.hidden) return false; const [x, y] = this.at(t); return this.shown({ x, y }, t.size / 2, v, s, own.has(t.id)); });
    }
    return [...list].sort((a, b) => Number(!!b.dead) - Number(!!a.dead) || b.size - a.size || a.y - b.y);
  }
  private known(o: MapObject) { const m = this.map!; if (this.role === 'dm') return true; if (o.hidden || covered(m.fog, o.x, o.y)) return false; return !m.vision || this.isExplored(o.x, o.y) || visibleFor(viewersOf(m, this.character, this.at, this.poly), shinesOf(m, this.at, this.poly), m.ambient, o.x, o.y); }
  private bits?: { text: string; data: Uint8Array };
  private isExplored(x: number, y: number) { const m = this.map!, text = m.fog.explored ?? ''; if (this.bits?.text !== text) this.bits = { text, data: readExplored(text, m.w, m.h) }; return !!this.bits.data[Math.floor(y * SAMPLES) * Math.ceil(m.w) * SAMPLES + Math.floor(x * SAMPLES)]; }
  // ---------------------------------------------------------------- for a view in space
  get layers() { return { ground: this.g, figures: this.f, light: this.l, glow: this.w, fog: this.n, over: this.o, mist: this.n.style.display !== 'none' }; }
  /** Figures everybody at this screen may see, where they stand right now. */
  placed(): { t: Token; x: number; y: number; held: boolean }[] { const d = this.drag; return this.map ? this.visibleTokens().map((t) => { const l = this.live.get(t.id); return { t, x: l?.[0] ?? t.x, y: l?.[1] ?? t.y, held: d?.k === 'tokens' && d.moved && d.from.has(t.id) }; }) : []; }
  things(): MapObject[] { const d = this.drag; return (this.map?.objects ?? []).filter((o) => this.known(o)).map((o) => (d?.k === 'objekt' && d.o.id === o.id ? { ...o, x: d.at[0], y: d.at[1] } : o)); }
  shines(): Shine[] { return this.map ? shinesOf(this.map, this.at, () => []) : []; }
  get mark3() { return { active: this.active, hover: this.hover, names: this.set.names, picked: this.picked }; }
  /** The pointer moves the map right now, not a thing on it. */
  gripsMap = () => this.drag?.k === 'pan';
  choose(ids: Id[]) { this.pick(ids); }
  knows = (x: number, y: number) => !!this.map && this.known({ x, y } as MapObject);
  /** The right button without a move: ends a chain or picks a figure. */
  rightClick(p: Pt) { if (this.chain.length) { this.finish(); return; } const t = this.tokenAt(...p); if (t) this.pick([t.id]); }
  tokenAt(x: number, y: number): Token | undefined { return this.visibleTokens().reverse().find((t) => { const [tx, ty] = this.at(t); return Math.hypot(tx - x, ty - y) <= Math.max(t.size / 2, 11 / this.cam.zoom); }); }
  private wallAt(x: number, y: number, r: number, use: (w: Wall) => boolean = () => true): Wall | undefined {
    let best: Wall | undefined, d = r;
    for (const w of this.map!.walls) { if (!use(w)) continue; const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - w.a[0]) * dx + (y - w.a[1]) * dy) / l)), e = Math.hypot(x - w.a[0] - t * dx, y - w.a[1] - t * dy); if (e < d) { d = e; best = w; } }
    return best;
  }
  private objectAt = (x: number, y: number) => [...(this.map!.objects ?? [])].reverse().find((o) => Math.hypot(o.x - x, o.y - y) < 0.42);
  private lightAt = (x: number, y: number) => this.map!.lights.find((l) => !l.tokenId && Math.hypot(l.x - x, l.y - y) < Math.max(0.4, 14 / this.cam.zoom));
  private canMove = (t: Token) => this.interactive && (this.role === 'dm' || (!!this.character && (t.entityId === this.character || t.begleiterVon === this.character) && this.each[t.id] !== 0));

  // ---------------------------------------------------------------- ways
  private shut = (a: Pt, b: Pt) => { const k = `${a[0]},${a[1]},${b[0]},${b[1]}`; let v = this.edges.get(k); if (v === undefined) { v = blocked(this.map!.walls, a, b); this.edges.set(k, v); } return v; };
  private cost = (p: Pt) => ((this.map!.zones ?? []).some((z) => (z.type === 'schwierig' || z.type === 'wasser') && polyHas(z.points, p)) ? 2 : 1);
  /** Shortest way around walls (A*). null = no way. */
  route(from: Pt, to: Pt): Pt[] | null {
    const m = this.map!, g = m.grid.type;
    if (!this.set.collide) return [from, to];
    if (!this.shut(from, to)) return [from, to];
    if (g === 'keins') return null;
    const off: Pt = g === 'hex' ? [0, 0] : [from[0] - Math.floor(from[0]) - 0.5, from[1] - Math.floor(from[1]) - 0.5];
    const cell = (p: Pt) => cellAt(g, p[0] - off[0], p[1] - off[1]), pos = (c: [number, number]): Pt => { const p = cellCenter(g, c[0], c[1]); return [p[0] + off[0], p[1] + off[1]]; };
    const goal = cell(to), start = cell(from), h = (p: Pt) => Math.max(Math.abs(p[0] - to[0]), Math.abs(p[1] - to[1]));
    const open = [{ c: start, f: h(from), d: 0 }], cost = new Map<string, number>([[String(start), 0]]), prev = new Map<string, [number, number]>();
    for (let n = 0; open.length && n < 6000; n++) {
      let k = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[k].f) k = i;
      const cur = open.splice(k, 1)[0];
      if (cur.c[0] === goal[0] && cur.c[1] === goal[1]) { const way: Pt[] = [pos(cur.c)]; let c: [number, number] | undefined = cur.c; while ((c = prev.get(String(c)))) way.unshift(pos(c)); return straighten(way); }
      const here = pos(cur.c);
      for (const q of neighbours(g, ...cur.c)) {
        const p = pos(q); if (p[0] < 0 || p[1] < 0 || p[0] > m.w || p[1] > m.h) continue;
        const diagonal = g === 'quadrat' && q[0] !== cur.c[0] && q[1] !== cur.c[1], d = cur.d + this.cost(p) + (diagonal ? 0.001 : 0);
        if (d >= (cost.get(String(q)) ?? Infinity) || this.shut(here, p)) continue;
        cost.set(String(q), d); prev.set(String(q), cur.c); open.push({ c: q, d, f: d + h(p) });
      }
    }
    return null;
  }
  private reachCells(): Reach[] {
    const m = this.map!, id = [...this.selection][0], t = m.tokens.find((k) => k.id === id);
    if (!t || !this.speed || this.selection.size !== 1 || this.tool !== 'auswahl' || t.dead) return [];
    const key = `${id}|${t.x}|${t.y}|${this.speed}`;
    if (this.reach?.key !== key) this.reach = { key, range: this.speed, cells: reachable(m.grid.type, [t.x, t.y], this.speed, m.w, m.h, this.shut, this.cost, this.set.diagonal) };
    return this.reach.cells;
  }

  // ---------------------------------------------------------------- input
  private local(e: { clientX: number; clientY: number }): Pt { if (this.room) { const [x, y] = this.room.locate(e); return [x * this.cam.zoom, y * this.cam.zoom]; } const r = this.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  private onWheel = (e: WheelEvent) => {
    if (this.room) return;
    e.preventDefault();
    const [x, y] = this.local(e), d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    if (e.shiftKey) { this.autoFit = false; this.setCam({ ...this.cam, x: this.cam.x + (e.deltaX || d) / this.cam.zoom }); return; }
    this.zoomBy(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0016)), x, y);
  };
  private onDown = (e: PointerEvent) => {
    if (!this.map || (e.target as HTMLElement).closest('.st-bedienung')) return;
    const s = this.local(e), p = this.world(...s);
    this.pointers.set(e.pointerId, s);
    try { this.host.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.flight = undefined; this.mouse = p;
    if (this.pointers.size === 2) { this.live.clear(); const [a, b] = [...this.pointers.values()]; this.drag = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], cam: this.cam }; return; }
    // right button during a drag sets a waypoint
    if (this.drag?.k === 'tokens' && e.button === 2) { this.waypoint(); return; }
    const pan = (click?: () => void) => { this.drag = { k: 'pan', x: s[0], y: s[1], at: [e.clientX, e.clientY], cam: this.cam, click }; };
    if (e.button === 2 && this.chain.length) { this.finish(); return; }
    if (e.button === 1 || e.button === 2 || this.space || this.tool === 'hand') { const t = e.button === 2 ? this.tokenAt(...p) : undefined; pan(t && (() => this.pick([t.id]))); return; }
    if (e.button !== 0) return;
    if (!this.interactive) { pan(); return; }
    if (this.tool === 'ping' || e.altKey && this.tool === 'auswahl' && !this.tokenAt(...p)) { this.ev.ping?.(...p); return; }
    if (this.role === 'spieler' && this.tool !== 'messen') { const t = this.tokenAt(...p); if (t && this.canMove(t)) this.grab(t, p, false); else pan(); return; }
    const m = this.map, S = this.set;
    switch (this.tool) {
      case 'auswahl': {
        const t = this.tokenAt(...p);
        if (t) { this.grab(t, p, e.shiftKey || e.ctrlKey || e.metaKey); return; }
        const o = this.objectAt(...p);
        if (o) { this.drag = { k: 'objekt', o, at: [o.x, o.y], moved: false }; return; }
        const door = this.wallAt(...p, Math.max(0.3, 10 / this.cam.zoom), (w) => w.kind === 'tuer' || w.kind === 'geheimtuer');
        if (door) { pan(() => this.ev.door?.(door)); return; }
        if (e.pointerType === 'touch') { pan(() => this.pick([])); return; }
        this.drag = { k: 'box', a: p, b: p, add: e.shiftKey };
        return;
      }
      case 'messen': this.drag = { k: 'messen', points: [this.magnet(p), this.magnet(p)] }; break;
      case 'nebel':
        if (S.fogShape === 'pinsel') this.drag = { k: 'fog', op: { k: 'pinsel', v: S.fogShow, r: S.fogSize / 2, points: [p] } };
        else if (S.fogShape === 'rechteck') this.drag = { k: 'fog', op: { k: 'rechteck', v: S.fogShow, a: this.corner(p, e.altKey), b: this.corner(p, e.altKey) } };
        else this.addPoint(this.corner(p, e.altKey));
        this.mark('fog'); break;
      case 'wand': {
        if (S.wallKind === 'loeschen') { const w = this.wallAt(...p, 0.4); if (w) this.ev.change('Wand gelöscht', (d) => { d.walls = d.walls.filter((k) => k.id !== w.id); }); break; }
        const a = this.corner(p, e.altKey); this.drag = { k: 'wall', a: this.chain[0] ?? a, b: a, moved: false }; break;
      }
      case 'zeichnen':
        if (S.drawMode === 'loeschen') { const hit = (m.drawings ?? []).find((d) => d.points.some((q, i) => segDist(p, q, d.points[i + 1] ?? q) < Math.max(0.25, d.width))); if (hit) this.ev.change('Zeichnung gelöscht', (d) => { d.drawings = (d.drawings ?? []).filter((k) => k.id !== hit.id); }); break; }
        this.drag = { k: 'draw', points: [p] }; break;
      case 'flaeche': this.drag = { k: 'flaeche', t: this.preview(p) }; break;
      case 'licht': {
        const l = this.lightAt(...p);
        if (l) { this.drag = { k: 'licht', id: l.id, at: [l.x, l.y], moved: false }; break; }
        const q = LIGHTS.find((k) => k.id === S.light) ?? LIGHTS[1], id = newId();
        this.ev.change('Licht gesetzt', (d) => { d.lights = [...d.lights, { id, x: round(p[0]), y: round(p[1]), bright: q.bright, dim: q.dim, color: q.color, flicker: q.flicker, on: true }]; });
        this.picked = id; this.ev.light?.(id); break;
      }
      case 'objekt': {
        const hit = this.objectAt(...p);
        if (hit) { this.drag = { k: 'objekt', o: hit, at: [hit.x, hit.y], moved: false }; break; }
        const [x, y] = snap(m.grid.type, ...p, 1), type = S.objectType, o: MapObject = { id: newId(), x, y, type, name: OBJECTS[type].name, state: OBJECTS[type].states[0], hidden: type === 'falle' };
        this.ev.change(`${o.name} gesetzt`, (d) => { d.objects = [...(d.objects ?? []), o]; });
        this.ev.object?.(o, true); break;
      }
      case 'zone':
        if (S.zone === 'loeschen') { const z = [...(m.zones ?? [])].reverse().find((k) => polyHas(k.points, p)); if (z) this.ev.change('Gelände gelöscht', (d) => { d.zones = (d.zones ?? []).filter((k) => k.id !== z.id); }); break; }
        this.drag = { k: 'zone', a: this.corner(p, e.altKey), b: this.corner(p, e.altKey) }; break;
    }
    this.mark('over');
  };
  private grab(t: Token, p: Pt, add: boolean) {
    const m = this.map!, group = t.groupId ? m.tokens.filter((k) => k.groupId === t.groupId).map((k) => k.id) : [t.id];
    let ids = [...this.selection];
    if (add) { ids = ids.includes(t.id) ? ids.filter((k) => !group.includes(k)) : [...ids, ...group]; this.pick(ids); if (!ids.includes(t.id)) return; }
    else if (!ids.includes(t.id)) { ids = group; this.pick(ids); }
    if (!this.canMove(t)) { this.drag = null; return; }
    if (this.role === 'spieler') ids = [t.id];
    ids = [...new Set(ids.flatMap((id) => [id, ...gespann(m.tokens, id).map((k) => k.id)]))];
    const at = this.at(t);
    this.drag = { k: 'tokens', lead: t, grab: [p[0] - at[0], p[1] - at[1]], ids, from: new Map(ids.map((id) => { const k = m.tokens.find((q) => q.id === id)!; return [id, [k.x, k.y] as Pt]; })), marks: [[t.x, t.y]], path: [[t.x, t.y]], bad: false, moved: false, wish: [t.x, t.y] };
  }
  private pick(ids: Id[]) { this.select(ids); this.ev.select?.(ids); }
  waypoint() { const d = this.drag; if (d?.k !== 'tokens' || d.bad) return; const p = d.path[d.path.length - 1]; d.marks = [...d.path.slice(0, -1), p]; this.mark('over'); }
  dragging = () => this.drag?.k === 'tokens';
  private corner(p: Pt, free = false): Pt { const g = this.map!.grid.type; if (free || g === 'keins') return [round(p[0]), round(p[1])]; return [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2]; }
  private magnet(p: Pt): Pt { const g = this.map!.grid.type; return this.set.snap && g !== 'keins' ? snap(g, ...p, 1) : p; }
  private preview(p: Pt): Template {
    const S = this.set, m = this.map!, on = this.tokenAt(...p), t: Template = { id: newId(), shape: S.shape, x: 0, y: 0, angle: 0, size: S.size, width: S.width, color: S.color };
    if (S.shape === 'aura' && on) { const [x, y] = this.at(on); return { ...t, x, y, size: S.size + on.size / 2 }; }
    const q: Pt = !S.snap || m.grid.type === 'keins' ? p : m.grid.type === 'hex' ? snap('hex', ...p) : [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2];
    return { ...t, x: q[0], y: q[1] };
  }
  private addPoint(p: Pt) { const a = this.chain[0]; if (a && this.chain.length > 2 && Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.4) { this.finish(); return; } this.chain.push(p); }
  private onMove = (e: PointerEvent) => {
    if (!this.map) return;
    const s = this.local(e), p = this.world(...s), d = this.drag;
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, s);
    this.mouse = p;
    if (!d) { const h = this.tool === 'auswahl' ? this.tokenAt(...p) ?? null : null; if ((h?.id ?? null) !== this.hover) { this.hover = h?.id ?? null; this.ev.hover?.(h); this.host.classList.toggle('st-zeigt', !!h && this.canMove(h)); } this.mark('over'); return; }
    switch (d.k) {
      case 'pan': if (d.click && Math.hypot(e.clientX - d.at[0], e.clientY - d.at[1]) > 5) d.click = undefined; if (!d.click) { this.autoFit = false; this.setCam({ ...d.cam, x: d.cam.x - (s[0] - d.x) / d.cam.zoom, y: d.cam.y - (s[1] - d.y) / d.cam.zoom }); } return;
      case 'pinch': { const v = [...this.pointers.values()]; if (v.length < 2) return; const [a, b] = v, k = Math.hypot(a[0] - b[0], a[1] - b[1]) / d.d, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], zoom = Math.max(4, Math.min(260, d.cam.zoom * k)); this.autoFit = false; this.setCam({ zoom, x: d.mid[0] / d.cam.zoom + d.cam.x - mid[0] / zoom, y: d.mid[1] / d.cam.zoom + d.cam.y - mid[1] / zoom }); return; }
      case 'tokens': {
        const raw: Pt = [p[0] - d.grab[0], p[1] - d.grab[1]], g = this.map.grid.type;
        if (!d.moved && Math.hypot(raw[0] - d.marks[0][0], raw[1] - d.marks[0][1]) * this.cam.zoom < 4) return;
        d.moved = true;
        const free = !this.set.snap || e.ctrlKey, m = this.map, r = d.lead.size / 2, q: Pt = free ? raw : snap(g, ...raw, d.lead.size);
        q[0] = Math.max(Math.min(r, 0.5), Math.min(m.w - Math.min(r, 0.5), q[0])); q[1] = Math.max(Math.min(r, 0.5), Math.min(m.h - Math.min(r, 0.5), q[1]));
        if (q[0] === d.wish[0] && q[1] === d.wish[1] && !this.dirty.over) return;
        d.wish = q;
        const last = d.marks[d.marks.length - 1], way = e.altKey && this.role === 'dm' ? [last, q] : this.route(last, q);
        d.bad = !way;
        if (way) { d.path = [...d.marks.slice(0, -1), ...way]; const dx = q[0] - d.from.get(d.lead.id)![0], dy = q[1] - d.from.get(d.lead.id)![1]; for (const [id, o] of d.from) this.live.set(id, [o[0] + dx, o[1] + dy]); }
        this.mark('figures', 'over'); if (this.map.vision && this.role === 'spieler') this.mark('fog'); if (this.map.lights.some((l) => l.tokenId && d.from.has(l.tokenId))) this.mark('light');
        return;
      }
      case 'box': d.b = p; break;
      case 'fog': if (d.op.k === 'pinsel') { const q = d.op.points[d.op.points.length - 1]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.12) d.op.points.push([round(p[0]), round(p[1])]); } else if (d.op.k === 'rechteck') d.op.b = this.corner(p, e.altKey); this.mark('fog'); break;
      case 'wall': d.b = this.corner(p, e.altKey); if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) > 0.3) d.moved = true; break;
      case 'draw': { const q = d.points[d.points.length - 1]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.06) d.points.push([round(p[0]), round(p[1])]); break; }
      case 'messen': d.points[d.points.length - 1] = this.magnet(p); break;
      case 'flaeche': if (Math.hypot(p[0] - d.t.x, p[1] - d.t.y) > 0.3) { const a = (Math.atan2(p[1] - d.t.y, p[0] - d.t.x) * 180) / Math.PI; d.t.angle = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a); } break;
      case 'zone': d.b = this.corner(p, e.altKey); break;
      case 'licht': d.moved ||= Math.hypot(p[0] - d.at[0], p[1] - d.at[1]) > 0.15; if (d.moved) d.at = [round(p[0]), round(p[1])]; break;
      case 'objekt': d.moved ||= Math.hypot(p[0] - d.at[0], p[1] - d.at[1]) > 0.35; if (d.moved) d.at = snap(this.map.grid.type, ...p, 1); this.mark('figures'); break;
    }
    this.mark('over');
  };
  private onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    const d = this.drag;
    if (!d || !this.map) return;
    if (d.k === 'pinch') { if (!this.pointers.size) this.drag = null; return; }
    if (d.k === 'tokens' && e.button === 2) return;
    this.drag = null;
    const p = this.world(...this.local(e)), S = this.set;
    switch (d.k) {
      case 'pan': d.click?.(); break;
      case 'tokens': {
        if (!d.moved) { if (this.selection.size > 1 && !e.shiftKey && !e.ctrlKey && !d.lead.groupId) this.pick([d.lead.id]); break; }
        const to = new Map(this.live), lead = to.get(d.lead.id);
        if (!lead || d.bad || (lead[0] === d.lead.x && lead[1] === d.lead.y)) { this.live.clear(); break; }
        const path = d.path;
        this.ev.change(d.ids.length > 1 ? `${d.ids.length} Figuren bewegt` : `${d.lead.name} bewegt`, (m) => { for (const t of m.tokens) { const q = to.get(t.id); if (q) { t.x = round(q[0]); t.y = round(q[1]); } } zieheMit(m.tokens, d.ids); });
        this.ev.moved?.({ ...d.lead, x: lead[0], y: lead[1] }, path);
        break;
      }
      case 'box': {
        const [x0, x1] = [Math.min(d.a[0], d.b[0]), Math.max(d.a[0], d.b[0])], [y0, y1] = [Math.min(d.a[1], d.b[1]), Math.max(d.a[1], d.b[1])];
        const ids = this.map.tokens.filter((t) => t.x >= x0 && t.x <= x1 && t.y >= y0 && t.y <= y1).map((t) => t.id);
        this.pick(d.add ? [...new Set([...this.selection, ...ids])] : ids); break;
      }
      case 'fog': if (d.op.k !== 'rechteck' || (d.op.a[0] !== d.op.b[0] && d.op.a[1] !== d.op.b[1])) this.fogOp(d.op); this.mark('fog'); break;
      case 'wall': {
        if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) > 0.05) { const kind = S.wallKind as Wall['kind'], { a, b } = d; this.ev.change('Wand gesetzt', (m) => { m.walls = [...m.walls, { id: newId(), a, b, kind }]; }); }
        this.chain = [d.b]; break;
      }
      case 'draw': if (d.points.length > 1) { const o = { id: newId(), points: simplify(d.points), color: S.drawColor, width: S.drawWidth, dm: S.drawDm || undefined, temporary: S.drawMode === 'fluechtig' || undefined }; this.ev.change('Gezeichnet', (m) => { m.drawings = [...(m.drawings ?? []), o]; }, { undo: S.drawMode !== 'fluechtig' }); if (o.temporary) setTimeout(() => this.ev.change('', (m) => { m.drawings = (m.drawings ?? []).filter((k) => k.id !== o.id); }, { undo: false }), 7000); } break;
      case 'flaeche': { const t = d.t; this.picked = t.id; this.ev.change('Fläche gesetzt', (m) => { m.templates = [...(m.templates ?? []), t]; }); this.ev.template?.(t, hits(t, this.map.tokens)); break; }
      case 'zone': { const { a, b } = d; if (Math.abs(a[0] - b[0]) > 0.3 && Math.abs(a[1] - b[1]) > 0.3) { this.chain = []; this.addZone([a, [b[0], a[1]], b, [a[0], b[1]]]); } else this.addPoint(a); break; }
      case 'licht': { const { id, at, moved } = d; if (moved) this.ev.change('Licht verschoben', (m) => { const l = m.lights.find((k) => k.id === id); if (l) [l.x, l.y] = at; }); this.picked = id; this.ev.light?.(id); break; }
      case 'objekt': { const { o, at, moved } = d; if (moved) this.ev.change(`${o.name} verschoben`, (m) => { const k = m.objects?.find((q) => q.id === o.id); if (k) [k.x, k.y] = at; }); else this.ev.object?.(o, false); break; }
      case 'messen': break;
    }
    void p;
    this.mark('over', 'figures', 'light');
  };
  private onCancel = (e: PointerEvent) => { this.pointers.delete(e.pointerId); this.drag = null; this.live.clear(); this.markAll(); };
  private fogOp(op: FogOp) { this.ev.change(op.v ? 'Aufgedeckt' : 'Verhüllt', (m) => { m.fog = { ...m.fog, enabled: true, ops: [...m.fog.ops, op] }; }); }
  private addZone(points: Pt[]) { const type = this.set.zone as ZoneType; this.ev.change('Gelände markiert', (m) => { m.zones = [...(m.zones ?? []), { id: newId(), points, type }]; }); }

  // ---------------------------------------------------------------- drawing
  private mark(...l: (keyof Tisch['dirty'])[]) { for (const k of l) this.dirty[k] = true; this.request(); }
  markAll() { this.mark('ground', 'figures', 'light', 'fog', 'over'); }
  private request() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame); }
  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead || !this.map) return;
    let moving = false;
    if (this.flight) { const { from, to, t0 } = this.flight, k = ease(Math.min(1, Math.max(0, (now - t0) / 420))), zoom = from.zoom * (to.zoom / from.zoom) ** k, w = to.zoom === from.zoom ? k : (1 / from.zoom - 1 / zoom) / (1 / from.zoom - 1 / to.zoom); if (k >= 1) this.flight = undefined; this.setCam({ zoom, x: from.x + (to.x - from.x) * w, y: from.y + (to.y - from.y) * w }); moving = true; }
    if (this.anim.size) { for (const [id, a] of this.anim) if (performance.now() - a.t0 > LIVE_MS) this.anim.delete(id); this.dirty.figures = this.dirty.over = this.dirty.light = true; if (this.map.vision) this.dirty.fog = true; moving = true; }
    const d = this.dirty, still = reduced(), flicker = !still && this.map.ambient < 0.95 && this.map.lights.some((l) => l.on && l.flicker && l.flicker !== 'keins');
    if (d.ground) this.drawGround();
    if (d.figures) this.drawFigures();
    if (d.fog) this.drawFog();
    if (d.light || (flicker && now - this.lastLight > 38)) { this.lastLight = now; this.drawLight(still ? 0 : now); }
    this.pings = this.pings.filter((p) => now - p.at < 2600);
    const pulse = !still && !!this.active && !this.room, lit = d.light || (flicker && this.lastLight === now);
    if (d.over || this.pings.length || pulse) this.drawOver(now, still);
    this.room?.painted({ ...d, light: lit });
    this.dirty = { ground: false, figures: false, light: false, fog: false, over: false };
    if (moving || this.pings.length) this.request();
    else if (flicker || pulse) { clearTimeout(this.timer); this.timer = setTimeout(() => this.request(), 34); }
  };
  private begin(k: HTMLCanvasElement) { const c = k.getContext('2d')!, s = (k.width / this.W) * this.cam.zoom; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.width, k.height); c.setTransform(s, 0, 0, s, -this.cam.x * s, -this.cam.y * s); return c; }
  private async picture(id: Id): Promise<HTMLImageElement | null> {
    const have = this.images.get(id);
    if (have) return have;
    const url = await this.load(id);
    if (!url) { this.images.set(id, null); return null; }
    return new Promise((done) => { const i = new Image(); i.onload = () => { this.images.set(id, i); done(i); }; i.onerror = () => { this.images.set(id, null); done(null); }; i.src = url; });
  }
  private tokenImage(t: Token): HTMLImageElement | undefined {
    const id = t.image ?? this.pictures.get(t.id);
    if (!id) return undefined;
    const i = this.images.get(id);
    if (i === undefined) { this.images.set(id, null); void (async () => { this.images.delete(id); const r = await this.picture(id); if (r) this.mark('figures'); })(); }
    return i ?? undefined;
  }
  private drawGround() {
    const m = this.map!, c = this.begin(this.g), z = this.cam.zoom, dm = this.role === 'dm';
    if (dm && !this.room) { c.save(); c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 34; c.shadowOffsetY = 10; c.fillStyle = '#130f1e'; c.fillRect(0, 0, m.w, m.h); c.restore(); }
    if (this.back) { c.imageSmoothingQuality = 'high'; c.drawImage(this.back, 0, 0, m.w, m.h); }
    for (const q of m.zones ?? []) if (!q.quiet || (dm && this.tool === 'zone')) this.drawZone(c, q.points, q.type, q.hidden ? 0.5 : 1);
    if (m.grid.visible && m.grid.type !== 'keins' && z > 9) { const [x0, y0] = this.world(0, 0), [x1, y1] = this.world(this.W, this.H); c.save(); c.globalAlpha = Math.min(1, (z - 9) / 20); c.strokeStyle = m.grid.color ?? 'rgba(12,6,18,.42)'; c.lineWidth = 1.4 / z; c.beginPath(); c.rect(0, 0, m.w, m.h); c.clip(); gridPath(c, m, x0, y0, x1, y1); c.stroke(); if (!m.grid.color) { c.strokeStyle = 'rgba(255,240,214,.13)'; c.lineWidth = 0.7 / z; c.translate(0.8 / z, 0.8 / z); c.stroke(); c.translate(-0.8 / z, -0.8 / z); } c.restore(); }
    for (const d of m.drawings ?? []) this.drawLine(c, d.points, d.color, d.width, d.temporary ? 0.85 : 1);
    if (this.room) return;
    for (const w of m.walls) if ((w.kind === 'tuer' || (w.kind === 'geheimtuer' && (dm || w.open))) && (dm || !m.vision || this.near(w))) drawDoor(c, w, dm);
    if (dm) { c.strokeStyle = 'rgba(229,189,104,.55)'; c.lineWidth = 2 / z; c.strokeRect(0, 0, m.w, m.h); }
  }
  private near = (w: Wall) => { const x = (w.a[0] + w.b[0]) / 2, y = (w.a[1] + w.b[1]) / 2; return [[0, 0.6], [0, -0.6], [0.6, 0], [-0.6, 0]].some(([a, b]) => this.known({ x: x + a, y: y + b } as MapObject)); };
  private drawLine(c: CanvasRenderingContext2D, pts: Pt[], color: string, width: number, alpha: number) { if (pts.length < 2) return; c.save(); c.globalAlpha = alpha; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,5,14,.55)'; c.lineWidth = width * 1.7; c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); c.lineTo(...pts[pts.length - 1]); c.stroke(); c.strokeStyle = color; c.lineWidth = width; c.stroke(); c.restore(); }
  private drawZone(c: CanvasRenderingContext2D, pts: Pt[], type: string, alpha: number) {
    const color = ({ schwierig: '#c89a5e', gefahr: '#f0585c', wasser: '#5fb8d8', hoehe: '#cabfcd' } as any)[type] ?? '#c89a5e';
    let h = this.hatch.get(type);
    if (!h) { const k = canvas(32, 32), x = k.getContext('2d')!; x.strokeStyle = x.fillStyle = color; x.lineWidth = 3; x.lineCap = 'round'; if (type === 'wasser') for (const y of [8, 24]) { x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(8, y - 7, 8, y - 7, 16, y); x.bezierCurveTo(24, y + 7, 24, y + 7, 32, y); x.stroke(); } else if (type === 'schwierig') for (const [a, b] of [[8, 9], [24, 25]]) { x.beginPath(); x.moveTo(a - 5, b + 4); x.lineTo(a, b - 4); x.lineTo(a + 5, b + 4); x.stroke(); } else { x.beginPath(); x.moveTo(-4, 20); x.lineTo(20, -4); x.moveTo(12, 36); x.lineTo(36, 12); x.stroke(); } h = c.createPattern(k, 'repeat')!; h.setTransform(new DOMMatrix().scale(1 / 48)); this.hatch.set(type, h); }
    c.save(); tracePolygon(c, pts); c.globalAlpha = 0.16 * alpha; c.fillStyle = color; c.fill(); c.globalAlpha = 0.5 * alpha; c.fillStyle = h; c.fill(); c.globalAlpha = 0.9 * alpha; c.strokeStyle = color; c.lineWidth = 0.05; c.setLineDash([0.22, 0.14]); c.stroke(); c.restore();
  }
  private drawTemplate(c: CanvasRenderingContext2D, t: Template, strong: boolean) {
    const m = this.map!, poly = outline(t), z = this.cam.zoom;
    c.save();
    c.fillStyle = rgba(t.color, 0.2); c.beginPath();
    for (const [q, r] of cellsIn(t, m.grid.type, m.w, m.h)) { if (m.grid.type === 'hex') hexPath(c, ...hexCenter(q, r)); else c.rect(q + 0.04, r + 0.04, 0.92, 0.92); }
    c.fill();
    const g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, Math.max(0.1, t.size)); g.addColorStop(0, rgba(t.color, 0.42)); g.addColorStop(1, rgba(t.color, 0.12));
    tracePolygon(c, poly); c.fillStyle = g; c.fill(); c.strokeStyle = t.color; c.lineWidth = (strong ? 3.4 : 2.2) / z; c.shadowColor = t.color; c.shadowBlur = 14; c.stroke();
    c.restore();
  }
  private drawFigures() {
    const m = this.map!, c = this.begin(this.f), z = this.cam.zoom, dm = this.role === 'dm';
    const reach = dm ? this.reachCells() : [];
    if (reach.length > 1) { c.fillStyle = 'rgba(99,205,170,.17)'; c.strokeStyle = 'rgba(99,205,170,.34)'; c.lineWidth = 1 / z; for (const q of reach) { c.beginPath(); if (m.grid.type === 'hex') hexPath(c, q.x, q.y, 0.54); else c.rect(q.x - 0.47, q.y - 0.47, 0.94, 0.94); c.fill(); c.stroke(); } }
    for (const t of m.templates ?? []) this.drawTemplate(c, t, t.id === this.picked);
    for (const o of m.objects ?? []) { if (!this.known(o) || this.room?.builds(o)) continue; const d = this.drag?.k === 'objekt' && this.drag.o.id === o.id ? this.drag.at : null; drawObject(c, d ? { ...o, x: d[0], y: d[1] } : o, !!o.hidden); }
    for (const t of this.visibleTokens()) {
      const [x, y] = this.at(t), r = (t.size * 0.94) / 2, look = m.plainLook || this.room ? NO_LOOK : lookOf(t), k = this.room ? this.f : sprite(t, r * 2 * z * (this.f.width / this.W), this.tokenImage(t), look), s = r * 1.4;
      if (x + s < this.cam.x || y + s < this.cam.y || x - s > this.cam.x + this.W / z || y - s > this.cam.y + this.H / z) continue;
      if (t.aura?.size) { const a = t.size / 2 + t.aura.size, g = c.createRadialGradient(x, y, t.size / 2, x, y, a); g.addColorStop(0, rgba(t.aura.color, 0.34)); g.addColorStop(0.85, rgba(t.aura.color, 0.12)); g.addColorStop(1, rgba(t.aura.color, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, a, 0, 7); c.fill(); c.strokeStyle = rgba(t.aura.color, 0.55); c.lineWidth = 1.5 / z; c.stroke(); }
      if (this.room) continue;
      c.globalAlpha = t.hidden ? 0.5 : look.ghost ? 0.42 : 1;
      const up = t.elevation ? Math.min(0.28, Math.abs(t.elevation) / 60 + 0.1) : 0;
      c.drawImage(k, x - s, y - s - (t.elevation && t.elevation > 0 ? up : 0), s * 2, s * 2);
      if (t.rotation) { const a = ((t.rotation - 90) * Math.PI) / 180, px = x + Math.cos(a) * r * 1.02, py = y + Math.sin(a) * r * 1.02; c.fillStyle = '#ffe7ae'; c.strokeStyle = '#2b1a0a'; c.lineWidth = 0.03; c.beginPath(); c.moveTo(px + Math.cos(a) * 0.17, py + Math.sin(a) * 0.17); c.lineTo(px + Math.cos(a + 2.2) * 0.13, py + Math.sin(a + 2.2) * 0.13); c.lineTo(px + Math.cos(a - 2.2) * 0.13, py + Math.sin(a - 2.2) * 0.13); c.closePath(); c.fill(); c.stroke(); }
      if (t.hidden) { c.globalAlpha = 1; c.strokeStyle = '#b9a1ff'; c.lineWidth = 2.4 / z; c.setLineDash([7 / z, 5 / z]); c.beginPath(); c.arc(x, y, r * 1.02, 0, 7); c.stroke(); c.setLineDash([]); }
      c.globalAlpha = 1;
    }
  }
  /** Multiply layer (darkness) and screen layer (glow), both in world scale and stretched by CSS: a flicker costs one small canvas. */
  private drawLight(now: number) {
    const m = this.map!, c = this.l.getContext('2d')!, g = this.w.getContext('2d')!, L = this.l.width / m.w;
    const amb = this.role === 'dm' ? 0.36 + 0.64 * m.ambient : 0.1 + 0.9 * m.ambient, dark = m.ambient < 0.95;
    c.setTransform(1, 0, 0, 1, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.w.width, this.w.height);
    const mix = (a: number, b: number) => Math.round(a + (b - a) * amb);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgb(${mix(14, 255)},${mix(12, 252)},${mix(38, 246)})`; c.fillRect(0, 0, this.l.width, this.l.height);
    if (!dark) return;
    c.globalCompositeOperation = 'lighter'; g.globalCompositeOperation = 'lighter';
    c.setTransform(L, 0, 0, L, 0, 0); g.setTransform(L, 0, 0, L, 0, 0);
    const moved = this.drag?.k === 'licht' ? this.drag : null, glow = 1 - m.ambient * 0.8;
    for (const s of shinesOf(moved ? { ...m, lights: m.lights.map((l) => (l.id === moved.id ? { ...l, x: moved.at[0], y: moved.at[1] } : l)) } : m, this.at, this.poly)) {
      const l = s.light, [r, gr, b] = rgb(l.color), R = Math.max(l.dim, l.bright, 0.5), i = l.id.charCodeAt(0) + l.id.charCodeAt(l.id.length - 1), t = now / 1000;
      const f = !now || !l.flicker || l.flicker === 'keins' ? 0 : l.flicker === 'magie' ? Math.sin(t * 1.4 + i) * 0.55 : (Math.sin(t * 9.1 + i) + Math.sin(t * 14.7 + i * 2.3) * 0.6 + Math.sin(t * 23.3 + i * 5.1) * 0.35) / 1.95;
      const pow = 0.93 + f * 0.09, rad = R * (0.985 + f * 0.028), x = s.x + (l.flicker === 'fackel' ? f * 0.03 : 0), path = this.shape(s.x, s.y, Math.max(l.dim, l.bright)).path, k = Math.min(0.92, Math.max(0.2, l.bright / R));
      const tint = (w: number, a: number) => `rgba(${Math.round(r * (1 - w) + 255 * w)},${Math.round(gr * (1 - w) + 255 * w)},${Math.round(b * (1 - w) + 255 * w)},${a * pow})`;
      c.save(); c.clip(path); const q = c.createRadialGradient(x, s.y, 0, x, s.y, rad); q.addColorStop(0, tint(0.6, 1)); q.addColorStop(k * 0.55, tint(0.42, 0.88)); q.addColorStop(k, tint(0.3, 0.6)); q.addColorStop(k + (1 - k) * 0.55, tint(0.2, 0.26)); q.addColorStop(1, tint(0.1, 0)); c.fillStyle = q; c.fillRect(s.x - rad, s.y - rad, rad * 2, rad * 2); c.restore();
      g.save(); g.clip(path); const h = rad * 0.72, v = g.createRadialGradient(x, s.y, 0, x, s.y, h), col = (a: number) => `rgba(${r},${gr},${b},${a * pow * glow})`; v.addColorStop(0, col(0.5)); v.addColorStop(0.12, col(0.3)); v.addColorStop(0.45, col(0.12)); v.addColorStop(1, col(0)); g.fillStyle = v; g.fillRect(s.x - h, s.y - h, h * 2, h * 2); g.restore();
      const e = 0.26 + f * 0.03, w = g.createRadialGradient(x, s.y - 0.03, 0, x, s.y, e); w.addColorStop(0, `rgba(255,250,228,${0.95 * pow * glow})`); w.addColorStop(0.35, col(0.75)); w.addColorStop(1, col(0)); g.fillStyle = w; g.beginPath(); g.arc(x, s.y, e, 0, 7); g.fill();
    }
  }
  private cloud() { if (!this.mist) { const k = canvas(420, 420), c = k.getContext('2d')!, dm = this.role === 'dm'; c.fillStyle = dm ? '#191327' : '#0b0813'; c.fillRect(0, 0, 420, 420); stains(c, 420, 420, 46, 91, 'rgba(3,1,8,.5)', dm ? 'rgba(120,96,170,.2)' : 'rgba(86,68,128,.17)'); grain(c, 420, 420, 0.03, 5); this.mist = k; } return this.mist; }
  private drawFog() {
    const m = this.map!, k = this.n, c = k.getContext('2d')!, M = k.width / m.w, player = this.role === 'spieler';
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, k.width, k.height);
    const live = this.drag?.k === 'fog' ? this.drag.op : null, manual = m.fog.enabled || !!live;
    if (!manual && !(player && m.vision)) { k.style.display = 'none'; return; }
    k.style.display = '';
    if (player && m.vision) {
      const s = this.seen.getContext('2d')!, viewers = viewersOf(m, this.character, this.at, this.poly);
      s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, k.width, k.height); s.setTransform(M, 0, 0, M, 0, 0); s.fillStyle = '#fff';
      if (m.ambient < DAYLIGHT) { const l = this.lit.getContext('2d')!; l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, k.width, k.height); l.setTransform(M, 0, 0, M, 0, 0); for (const q of shinesOf(m, this.at, this.poly)) { const R = Math.max(q.light.dim, q.light.bright), g = l.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); g.addColorStop(0, '#fff'); g.addColorStop(0.72, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); l.save(); l.clip(this.shape(q.x, q.y, R).path); l.fillStyle = g; l.fillRect(q.x - R, q.y - R, R * 2, R * 2); l.restore(); } }
      for (const v of viewers) {
        s.save(); s.clip(this.shape(v.x, v.y, Math.min(v.range, m.w + m.h)).path);
        if (m.ambient >= DAYLIGHT) { s.beginPath(); s.arc(v.x, v.y, v.range, 0, 7); s.fill(); }
        else { s.drawImage(this.lit, 0, 0, m.w, m.h); for (const R of [v.dark, 1.25]) if (R > 0) { const g = s.createRadialGradient(v.x, v.y, 0, v.x, v.y, R); g.addColorStop(0, '#fff'); g.addColorStop(0.8, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = g; s.fillRect(v.x - R, v.y - R, R * 2, R * 2); } }
        s.restore();
      }
      c.fillStyle = '#000'; c.fillRect(0, 0, k.width, k.height); c.globalCompositeOperation = 'destination-out';
      const text = m.fog.explored ?? '';
      if (text && this.explored?.text !== text) { const e = canvas(Math.ceil(m.w) * SAMPLES, Math.ceil(m.h) * SAMPLES), x = e.getContext('2d')!, im = x.createImageData(e.width, e.height); readExplored(text, m.w, m.h).forEach((b, i) => { im.data[i * 4 + 3] = b ? 255 : 0; }); x.putImageData(im, 0, 0); this.explored = { text, c: e }; }
      if (text && this.explored) { c.globalAlpha = 0.36; c.drawImage(this.explored.c, 0, 0, k.width, k.height); c.globalAlpha = 1; }
      c.drawImage(this.seen, 0, 0); c.globalCompositeOperation = 'source-over';
    }
    if (manual) { const x = this.manual.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, k.width, k.height); x.setTransform(M, 0, 0, M, 0, 0); paintFog(x, live ? { ...m.fog, enabled: true, ops: [...m.fog.ops, live] } : m.fog, m.w, m.h); c.globalAlpha = player ? 1 : 0.66; if ('filter' in c) c.filter = `blur(${(M * 0.16).toFixed(1)}px)`; c.drawImage(this.manual, 0, 0); if ('filter' in c) c.filter = 'none'; c.globalAlpha = 1; }
    c.globalCompositeOperation = 'source-in'; c.fillStyle = c.createPattern(this.cloud(), 'repeat')!; c.fillRect(0, 0, k.width, k.height); c.globalCompositeOperation = 'source-over';
  }
  private toScreen = (p: Pt): Pt => [(p[0] - this.cam.x) * this.cam.zoom, (p[1] - this.cam.y) * this.cam.zoom];
  private drawOver(now: number, still: boolean) {
    const m = this.map!, k = this.o, c = this.begin(k), z = this.cam.zoom, dm = this.role === 'dm', d = this.drag, S = this.set, unit = m.grid.unit || 1.5, g = m.grid.type;
    if (dm && (this.tool === 'wand' || this.showWalls)) drawWallLines(c, m.walls, z);
    if (dm && this.tool === 'licht') for (const l of m.lights) { const t = l.tokenId ? m.tokens.find((q) => q.id === l.tokenId) : null, [x, y] = t ? this.at(t) : d?.k === 'licht' && d.id === l.id ? d.at : [l.x, l.y], on = l.id === this.picked; c.strokeStyle = l.color; c.lineWidth = (on ? 2.4 : 1.3) / z; c.globalAlpha = l.on ? 1 : 0.4; c.setLineDash([6 / z, 5 / z]); if (on) { c.beginPath(); c.arc(x, y, l.dim, 0, 7); c.stroke(); } c.setLineDash([]); c.fillStyle = '#130f1e'; c.beginPath(); c.arc(x, y, 9 / z, 0, 7); c.fill(); c.stroke(); c.fillStyle = l.color; c.beginPath(); c.arc(x, y, 4 / z, 0, 7); c.fill(); c.globalAlpha = 1; }
    // screen space from here
    const s = k.width / this.W, pill = (q: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, size?: number) => { if (this.room) this.notes.push({ x: x / z, y: y / z, text, color }); else paintPill(q, x, y, text, color, size); }; c.setTransform(s, 0, 0, s, 0, 0); this.notes = [];
    const tokens = this.room ? [] : this.visibleTokens();
    const names: Wer[] = [], aim = this.aim, targets = new Set(aim?.to);
    for (const t of tokens) {
      const [x, y] = this.toScreen(this.at(t)), r = ((t.size * 0.94) / 2) * z, on = this.selection.has(t.id);
      if (x < -80 || y < -80 || x > this.W + 80 || y > this.H + 80) continue;
      if (t.id === this.active) { const p = still ? 0.5 : (Math.sin(now / 330) + 1) / 2; c.strokeStyle = rgba('#ffc27a', 0.95 - p * 0.35); c.lineWidth = 4; c.shadowColor = '#ff8a3c'; c.shadowBlur = 18 + p * 14; c.beginPath(); c.arc(x, y, r * (1.2 + p * 0.07), 0, 7); c.stroke(); c.stroke(); c.shadowBlur = 0; c.fillStyle = '#ffc27a'; c.beginPath(); c.moveTo(x, y - r * 1.34); c.lineTo(x - 8, y - r * 1.34 - 13); c.lineTo(x + 8, y - r * 1.34 - 13); c.closePath(); c.fill(); }
      if (on) { c.strokeStyle = 'rgba(10,6,16,.8)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r * 1.2, 0, 7); c.stroke(); c.strokeStyle = '#fff1d6'; c.lineWidth = 2.4; c.setLineDash([r * 0.42, r * 0.2]); c.stroke(); c.setLineDash([]); }
      const hot = on || t.id === this.hover || t.id === this.active;
      tokenInfo(c, t, x, y, r, { ring: hot });
      if (targets.has(t.id)) { c.strokeStyle = 'rgba(10,6,16,.8)'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, r * 1.24, 0, 7); c.stroke(); c.strokeStyle = '#f0585c'; c.lineWidth = 3.4; c.stroke(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); c.lineTo(x + Math.cos(a) * r * 1.48, y + Math.sin(a) * r * 1.48); c.stroke(); } }
      if (r > 11 && (hot || (S.names && z > 28))) names.push({ id: t.id, x, y, r, hot, text: dm && hot && t.maxHp ? `${t.name}  ${t.hp ?? t.maxHp}/${t.maxHp}` : t.name });
    }
    // the group reads from further away
    for (const q of legeSchilder(names, dm ? 14 : Math.max(14, Math.min(28, z * 0.3)), (text, size) => textWidth(c, text, size))) paintPill(c, q.x, q.y, q.text, this.selection.has(q.id) ? '#ffc27a' : '#f3eada', q.size, true, q.w);
    const label = (p: Pt, text: string, bad = false) => { const [x, y] = this.toScreen(p); pill(c, x, y, text, bad ? '#ff8f8f' : '#fff1d6', 17); };
    const way = (pts: Pt[], color: string, dash = true) => { const q = pts.map(this.toScreen); for (const [col, w] of [['rgba(10,6,16,.75)', 7], [color, 3.2]] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; if (dash && w < 5) c.setLineDash([11, 8]); tracePolygon(c, q, false); c.stroke(); c.setLineDash([]); } c.fillStyle = color; for (const [x, y] of q.slice(0, -1)) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } };
    if (d?.k === 'tokens' && d.moved) {
      const len = this.wayCost(d.path), far = this.speed > 0 && len > this.speed + 0.01;
      way(d.bad ? [...d.marks.slice(-1), d.wish] : d.path, d.bad ? '#f0585c' : far ? '#f0b24a' : '#74d39a');
      const [x, y] = this.toScreen(d.bad ? d.wish : d.path[d.path.length - 1]);
      pill(c, x, y - (d.lead.size / 2) * z - 26, d.bad ? 'Kein Weg' : `${metres(len, unit)}${this.speed ? ` von ${metres(this.speed, unit)}` : ''}`, d.bad ? '#ff8f8f' : far ? '#ffc27a' : '#fff1d6', 17);
    }
    if (aim && !this.room) {
      const from = m.tokens.find((t) => t.id === aim.from), over = this.hover && this.hover !== aim.from ? this.hover : null;
      if (from) for (const id of aim.to.length ? aim.to : over ? [over] : []) { const t = m.tokens.find((k) => k.id === id); if (!t) continue; const a = this.at(from), b = this.at(t), [x0, y0] = this.toScreen(a), [x1, y1] = this.toScreen(b); way([a, b], '#f0585c'); if (Math.hypot(x1 - x0, y1 - y0) > z * 1.9) pill(c, (x0 + x1) / 2, (y0 + y1) / 2, metres(this.reachTo(from, t), unit), '#fff1d6', 15); }
    }
    if (d?.k === 'messen') { way(d.points, '#ffc27a'); const e = d.points[d.points.length - 1], [x, y] = this.toScreen(e); pill(c, x, y - 28, metres(pathLength(g, d.points, S.diagonal), unit), '#fff1d6', 19); }
    if (d?.k === 'box') { const a = this.toScreen(d.a), b = this.toScreen(d.b); c.fillStyle = 'rgba(255,194,122,.12)'; c.strokeStyle = '#ffc27a'; c.lineWidth = 1.5; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    if (d?.k === 'fog' && d.op.k === 'rechteck') { const a = this.toScreen(d.op.a), b = this.toScreen(d.op.b); c.strokeStyle = '#fff1d6'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.setLineDash([]); }
    if (d?.k === 'zone') { const a = this.toScreen(d.a), b = this.toScreen(d.b); c.strokeStyle = '#e5bd68'; c.lineWidth = 2; c.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    if (d?.k === 'draw') { const q = this.begin2(c, s); this.drawLine(q, d.points, S.drawColor, S.drawWidth, 1); c.setTransform(s, 0, 0, s, 0, 0); }
    if (this.mouse && dm && !this.space) {
      const p = this.mouse;
      if (this.tool === 'nebel' && S.fogShape === 'pinsel') { const [x, y] = this.toScreen(p); c.strokeStyle = S.fogShow ? '#fff1d6' : '#b9a1ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, (S.fogSize / 2) * z, 0, 7); c.stroke(); }
      if (this.tool === 'wand' && S.wallKind !== 'loeschen') { const q = d?.k === 'wall' ? d.b : this.corner(p), a = d?.k === 'wall' ? d.a : this.chain[0], col = WALL_COLOR[S.wallKind]; if (a) { way([a, q], col, false); label([q[0], q[1] - 26 / z], metres(Math.hypot(q[0] - a[0], q[1] - a[1]), unit)); } const [x, y] = this.toScreen(q); c.fillStyle = col; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); }
      if ((this.tool === 'zone' && S.zone !== 'loeschen' && d?.k !== 'zone') || (this.tool === 'nebel' && S.fogShape === 'flaeche')) { const q = this.corner(p); if (this.chain.length) way([...this.chain, q], '#e5bd68', false); const [x, y] = this.toScreen(q); c.fillStyle = '#e5bd68'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
      if (this.tool === 'flaeche') {
        const t = d?.k === 'flaeche' ? d.t : this.preview(p), q = this.begin2(c, s); this.drawTemplate(q, t, true); c.setTransform(s, 0, 0, s, 0, 0);
        const hit = hits(t, m.tokens); for (const h of hit) { const [x, y] = this.toScreen(this.at(h)); c.strokeStyle = t.color; c.lineWidth = 4; c.beginPath(); c.arc(x, y, h.size * 0.56 * z, 0, 7); c.stroke(); }
        label([t.x, t.y - 22 / z], `${metres(S.size, unit)}${hit.length ? `, trifft ${hit.length}` : ''}`);
      }
    }
    for (const p of this.pings) { const t = (now - p.at) / 2600, [x, y] = this.toScreen([p.x, p.y]), on = x > 24 && y > 24 && x < this.W - 24 && y < this.H - 24, px = Math.max(24, Math.min(this.W - 24, x)), py = Math.max(24, Math.min(this.H - 24, y)); for (let i = 0; i < 3; i++) { const u = (t * 2.2 + i / 3) % 1; c.strokeStyle = rgba(p.color, (1 - u) * (1 - t)); c.lineWidth = 5 * (1 - u) + 1; c.beginPath(); c.arc(px, py, still ? 30 : 10 + u * Math.max(46, z * 1.3), 0, 7); c.stroke(); } c.fillStyle = rgba(p.color, 1 - t * t); c.shadowColor = p.color; c.shadowBlur = 20; c.beginPath(); c.arc(px, py, on ? 8 : 12, 0, 7); c.fill(); c.shadowBlur = 0; if (p.by) pill(c, px, py - 30, p.by, '#fff1d6', 15); }
  }
  private begin2(c: CanvasRenderingContext2D, s: number) { const k = s * this.cam.zoom; c.setTransform(k, 0, 0, k, -this.cam.x * k, -this.cam.y * k); return c; }
  /** Difficult ground counts double. */
  private wayCost(path: Pt[]) {
    const m = this.map!, base = pathLength(m.grid.type, path, this.set.diagonal);
    if (!(m.zones ?? []).some((z) => z.type === 'schwierig' || z.type === 'wasser')) return base;
    let extra = 0;
    for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]], n = Math.max(1, Math.round(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); for (let j = 1; j <= n; j++) if (this.cost([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]) > 1) extra++; }
    return base + extra;
  }
}
const round = (n: number) => Math.round(n * 1000) / 1000;
const segDist = (p: Pt, a: Pt, b: Pt) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const polyHas = (poly: Pt[], p: Pt) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit; } return hit; };
/** Joins steps in the same direction. */
export function straighten(way: Pt[]): Pt[] { return way.filter((p, i) => { const a = way[i - 1], b = way[i + 1]; return !a || !b || Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9; }); }
/** Drops points that hardly change a line (Ramer-Douglas-Peucker). */
export function simplify(pts: Pt[], tol = 0.03): Pt[] { if (pts.length < 3) return pts; let k = 0, max = 0; const a = pts[0], b = pts[pts.length - 1]; for (let i = 1; i < pts.length - 1; i++) { const e = segDist(pts[i], a, b); if (e > max) { max = e; k = i; } } return max <= tol ? [a, b] : [...simplify(pts.slice(0, k + 1), tol).slice(0, -1), ...simplify(pts.slice(k), tol)]; }
void SIDE;
