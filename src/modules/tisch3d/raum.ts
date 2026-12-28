import * as THREE from 'three';
import { conditionName, CONDITIONS } from '@/core/rules';
import type { Id, MapData, MapObject, Pt, Token } from '@/core/types';
import type { Note, Space, Tisch } from '@/modules/spieltisch/tisch';
import { lookOf } from '@/modules/spieltisch/zeichnen';
import { hasThing, type Fire, type Model, modelOf, thingOf } from './dinge';
import { Figur, type Finish } from './figur';
import { type Door, blockShapes, buildWalls, type Field, heightOf, hills, hitCylinder, hitGround, PEAK, RAISE, raised, samples, type Samples, type Shape3, terrain, type V3 } from './gelaende';
import { miniFor } from './gestalten';
import { across, type Blick, BLICKE, distFor, fitRig, FOV, mixRig, type Rig, towards } from './kamera';
export { bareGround } from './boden';
import { flameTexture, softSpot, stuffs, tableLight, under } from './stoff';

export interface RaumSettings { /** wall height in cells */ wall: number; /** miniatures turn to the eye */ facing: boolean; finish: Finish }
export const RAUM: RaumSettings = { wall: 1.15, facing: true, finish: 'bemalt' };
export interface View3 { x: number; y: number; /** cells across the window */ zoom: number; turn: number; tilt: number; flat?: boolean; /** figure through whose eyes to look */ eye?: Id | null }
const FLAMES = ['fackel', 'feuerschale', 'lagerfeuer', 'kamin', 'herd', 'kessel', 'kerzen', 'altar', 'tafel', 'schreibtisch', 'labortisch', 'kristall', 'pilze', 'kerze', 'laterne', 'heizkessel', 'schwebekristall', 'feuerrohr'];
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches || (typeof document !== 'undefined' && document.documentElement.dataset.bewegung === 'ruhig');
const ease = (t: number) => 1 - (1 - t) ** 3;
const geometry = (s: Shape3 & { uv?: number[] }, w: number, h: number, lift = 0) => { const g = new THREE.BufferGeometry(), n = s.pos.length / 3, uv = new Float32Array(n * 2), p = new Float32Array(s.pos); for (let i = 0; i < n; i++) { p[i * 3 + 1] += lift; uv[i * 2] = s.uv ? s.uv[i * 2] : p[i * 3] / w; uv[i * 2 + 1] = s.uv ? s.uv[i * 2 + 1] : 1 - p[i * 3 + 2] / h; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };

/** The table in space. Draws what `Tisch` knows, never more: figures, objects and light all come through it. */
export class Raum implements Space {
  settings: RaumSettings = { ...RAUM }; blick: Blick = 'schraeg'; auto = true; onView?: (v: View3) => void; onBlick?: (b: Blick) => void;
  private table?: Tisch; private host: HTMLElement; private role: 'dm' | 'spieler'; private load: (id: Id) => Promise<string | undefined>;
  private gl: THREE.WebGLRenderer; private scene = new THREE.Scene(); private persp = new THREE.PerspectiveCamera(FOV, 1, 0.05, 900); private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 900); private rig: Rig = { x: 5, z: 5, turn: 0, tilt: 48, dist: 20, flat: 0 }; private flight?: { from: Rig; to: Rig; t0: number }; private eye: Id | null = null;
  private L = tableLight(); private stuff = stuffs(this.L); private sun = new THREE.DirectionalLight('#fff3e0', 1.9); private sky = new THREE.HemisphereLight('#f3eaff', '#a08c80', 2); private env: THREE.Texture;
  private world = new THREE.Group(); private props = new THREE.Group(); private leaves = new THREE.Group(); private stuffKey = ''; private wallKey = ''; private thingKey = '';
  private floor: THREE.MeshStandardMaterial; private marks: THREE.Mesh; private tex: Record<'ground' | 'figures' | 'light' | 'glow' | 'fog' | 'over', THREE.CanvasTexture>; private haze: THREE.Mesh[] = []; private hazeTex?: THREE.CanvasTexture;
  private s?: Samples; private hill?: Field; private ground: (x: number, y: number) => number = () => 0; private wallH = 1.15;
  private figures = new Map<Id, Figur>(); private specs = new Map<Id, string>(); private doors = new Map<string, { d: Door; pivot: THREE.Group; angle: number }>(); private flames: { sprite: THREE.Sprite; f: Fire & { kind: string }; at: Pt; seed: number }[] = []; private pings: { g: THREE.Group; t0: number }[] = [];
  private signs: HTMLDivElement; private pills: HTMLElement[] = []; private W = 1; private H = 1; private raf = 0; private last = 0; private busy = 0; private dead = false; private off: (() => void)[] = []; private ro: ResizeObserver; private lively = false; private slow = 0; private drawn = 0; /** what a frame really takes here, ms */ private cost = 16; private dirty = true;
  private grip: { x: number; y: number } | null = null; private pressed = false; private orbit: { x: number; y: number; rig: Rig; moved: boolean } | null = null; private pan: { at: Pt; rig: Rig; id: number } | null = null; private touches = new Map<number, Pt>(); private pinch: { d: number; a: number; mid: Pt; rig: Rig } | null = null; private shake: [number, number] = [0, 0]; private low = false;

  constructor(host: HTMLElement, o: { role: 'dm' | 'spieler'; loadAsset: (id: Id) => Promise<string | undefined>; low?: boolean }) {
    this.host = host; this.role = o.role; this.load = o.loadAsset; this.low = !!o.low;
    this.gl = new THREE.WebGLRenderer({ antialias: !o.low, powerPreference: 'high-performance' }); this.gl.outputColorSpace = THREE.SRGBColorSpace; this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.shadowMap.enabled = !o.low; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    const c = this.gl.domElement; c.className = 't3-leinwand'; c.setAttribute('aria-hidden', 'true'); this.signs = document.createElement('div'); this.signs.className = 't3-schilder'; this.signs.setAttribute('aria-hidden', 'true'); host.append(c, this.signs); host.classList.add('t3');
    this.scene.background = new THREE.Color(o.role === 'dm' ? '#150f20' : '#0b0813');
    // a small warm room, only for the shine of metal
    const pm = new THREE.PMREMGenerator(this.gl), room = new THREE.Scene(); room.background = new THREE.Color('#2a2233'); for (const [x, y, z, q, col] of [[0, 5, 2, 3, '#ffe9c8'], [-5, 2, 3, 2, '#ffb574'], [5, 2, -2, 2, '#8fa2ff'], [0, -4, 0, 4, '#3a2a30']] as const) { const b = new THREE.Mesh(new THREE.SphereGeometry(q * 0.6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(y > 0 ? 5 : 1) })); b.position.set(x, y, z); room.add(b); } this.env = pm.fromScene(room, 0.04).texture; pm.dispose();
    const tex = (srgb = true) => { const t = new THREE.CanvasTexture(document.createElement('canvas')); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
    this.tex = { ground: tex(), figures: tex(), light: tex(), glow: tex(), fog: tex(), over: tex() }; this.tex.ground.generateMipmaps = true; this.tex.ground.minFilter = THREE.LinearMipmapLinearFilter; this.tex.ground.anisotropy = o.low ? 2 : 8;
    this.L.uLicht.value = this.tex.light; this.L.uGlut.value = this.tex.glow; this.L.uNebel.value = this.tex.fog; this.L.uGeheim.value = o.role === 'spieler' ? 1 : 0;
    this.floor = under(new THREE.MeshStandardMaterial({ map: this.tex.ground, roughness: 0.94 }), this.L, 'boden', { uZeichen: { value: this.tex.figures }, uFlach: { value: 1 } });
    // measuring lines and rings lie on the ground but under no wall: a tool must stay readable
    this.marks = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex.over, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false })); this.marks.renderOrder = 1;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target, this.sky, this.world, this.props, this.leaves, this.marks);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    const on = (t: string, f: (e: any) => void, opt?: AddEventListenerOptions) => { host.addEventListener(t, f, opt); this.off.push(() => host.removeEventListener(t, f, opt)); };
    on('pointerdown', this.onDown, { capture: true }); on('pointermove', this.onMove, { capture: true }); on('pointerup', this.onUp, { capture: true }); on('pointercancel', this.onUp, { capture: true }); on('wheel', this.onWheel, { passive: false });
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); host.dispatchEvent(new CustomEvent('t3-verloren', { bubbles: true })); });
  }
  /** Called once the table exists. */
  attach(t: Tisch) { this.table = t; const f = (e: PointerEvent) => { if (t.gripsMap() && !this.pinch) { const p = this.onFlat(e); if (p) { this.flight = undefined; this.pan = { at: p, rig: { ...this.rig }, id: e.pointerId }; } } }; this.host.addEventListener('pointerdown', f); this.off.push(() => this.host.removeEventListener('pointerdown', f)); this.resize(); }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.off.forEach((f) => f()); this.figures.forEach((f) => f.dispose()); this.clear(this.world); this.clear(this.props); this.clear(this.leaves); this.stuff.dispose(); this.floor.dispose(); Object.values(this.tex).forEach((t) => t.dispose()); this.hazeTex?.dispose(); this.env.dispose();
    this.gl.dispose(); this.gl.forceContextLoss(); this.gl.domElement.remove(); this.signs.remove(); this.host.classList.remove('t3');
  }
  private clear(g: THREE.Group) { for (const o of [...g.children]) { o.traverse((k) => { const m = k as THREE.Mesh; if (m.isMesh && !m.userData.shared) m.geometry.dispose(); if ((m as any).isInstancedMesh) (m as any).dispose(); }); g.remove(o); } }
  setSettings(s: RaumSettings) { const old = this.settings; this.settings = s; if (old.wall !== s.wall) { this.stuffKey = this.wallKey = ''; } this.sync(); }

  // ---------------------------------------------------------------- Space
  scale(m: MapData) { return Math.min(this.low ? 48 : 72, m.cell || 72, (this.low ? 2048 : 4096) / Math.max(m.w, m.h)); }
  painted(d: Record<'ground' | 'figures' | 'light' | 'fog' | 'over', boolean>) {
    const t = this.table; if (!t) return; const l = t.layers, put = (k: keyof Raum['tex'], c: HTMLCanvasElement) => { const x = this.tex[k]; if (x.image !== c || x.userData.w !== c.width || x.userData.h !== c.height) { x.dispose(); x.image = c; x.userData.w = c.width; x.userData.h = c.height; } x.needsUpdate = true; };
    if (d.ground) put('ground', l.ground); if (d.figures) put('figures', l.figures); if (d.light) { put('light', l.light); put('glow', l.glow); } if (d.fog) put('fog', l.fog); if (d.over) put('over', l.over);
    this.L.uDunst.value = l.mist ? 1 : 0; this.sync();
  }
  builds(o: MapObject) { return hasThing(o.type, o.state); }
  look(x: number, y: number, cells?: number) { this.auto = false; this.leaveEye(); this.go({ ...this.rig, x, z: y, dist: cells ? distFor(cells, this.W / this.H) : this.rig.dist }); }
  fit(smooth: boolean) { this.auto = true; this.leaveEye(); const r = this.best(); if (smooth && r) this.go(r); else if (r) { this.flight = undefined; this.rig = r; this.changed(); } }
  zoomBy(k: number) { this.auto = false; if (this.eye) return; this.go({ ...this.rig, dist: this.clampDist(this.goal.dist / k) }, 160); }
  centre(): Pt { const m = this.table?.map, r = this.eye ? this.ahead() : [this.rig.x, this.rig.z]; return m ? [Math.max(0, Math.min(m.w, r[0])), Math.max(0, Math.min(m.h, r[1]))] : [0, 0]; }
  private ahead(): Pt { const n = towards(this.rig); return [this.rig.x - n[0] * 3, this.rig.z - n[2] * 3]; }
  ping(p: { x: number; y: number; color: string; by?: string }) {
    const g = new THREE.Group(), mat = () => new THREE.MeshBasicMaterial({ color: p.color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); g.position.set(p.x, this.ground(p.x, p.y) + 0.03, p.y);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 48).rotateX(-Math.PI / 2), mat()), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 3, 20, 1, true).translate(0, 1.5, 0), mat()); beam.material.opacity = 0.7; g.add(ring, beam); this.scene.add(g); this.pings.push({ g, t0: performance.now() }); if (p.by) { const l = this.pill(p.by, p.color); l.classList.add('t3-ruf'); g.userData.label = l; } this.wake();
  }
  locate(e: { clientX: number; clientY: number }): Pt {
    const t = this.table; if (!t?.map) return [0, 0]; const ray = this.ray(e.clientX, e.clientY), g = hitGround(ray.o, ray.d, this.ground), free = g ?? [this.rig.x, this.rig.z] as Pt;
    if (this.pressed) return this.grip ? [free[0] + this.grip.x, free[1] + this.grip.y] : free;
    const hit = this.under(ray, g, t.tool); return hit ?? free;
  }
  /** Figure, door or chest under the pointer. They stand up, so the ground behind them is not what is meant. */
  private under(ray: { o: V3; d: V3 }, g: Pt | null, tool: string): Pt | null {
    if (!['auswahl', 'hand', 'messen', 'flaeche', 'ping', 'objekt'].includes(tool)) return null;
    let best = g ? Math.hypot(g[0] - ray.o[0], this.ground(...g) - ray.o[1], g[1] - ray.o[2]) + 0.02 : Infinity, at: Pt | null = null;
    if (tool !== 'objekt') for (const f of this.figures.values()) { const p = f.root.position, s = f.token.size || 1, y = p.y + f.lifted * s, h = hitCylinder(ray.o, ray.d, p.x, p.z, Math.max(f.radius * 0.9, 0.16), y, y + (f.lying ? 0.4 : f.height) * s); if (h !== null && h < best && f.token.id !== this.eye) { best = h; at = [p.x, p.z]; } }
    if (tool === 'auswahl' || tool === 'objekt') { this.caster.set(new THREE.Vector3(...ray.o), new THREE.Vector3(...ray.d)); for (const h of this.caster.intersectObjects([...(tool === 'auswahl' ? [this.leaves] : []), this.chests], true)) { if (h.distance >= best) break; let o: THREE.Object3D | null = h.object; while (o && !o.userData.at) o = o.parent; if (o && (!o.userData.door || this.table!.knows(...(o.userData.at as Pt)) || this.role === 'dm')) { at = o.userData.at; best = h.distance; } break; } }
    return at;
  }
  private caster = new THREE.Raycaster(); private chests = new THREE.Group();

  // ---------------------------------------------------------------- camera
  private get cam() { return this.rig.flat ? this.ortho : this.persp; }
  private get goal() { return this.flight?.to ?? this.rig; }
  private clampDist(d: number) { const m = this.table?.map; return Math.max(2.5, Math.min(m ? Math.max(m.w, m.h) * 4 : 200, d)); }
  private best(): Rig | null { const m = this.table?.map; if (!m || this.W < 2) return null; const b = BLICKE.find((k) => k.id === this.blick) ?? BLICKE[0], small = this.W < 760, dm = this.role === 'dm'; return fitRig(m.w, m.h, this.wallH, this.W / this.H, { turn: this.blick === 'auge' ? 0 : b.turn ?? this.goal.turn, tilt: this.blick === 'auge' ? 48 : b.tilt, flat: b.flat }, dm ? [0.02, small ? 0.02 : 0.05, small ? 0.12 : 0.09, small ? 0.14 : 0.1] : [0.01, 0.01, 0.01, 0.01]); }
  private go(to: Rig, ms = 460) { if (still()) { this.flight = undefined; this.rig = to; } else this.flight = { from: { ...this.rig, flat: to.flat }, to, t0: performance.now() + (460 - ms) * -1 }; this.changed(); }
  private leaveEye() { if (!this.eye) return; this.eye = null; if (this.blick === 'auge') { this.blick = 'schraeg'; this.onBlick?.('schraeg'); } this.stuffKey = this.wallKey = ''; this.rig = { ...this.rig, tilt: 48, dist: 14 }; }
  /** Looks from another side. `eye` = figure through whose eyes to look. */
  setBlick(b: Blick, eye?: Id | null) {
    this.blick = b; this.onBlick?.(b);
    if (b === 'auge') { const f = (eye && this.figures.get(eye)) || [...this.figures.values()].find((k) => k.token.side === 'held'); if (!f) { this.blick = 'schraeg'; this.onBlick?.('schraeg'); return; } this.flight = undefined; this.eye = f.token.id; this.auto = false; this.stuffKey = this.wallKey = ''; this.rig = { x: f.root.position.x, z: f.root.position.z, turn: this.rig.turn, tilt: 6, dist: 0.01, flat: 0 }; this.sync(); this.changed(); return; }
    this.eye = null; this.stuffKey = this.wallKey = ''; const k = BLICKE.find((q) => q.id === b)!; if (this.auto || this.rig.dist < 1) { this.auto = true; const r = this.best(); if (r) this.go(r); } else this.go({ ...this.rig, turn: k.turn ?? this.rig.turn, tilt: k.tilt, flat: k.flat }); this.sync();
  }
  turn(deg: number) { this.go({ ...this.goal, turn: this.goal.turn + deg }, 300); }
  tilt(deg: number) { this.go({ ...this.goal, tilt: this.eye ? Math.max(-50, Math.min(50, this.goal.tilt + deg)) : Math.max(12, Math.min(89.9, this.goal.tilt + deg)) }, 200); }
  get heading() { return this.goal.turn; }
  view(): View3 { const r = this.goal; return { x: r.x, y: r.z, zoom: this.eye ? 1 : across(r, this.W / this.H), turn: r.turn, tilt: r.tilt, flat: !!r.flat, eye: this.eye }; }
  /** Same view as somebody else has. */
  show(v: View3) { if (v.eye && this.figures.has(v.eye)) { if (this.eye !== v.eye) this.setBlick('auge', v.eye); this.go({ ...this.rig, turn: v.turn, tilt: v.tilt }); return; } this.leaveEye(); this.auto = false; this.go({ x: v.x, z: v.y, turn: v.turn, tilt: v.tilt, flat: v.flat ? 1 : 0, dist: distFor(v.zoom, this.W / this.H) }, 460); }
  private changed() { this.dirty = true; this.onView?.(this.view()); this.wake(); }
  private place() {
    const r = this.rig, n = towards(r), a = this.W / this.H, c = this.cam, f = this.eye ? this.figures.get(this.eye) : undefined; this.persp.clearViewOffset();
    if (f) { const s = f.token.size || 1, y = f.root.position.y + (f.height * 0.86 + f.lifted) * s; r.x = f.root.position.x; r.z = f.root.position.z; this.persp.fov = a < 1 ? 78 : 62; this.persp.aspect = a; this.persp.position.set(r.x, y, r.z); this.persp.up.set(0, 1, 0); this.persp.lookAt(r.x - n[0], y - n[1], r.z - n[2]); this.persp.updateProjectionMatrix(); return; }
    this.persp.fov = FOV; const d = r.flat ? 60 : r.dist, t = (r.turn * Math.PI) / 180; c.position.set(r.x + n[0] * d, n[1] * d, r.z + n[2] * d);
    c.up.set(-Math.sin(t) * Math.sin((r.tilt * Math.PI) / 180), Math.cos((r.tilt * Math.PI) / 180), -Math.cos(t) * Math.sin((r.tilt * Math.PI) / 180)); c.lookAt(r.x, 0, r.z);
    if (r.flat) { const h = r.dist * Math.tan((FOV * Math.PI) / 360); Object.assign(this.ortho, { left: -h * a, right: h * a, top: h, bottom: -h }); this.ortho.updateProjectionMatrix(); }
    else { this.persp.aspect = a; this.persp.near = Math.max(0.05, d / 60); this.persp.far = d * 6 + 200; this.persp.updateProjectionMatrix(); }
  }
  /** Place in the window of a point on the table, `up` = height above the ground in cells. */
  where(x: number, y: number, up = 0): Pt { this.place(); const c = this.cam; c.updateMatrixWorld(); const r = this.host.getBoundingClientRect(), v = new THREE.Vector3(x, this.ground(x, y) + up, y).project(c); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; }
  private ray(cx: number, cy: number): { o: V3; d: V3 } { this.place(); const c = this.cam; c.updateMatrixWorld(); const r = this.host.getBoundingClientRect(); this.caster.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), c); return { o: this.caster.ray.origin.toArray() as V3, d: this.caster.ray.direction.toArray() as V3 }; }
  private onFlat(e: { clientX: number; clientY: number }): Pt | null { const { o, d } = this.ray(e.clientX, e.clientY); if (d[1] > -0.03) return null; const t = -o[1] / d[1]; return [o[0] + d[0] * t, o[2] + d[2] * t]; }

  // ---------------------------------------------------------------- hand
  private onDown = (e: PointerEvent) => {
    const t = this.table; if (!t?.map || (e.target as HTMLElement).closest('.st-bedienung')) return;
    if (e.pointerType === 'touch') { this.touches.set(e.pointerId, [e.clientX, e.clientY]); if (this.touches.size === 2) { t.cancel(); this.pan = null; this.grip = null; this.flight = undefined; const [a, b] = [...this.touches.values()]; this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rig: { ...this.rig } }; e.stopPropagation(); return; } }
    // the right button turns the table. During a move it still sets a waypoint.
    if (e.button === 2 && !t.dragging()) { e.stopPropagation(); e.preventDefault(); this.flight = undefined; this.orbit = { x: e.clientX, y: e.clientY, rig: { ...this.rig }, moved: false }; try { this.host.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } return; }
    if (e.button === 0 || e.button === 1) { this.pressed = false; const at = this.locate(e), ray = this.ray(e.clientX, e.clientY), g = hitGround(ray.o, ray.d, this.ground); this.grip = g ? { x: at[0] - g[0], y: at[1] - g[1] } : null; this.pressed = true; }
  };
  private onMove = (e: PointerEvent) => {
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pinch) { e.stopPropagation(); if (this.touches.size < 2) return; const [a, b] = [...this.touches.values()], p = this.pinch, d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w = Math.atan2(b[1] - a[1], b[0] - a[0]), mid = (a[1] + b[1]) / 2; this.auto = false; this.rig = { ...p.rig, dist: this.eye ? p.rig.dist : this.clampDist((p.rig.dist * p.d) / d), turn: p.rig.turn + ((w - p.a) * 180) / Math.PI, tilt: this.eye ? p.rig.tilt : Math.max(12, Math.min(89.9, p.rig.tilt + (mid - p.mid[1]) * 0.25)) }; this.changed(); return; }
    if (this.orbit) { e.stopPropagation(); const o = this.orbit, dx = e.clientX - o.x, dy = e.clientY - o.y; if (!o.moved && Math.hypot(dx, dy) < 5) return; o.moved = true; this.auto = false; this.rig = { ...o.rig, turn: o.rig.turn - dx * 0.32, tilt: this.eye ? Math.max(-50, Math.min(50, o.rig.tilt + dy * 0.2)) : Math.max(12, Math.min(89.9, o.rig.tilt + dy * 0.28)) }; this.changed(); return; }
    if (this.pan && this.pan.id === e.pointerId) {
      if (this.eye) { this.rig = { ...this.rig, turn: this.pan.rig.turn + (e.movementX || 0) * 0.2 }; this.pan.rig = { ...this.rig }; this.changed(); return; }
      const keep = this.rig; this.rig = { ...this.pan.rig }; const p = this.onFlat(e); this.rig = keep; if (!p) return; const m = this.table!.map!, dx = this.pan.at[0] - p[0], dz = this.pan.at[1] - p[1]; if (Math.hypot(dx, dz) < 0.05) return; this.auto = false; this.rig = { ...this.pan.rig, x: Math.max(0, Math.min(m.w, this.pan.rig.x + dx)), z: Math.max(0, Math.min(m.h, this.pan.rig.z + dz)) }; this.changed();
    }
  };
  private onUp = (e: PointerEvent) => {
    this.touches.delete(e.pointerId); if (this.pan?.id === e.pointerId) this.pan = null; if (this.pinch) { e.stopPropagation(); if (!this.touches.size) this.pinch = null; this.table?.cancel(); this.pressed = false; this.grip = null; return; }
    if (this.orbit && e.button === 2) { const o = this.orbit; this.orbit = null; e.stopPropagation(); if (!o.moved && e.type === 'pointerup') this.table?.rightClick(this.locate(e)); return; }
    // the table reads the pointer once more on release, so let go afterwards
    if (e.button !== 2) setTimeout(() => { this.pressed = false; this.grip = null; }, 0);
  };
  private onWheel = (e: WheelEvent) => {
    e.preventDefault(); if (this.eye) { this.tilt(e.deltaY * 0.05); return; } const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; if (e.shiftKey) { this.auto = false; this.flight = undefined; this.rig = { ...this.rig, turn: this.rig.turn + (e.deltaX || d) * 0.12 }; this.changed(); return; }
    // what lies under the pointer stays there
    this.flight = undefined; this.auto = false; const a = this.onFlat(e); this.rig = { ...this.rig, dist: this.clampDist(this.rig.dist * Math.exp(d * (e.ctrlKey ? 0.01 : 0.0016))) }; const b = this.onFlat(e), m = this.table?.map; if (a && b && m) { this.rig.x = Math.max(0, Math.min(m.w, this.rig.x + a[0] - b[0])); this.rig.z = Math.max(0, Math.min(m.h, this.rig.z + a[1] - b[1])); } this.changed();
  };

  // ---------------------------------------------------------------- what stands there
  private resize() { const r = this.host.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; this.W = r.width; this.H = r.height; this.gl.setPixelRatio(Math.min(this.low ? 1 : 2, devicePixelRatio || 1)); this.gl.setSize(r.width, r.height); if (this.auto) this.fit(false); this.changed(); }
  private build(m: MapData) {
    const sc = m.scenery, H = this.eye ? 2.1 : this.settings.wall, key = JSON.stringify([m.w, m.h, H, sc, this.eye ? m.ambient : 0, m.lights.map((l) => l.tokenId || [l.x, l.y, l.on, l.flicker, l.color]), raised(m).map((z) => z.points), sc ? 0 : m.background?.assetId]); if (key === this.stuffKey) return; this.stuffKey = key; this.wallKey = this.thingKey = ''; this.clear(this.world); this.clear(this.props); this.flames.forEach((f) => { f.sprite.removeFromParent(); f.sprite.material.dispose(); }); this.flames = [];
    this.L.uMass.value.set(m.w, m.h); const open = this.eye && sc && sc.theme !== 'dungeon' && sc.theme !== 'hoehle'; (this.scene.background as THREE.Color).set(this.role === 'dm' ? '#150f20' : '#0b0813'); if (open) (this.scene.background as THREE.Color).lerp(new THREE.Color('#8fb8dc'), m.ambient ** 1.5);
    const s = (this.s = samples(m, sc)), wide = sc && (sc.theme === 'welt' || sc.pieces.some((p) => PEAK[p.t])), mat = this.stuff, add = (g: THREE.BufferGeometry, q: THREE.Material, cast = true) => { const o = new THREE.Mesh(g, q); o.castShadow = cast; o.receiveShadow = true; this.world.add(o); return o; }; this.wallH = wide ? 1.2 : H; this.hill = undefined;
    if (wide) {
      const f = (this.hill = hills(m, s, sc!)), g = new THREE.BufferGeometry(), W = f.nx + 1, pos = new Float32Array(W * (f.ny + 1) * 3), uv = new Float32Array(W * (f.ny + 1) * 2), idx: number[] = []; for (let j = 0; j <= f.ny; j++) for (let i = 0; i <= f.nx; i++) { const o = j * W + i; pos.set([i * f.dx, f.h[o], j * f.dy], o * 3); uv.set([i / f.nx, 1 - j / f.ny], o * 2); if (i < f.nx && j < f.ny) idx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1); }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, this.floor); const b = terrain(m, samples(m), 0).board; add(geometry(b, m.w, m.h), mat.brett, false);
    } else {
      const t = terrain(m, s, H), G = (q: Shape3, lift = 0) => geometry(q, m.w, m.h, lift); add(G(t.floor), this.floor, false); if (t.banks.pos.length) add(G(t.banks), this.floor, false); if (t.rock.pos.length) add(G(t.rock), mat.fels); add(G(t.board), mat.brett, false);
      if (t.water.pos.length) { add(G(t.water, -0.05), this.floor, false); add(G(t.water), mat.wasser, false).renderOrder = 1; } if (t.lava.pos.length) { add(G(t.lava, -0.02), this.floor, false); add(G(t.lava), mat.lava, false); } if (t.pit.pos.length) { add(G(t.pit, -0.02), this.floor, false); add(G(t.pit), mat.grube, false); }
      this.lively = t.water.pos.length + t.lava.pos.length > 0;
    }
    for (const z of raised(m)) { const pts = z.points.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse(); const top: Shape3 = { pos: [], nor: [] }, side: Shape3 & { uv: number[] } = { pos: [], nor: [], uv: [] }; for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) for (const i of [f[0], f[2], f[1]]) { top.pos.push(pts[i].x, RAISE, pts[i].y); top.nor.push(0, 1, 0); } pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], l = a.distanceTo(b) || 1, n = [(b.y - a.y) / l, 0, -(b.x - a.x) / l]; for (const [p, y, u] of [[a, 0, 0], [a, RAISE, 0], [b, RAISE, l], [a, 0, 0], [b, RAISE, l], [b, 0, l]] as [THREE.Vector2, number, number][]) { side.pos.push(p.x, y, p.y); side.nor.push(...n); side.uv.push(u / 0.62, y / 0.62); } }); add(geometry(top, m.w, m.h), this.floor); const o = add(geometry(side, m.w, m.h), mat.stein); (o.material as THREE.Material).side = THREE.DoubleSide; }
    this.ground = heightOf(m, s, this.hill, H); this.furnish(m);
    this.marks.scale.set(m.w, 1, m.h); this.marks.position.set(m.w / 2, 0.02, m.h / 2);
    const R = Math.hypot(m.w, m.h) / 2 + 2, c = this.sun.shadow.camera; this.sun.position.set(m.w / 2 - R * 0.6, R * 1.45, m.h / 2 + R * 0.55); this.sun.target.position.set(m.w / 2, 0, m.h / 2); Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 0.1, far: R * 4 }); c.updateProjectionMatrix(); this.sun.target.updateMatrixWorld();
  }
  private furnish(m: MapData) {
    const by = new Map<string, { x: number; y: number; r: number; s: number }[]>(), fires: Pt[] = []; for (const p of m.scenery?.pieces ?? []) { if (PEAK[p.t] && this.hill || !modelOf(p.t)) continue; (by.get(p.t) ?? by.set(p.t, []).get(p.t)!).push(p); if (FLAMES.includes(p.t)) fires.push([p.x, p.y]); }
    // a burning light without a thing that burns gets a torch, indoors a candlestick
    const lamp = m.scenery?.theme === 'haus' ? 'leuchter' : 'fackel';
    for (const l of m.lights) if (l.on && !l.tokenId && l.flicker === 'fackel' && !fires.some((f) => Math.hypot(f[0] - l.x, f[1] - l.y) < 0.8)) (by.get(lamp) ?? by.set(lamp, []).get(lamp)!).push({ x: l.x, y: l.y, r: 0, s: 1 });
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const [t, list] of by) { const model = modelOf(t) ?? thingOf(t)!, o = new THREE.InstancedMesh(model.geometry, this.stuff.ding, list.length); o.userData.shared = true; list.forEach((p, i) => { const y = this.ground(p.x, p.y); M.compose(new THREE.Vector3(p.x, y, p.y), q.setFromAxisAngle(up, (-p.r * Math.PI) / 180), new THREE.Vector3(p.s, p.s, p.s)); o.setMatrixAt(i, M); this.burn(model, [p.x, p.y], y, p.r, p.s, t); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.props.add(o); }
    for (const l of m.lights) if (l.on && !l.tokenId && l.flicker !== 'fackel') this.burn({ geometry: null as any, fires: [{ x: 0, y: 0.7, z: 0, s: 0.5, color: l.color }] }, [l.x, l.y], this.ground(l.x, l.y), 0, 1, 'schein');
  }
  private burn(m: Model, at: Pt, y: number, r: number, s: number, kind: string) {
    const c = Math.cos((r * Math.PI) / 180), n = Math.sin((r * Math.PI) / 180); for (const f of m.fires) { const soft = kind === 'schein', sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft ? softSpot() : flameTexture(), color: f.color ?? '#fff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: soft ? 0.75 : 1 })); sprite.position.set(at[0] + (f.x * c - f.z * n) * s, y + f.y * s, at[1] + (f.x * n + f.z * c) * s); sprite.scale.setScalar(f.s * s); sprite.renderOrder = 5; this.props.add(sprite); this.flames.push({ sprite, f: { ...f, s: f.s * s, kind }, at, seed: at[0] * 3.7 + at[1] * 1.9 + f.x * 9 }); }
  }
  private raise(m: MapData) {
    const key = JSON.stringify([m.walls, this.stuffKey]); if (key === this.wallKey) return; this.wallKey = key; for (const o of [...this.world.children]) if (o.userData.wall) { (o as THREE.Mesh).geometry.dispose(); this.world.remove(o); }
    // walls around a pillar or a tree only block sight: the thing itself stands there
    const s = this.s!, sc = m.scenery, round = (w: MapData['walls'][number]) => w.kind === 'wand' && !!sc?.pieces.some((q) => [w.a, w.b].every((c) => Math.hypot(c[0] - q.x, c[1] - q.y) < 0.62 * Math.max(1, q.s)) && modelOf(q.t)), { blocks, doors } = buildWalls(m.walls.filter((w) => !round(w)), { height: this.wallH, wood: sc?.wood, veiled: sc?.veiled, rock: sc ? (p) => s.at(Math.floor(p[0] * s.res), Math.floor(p[1] * s.res)) === 'fels' : undefined, cave: sc?.theme === 'hoehle' });
    for (const [tone, g] of blockShapes(blocks)) { const o = new THREE.Mesh(geometry(g, m.w, m.h), this.stuff[tone === 'geheim' && this.role !== 'dm' ? 'stein' : tone]); o.userData.wall = true; o.castShadow = tone !== 'glas'; o.receiveShadow = true; this.world.add(o); }
    const seen = new Set<string>(); for (const d of doors) {
      seen.add(d.id); const open = d.open ? 1.35 : 0, old = this.doors.get(d.id); if (old && Math.abs(old.d.width - d.width) < 1e-3 && old.d.height === d.height && old.d.x === d.x && old.d.z === d.z && old.d.locked === d.locked && old.d.secret === d.secret) { old.d = d; continue; }
      if (old) this.dropDoor(d.id); const pivot = new THREE.Group(), leaf = (w: number, at: number, far: boolean) => { const g = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(w, d.height, d.secret ? 0.2 : 0.1), d.secret ? this.stuff.stein : this.stuff.holz); o.position.set(far ? -w / 2 : w / 2, d.height / 2, 0); g.position.x = at; g.userData.far = far; g.add(o); if (!d.secret) { for (const y of [0.22, 0.76]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.06, 0.125), this.stuff.eisen); b.position.set(o.position.x, d.height * y, 0); g.add(b); } const r = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 14), this.stuff.eisen); r.position.set((far ? -1 : 1) * w * 0.86, d.height * 0.5, 0.075); const r2 = r.clone(); r2.position.z = -0.075; g.add(r, r2); if (d.locked) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: '#e8b84a', metalness: 0.4, roughness: 0.4 })); k.position.set((far ? -1 : 1) * w * 0.8, d.height * 0.36, 0); g.add(k); } } g.traverse((k) => { k.castShadow = k.receiveShadow = true; }); pivot.add(g); };
      if (d.width > 1.35) { leaf(d.width / 2, 0, false); leaf(d.width / 2, d.width, true); } else leaf(d.width, 0, false);
      pivot.position.set(d.x, 0, d.z); pivot.rotation.y = -d.angle; pivot.userData = { at: d.mid, door: d.id }; this.leaves.add(pivot); this.doors.set(d.id, { d, pivot, angle: open });
    }
    for (const id of [...this.doors.keys()]) if (!seen.has(id)) this.dropDoor(id);
  }
  private dropDoor(id: string) { const o = this.doors.get(id)!; o.pivot.traverse((k) => (k as THREE.Mesh).geometry?.dispose()); this.leaves.remove(o.pivot); this.doors.delete(id); }

  /** Brings the room in line with the table. Cheap when nothing has changed. */
  private sync() {
    const t = this.table, m = t?.map; if (!t || !m || this.dead) return; const now = performance.now(), before = `${this.stuffKey.length}${this.wallKey}`; this.build(m); this.raise(m); const fresh = before !== `${this.stuffKey.length}${this.wallKey}`; if (fresh && this.auto) { const r = this.best(); if (r && !this.flight) this.rig = r; }
    const mk = t.mark3, seen = new Set<Id>(), list = t.placed(), eye = this.eye; let shadow = fresh;
    for (const { t: k, x, y, held } of list) {
      seen.add(k.id); let f = this.figures.get(k.id); if (!f) { f = new Figur(k, this.L, this.env, () => { this.gl.shadowMap.needsUpdate = true; this.wake(); }); this.figures.set(k.id, f); this.scene.add(f.root); f.root.userData.at = [x, y]; }
      const look = m.plainLook ? { wound: 0 as const } : lookOf(k), spec = JSON.stringify([k.name, k.image, k.figureId, k.entityId, k.gestalt?.id, k.side, k.color, look.wound, look.ghost]); if (this.specs.get(k.id) !== spec) { this.specs.set(k.id, spec); const g = f; void miniFor(k, this.load, look).then((s) => g.wear(s)).catch(() => g.wear({ k: 'muenze', token: k, look })); }
      const plain: Token = m.plainLook ? { ...k, conditions: k.conditions?.filter((c) => c === 'bewusstlos') } : k; if (f.root.position.x !== x || f.root.position.z !== y || held) shadow = true;
      f.set(plain, x, y, { selected: t.selection.has(k.id), active: mk.active === k.id, hover: mk.hover === k.id, held, finish: this.settings.finish, ground: this.ground(x, y), unit: m.grid.unit || 1.5, calm: still() }, now); f.root.visible = k.id !== eye;
    }
    for (const [id, f] of this.figures) if (!seen.has(id)) { f.dispose(); this.figures.delete(id); this.specs.delete(id); shadow = true; }
    if (eye && !seen.has(eye)) this.setBlick('schraeg');
    // chests, levers, portals
    const things = t.things().filter((o) => this.builds(o)), key = JSON.stringify(things.map((o) => [o.id, o.x, o.y, o.type, o.state, o.hidden])) + this.stuffKey.length; if (key !== this.thingKey) { this.thingKey = key; this.chests.clear(); for (const o of things) { const q = thingOf(o.type, o.state); if (!q) continue; const g = new THREE.Mesh(q.geometry, this.stuff.ding); g.position.set(o.x, this.ground(o.x, o.y), o.y); g.userData = { at: [o.x, o.y], shared: true }; g.castShadow = g.receiveShadow = true; if (o.state === 'unten') g.scale.x = -1; this.chests.add(g); } this.scene.add(this.chests); shadow = true; }
    for (const f of this.flames) f.sprite.visible = this.role === 'dm' || t.knows(...f.at);
    for (const d of this.doors.values()) d.pivot.visible = this.role === 'dm' || [[0, 0.6], [0, -0.6], [0.6, 0], [-0.6, 0]].some(([a, b]) => t.knows(d.d.mid[0] + a, d.d.mid[1] + b));
    if (shadow) this.gl.shadowMap.needsUpdate = true; this.dirty = true; this.wake();
  }
  /** The painted effects (fire, magic, wounds) as thin slices above the ground. */
  effects(c: HTMLCanvasElement | null) {
    const m = this.table?.map; if (!c || !m) { this.haze.forEach((h) => { h.visible = false; }); return; }
    if (!this.hazeTex || this.hazeTex.image !== c || this.hazeTex.userData.w !== c.width) { this.hazeTex?.dispose(); this.hazeTex = new THREE.CanvasTexture(c); this.hazeTex.colorSpace = THREE.SRGBColorSpace; this.hazeTex.generateMipmaps = false; this.hazeTex.minFilter = THREE.LinearFilter; this.hazeTex.userData.w = c.width; if (!this.haze.length) for (const [y, o] of [[0.06, 1], [0.34, 0.5], [0.62, 0.32], [0.9, 0.2]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, toneMapped: false })); q.position.y = y; q.renderOrder = 6; this.haze.push(q); this.scene.add(q); } for (const h of this.haze) { (h.material as THREE.MeshBasicMaterial).map = this.hazeTex; (h.material as THREE.MeshBasicMaterial).needsUpdate = true; } }
    for (const h of this.haze) { h.visible = true; h.scale.set(m.w, 1, m.h); h.position.x = m.w / 2; h.position.z = m.h / 2; } this.hazeTex.needsUpdate = true; this.wake();
  }
  quake(dx: number, dy: number) { this.shake = [dx, dy]; this.wake(); }

  // ---------------------------------------------------------------- frames
  private wake() { this.busy = performance.now() + 60; if (!this.raf && !this.dead) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  private frame = (now: number) => {
    this.raf = 0; if (this.dead || !this.table?.map) return; const time = performance.now(), dt = Math.min(60, time - this.last), calm = still(); let more = false;
    if (this.flight) { const { from, to, t0 } = this.flight, k = Math.min(1, Math.max(0, (time - t0) / 460)); this.rig = mixRig(from, to, ease(k)); if (k >= 1) { this.flight = undefined; this.rig = to; } more = true; this.dirty = true; }
    // quiet scenes with fire and water need only a few pictures a second
    if (this.drawn) { this.cost += (Math.min(1500, time - this.drawn) - this.cost) * 0.3; this.drawn = 0; }
    // flickering flames never take a slow machine for themselves
    const pause = Math.max(this.low ? 110 : 42, this.cost > 45 ? this.cost * 5 : 0), lively = !calm && !document.hidden && (this.lively || this.flames.some((f) => f.sprite.visible) || !!this.table.mark3.active); if (lively && !more && !this.dirty && time - this.slow < pause) { this.raf = requestAnimationFrame(this.frame); return; }
    this.slow = this.last = time; this.L.uZeit.value = calm ? 0 : (time / 1000) % 1000; this.place(); const c = this.cam, eyeAt = c.position;
    for (const f of this.figures.values()) { if (this.settings.facing) f.face(this.eye || !this.rig.flat ? Math.atan2(eyeAt.x - f.root.position.x, eyeAt.z - f.root.position.z) : (this.rig.turn * Math.PI) / 180, this.rig.tilt); else f.face(null); if (f.tick(time, dt)) { more = true; this.gl.shadowMap.needsUpdate = true; } }
    for (const d of this.doors.values()) { const to = d.d.open ? 1.35 : 0, k = calm ? 1 : 1 - Math.exp(-dt * 0.011); if (Math.abs(to - d.angle) > 0.003) { more = true; this.gl.shadowMap.needsUpdate = true; } d.angle += (to - d.angle) * k; for (const g of d.pivot.children) g.rotation.y = g.userData.far ? d.angle : -d.angle; }
    for (const f of this.flames) { const s = f.f.s, soft = f.f.kind === 'schein', w = calm ? 0 : Math.sin(time / 90 + f.seed) * 0.05 + Math.sin(time / 37 + f.seed * 2) * 0.04; f.sprite.scale.set(s * (soft ? 1 + w * 0.5 : 0.9 - w), s * (1 + (soft ? w * 0.5 : w * 2.4)), 1); }
    this.pings = this.pings.filter(({ g, t0 }) => { const k = (time - t0) / 1900; if (k >= 1) { (g.userData.label as HTMLElement | undefined)?.remove(); g.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); ((o as THREE.Mesh).material as THREE.Material)?.dispose(); }); this.scene.remove(g); return false; } const w = calm ? 1 : 0.5 + ((k * 3) % 1) * 1.8; g.children[0].scale.setScalar(w); ((g.children[0] as THREE.Mesh).material as THREE.Material).opacity = calm ? 1 : 1 - ((k * 3) % 1); ((g.children[1] as THREE.Mesh).material as THREE.Material).opacity = 0.65 * (1 - k); more = true; return true; });
    if (this.shake[0] || this.shake[1]) { const k = 0.006 * (this.eye ? 1 : this.rig.dist * 0.12); c.position.x += this.shake[0] * k; c.position.y += this.shake[1] * k; }
    c.updateMatrixWorld(); this.gl.render(this.scene, c); this.write(c); this.dirty = false; this.drawn = performance.now();
    if (more || lively || time < this.busy) this.raf = requestAnimationFrame(this.frame); void now;
  };
  private pill(text: string, color: string) { const e = document.createElement('span'); e.className = 't3-schild'; e.textContent = text; e.style.color = color; this.signs.append(e); return e; }
  private v = new THREE.Vector3();
  private stick(e: HTMLElement, c: THREE.Camera, x: number, y: number, z: number): Pt | null { this.v.set(x, y, z).project(c); const out = this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1; e.style.display = out ? 'none' : ''; if (out) return null; const p: Pt = [((this.v.x + 1) / 2) * this.W, ((1 - this.v.y) / 2) * this.H]; e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`; return p; }
  /** Names, conditions and lengths stand upright in front of everything. */
  private write(c: THREE.Camera) {
    const t = this.table!, mk = t.mark3, dm = this.role === 'dm', near = this.eye || across(this.rig, this.W / this.H) / this.W < 0.03, boxes: number[][] = [], order: { f: Figur; on: boolean }[] = [];
    for (const f of this.figures.values()) {
      const k = f.token, on = t.selection.has(k.id), name = (mk.names && near) || on || mk.hover === k.id || mk.active === k.id, cond = t.map!.plainLook ? [] : k.conditions ?? [], text = !f.root.visible ? '' : JSON.stringify([name ? k.name : '', dm && name && k.maxHp ? `${k.hp ?? k.maxHp}/${k.maxHp}` : '', cond, k.elevation ?? 0, on]);
      if (!text || (!name && !cond.length && !k.elevation)) { f.label?.remove(); f.label = undefined; continue; }
      if (!f.label || f.label.dataset.t !== text) { f.label ??= this.pill('', ''); f.label.dataset.t = text; f.label.className = `t3-schild t3-name${on ? ' gewaehlt' : ''}${name ? '' : ' nur'}`; f.label.replaceChildren(); if (cond.length) { const r = document.createElement('i'); r.className = 't3-punkte'; for (const id of cond.slice(0, 6)) { const d = document.createElement('i'); d.style.background = CONDITIONS.find((q) => q.id === id)?.color ?? '#cabfcd'; d.title = conditionName(id); r.append(d); } f.label.append(r); } if (name) { const b = document.createElement('b'); b.textContent = k.name; f.label.append(b); if (dm && k.maxHp) { const s = document.createElement('small'); s.textContent = `${k.hp ?? k.maxHp}/${k.maxHp}`; f.label.append(s); } } if (k.elevation) { const h = document.createElement('em'); h.textContent = `${k.elevation > 0 ? '+' : '−'}${Math.abs(k.elevation).toLocaleString('de-DE')} m`; f.label.append(h); } }
      order.push({ f, on: on || mk.hover === k.id || mk.active === k.id });
    }
    // names in front win, names nobody could read are left out
    const eye = c.position; order.sort((a, b) => Number(b.on) - Number(a.on) || a.f.root.position.distanceToSquared(eye) - b.f.root.position.distanceToSquared(eye));
    for (const { f, on } of order) { const p = f.root.position, s = f.token.size || 1, l = f.label!, at = this.stick(l, c, p.x, p.y + (f.lifted + (f.lying ? 0.5 : f.height) + 0.1) * s, p.z); if (!at) continue; const w = l.offsetWidth / 2, h = l.offsetHeight, box = [at[0] - w, at[1] - h, at[0] + w, at[1]]; if (!on && boxes.some((q) => box[0] < q[2] - 3 && box[2] > q[0] + 3 && box[1] < q[3] - 2 && box[3] > q[1] + 2)) l.style.display = 'none'; else boxes.push(box); }
    const notes: Note[] = t.notes; while (this.pills.length > notes.length) this.pills.pop()!.remove(); notes.forEach((n, i) => { const e = (this.pills[i] ??= this.pill('', '')); if (e.textContent !== n.text) e.textContent = n.text; e.style.color = n.color; this.stick(e, c, n.x, this.ground(n.x, n.y) + 0.25, n.y); });
    for (const { g } of this.pings) if (g.userData.label) this.stick(g.userData.label, c, g.position.x, g.position.y + 3.1, g.position.z);
  }
  /** Picture of what is on the screen right now. */
  photo(): HTMLCanvasElement { this.place(); this.cam.updateMatrixWorld(); this.gl.render(this.scene, this.cam); const c = document.createElement('canvas'); c.width = this.gl.domElement.width; c.height = this.gl.domElement.height; c.getContext('2d')!.drawImage(this.gl.domElement, 0, 0); return c; }
  get stats() { return { ids: [...this.figures.keys()], turn: this.rig.turn, flying: !!this.flight, triangles: this.gl.info.render.triangles, calls: this.gl.info.render.calls, figures: this.figures.size, cast: [...this.figures.values()].filter((f) => f.ready).length, doors: this.doors.size, props: this.props.children.length }; }
}
