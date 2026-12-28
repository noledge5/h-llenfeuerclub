import * as THREE from 'three';
import type { Token } from '@/core/types';
import { hpColor, SIDE } from '@/modules/spieltisch/zeichnen';
import { bodyOf, type Body, type MiniSpec, specKey } from './mini';
import { softSpot, type TableLight, under } from './stoff';

/** One miniature on its base: body, coloured rim, hit points, rings, and the little life it has. */
export type Finish = 'bemalt' | 'zinn' | 'bronze' | 'stein';
export const FINISHES: { id: Finish; name: string; color: string; metal: number; rough: number }[] = [{ id: 'bemalt', name: 'Bemalt', color: '#ffffff', metal: 0, rough: 0.7 }, { id: 'zinn', name: 'Zinn', color: '#c3c8d4', metal: 0.85, rough: 0.34 }, { id: 'bronze', name: 'Bronze', color: '#d69850', metal: 0.85, rough: 0.36 }, { id: 'stein', name: 'Stein', color: '#b9b1a6', metal: 0, rough: 0.95 }];
export const BASE_R = 0.4, BASE_H = 0.08;

const cone = (r0: number, r1: number, y0: number, y1: number) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 40); g.translate(0, (y0 + y1) / 2, 0); return g; };
let foot: THREE.BufferGeometry | undefined, rim: THREE.BufferGeometry | undefined, halo: THREE.BufferGeometry | undefined, notch: THREE.BufferGeometry | undefined, rod: THREE.BufferGeometry | undefined;
const flat = (g: THREE.BufferGeometry, y: number) => { g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
export const baseGeometry = () => (foot ??= cone(BASE_R, BASE_R - 0.035, 0, BASE_H));
const arcs = new Map<number, THREE.BufferGeometry>();
const arc = (f: number) => { const n = Math.max(1, Math.round(f * 40)); let g = arcs.get(n); if (!g) arcs.set(n, (g = flat(new THREE.RingGeometry(BASE_R + 0.03, BASE_R + 0.075, 48, 1, Math.PI * 1.5 - (n / 40) * Math.PI * 0.86, (n / 40) * Math.PI * 1.72), 0.03))); return g; };

export interface FigureUniforms { uTon: { value: THREE.Color }; uTonk: { value: number }; uGrau: { value: number }; uBlitz: { value: number }; uFuss: { value: THREE.Vector2 } }
export const figureUniforms = (): FigureUniforms => ({ uTon: { value: new THREE.Color('#fff') }, uTonk: { value: 0 }, uGrau: { value: 0 }, uBlitz: { value: 0 }, uFuss: { value: new THREE.Vector2() } });
export function bodyMaterial(b: Body, L: TableLight, u: FigureUniforms, env: THREE.Texture | null): THREE.MeshStandardMaterial {
  return under(new THREE.MeshStandardMaterial({ map: b.map, vertexColors: !!b.geometry.attributes.color, metalness: b.metal, roughness: b.rough, envMap: env, envMapIntensity: 0.55, side: THREE.DoubleSide }), L, 'figur', u as any);
}
export interface Marks { selected: boolean; active: boolean; hover: boolean; held: boolean; finish: Finish; ground: number; unit: number; calm: boolean }

export class Figur {
  root = new THREE.Group(); height = 1.25; token: Token; radius = BASE_R; label?: HTMLElement;
  private tip = new THREE.Group(); private stand = new THREE.Group(); private body?: THREE.Mesh; private data?: Body; private key = ''; private u = figureUniforms();
  private base: THREE.Mesh; private edge: THREE.Mesh; private hp: THREE.Mesh; private ring: THREE.Mesh; private turnRing: THREE.Mesh; private arrow: THREE.Mesh; private pole: THREE.Mesh; private shine: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private shade: THREE.Mesh;
  private lift = 0; private fall = 0; private yaw = 0; private life: number | undefined; private hurtAt = -1e9; private last?: [number, number]; private movedAt = -1e9; private style = ''; private dead = false;
  constructor(t: Token, private L: TableLight, private env: THREE.Texture | null, private wake: () => void) {
    this.token = t;
    rim ??= new THREE.TorusGeometry(BASE_R - 0.012, 0.02, 8, 48).rotateX(Math.PI / 2).translate(0, BASE_H - 0.012, 0); halo ??= flat(new THREE.RingGeometry(BASE_R + 0.11, BASE_R + 0.17, 56), 0.028); notch ??= flat(new THREE.CircleGeometry(0.075, 3), BASE_H + 0.004); rod ??= new THREE.CylinderGeometry(0.018, 0.018, 1, 8).translate(0, 0.5, 0);
    const u = this.u as any, glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, toneMapped: false });
    this.base = new THREE.Mesh(baseGeometry(), under(new THREE.MeshStandardMaterial({ color: '#463b45', roughness: 0.8 }), L, 'figur', u)); this.edge = new THREE.Mesh(rim, under(new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 }), L, 'figur', u));
    this.hp = new THREE.Mesh(arc(1), glow('#fff')); this.ring = new THREE.Mesh(halo, glow('#ffc27a')); this.turnRing = new THREE.Mesh(halo, glow('#fff3c4')); this.turnRing.scale.setScalar(1.17); this.arrow = new THREE.Mesh(notch, glow('#fff')); this.arrow.position.z = 0;
    this.pole = new THREE.Mesh(rod, under(new THREE.MeshStandardMaterial({ color: '#cfe6f5', transparent: true, opacity: 0.6, roughness: 0.2 }), L, 'figur', u));
    this.shine = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softSpot(), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); this.shine.visible = false;
    this.shade = new THREE.Mesh(flat(new THREE.PlaneGeometry(1.5, 1.5), 0.012), new THREE.MeshBasicMaterial({ map: softSpot(), color: '#000', transparent: true, opacity: 0.55, depthWrite: false }));
    for (const m of [this.base, this.edge]) { m.castShadow = m.receiveShadow = true; m.renderOrder = 3; } for (const m of [this.hp, this.ring, this.turnRing, this.arrow]) m.renderOrder = 4; this.shade.renderOrder = 2;
    this.stand.add(this.shine); this.tip.add(this.base, this.edge, this.arrow, this.stand); this.root.add(this.tip, this.pole, this.hp, this.ring, this.turnRing, this.shade);
  }
  dispose() { this.dead = true; this.root.removeFromParent(); for (const m of [this.base, this.edge, this.hp, this.ring, this.turnRing, this.arrow, this.pole, this.shade]) (m.material as THREE.Material).dispose(); this.shade.geometry.dispose(); (this.body?.material as THREE.Material | undefined)?.dispose(); this.shine.material.dispose(); this.shine.geometry.dispose(); this.label?.remove(); }
  /** Changes the body once the new one is ready; until then the old one stays. */
  async wear(s: MiniSpec) {
    const key = specKey(s); if (key === this.key) return; this.key = key; const b = await bodyOf(s); if (this.dead || this.key !== key) return;
    (this.body?.material as THREE.Material | undefined)?.dispose(); this.body?.removeFromParent(); this.data = b; this.style = '';
    this.body = new THREE.Mesh(b.geometry, bodyMaterial(b, this.L, this.u, this.env)); this.body.position.y = BASE_H - 0.005; this.body.castShadow = this.body.receiveShadow = true; this.body.renderOrder = 3; this.stand.add(this.body); this.height = b.height + BASE_H;
    this.shine.visible = !!b.glow; if (b.glow) { this.shine.material.color.set(b.glow); this.shine.scale.set(1.35, b.height * 1.5, 1); this.shine.position.set(0, b.height * 0.62, -0.11); }
    this.wake();
  }
  /** New state from the table. Returns whether something is still moving. */
  set(t: Token, x: number, z: number, m: Marks, now: number) {
    this.token = t; const cond = (c: string) => !!t.conditions?.includes(c as any), life = t.maxHp ? Math.max(0, Math.min(1, (t.hp ?? t.maxHp) / t.maxHp)) : typeof t.hurt === 'number' ? t.hurt : undefined;
    if (life !== undefined && this.life !== undefined && life < this.life) this.hurtAt = now; this.life = life;
    if (this.last && Math.hypot(this.last[0] - x, this.last[1] - z) > 0.004) this.movedAt = now; this.last = [x, z];
    const s = t.size || 1; this.radius = BASE_R * s; this.root.position.set(x, m.ground, z); this.root.scale.setScalar(s); this.u.uFuss.value.set(x, z);
    const color = t.color || SIDE[t.side]; (this.edge.material as THREE.MeshStandardMaterial).color.set(color); (this.arrow.material as THREE.MeshBasicMaterial).color.set(color);
    const a = ((t.rotation ?? 0) * Math.PI) / 180; this.arrow.visible = !!t.rotation; this.arrow.position.set(-Math.sin(a) * (BASE_R - 0.1), 0, Math.cos(a) * (BASE_R - 0.1)); this.arrow.rotation.y = -a - Math.PI / 2;
    this.hp.visible = life !== undefined && !t.dead && (life < 1 || m.selected || m.hover); if (life !== undefined) { this.hp.geometry = arc(Math.max(0.02, life)); (this.hp.material as THREE.MeshBasicMaterial).color.set(hpColor(life)); }
    this.ring.visible = m.selected || m.hover; (this.ring.material as THREE.MeshBasicMaterial).opacity = m.selected ? 1 : 0.45; this.turnRing.visible = m.active;
    const stone = cond('versteinert'), poison = cond('vergiftet'), F = FINISHES.find((f) => f.id === (stone ? 'stein' : m.finish))!, plain = F.id === 'bemalt';
    this.u.uTon.value.set(plain ? '#8fd35f' : F.color); this.u.uTonk.value = plain ? (poison ? 0.42 : 0) : 1; this.u.uGrau.value = t.dead ? 0.75 : 0;
    const style = `${F.id}|${t.hidden}|${cond('unsichtbar')}`; if (this.body && this.data && style !== this.style) { this.style = style; const q = this.body.material as THREE.MeshStandardMaterial, ghost = t.hidden || cond('unsichtbar'); q.metalness = plain ? this.data.metal : F.metal; q.roughness = plain ? this.data.rough : F.rough; if (q.transparent !== !!ghost) { q.transparent = !!ghost; q.needsUpdate = true; } q.opacity = cond('unsichtbar') ? 0.34 : t.hidden ? 0.5 : 1; this.body.castShadow = !ghost; }
    this.want = { lift: (m.held ? 0.42 : 0) + Math.max(0, t.elevation ?? 0) / m.unit / s, fall: t.dead || cond('bewusstlos') || cond('liegend') || (life === 0 && !!t.maxHp) ? 1 : 0, calm: m.calm, active: m.active };
  }
  /** Turns the body: to an angle, or as the figure is turned on the table. Seen from high above it leans back like a card on an easel. */
  face(to: number | null, tilt = 45) { this.yaw = to ?? (-(this.token.rotation ?? 0) * Math.PI) / 180; this.lean = to === null ? 0 : Math.max(0, tilt - 55) / 35; }
  private lean = 0;
  private want = { lift: 0, fall: 0, calm: false, active: false };
  /** One moment of life. true = more to come. */
  tick(now: number, dt: number): boolean {
    const w = this.want, hop = now - this.movedAt < 90 ? 0.14 : 0, k = w.calm ? 1 : 1 - Math.exp(-dt * 0.014), to = w.lift + (w.calm ? 0 : hop);
    this.lift += (to - this.lift) * k; this.fall += (w.fall - this.fall) * (w.calm ? 1 : 1 - Math.exp(-dt * 0.009));
    const e = this.fall * this.fall * (3 - 2 * this.fall); this.tip.position.set(0, this.lift + e * BASE_R * 0.98, 0); // toppled like a real miniature: across the view, face up, resting on the rim of its base and on its head
    this.tip.rotation.set(0, this.yaw + e * (this.token.id.charCodeAt(this.token.id.length - 1) % 2 ? 1.2 : -1.2), 0); this.tip.rotateX(-e * 1.8); this.tip.translateY(-e * 0.45);
    // the arrow keeps pointing into the world while the body turns to the eye
    this.arrow.visible &&= this.fall < 0.1; if (this.arrow.visible) { const a = ((this.token.rotation ?? 0) * Math.PI) / 180 + this.yaw; this.arrow.position.set(-Math.sin(a) * (BASE_R - 0.1), 0, Math.cos(a) * (BASE_R - 0.1)); this.arrow.rotation.y = -a - Math.PI / 2; }
    this.stand.rotation.x = -this.lean * 1.05 * (1 - e); this.stand.position.z = this.lean * 0.36 * (1 - e);
    const since = now - this.hurtAt, hit = since < 420 ? 1 - since / 420 : 0; this.u.uBlitz.value = hit * 0.75; this.tip.position.x = w.calm ? 0 : Math.sin(since * 0.06) * hit * 0.06;
    const high = Math.max(0, w.lift - (this.lift > 0.3 && w.lift < 0.43 ? 0.42 : 0)); this.pole.visible = high > 0.1; this.pole.scale.y = Math.max(0.01, this.lift);
    (this.shade.material as THREE.MeshBasicMaterial).opacity = 0.5 / (1 + this.lift * 2); this.shade.scale.setScalar(1 + this.lift * 0.25 + e * 0.25);
    if (w.active && !w.calm) this.turnRing.scale.setScalar(1.17 + Math.sin(now / 260) * 0.035);
    return Math.abs(to - this.lift) > 0.002 || hop > 0 || Math.abs(w.fall - this.fall) > 0.002 || hit > 0;
  }
  get ready() { return !!this.body; } get lifted() { return this.lift; } get lying() { return this.fall > 0.5; }
}
