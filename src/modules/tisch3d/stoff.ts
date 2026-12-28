import * as THREE from 'three';
import { noise } from './gelaende';

/** Colours, stones and the light of the table. Everything is drawn by code, no picture files. */
export interface TableLight {
  /** multiply, screen and fog layer of the 2D table, stretched over the map */
  uLicht: { value: THREE.Texture }; uGlut: { value: THREE.Texture }; uNebel: { value: THREE.Texture };
  uMass: { value: THREE.Vector2 };
  /** 1 = there is fog, 0 = none */
  uDunst: { value: number };
  /** 1 = what lies in the dark is not drawn at all (players), 0 = only dimmed (game master) */
  uGeheim: { value: number };
  uZeit: { value: number };
}
const dot = (c: [number, number, number, number]) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };
export const tableLight = (): TableLight => ({ uLicht: { value: dot([255, 255, 255, 255]) }, uGlut: { value: dot([0, 0, 0, 0]) }, uNebel: { value: dot([0, 0, 0, 0]) }, uMass: { value: new THREE.Vector2(1, 1) }, uDunst: { value: 0 }, uGeheim: { value: 0 }, uZeit: { value: 0 } });

const HEAD = /* glsl */`
uniform sampler2D uLicht, uGlut, uNebel; uniform vec2 uMass; uniform float uDunst, uGeheim, uZeit; varying vec3 vOrt;
vec2 feld(vec2 p) { return vec2(p.x / uMass.x, 1. - p.y / uMass.y); }
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + 1.), f.x), f.y); }
`;
/** boden: the ground keeps its place in the dark, everything else vanishes there */
export type Finish = 'fest' | 'boden' | 'figur' | 'wasser' | 'lava' | 'ding';
/**
 * Hangs the light of the table into a standard material: lamps with their exact shadows, glow and fog come as textures
 * from the 2D table, so both views always agree about what is lit and what may be seen.
 */
