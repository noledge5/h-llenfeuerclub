import * as THREE from 'three';
import { Body, ContactMaterial, ConvexPolyhedron, Material as Stuff, Plane, Vec3, World } from 'cannon-es';
import type { ShownDie } from './logic';
import { skinById, type Skin } from './skins';
import { cross, dot, relabel, solidFor, SOLIDS, sub, type Mat3, type SolidId, type V3 } from './solids';
import { atlasFor, dieTextures, facePoint, fontsReady, spot, tableTexture, type DieTextures } from './textures';

// ------------------------------------------------------------------ dice as meshes
const geometries = new Map<SolidId, THREE.BufferGeometry>();
/** Flat faces with bevelled edges. The normals run smoothly over the bevel, so edges catch the light like real ones. */
function geometry(id: SolidId): THREE.BufferGeometry {
  const had = geometries.get(id); if (had) return had;
  const s = SOLIDS[id], a = atlasFor(id), W = a.cols * a.cell, H = a.rows * a.cell, pos: number[] = [], nor: number[] = [], uvs: number[] = [];
  const cut = { d4: 0.07, d6: 0.12, d8: 0.075, d10: 0.075, d12: 0.09, d20: 0.08 }[id];
  const inset = (k: number, i: number): V3 => { const c = s.centers[k], v = s.verts[i]; return [0, 1, 2].map((j) => c[j] + (v[j] - c[j]) * (1 - cut)) as V3; };
  type P = { p: V3; n: V3; t: [number, number] };
  const tri = (x: P, y: P, z: P) => { const n = cross(sub(y.p, x.p), sub(z.p, x.p)), out: V3 = [x.p[0] + y.p[0] + z.p[0], x.p[1] + y.p[1] + z.p[1], x.p[2] + y.p[2] + z.p[2]]; for (const q of dot(n, out) >= 0 ? [x, y, z] : [x, z, y]) { pos.push(...q.p); nor.push(...q.n); uvs.push(q.t[0] / W, 1 - q.t[1] / H); } };
  const n = s.faces.length, ex = (n % a.cols) * a.cell, ey = Math.floor(n / a.cols) * a.cell, plain = (u: number, v: number): [number, number] => [ex + a.cell * (0.1 + 0.8 * u), ey + a.cell * (0.1 + 0.8 * v)];
  s.faces.forEach((f, k) => { const q = f.map((i): P => { const p = inset(k, i); return { p, n: s.normals[k], t: facePoint(id, k, p, a) }; }); for (let i = 1; i < q.length - 1; i++) tri(q[0], q[i], q[i + 1]); });
  s.faces.forEach((f, k) => f.forEach((i, e) => {
    const j = f[(e + 1) % f.length], g = s.faces.findIndex((o, m) => m > k && o.includes(i) && o.includes(j)); if (g < 0) return;
    const A: P = { p: inset(k, i), n: s.normals[k], t: plain(0, 0) }, B: P = { p: inset(k, j), n: s.normals[k], t: plain(1, 0) }, C: P = { p: inset(g, j), n: s.normals[g], t: plain(1, 1) }, D: P = { p: inset(g, i), n: s.normals[g], t: plain(0, 1) };
    tri(A, B, C); tri(A, C, D);
  }));
  s.verts.forEach((v, i) => {
    const around = s.faces.map((f, k) => (f.includes(i) ? k : -1)).filter((k) => k >= 0), x = sub(s.centers[around[0]], v), y = cross(v, x);
    around.sort((p, q) => Math.atan2(dot(sub(s.centers[p], v), y) / Math.sqrt(dot(y, y)), dot(sub(s.centers[p], v), x) / Math.sqrt(dot(x, x))) - Math.atan2(dot(sub(s.centers[q], v), y) / Math.sqrt(dot(y, y)), dot(sub(s.centers[q], v), x) / Math.sqrt(dot(x, x))));
    const q = around.map((k, m): P => ({ p: inset(k, i), n: s.normals[k], t: plain(m % 2, m > 1 ? 1 : 0) }));
    for (let m = 1; m < q.length - 1; m++) tri(q[0], q[m], q[m + 1]);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometries.set(id, g); return g;
}
const materials = new Map<string, { mat: THREE.MeshPhysicalMaterial; tex: DieTextures }>();
function material(id: SolidId, skin: Skin, key: string, label: (slot: number) => string): THREE.MeshPhysicalMaterial {
  const k = `${id}/${skin.id}/${key}`, had = materials.get(k);
  if (had) { materials.delete(k); materials.set(k, had); return had.mat; }
  const tex = dieTextures(id, skin, label);
  const mat = new THREE.MeshPhysicalMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 1.6, metalness: skin.metal, roughness: skin.rough, clearcoat: skin.coat, clearcoatRoughness: 0.12, envMapIntensity: skin.metal > 0.5 ? 1.2 : 1.15 });
  if (tex.glow) { mat.emissive = new THREE.Color('#fff'); mat.emissiveMap = tex.glow; mat.emissiveIntensity = skin.glowPower ?? 1; }
  else if (skin.inner) { mat.emissive = new THREE.Color('#fff'); mat.emissiveMap = tex.map; mat.emissiveIntensity = skin.inner; }
  materials.set(k, { mat, tex });
  // several sets with seven dice each fit; the oldest go
  if (materials.size > 24) { const [old, m] = materials.entries().next().value!; materials.delete(old); m.mat.dispose(); m.tex.map.dispose(); m.tex.bump.dispose(); m.tex.glow?.dispose(); }
  return mat;
}
interface Model { solid: SolidId; mat: THREE.MeshPhysicalMaterial; slot: number }
function model(d: ShownDie, skin: Skin): Model {
  if (d.part === 'zehner') return { solid: 'd10', slot: d.value / 10 || 10, mat: material('d10', skin, 'zehner', (n) => (n === 10 ? '00' : `${n}0`)) };
  if (d.part === 'einer') return { solid: 'd10', slot: d.value || 10, mat: material('d10', skin, 'n', (n) => String(n % 10)) };
  const { solid, labels } = solidFor(d.sides);
  if (labels) {
    if (d.sides > 5) return { solid, slot: 1, mat: material(solid, skin, `${d.sides}/${d.value}`, (n) => labels(d.value, n)) };
    return { solid, slot: d.value, mat: material(solid, skin, `s${d.sides}`, (n) => labels(d.value, n)) };
  }
  return { solid, slot: d.value, mat: material(solid, skin, 'n', (n) => (solid === 'd10' ? String(n % 10) : String(n))) };
}

