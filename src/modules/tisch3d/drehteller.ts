import * as THREE from 'three';
import { BASE_H, BASE_R, baseGeometry, bodyMaterial, figureUniforms, type Finish, FINISHES } from './figur';
import { bodyOf, type Body, type MiniSpec, printable } from './mini';
import { softSpot, tableLight, under } from './stoff';
import { toStl } from './stl';

/** One miniature on a turning plinth. */
export class Drehteller {
  private gl: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 40); private plate = new THREE.Group(); private L = tableLight(); private env: THREE.Texture; private body?: THREE.Mesh; private data?: Body; private u = figureUniforms(); private rim: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>;
  private raf = 0; private last = 0; private spin = 0.35; private grab: { x: number; a: number; tilt: number; y: number } | null = null; private tilt = 0.16; private dead = false; private ro: ResizeObserver; private finish: Finish = 'bemalt'; private token = 0; private spec?: MiniSpec; private off: (() => void)[] = [];
  constructor(private host: HTMLElement, private calm: boolean) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.domElement.className = 't3-teller'; this.gl.domElement.setAttribute('aria-hidden', 'true'); host.append(this.gl.domElement);
    const pm = new THREE.PMREMGenerator(this.gl), room = new THREE.Scene(); room.background = new THREE.Color('#2a2233'); for (const [x, y, z, q, c, k] of [[0, 5, 3, 1.8, '#ffe9c8', 5], [-5, 2, 3, 1.2, '#ff9a4a', 5], [5, 1, 1, 1.2, '#8fa2ff', 4]] as const) { const b = new THREE.Mesh(new THREE.SphereGeometry(q, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); b.position.set(x, y, z); room.add(b); } this.env = pm.fromScene(room, 0.03).texture; pm.dispose();
    const key = new THREE.DirectionalLight('#fff1dc', 2.6), warm = new THREE.DirectionalLight('#ff8a3c', 2.2), cold = new THREE.DirectionalLight('#7f8cff', 1.4); key.position.set(-1.6, 3.4, 3.2); warm.position.set(-3, 1.4, -2.6); cold.position.set(3.4, 1.6, -1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.8, bottom: -1, near: 0.5, far: 9 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; this.scene.add(key, warm, cold, new THREE.HemisphereLight('#f0e6ff', '#4a3438', 1.5), this.plate);
    const wood = new THREE.MeshStandardMaterial({ color: '#3a2730', roughness: 0.42, metalness: 0.15, envMap: this.env, envMapIntensity: 0.5 }), gold = new THREE.MeshStandardMaterial({ color: '#d9a860', roughness: 0.28, metalness: 0.9, envMap: this.env }), add = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = o.castShadow = true; this.scene.add(o); };
    add(new THREE.CylinderGeometry(0.56, 0.62, 0.16, 64), wood, -0.08); add(new THREE.CylinderGeometry(0.7, 0.74, 0.12, 64), wood, -0.22); add(new THREE.TorusGeometry(0.565, 0.014, 10, 72).rotateX(Math.PI / 2), gold, -0.005); add(new THREE.TorusGeometry(0.705, 0.014, 10, 72).rotateX(Math.PI / 2), gold, -0.16);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3), new THREE.MeshBasicMaterial({ map: softSpot(), color: '#ff7a3a', transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(0, 0.5, -1.6); this.scene.add(glow);
    const base = new THREE.Mesh(baseGeometry(), under(new THREE.MeshStandardMaterial({ color: '#463b45', roughness: 0.8 }), this.L, 'figur', this.u as any)); this.rim = new THREE.Mesh(new THREE.TorusGeometry(BASE_R - 0.012, 0.02, 8, 64).rotateX(Math.PI / 2).translate(0, BASE_H - 0.012, 0), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 })); base.receiveShadow = base.castShadow = true; this.plate.add(base, this.rim);
    const on = (t: string, f: (e: any) => void) => { host.addEventListener(t, f); this.off.push(() => host.removeEventListener(t, f)); };
    on('pointerdown', (e: PointerEvent) => { this.grab = { x: e.clientX, a: this.plate.rotation.y, y: e.clientY, tilt: this.tilt }; try { host.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } }); on('pointermove', (e: PointerEvent) => { if (!this.grab) return; this.plate.rotation.y = this.grab.a + (e.clientX - this.grab.x) * 0.012; this.tilt = Math.max(-0.05, Math.min(1.2, this.grab.tilt + (e.clientY - this.grab.y) * 0.005)); this.wake(); }); on('pointerup', () => { this.grab = null; this.wake(); }); on('pointercancel', () => { this.grab = null; });
    this.ro = new ResizeObserver(() => { const r = host.getBoundingClientRect(); if (r.width < 2) return; this.gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.gl.setSize(r.width, r.height); this.cam.aspect = r.width / r.height; this.wake(); }); this.ro.observe(host);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.off.forEach((f) => f()); this.gl.dispose(); this.gl.forceContextLoss(); this.gl.domElement.remove(); }
  /** Puts another figure on the plate. */
  async show(s: MiniSpec, color: string) {
    const n = ++this.token; this.rim.material.color.set(color); const b = await bodyOf(s); if (this.dead || n !== this.token) return; this.spec = s; this.data = b; this.body?.removeFromParent(); (this.body?.material as THREE.Material | undefined)?.dispose();
    this.body = new THREE.Mesh(b.geometry, bodyMaterial(b, this.L, this.u, this.env)); this.body.position.y = BASE_H - 0.005; this.body.castShadow = this.body.receiveShadow = true; this.plate.add(this.body); this.plate.rotation.y = this.calm ? -0.35 : -0.6; this.dress(this.finish);
  }
  dress(f: Finish) { this.finish = f; const F = FINISHES.find((q) => q.id === f)!, plain = f === 'bemalt'; this.u.uTon.value.set(F.color); this.u.uTonk.value = plain ? 0 : 1; const m = this.body?.material as THREE.MeshStandardMaterial | undefined; if (m && this.data) { m.metalness = plain ? this.data.metal : F.metal; m.roughness = plain ? this.data.rough : F.rough; m.envMapIntensity = plain ? 0.35 : 1.1; } this.wake(); }
  private wake() { if (!this.raf && !this.dead) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  private frame = () => {
    this.raf = 0; if (this.dead) return; const t = performance.now(), dt = Math.min(60, t - this.last) / 1000; this.last = t; if (!this.grab && !this.calm && !document.hidden) this.plate.rotation.y += dt * this.spin;
    const h = (this.data?.height ?? 1.2) + 0.45, d = Math.max(h, 1.75 / Math.max(0.4, this.cam.aspect)) / (2 * Math.tan((13 * Math.PI) / 180)) + 0.6, y = h * 0.5 - 0.3; this.cam.position.set(0, y + Math.sin(this.tilt) * d, Math.cos(this.tilt) * d); this.cam.lookAt(0, y, 0); this.cam.updateProjectionMatrix(); this.gl.render(this.scene, this.cam);
    if (!this.calm && !this.grab) this.raf = requestAnimationFrame(this.frame);
  };
  /** Picture with a transparent ground. */
  photo(): Promise<Blob | null> { this.gl.render(this.scene, this.cam); return new Promise((ok) => this.gl.domElement.toBlob(ok, 'image/png')); }
  /** Figure on its base as STL. `size` = millimetres from the sole to the top of the head of a human. */
  async stl(size: number): Promise<ArrayBuffer | null> {
    if (!this.spec) return null; const b = await printable(this.spec), read = (g: THREE.BufferGeometry, up: number) => { const p = (g.attributes.position.array as Float32Array).slice(); for (let i = 1; i < p.length; i += 3) p[i] += up; return { pos: p, index: g.index ? g.index.array : Uint32Array.from({ length: p.length / 3 }, (_, i) => i) }; };
    return toStl([read(baseGeometry(), 0), read(b.geometry, BASE_H - 0.02)], size / 1.24);
  }
}