export function under<M extends THREE.MeshStandardMaterial>(mat: M, L: TableLight, kind: Finish = 'fest', own: Record<string, { value: any }> = {}): M {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, L, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vOrt;${kind === 'ding' ? '\nattribute float glut; varying float vGlut;' : kind === 'figur' ? '\nattribute float hinten; varying float vHinten;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vOrt = (modelMatrix * q).xyz; }${kind === 'ding' ? ' vGlut = glut;' : kind === 'figur' ? ' vHinten = hinten;' : ''}`);
    const extra = { fest: '', boden: 'uniform sampler2D uZeichen; uniform float uFlach;', figur: 'uniform vec3 uTon; uniform float uTonk, uGrau, uBlitz; uniform vec2 uFuss; varying float vHinten;', wasser: '', lava: '', ding: 'varying float vGlut;' }[kind];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}${extra}`)
      .replace('#include <map_fragment>', `${kind === 'figur' ? `
        // nobody has a second face: the back shows the same colours without the drawing
        #ifdef USE_MAP
          diffuseColor *= texture2D(map, vMapUv, vHinten * 4.6);
        #endif` : '#include <map_fragment>'}
        ${kind === 'ding' || kind === 'fest' ? 'diffuseColor.rgb *= .86 + .28 * ns(vOrt.xz * 9. + vOrt.y * 7.);' : ''}
        ${kind === 'figur' ? 'float gr = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gr) * vec3(.95, .92, .88) + .04, uGrau); diffuseColor.rgb = mix(diffuseColor.rgb, uTon * (gr * 1.5 + .12), uTonk);' : ''}
        ${kind === 'wasser' ? 'float w1 = ns(vOrt.xz * 2.3 + uZeit * vec2(.22, .13)), w2 = ns(vOrt.xz * 4.1 - uZeit * vec2(.17, .26)); float wl = smoothstep(.56, .62, w1 * .55 + w2 * .45) * .5; diffuseColor.rgb = mix(diffuseColor.rgb * .8, vec3(.75, .93, .98), wl * .55);' : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 nW = inverseTransformDirection(normal, viewMatrix);
        // an upright face takes the light of the ground in front of it
        ${kind === 'figur' ? 'vec2 stelle = uFuss;' : 'vec2 stelle = vOrt.xz + nW.xz * (1. - smoothstep(.5, .9, abs(nW.y))) * .34;'}
        vec2 u = feld(stelle), e = .55 / uMass;
        vec4 gg = texture2D(uGlut, u); vec3 li = texture2D(uLicht, u).rgb, gl = gg.rgb * gg.a * 1.5;
        float lx = dot(texture2D(uLicht, u + vec2(e.x, 0.)).rgb - texture2D(uLicht, u - vec2(e.x, 0.)).rgb, vec3(.33)), ly = dot(texture2D(uLicht, u - vec2(0., e.y)).rgb - texture2D(uLicht, u + vec2(0., e.y)).rgb, vec3(.33));
        vec2 hin = vec2(lx, ly); float st = length(hin);
        ${kind === 'ding' || kind === 'fest' ? `// the top of a pillar or a wall is lit from all around, not by the shadow it stands in
        if (nW.y > .5 && vOrt.y > .3) for (int k = 0; k < 4; k++) { vec2 o = vec2(k < 2 ? .5 : -.5, (k == 0 || k == 2) ? .5 : -.5) / uMass; li = max(li, texture2D(uLicht, u + vec2(o.x, o.y)).rgb * .85); }` : ''}
        // the side that looks at the lamp is brighter
        li *= 1. + (st > .001 ? dot(nW.xz, hin / st) : 0.) * smoothstep(0., .12, st) * .55;
        ${kind === 'boden' ? '' : 'li *= mix(1., .82, smoothstep(.2, 1.6, vOrt.y)); gl *= mix(1., .35, smoothstep(0., 1.3, vOrt.y));'}
        ${kind === 'ding' ? 'li = mix(li, vec3(1.25), vGlut); outgoingLight = mix(outgoingLight, diffuseColor.rgb, vGlut * .8);' : ''}
        ${kind === 'lava' ? 'float l1 = ns(vOrt.xz * 1.6 + uZeit * .09), l2 = ns(vOrt.xz * 3.7 - uZeit * .13); float hz = smoothstep(.35, .75, l1 * .6 + l2 * .4); outgoingLight = mix(vec3(.62, .07, .01), vec3(1.5, .72, .16), hz); li = vec3(1.); gl = vec3(0.);' : ''}
        ${kind === 'figur' ? 'li = li * 1.28 + .05;' : ''}
        outgoingLight = outgoingLight * li + gl * (diffuseColor.rgb * .75 + .12);
        ${kind === 'figur' ? 'outgoingLight = mix(outgoingLight, vec3(1., .12, .08), uBlitz);' : ''}
        ${kind === 'boden' ? 'if (uFlach > .5 && nW.y > .5) { vec4 z = texture2D(uZeichen, feld(vOrt.xz)); outgoingLight = mix(outgoingLight, z.rgb, z.a); }' : ''}
        if (uDunst > .5) { ${kind === 'boden' ? 'vec4 nb = texture2D(uNebel, feld(vOrt.xz - nW.xz * .06));' : `vec4 nb = texture2D(uNebel, u);
          // the crown of a wall is seen from either side of it
          if (nW.y > .5) for (int k = 0; k < 4; k++) { vec4 q = texture2D(uNebel, feld(vOrt.xz + vec2(k < 2 ? .24 : -.24, (k == 0 || k == 2) ? .24 : -.24))); if (q.a < nb.a) nb = q; }`}
          ${kind === 'figur' ? 'nb.a *= uGeheim > .5 ? .25 : .7;' : kind === 'boden' ? '' : 'if (uGeheim > .5 && nb.a > .93) discard;'} outgoingLight = mix(outgoingLight, nb.rgb, nb.a); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `tisch3d-${kind}`;
  return mat;
}

// ------------------------------------------------------------------ drawn surfaces
const paint = (n: number, f: (c: CanvasRenderingContext2D, n: number) => void, srgb = true) => { const k = document.createElement('canvas'); k.width = k.height = n; f(k.getContext('2d')!, n); const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rnd = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const tone = (r: number, g: number, b: number, k: number) => `rgb(${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join()})`;
/** Rough stones in staggered rows; also returns how deep the joints are. */
function stones(rows: number, base: [number, number, number], joint: string) {
  const parts: { x: number; y: number; w: number; h: number; k: number }[] = [], r = rnd(77);
  for (let j = 0; j < rows; j++) { let x = 0; const list: number[] = []; while (x < 0.999) { const w = Math.min(1 - x, 0.2 + r() * 0.24); list.push(1 - x - w < 0.12 ? 1 - x : w); x += list[list.length - 1]; } let p = r() * 0.5; for (const w of list) { parts.push({ x: p, y: j / rows, w, h: 1 / rows, k: 0.78 + r() * 0.42 }); p += w; } }
  const draw = (c: CanvasRenderingContext2D, n: number, fill: (k: number) => string, back: string, soft: boolean) => {
    c.fillStyle = back; c.fillRect(0, 0, n, n); const g = 0.011 * n;
    for (const s of parts) for (const dx of [0, -1]) { const x = (s.x + dx) * n + g, y = s.y * n + g, w = s.w * n - 2 * g, h = s.h * n - 2 * g; c.fillStyle = fill(s.k); c.beginPath(); c.roundRect(x, y, w, h, 0.03 * n); c.fill(); if (soft) { c.strokeStyle = 'rgba(255,245,225,.18)'; c.lineWidth = 0.008 * n; c.beginPath(); c.moveTo(x + 0.02 * n, y + 0.006 * n); c.lineTo(x + w - 0.02 * n, y + 0.006 * n); c.stroke(); } }
    const q = rnd(5); for (let i = 0; i < 1500; i++) { c.fillStyle = q() > 0.5 ? 'rgba(255,240,215,.06)' : 'rgba(20,12,24,.09)'; const s = 1 + q() * 0.018 * n; c.fillRect(q() * n, q() * n, s, s * 0.7); }
  };
  return { map: paint(512, (c, n) => draw(c, n, (k) => tone(...base, k), joint, true)), bump: paint(256, (c, n) => draw(c, n, (k) => `rgb(${[1, 1, 1].map(() => Math.round(150 + 60 * k)).join()})`, '#222', false), false) };
}
function boards(base: [number, number, number], n0: number) {
  const f = (c: CanvasRenderingContext2D, n: number, flat: boolean) => { const r = rnd(31), h = n / n0; for (let i = 0; i < n0; i++) { const k = 0.8 + r() * 0.36; c.fillStyle = flat ? tone(150, 150, 150, 0.9 + r() * 0.3) : tone(...base, k); c.fillRect(0, i * h, n, h); c.strokeStyle = flat ? 'rgba(90,90,90,.7)' : 'rgba(40,20,8,.32)'; for (let g = 0; g < 7; g++) { const y = i * h + r() * h, a = r() * 6; c.lineWidth = 0.6 + r() * 1.6; c.beginPath(); for (let x = 0; x <= n; x += n / 16) c.lineTo(x, y + Math.sin((x / n) * Math.PI * 2 + a) * h * 0.06); c.stroke(); } c.fillStyle = flat ? '#111' : 'rgba(18,9,5,.85)'; c.fillRect(0, i * h, n, Math.max(1.5, h * 0.05)); } };
  return { map: paint(512, (c, n) => f(c, n, false)), bump: paint(256, (c, n) => f(c, n, true), false) };
}
/** Rock with cracks, laid on from three sides so that nothing stretches. */
function rockTexture() { return paint(512, (c, n) => { c.fillStyle = '#85788a'; c.fillRect(0, 0, n, n); const im = c.getImageData(0, 0, n, n), d = im.data; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const [s, a] of [[4, 0.5], [8, 0.28], [16, 0.16], [32, 0.1]]) { const u = (x / n) * s, w = (y / n) * s, p = (i: number, j: number) => noise(((i % s) + s) % s + s * 3.1, ((j % s) + s) % s + s * 1.7), i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j; v += a * ((p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g); } const k = 0.5 + v * 0.95 - (Math.abs(v - 0.52) < 0.016 ? 0.22 : 0), o = (y * n + x) * 4; d[o] *= k * 1.06; d[o + 1] *= k; d[o + 2] *= k * 1.02; } c.putImageData(im, 0, 0); }); }

export interface Stuffs { stein: THREE.MeshStandardMaterial; kappe: THREE.MeshStandardMaterial; holz: THREE.MeshStandardMaterial; balken: THREE.MeshStandardMaterial; glas: THREE.MeshStandardMaterial; geheim: THREE.MeshStandardMaterial; eisen: THREE.MeshStandardMaterial; fels: THREE.MeshStandardMaterial; brett: THREE.MeshStandardMaterial; ding: THREE.MeshStandardMaterial; wasser: THREE.MeshStandardMaterial; lava: THREE.MeshStandardMaterial; grube: THREE.MeshStandardMaterial; dispose(): void }
export function stuffs(L: TableLight): Stuffs {
  const wall = stones(5, [168, 156, 152], '#2b2329'), wood = boards([150, 104, 66], 6), beam = boards([104, 68, 42], 3), rock = rockTexture();
  const S = (o: THREE.MeshStandardMaterialParameters, kind: Finish = 'fest') => under(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o }), L, kind);
  const fels = S({ map: rock, vertexColors: false }), own = fels.onBeforeCompile;
  fels.onBeforeCompile = (s, r) => { own.call(fels, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 nF = abs(normalize(cross(dFdx(vOrt), dFdy(vOrt)))); vec3 wF = nF / (nF.x + nF.y + nF.z); diffuseColor.rgb *= texture2D(map, vOrt.zy * .32).rgb * wF.x + texture2D(map, vOrt.xz * .32).rgb * wF.y + texture2D(map, vOrt.xy * .32).rgb * wF.z;'); }; fels.customProgramCacheKey = () => 'tisch3d-fels';
  const all: Omit<Stuffs, 'dispose'> = {
    stein: S({ map: wall.map, bumpMap: wall.bump, bumpScale: 2.2 }), kappe: S({ color: '#a99d97' }), holz: S({ map: wood.map, bumpMap: wood.bump, bumpScale: 1.6 }), balken: S({ map: beam.map, bumpMap: beam.bump, bumpScale: 1.6 }),
    glas: S({ color: '#b9dce0', transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 }), geheim: S({ map: wall.map, bumpMap: wall.bump, bumpScale: 2.2, color: '#b7a0f2' }), eisen: S({ color: '#6f717c', roughness: 0.45, metalness: 0.75 }),
    fels, brett: new THREE.MeshStandardMaterial({ color: '#4d3b45', roughness: 0.75 }), ding: S({ vertexColors: true, roughness: 0.8 }, 'ding'), wasser: S({ color: '#4c8c96', transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0.1 }, 'wasser'), lava: S({ color: '#ff7a2a' }, 'lava'), grube: S({ color: '#050308' }),
  };
  return { ...all, dispose() { for (const m of Object.values(all)) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); } } };
}
/** round soft spot for glows, flames and shadows */
let soft: THREE.Texture | undefined;
export const softSpot = () => (soft ??= paint(128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.clearRect(0, 0, n, n); c.fillStyle = g; c.fillRect(0, 0, n, n); }));
let flame: THREE.Texture | undefined;
export const flameTexture = () => (flame ??= paint(128, (c, n) => { c.clearRect(0, 0, n, n); for (const [w, h, col] of [[0.3, 0.86, 'rgba(255,96,24,.55)'], [0.22, 0.68, 'rgba(255,164,52,.8)'], [0.13, 0.46, 'rgba(255,240,180,1)']] as const) { const b = 0.94 * n, x = n / 2; c.filter = `blur(${n * 0.022}px)`; c.fillStyle = col; c.beginPath(); c.moveTo(x, b - h * n); c.bezierCurveTo(x + w * n * 0.5, b - h * n * 0.55, x + w * n * 1.25, b - h * n * 0.3, x, b); c.bezierCurveTo(x - w * n * 1.25, b - h * n * 0.3, x - w * n * 0.5, b - h * n * 0.5, x, b - h * n); c.fill(); } c.filter = 'none'; }));