// ------------------------------------------------------------------ light
function lights(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), box = new THREE.BoxGeometry();
  const add = (color: string, power: number, p: V3, s: V3, side: THREE.Side = THREE.FrontSide) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side })); m.position.set(...p); m.scale.set(...s); room.add(m); };
  add('#2a2140', 0.75, [0, 0, 0], [20, 12, 20], THREE.BackSide); add('#cdbcff', 1.1, [0, 5.7, 0], [18, 0.1, 18]);
  add('#ffe2b8', 9, [-3, 5.6, 3], [5, 0.2, 3]); add('#ffffff', 5, [4, 5.6, -3], [3, 0.2, 2]); add('#ff8a3c', 5, [9.6, 1.5, 2], [0.2, 3, 6]); add('#7f8dff', 4, [-9.6, 1.5, -2], [0.2, 3, 6]); add('#ffd9a0', 3, [0, 2, 9.6], [7, 2, 0.2]);
  const p = new THREE.PMREMGenerator(renderer), env = p.fromScene(room, 0.03); scene.environment = env.texture; p.dispose(); box.dispose();
  const key = new THREE.DirectionalLight('#ffe6c4', 2.6); key.position.set(-5, 13, 4.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight('#8f8dff', 0.9); rim.position.set(6, 6, -8);
  scene.add(key, key.target, rim); return { key, env };
}
function makeRenderer(alpha = true) {
  const r = new THREE.WebGLRenderer({ alpha, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.setClearColor(0, 0);
  return r;
}

// ------------------------------------------------------------------ physics, computed before anybody sees it
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Flight { frames: Float32Array; count: number; steps: number; hits: { t: number; v: number }[]; ok: boolean; /** how many dice lie well */ good: number }
const STEP = 1 / 120, KEEP = 2, FPS = 1 / (STEP * KEEP);
const shapes = new Map<SolidId, ConvexPolyhedron>();
const shapeOf = (id: SolidId) => { let s = shapes.get(id); if (!s) { const q = SOLIDS[id]; s = new ConvexPolyhedron({ vertices: q.verts.map((v) => new Vec3(...v)), faces: q.faces.map((f) => [...f]) }); shapes.set(id, s); } return s; };
const UP = new Vec3(0, 1, 0), PUSH = 1.5;
/** Which face is up (d4: which corner) and how flat the die lies. */
function upper(id: SolidId, q: Body['quaternion']): { index: number; flat: number } {
  const s = SOLIDS[id], up = q.inverse().vmult(UP), u: V3 = [up.x, up.y, up.z];
  let index = 0, best = -2;
  if (id === 'd4') { s.normals.forEach((n) => { best = Math.max(best, -dot(n, u)); }); let h = -9; s.verts.forEach((v, i) => { if (dot(v, u) > h) { h = dot(v, u); index = i; } }); return { index, flat: best }; }
  s.normals.forEach((n, i) => { const d = dot(n, u); if (d > best) { best = d; index = i; } });
  return { index, flat: best };
}
export function simulate(solids: SolidId[], area: Rect): Flight {
  const world = new World({ gravity: new Vec3(0, -46, 0) }), dieStuff = new Stuff(), floorStuff = new Stuff();
  (world.solver as any).iterations = 12;
  world.addContactMaterial(new ContactMaterial(dieStuff, floorStuff, { friction: 0.6, restitution: 0.38 })); world.addContactMaterial(new ContactMaterial(dieStuff, dieStuff, { friction: 0.08, restitution: 0.4 }));
  const wall = (x: number, y: number, z: number, rx: number, ry: number) => { const b = new Body({ mass: 0, material: floorStuff, shape: new Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b; };
  const side = Math.random() < 0.5 ? 1 : -1, out = 7 + solids.length * 0.5;
  wall(0, 0, 0, -Math.PI / 2, 0); wall(0, 0, area.z0, 0, 0); wall(0, 0, area.z1, 0, Math.PI);
  const west = wall(area.x0 - (side < 0 ? out : 0), 0, 0, 0, Math.PI / 2), east = wall(area.x1 + (side > 0 ? out : 0), 0, 0, 0, -Math.PI / 2), gate = side < 0 ? west : east, edge = side < 0 ? area.x0 : area.x1;
  const w = area.x1 - area.x0, d = area.z1 - area.z0, r = () => Math.random() - 0.5, lanes = Math.max(1, Math.min(Math.floor(d / 1.9), 3)), aim = solids.length === 1 ? 0.16 : 0.5;
  const bodies = solids.map((id, i) => {
    const b = new Body({ mass: 1, material: dieStuff, shape: shapeOf(id), linearDamping: 0.3, angularDamping: 0.55 }), lane = i % lanes, row = Math.floor(i / lanes);
    const x = side > 0 ? area.x1 + 1.3 + row * 1.85 : area.x0 - 1.3 - row * 1.85, z = (area.z0 + area.z1) / 2 + (lanes > 1 ? (lane - (lanes - 1) / 2) * 1.85 : r() * Math.min(1.5, d - 2));
    b.position.set(x, 1.4 + Math.random() * 1.4, z); b.quaternion.setFromEuler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
    const tx = (area.x0 + area.x1) / 2 + r() * w * aim, tz = (area.z0 + area.z1) / 2 + r() * d * aim;
    b.velocity.set((tx - x) * (PUSH + row * 0.18 + Math.random() * 0.3), 1 + Math.random() * 2.5, (tz - z) * 1.2); b.angularVelocity.set(r() * 22, r() * 16, -Math.sign(tx - x) * (9 + Math.random() * 14));
    world.addBody(b); return b;
  });
  const hits: Flight['hits'] = []; let now = 0, lastHit = -1;
  bodies.forEach((b) => b.addEventListener('collide', (e: any) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 2.5 && now - lastHit > 0.03) { hits.push({ t: now, v }); lastHit = now; } }));
  const max = Math.round(4.2 / STEP), n = bodies.length, frames: number[] = []; let quiet = 0, k = 0;
  for (; k < max; k++) {
    if (k % KEEP === 0) for (const b of bodies) frames.push(b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    world.step(STEP); now += STEP;
    // the gate closes behind the last die
    if (gate.position.x !== edge && bodies.every((b) => (edge - b.position.x) * side > 0.95)) { gate.position.x = edge; gate.aabbNeedsUpdate = true; }
    quiet = now > 0.4 && bodies.every((b) => b.velocity.lengthSquared() < 0.02 && b.angularVelocity.lengthSquared() < 0.05) ? quiet + 1 : 0;
    if (quiet > 8) break;
  }
  const inside = (b: Body) => b.position.x > area.x0 && b.position.x < area.x1 && b.position.z > area.z0 && b.position.z < area.z1;
  const good = bodies.reduce((s, b, i) => s + (inside(b) ? 1 : 0) + (upper(solids[i], b.quaternion).flat > 0.995 ? 0.5 : 0), 0);
  return { frames: new Float32Array(frames), count: n, steps: frames.length / 7 / n, hits, ok: quiet > 8 && good === n * 1.5, good };
}

const matrix = (m: Mat3) => new THREE.Matrix4().set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1);
interface Fx { from: number; life: number; tick: (age: number, dt: number) => void; end: () => void }
export interface ThrowOptions { crit?: 'treffer' | 'patzer'; /** first contact with the table, 0…1 */ onHit?: (volume: number) => void }

/** One stage with dice: transparent over the app, or with its own leather as the big table (`surface`). */
export class DiceArena {
  gone = false;
  private renderer = makeRenderer(); private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(20, 1, 1, 100);
  private key: THREE.DirectionalLight; private env: THREE.WebGLRenderTarget; private floor: THREE.Mesh; private group = new THREE.Group(); private fxGroup = new THREE.Group();
  private flight: Flight | null = null; private meshes: THREE.Group[] = []; private models: Model[] = []; private shown: ShownDie[] = [];
  private raf = 0; private start = 0; private speed = 1; private hitDone = false; private opts: ThrowOptions = {}; private resolve: (() => void) | null = null; private fx: Fx[] = []; private last = 0; private turn = 0;
  private watch: ResizeObserver; private area: Rect = { x0: -5, x1: 5, z0: -3, z1: 3 };

  constructor(private host: HTMLElement, private o: { surface?: boolean } = {}) {
    const { key, env } = lights(this.scene, this.renderer); this.key = key; this.env = env;
    const mat = o.surface ? new THREE.MeshStandardMaterial({ map: tableTexture(), color: '#8d8399', roughness: 0.78, metalness: 0.05, envMapIntensity: 0.5 }) : new THREE.ShadowMaterial({ opacity: 0.5 });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(o.surface ? 24 : 60, o.surface ? 24 : 60), mat); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.scene.add(this.floor, this.group, this.fxGroup);
    const c = this.renderer.domElement; c.setAttribute('aria-hidden', 'true'); host.append(c);
    this.renderer.domElement.addEventListener('webglcontextlost', () => { this.gone = true; });
    this.watch = new ResizeObserver(() => { this.size(); this.draw(); }); this.watch.observe(host); this.size(); if (o.surface) this.draw();
  }
  private size() {
    const w = Math.max(50, this.host.clientWidth), h = Math.max(50, this.host.clientHeight), short = Math.min(w, h);
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    // pixels per unit; a d20 is about 1.7 units wide
    const px = this.o.surface ? Math.max(38, Math.min(88, short / 6.4)) : Math.max(42, Math.min(82, short / 9)), far = h / 2 / px / Math.tan((this.camera.fov * Math.PI) / 360), tilt = 0.09;
    this.camera.position.set(0, far * Math.cos(tilt), far * Math.sin(tilt)); this.camera.lookAt(0, 0, 0); this.camera.near = far * 0.3; this.camera.far = far * 1.8; this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    const at = (x: number, y: number) => { const v = new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position); return v.multiplyScalar(-this.camera.position.y / v.y).add(this.camera.position); };
    // in the overlay the lower third belongs to the result
    const low = this.o.surface ? -0.86 : -0.22, a = at(-1, low), b = at(0, 0.86), m = 0.25;
    this.area = { x0: a.x + m, x1: -a.x - m, z0: b.z, z1: a.z }; if (this.area.z1 - this.area.z0 < 3) this.area.z0 = this.area.z1 - 3;
    const s = this.key.shadow.camera, q = Math.max(-a.x, this.area.z1 - this.area.z0, 5) + 2; s.left = s.bottom = -q; s.right = s.top = q; s.far = 40; s.updateProjectionMatrix();
  }
  async throw(dice: ShownDie[], skinId: string, opts: ThrowOptions = {}): Promise<void> {
    const mine = ++this.turn; this.stop(); this.renderer.domElement.style.opacity = '1';
    await fontsReady(); if (mine !== this.turn || this.gone) return;
    const skin = skinById(skinId); this.shown = dice; this.models = dice.map((d) => model(d, skin)); this.opts = opts;
    const solids = this.models.map((m) => m.solid);
    // better throw again unseen than show a die that leans on another
    let best = simulate(solids, this.area); const limit = performance.now() + 260;
    for (let i = 0; i < 8 && !best.ok && performance.now() < limit; i++) { const next = simulate(solids, this.area); if (next.good > best.good || next.ok) best = next; }
    this.flight = best; this.speed = Math.max(1, best.steps / FPS / 1.55); this.hitDone = false;
    this.meshes = this.models.map((m, i) => {
      const at = ((best.steps - 1) * best.count + i) * 7, f = best.frames, q = new THREE.Quaternion(f[at + 3], f[at + 4], f[at + 5], f[at + 6]);
      const { index } = upper(m.solid, { inverse: () => ({ vmult: () => { const v = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().invert()); return v; } }) } as any);
      // of all invisible turns take the one with the number upright
      let mat = new THREE.Matrix4(), good = -9; const s = SOLIDS[m.solid], from = m.solid === 'd4' ? s.verts[m.slot - 1] : s.ups[s.values.indexOf(m.slot)];
      for (const c of relabel(s, m.slot, index)) { const n = matrix(c), v = new THREE.Vector3(...from).applyMatrix4(n).applyQuaternion(q); if (-v.z > good) { good = -v.z; mat = n; } }
      const mesh = new THREE.Mesh(geometry(m.solid), m.mat); mesh.quaternion.setFromRotationMatrix(mat); mesh.castShadow = mesh.receiveShadow = true;
      const g = new THREE.Group(); g.add(mesh); this.group.add(g); return g;
    });
    this.pose(0); this.start = 0; this.last = 0;
    // a hidden tab draws no frames, the result must come anyway
    setTimeout(() => { if (mine === this.turn) this.finish(); }, 3500);
    return new Promise((done) => { this.resolve = done; this.loop(); });
  }
  private pose(frame: number) {
    const f = this.flight!; const a = Math.min(f.steps - 1, Math.floor(frame)), b = Math.min(f.steps - 1, a + 1), k = Math.min(1, frame - a), v = f.frames, q = new THREE.Quaternion();
    this.meshes.forEach((m, i) => { const x = (a * f.count + i) * 7, y = (b * f.count + i) * 7; m.position.set(v[x] + (v[y] - v[x]) * k, v[x + 1] + (v[y + 1] - v[x + 1]) * k, v[x + 2] + (v[y + 2] - v[x + 2]) * k); m.quaternion.set(v[x + 3], v[x + 4], v[x + 5], v[x + 6]); q.set(v[y + 3], v[y + 4], v[y + 5], v[y + 6]); m.quaternion.slerp(q, k); });
  }
  private loop = () => {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((t) => {
      if (this.gone) return;
      if (!this.start) { this.start = t; this.last = t; }
      const dt = Math.min(0.1, (t - this.last) / 1000), age = ((t - this.start) / 1000) * this.speed, f = this.flight; this.last = t;
      if (f && this.resolve) {
        this.pose(age * FPS);
        if (!this.hitDone && f.hits.length && age >= f.hits[0].t) { this.hitDone = true; this.opts.onHit?.(Math.min(1, 0.55 + f.count * 0.06)); }
        if (age * FPS >= f.steps - 1) this.land();
      }
      const now = t / 1000; this.fx = this.fx.filter((x) => { if (!x.from) x.from = now; const a = now - x.from; if (a >= x.life) { x.end(); return false; } x.tick(a / x.life, dt); return true; });
      this.draw(); if (this.resolve || this.fx.length) this.loop();
    });
  };
  private land() {
    if (this.flight) this.pose(this.flight.steps - 1);
    this.meshes.forEach((g, i) => { if (!this.shown[i].dropped) return; const m = g.children[0] as THREE.Mesh, c = (m.material as THREE.MeshPhysicalMaterial).clone(); c.color.set('#55505f'); c.emissiveIntensity *= 0.1; c.envMapIntensity = 0.25; c.transparent = true; c.opacity = 0.62; m.material = c; });
    const want = this.opts.crit === 'treffer' ? 20 : 1, i = this.opts.crit ? this.shown.findIndex((d) => d.sides === 20 && !d.dropped && d.value === want) : -1;
    if (i >= 0) this.opts.crit === 'treffer' ? this.burst(this.meshes[i].position) : this.shatter(this.meshes[i].position);
    const done = this.resolve; this.resolve = null; done?.();
  }
  /** Jump to the end. */
  finish() { if (this.resolve && this.flight) { if (!this.hitDone) { this.hitDone = true; this.opts.onHit?.(0.7); } this.land(); this.loop(); } }

  private sprite(tex: THREE.Texture, color: string, p: THREE.Vector3, size: number, add: boolean) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.position.copy(p); s.scale.setScalar(size); this.fxGroup.add(s); return s; }
  /** natural 20: golden flare and a burst of embers */
  private burst(p: THREE.Vector3) {
    const light = new THREE.PointLight('#ffb84d', 0, 14, 1.4); light.position.set(p.x, 2.2, p.z); this.fxGroup.add(light);
    const halo = this.sprite(spot('glow'), '#ffc861', new THREE.Vector3(p.x, 0.05, p.z), 1, true);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.03, p.z); this.fxGroup.add(ring);
    this.fx.push({ from: 0, life: 1.5, tick: (a) => { const k = Math.sin(Math.min(1, a * 5) * Math.PI / 2) * (1 - a) ** 1.4; light.intensity = 130 * k; halo.material.opacity = k; halo.scale.setScalar(3 + 5 * a); ring.scale.setScalar(0.6 + 5 * (1 - (1 - a) ** 3)); (ring.material as THREE.MeshBasicMaterial).opacity = (1 - a) ** 2; }, end: () => { this.fxGroup.remove(light, halo, ring); halo.material.dispose(); ring.geometry.dispose(); (ring.material as THREE.Material).dispose(); } });
    const n = 130, pos = new Float32Array(n * 3), vel = Array.from({ length: n }, () => { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; return [Math.cos(a) * s, 3 + Math.random() * 9, Math.sin(a) * s]; }), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) pos.set([p.x, 0.5, p.z], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ size: 0.24, map: spot('glow'), color: '#ff9b3d', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), pts = new THREE.Points(g, m); pts.frustumCulled = false; this.fxGroup.add(pts);
    this.fx.push({ from: 0, life: 1.7, tick: (a, dt) => { vel.forEach((v, i) => { v[1] -= 13 * dt; v[0] *= 1 - 1.3 * dt; v[2] *= 1 - 1.3 * dt; for (let j = 0; j < 3; j++) pos[i * 3 + j] += v[j] * dt; if (pos[i * 3 + 1] < 0.04) { pos[i * 3 + 1] = 0.04; v[1] *= -0.35; } }); g.attributes.position.needsUpdate = true; m.opacity = 1 - a ** 2; m.color.set('#ffd07a').lerp(new THREE.Color('#e0420f'), a); }, end: () => { this.fxGroup.remove(pts); g.dispose(); m.dispose(); } });
  }
  /** natural 1: the ground cracks, smoke rises. The crack stays as long as the die lies there. */
  private shatter(p: THREE.Vector3) {
    const m = new THREE.MeshBasicMaterial({ map: spot('crack'), transparent: true, depthWrite: false }), c = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), m); c.rotation.set(-Math.PI / 2, 0, Math.random() * 6); c.position.set(p.x, 0.02, p.z); this.fxGroup.add(c);
    this.fx.push({ from: 0, life: 0.35, tick: (a) => { c.scale.setScalar(0.25 + 0.75 * (1 - (1 - a) ** 3)); }, end: () => { c.scale.setScalar(1); } });
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, r = 0.3 + Math.random() * 1.1, s = this.sprite(spot('smoke'), i % 3 ? '#1a1322' : '#3b2c44', new THREE.Vector3(p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r), 0.5, false), late = Math.random() * 0.3; s.material.opacity = 0; this.fx.push({ from: 0, life: 1.6 + Math.random() * 0.5, tick: (q, dt) => { const k = Math.max(0, q - late) / (1 - late); s.position.y += dt * 1.1; s.position.x += Math.cos(a) * dt * 0.5; s.scale.setScalar(0.7 + k * 2.6); s.material.opacity = 0.55 * Math.sin(Math.PI * k); }, end: () => { this.fxGroup.remove(s); s.material.dispose(); } }); }
  }
  fade() { this.renderer.domElement.style.opacity = '0'; }
  private stop() {
    cancelAnimationFrame(this.raf); const r = this.resolve; this.resolve = null; r?.(); this.fx.forEach((f) => f.end()); this.fx = []; this.fxGroup.clear();
    this.meshes.forEach((g, i) => { if (this.shown[i]?.dropped) { const m = (g.children[0] as THREE.Mesh).material as THREE.Material; if (m !== this.models[i].mat) m.dispose(); } }); this.group.clear(); this.meshes = []; this.flight = null;
  }
  clear() { this.turn++; this.stop(); this.draw(); }
  private draw() { if (!this.gone) this.renderer.render(this.scene, this.camera); }
  dispose() { if (this.gone && !this.renderer.domElement.isConnected) return; this.turn++; this.stop(); this.gone = true; this.watch.disconnect(); this.env.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove(); }
}

// ------------------------------------------------------------------ preview of a dice set
const SET: ShownDie[] = [{ sides: 20, value: 20 }, { sides: 12, value: 12 }, { sides: 10, value: 7 }, { sides: 8, value: 8 }, { sides: 6, value: 6 }, { sides: 4, value: 4 }];
/** Six dice of a set turning slowly. Returns the function that ends it. */
export async function previewSet(host: HTMLElement, skinId: string, calm: boolean): Promise<() => void> {
  await fontsReady();
  const r = makeRenderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60), { env } = lights(scene, r), skin = skinById(skinId);
  host.append(r.domElement); r.domElement.setAttribute('aria-hidden', 'true');
  const dice = SET.map((d) => { const m = model(d, skin), mesh = new THREE.Mesh(geometry(m.solid), m.mat); scene.add(mesh); return mesh; });
  const lay = () => { const w = Math.max(50, host.clientWidth), h = Math.max(50, host.clientHeight), narrow = w / h < 1.8, cols = narrow ? 3 : 6; r.setSize(w, h); cam.aspect = w / h; dice.forEach((m, i) => { m.position.set(((i % cols) - (cols - 1) / 2) * 1.95, narrow ? (i < 3 ? 1 : -1) : 0, 0); }); const need = narrow ? Math.max(4.2, 6.2 / cam.aspect) : Math.max(2.4, 12.2 / cam.aspect); cam.position.set(0, 0, need / 2 / Math.tan((cam.fov * Math.PI) / 360)); cam.updateProjectionMatrix(); };
  const base = dice.map((_, i) => SOLIDS[solidFor(SET[i].sides).solid]).map((s, i) => { const v = SET[i].value, m = matrix(relabel(s, v, s.id === 'd4' ? 0 : s.values.indexOf(v))[0]), q = new THREE.Quaternion().setFromRotationMatrix(m), k = s.values.indexOf(s.id === 'd4' ? 1 : v); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...cross(s.ups[k], s.normals[k])), new THREE.Vector3(...s.ups[k]), new THREE.Vector3(...s.normals[k])).transpose()).multiply(q); });
  let raf = 0, dead = false; const e = new THREE.Euler();
  const frame = (t: number) => { if (dead) return; const s = calm ? 0 : t / 1000; dice.forEach((m, i) => { m.quaternion.setFromEuler(e.set(0.28 + Math.sin(s * 0.7 + i) * 0.22, Math.sin(s * 0.5 + i * 0.6) * 0.75, 0)).multiply(base[i]); }); r.render(scene, cam); if (!calm) raf = requestAnimationFrame(frame); };
  const watch = new ResizeObserver(() => { lay(); if (calm) frame(0); }); watch.observe(host); lay(); frame(0);
  return () => { dead = true; cancelAnimationFrame(raf); watch.disconnect(); env.dispose(); r.dispose(); r.forceContextLoss(); r.domElement.remove(); };
}
