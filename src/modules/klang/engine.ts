import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { db, getSetting, setSetting } from '@/core/db';
import type { SoundEngine } from '@/core/sound';
import { campaignId, toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { HAS_AMBIENCE, ambienceFiles, makeAmbience } from './ambience';
import { Bench, type Generator, type Kit, makeKit, rnd } from './bench';
import { type Atmosphere, type Channel, type LayerSetting, SHOTS, ambienceById, moodById, plateById } from './catalog';
import { type Deck, nextOrder, positionAt, ramp, request } from './crossfade';
import { FX, playEffect } from './effects';
import { effectFor, normalizeLayer, normalizeMusic } from './names';
import { makeSong } from './songs';
import './types';

export type Levels = Record<Channel | 'master', number>;
export const LEVELS: Levels = { music: 0.8, ambience: 0.8, effects: 0.85, voice: 1, master: 0.8 };
export interface KlangState {
  /** 'wartet' = the browser wants a tap before it plays */
  status: 'aus' | 'wartet' | 'laeuft';
  music: { id: string; title: string; detail: string } | null;
  layers: LayerSetting[]; layerNames: Record<string, string>;
  levels: Levels; musicLevel: number; muted: boolean; ducked: boolean; paused: boolean;
  /** true once anything was played */ used: boolean;
  /** last effect, for the light of the key */ hit: { id: string; at: number } | null;
}
export const useKlang = create<KlangState>(() => ({ status: 'aus', music: null, layers: [], layerNames: {}, levels: LEVELS, musicLevel: 1, muted: false, ducked: false, paused: false, used: false, hit: null }));
const get = useKlang.getState, set = useKlang.setState;

export const MAX_LAYERS = 8;
/** without files from public/ (single HTML file) every built-in sound is synthesised */
export const RECORDINGS = !__SINGLE_FILE__;
const AHEAD = 2.5, FADE = 3;
const url = (path: string) => `${import.meta.env.BASE_URL}klang/${path}.opus`;
/** beamer window and player devices stay quiet, the sound comes from the game master's window */
const quiet = () => typeof location !== 'undefined' && location.hash.startsWith('#/spieler');

let ctx: AudioContext | null = null, kit: Kit, bench: Bench, timer: any = 0;
let bus = {} as Record<Channel, GainNode>, master: GainNode, wet: AudioNode, meters = {} as Record<Channel | 'master', AnalyserNode>;
const bytes = new Map<string, Promise<AudioBuffer | null>>();

class Fader {
  readonly node: GainNode;
  constructor(public deck: Deck, dest: AudioNode) { this.node = ctx!.createGain(); this.node.gain.value = 0; this.node.connect(dest); this.draw(); }
  draw() { const t = ctx!.currentTime, p = this.node.gain; p.cancelScheduledValues(t); const pts = ramp(this.deck, t); p.setValueAtTime(pts[0][1], t); for (const [x, g] of pts.slice(1)) p.linearRampToValueAtTime(g, x); }
  go(to: 0 | 1, dur: number) { const t = ctx!.currentTime; this.deck = { ...this.deck, p0: positionAt(this.deck, t), at: t, to, dur }; this.draw(); }
}
interface Source { stop: () => void; gen?: Generator; el?: HTMLAudioElement; planned: number }
interface Playing { fader: Fader; src: Source | null; dead?: boolean }
interface Layer extends Playing { drift: GainNode; volume: GainNode; nextDrift: number }
let decks = new Map<string, Playing>(), layers = new Map<string, Layer>(), token = 0;
let queue: { list: Entity<'playlist'>; order: number[]; at: number; key: string; n: number } | null = null;

// ------------------------------------------------------------------ start, stop, device
function build() {
  const c = (ctx = new AudioContext({ latencyHint: 'interactive' }));
  kit = makeKit(c); bench = new Bench(kit); bytes.clear();
  const curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1; curve[i] = Math.tanh(1.15 * x) / 1.15; }
  const lim = c.createWaveShaper(); lim.curve = curve; lim.oversample = '2x'; lim.connect(c.destination);
  const tap = (n: AudioNode, size: number) => { const a = c.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = 0.78; n.connect(a); return a; };
  master = c.createGain(); master.gain.value = 0; master.connect(lim); meters.master = tap(lim, 2048);
  for (const k of ['music', 'ambience', 'effects', 'voice'] as Channel[]) { bus[k] = c.createGain(); bus[k].gain.value = busGain(k); bus[k].connect(master); meters[k] = tap(bus[k], 1024); }
  wet = bench.hall(0.8, bus.effects);
  c.addEventListener('statechange', () => { if (c === ctx) status(); });
  c.addEventListener('error', () => { if (c === ctx) restart(); });
  master.gain.setTargetAtTime(masterGain(), c.currentTime, 0.04);
  clearInterval(timer); timer = setInterval(tick, 250);
  if (RECORDINGS) for (const s of Object.values(SHOTS)) void recording(s.file);
}
const status = () => set({ status: !ctx ? 'aus' : ctx.state === 'running' || get().paused ? 'laeuft' : 'wartet' });
const mayStart = () => (navigator as any).userActivation?.hasBeenActive !== false;
/** true when sound can come out now. Before the first tap only the wish is kept. */
function ready(): boolean {
  if (quiet() || typeof AudioContext === 'undefined') return false;
  if (!ctx) { if (!mayStart()) { set({ status: 'wartet' }); return false; } build(); }
  if (ctx!.state !== 'running' && !get().paused) void ctx!.resume().then(status, status);
  status(); return true;
}
/** Run inside a tap: starts the sound and plays what was asked for before. */
export function wake() { if (get().paused) return; if (ready()) restore(); }
let failures: number[] = [];
function restart() {
  const now = Date.now(); failures = [...failures.filter((t) => now - t < 60_000), now];
  if (failures.length > 3) { toast('Der Ton fällt immer wieder aus. Prüfe die Tonausgabe deines Geräts und lade die Seite neu.', { tone: 'gefahr' }); return; }
  toast('Die Tonausgabe hat gewechselt. Der Klang startet neu.', { tone: 'warnung' });
  for (const p of [...decks.values(), ...layers.values()]) p.src?.stop();
  void ctx?.close().catch(() => {}); ctx = null; decks = new Map(); layers = new Map(); queue = null;
  setTimeout(() => { if (ready()) restore(); }, 400);
}
function restore() {
  const { music, layers: l } = get();
  if (music && ![...decks.values()].some((d) => d.fader.deck.to === 1)) { const id = music.id; void playMusic(id, true); }
  if (l.some((x) => !layers.has(x.id))) applyLayers();
}
export function install() {
  if (typeof window === 'undefined') return;
  const tap = () => { if (get().status === 'wartet') wake(); };
  addEventListener('pointerdown', tap, true); addEventListener('keydown', tap, true);
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (ctx && ctx.state !== 'running' && !get().paused) void ctx.resume(); });
  liveQuery(() => db.entities.where('kind').equals('sound').toArray()).subscribe({ next: (l) => { ownSounds = (l as Entity<'sound'>[]).filter((e) => !e.deletedAt && e.data.type === 'datei'); }, error: () => {} });
  void getSetting('klang:pegel', LEVELS).then((v) => { set({ levels: { ...LEVELS, ...v } }); if (ctx) drawLevels(); });
}

// ------------------------------------------------------------------ levels
const busGain = (k: Channel) => { const s = get(); return s.levels[k] ** 1.6 * 1.25 * (k === 'music' ? s.musicLevel * (s.ducked ? 0.28 : 1) : k === 'ambience' ? (s.ducked ? 0.5 : 1) : 1); };
const masterGain = () => (get().muted ? 0 : get().levels.master ** 1.6 * 1.4);
function drawLevels(slow = 0.06) { if (!ctx) return; const t = ctx.currentTime; for (const k of Object.keys(bus) as Channel[]) bus[k].gain.setTargetAtTime(busGain(k), t, slow); master.gain.setTargetAtTime(masterGain(), t, slow); }
let save: any = 0;
export function setLevel(k: Channel | 'master', v: number) { set((s) => ({ levels: { ...s.levels, [k]: v }, muted: k === 'master' ? false : s.muted })); drawLevels(); clearTimeout(save); save = setTimeout(() => void setSetting('klang:pegel', get().levels), 400); }
export const setMuted = (muted: boolean) => { set({ muted }); drawLevels(); };
export const setDuck = (ducked: boolean) => { set({ ducked }); drawLevels(0.25); };
export function setPaused(paused: boolean) {
  set({ paused }); if (!ctx) { if (!paused) wake(); return; }
  const c = ctx; master.gain.setTargetAtTime(paused ? 0 : masterGain(), c.currentTime, 0.06);
  const els = () => [...decks.values()].map((d) => d.src?.el).filter(Boolean) as HTMLAudioElement[];
  if (paused) setTimeout(() => { if (get().paused && c === ctx) { els().forEach((e) => e.pause()); void c.suspend(); } }, 260);
  else void c.resume().then(() => { els().forEach((e) => void e.play().catch(() => {})); status(); restore(); });
}
const buf = new Float32Array(2048);
/** loudness 0…1 of a channel right now, for the meters */
export function level(k: Channel | 'master'): number {
  const a = meters[k]; if (!a || ctx?.state !== 'running') return 0;
  const d = buf.subarray(0, a.fftSize); a.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x;
  const v = Math.sqrt(s / d.length); return v < 0.0005 ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(v) + 54) / 48));
}
export function spectrum(out: Uint8Array<ArrayBuffer>) { if (meters.master && ctx?.state === 'running') meters.master.getByteFrequencyData(out); else out.fill(0); }
/** raw numbers for the tests */
export function probe() { const a = meters.master; if (!a) return { rms: 0, peak: 0 }; const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); let s = 0, p = 0; for (const x of d) { s += x * x; p = Math.max(p, Math.abs(x)); } return { rms: Math.sqrt(s / d.length), peak: p, decks: decks.size, layers: layers.size }; }

// ------------------------------------------------------------------ files
async function decode(key: string, load: () => Promise<ArrayBuffer | null>): Promise<AudioBuffer | null> {
  if (!bytes.has(key)) bytes.set(key, load().then((b) => (b ? ctx!.decodeAudioData(b) : null)).catch(() => null));
  const r = await bytes.get(key)!; if (!r) bytes.delete(key); return r;
}
async function recording(file: string) {
  if (!RECORDINGS) return null;
  const k = kit, b = await decode(`ton:${file}`, async () => { const r = await fetch(url(`ton/${file}`)); return r.ok ? r.arrayBuffer() : null; });
  if (b) { k.shots[file] = b; k.loops[file] = b; } return b;
}
const assetBuffer = (id: Id) => decode(`asset:${id}`, async () => (await db.assets.get(id))?.blob.arrayBuffer() ?? null);
/** own file that stands for a built-in mood, layer or effect in this campaign */
const replacement = async (slot: string, channel: string) => (await db.entities.where('kind').equals('sound').toArray()).find((e: Entity<any>) => !e.deletedAt && e.data.type === 'datei' && e.data.slot === slot && e.data.channel === channel && (e.campaignId === null || e.campaignId === campaignId())) as Entity<'sound'> | undefined;

// ------------------------------------------------------------------ music
function songSource(id: string, out: AudioNode): Source { const gen = makeSong(kit, id, out); return { gen, planned: 0, stop: () => gen.stop() }; }
function fileSource(href: string, out: AudioNode, o: { trim: number; loop: boolean; onEnd?: () => void; onFail: () => void; free?: boolean }): Source {
  const el = new Audio(href); el.loop = o.loop; el.preload = 'auto';
  const n = ctx!.createMediaElementSource(el), g = ctx!.createGain(); g.gain.value = o.trim; n.connect(g); g.connect(out);
  let over = false, watch: any = 0;
  const fail = () => { if (over) return; over = true; clearInterval(watch); o.onFail(); };
  el.onerror = fail; void el.play().catch((e) => { if (e?.name !== 'AbortError') fail(); });
  if (o.onEnd) watch = setInterval(() => { if (!over && el.duration && el.currentTime > Math.max(el.duration * 0.5, el.duration - FADE)) { over = true; clearInterval(watch); o.onEnd!(); } }, 200);
  return { el, planned: 0, stop: () => { over = true; clearInterval(watch); el.onerror = null; el.pause(); el.removeAttribute('src'); if (o.free) URL.revokeObjectURL(href); try { n.disconnect(); g.disconnect(); } catch { /* gone */ } } };
}
const assetHref = async (id: Id) => { const a = await db.assets.get(id); return a ? URL.createObjectURL(a.blob) : null; };

function crossTo(key: string | null, open?: (out: AudioNode) => Source | null) {
  const change = request([...decks.values()].map((d) => d.fader.deck), key, ctx!.currentTime, FADE);
  for (const deck of change.decks) {
    const p = decks.get(deck.key);
    if (p) { if (change.turned.includes(deck.key)) { p.fader.deck = deck; p.fader.draw(); } }
    else { const fader = new Fader(deck, bus.music); decks.set(deck.key, { fader, src: open?.(fader.node) ?? null }); }
  }
}
type Track = { title: string; detail: string; key: string; open: (out: AudioNode) => Source };
const failed = (name: string, instead: string) => toast(`„${name}“ lässt sich nicht abspielen. ${instead}`, { tone: 'warnung' });
/** swaps the source inside a running deck, the fader stays */
function swap(key: string, make: (out: AudioNode) => Source) { const p = decks.get(key); if (!p || !ctx) return; p.src?.stop(); p.src = make(p.fader.node); }

async function trackFor(src: string, key: string, name: string | undefined, volume: number, onEnd?: () => void, skip?: () => void): Promise<Track | null> {
  const id = normalizeMusic(src); if (!id) return null;
  const mood = moodById(id);
  const own = mood ? await replacement(id, 'musik') : ((await db.entities.get(id)) as Entity<'sound'> | undefined);
  const assetId = own?.kind === 'sound' ? own.data.assetId : mood ? undefined : id;
  const synth = (out: AudioNode) => { setTimeout(() => set((s) => (s.music?.id === id ? { music: { ...s.music, detail: 'Komponiert vom Klangpult' } } : {}))); return songSource(id, out); };
  const vol = volume * (own?.data.volume ?? 1);
  if (assetId) {
    const href = await assetHref(assetId);
    if (href) { const title = name ?? own?.name ?? (await db.assets.get(assetId))?.name ?? 'Eigene Musik'; return { title: mood ? mood.name : title, detail: mood ? own!.name : 'Eigene Datei', key, open: (out) => fileSource(href, out, { trim: 0.6 * vol, loop: !onEnd, onEnd, free: true, onFail: () => { failed(title, mood ? 'Es spielt die eingebaute Fassung.' : ''); if (mood) swap(key, synth); else if (skip) skip(); else void playMusic(null); } }) }; }
    if (!mood) return null;
  }
  if (!mood) return null;
  if (mood.file && RECORDINGS) return { title: mood.name, detail: mood.piece!, key, open: (out) => fileSource(url(`musik/${mood.file}`), out, { trim: mood.trim! * vol, loop: !onEnd, onEnd, onFail: () => swap(key, synth) }) };
  return { title: mood.name, detail: 'Komponiert vom Klangpult', key, open: (out) => { const g = ctx!.createGain(); g.gain.value = vol; g.connect(out); const s = songSource(id, g); if (onEnd) { const t = setTimeout(onEnd, 180_000); return { ...s, stop: () => { clearTimeout(t); s.stop(); } }; } return s; } };
}

/** mood id, playlist, own sound, saved atmosphere, plate or asset id; null = silence */
export async function playMusic(wish: string | null, force = false): Promise<void> {
  const id = normalizeMusic(wish), mine = ++token;
  if (id && !moodById(id)) {
    const e = (await db.entities.get(id)) as Entity<any> | undefined; if (mine !== token) return;
    if (e?.kind === 'sound' && e.data.type === 'stimmung') return playAtmosphere(e.data as Atmosphere);
    if (!e && plateById(id)) return playAtmosphere(plateById(id)!);
  }
  if (!id) { queue = null; set({ music: null }); if (ctx) crossTo(null); return; }
  if (get().paused) setPaused(false);
  if (!force && get().music?.id === id && (!ctx || [...decks.values()].some((d) => d.fader.deck.to === 1))) return;
  set({ used: true, music: { id, title: moodById(id)?.name ?? 'Musik', detail: '' } });
  if (!ready()) return;
  const list = moodById(id) ? undefined : ((await db.entities.get(id)) as Entity<'playlist'> | undefined);
  if (list?.kind === 'playlist') {
    if (!list.data.tracks.length) { toast(`Die Playlist „${list.name}“ ist leer.`, { tone: 'warnung' }); set({ music: null }); crossTo(null); return; }
    if (mine === token) { queue = { list, order: nextOrder(list.data.tracks.length, !!list.data.shuffle, undefined), at: -1, key: id, n: 0 }; await advance(1); } return;
  }
  queue = null;
  const t = await trackFor(id, id, undefined, 1); if (mine !== token || !ctx) return;
  if (!t) { toast('Diese Musik gibt es nicht mehr.', { tone: 'warnung' }); set({ music: null }); crossTo(null); return; }
  crossTo(t.key, t.open); set({ music: { id, title: t.title, detail: t.detail } });
}
/** next or previous piece of the running playlist */
export async function advance(step: 1 | -1, broken = 0): Promise<void> {
  const q = queue; if (!q) return; const mine = ++token, fresh = ((await db.entities.get(q.list.id)) as Entity<'playlist'>) ?? q.list, tracks = fresh.data.tracks;
  q.list = fresh; if (!tracks.length || broken >= tracks.length) { void playMusic(null); return; }
  if (q.order.length !== tracks.length) q.order = nextOrder(tracks.length, !!fresh.data.shuffle, undefined);
  let at = q.at + step;
  if (at >= tracks.length) { if (fresh.data.loop === false) { void playMusic(null); return; } q.order = nextOrder(tracks.length, !!fresh.data.shuffle, q.order[q.at]); at = 0; }
  q.at = Math.max(0, at);
  const x = tracks[q.order[q.at]], key = `${q.key}:${++q.n}`;
  const t = await trackFor(x.src, key, x.name, (x.volume ?? 1) * (fresh.data.volume ?? 1), () => { if (queue === q) void advance(1); }, () => { if (queue === q) void advance(1, broken + 1); });
  if (mine !== token || !ctx) return; if (!t) return advance(1, broken + 1);
  crossTo(key, t.open); set({ music: { id: q.key, title: fresh.name, detail: x.name } });
}
export const inPlaylist = () => !!queue;

// ------------------------------------------------------------------ ambience
export function setLayers(list: LayerSetting[]) {
  const seen = new Set<string>(), next = list.map((l) => ({ id: normalizeLayer(l.id), volume: Math.max(0, Math.min(1, l.volume)) })).filter((l) => l.id && !seen.has(l.id) && seen.add(l.id));
  if (next.length > MAX_LAYERS) toast(`Mehr als ${MAX_LAYERS} Umgebungen gleichzeitig werden zu Brei. Nimm erst eine weg.`, { tone: 'warnung' });
  set({ layers: next.slice(0, MAX_LAYERS), ...(next.length ? { used: true } : {}) });
  if (next.length && get().paused) setPaused(false);
  if (next.length ? ready() : ctx) applyLayers();
}
export const setLayer = (id: string, volume: number) => { const l = get().layers, has = l.some((x) => x.id === id); setLayers(volume <= 0 ? l.filter((x) => x.id !== id) : has ? l.map((x) => (x.id === id ? { id, volume } : x)) : [...l, { id, volume }]); };
function applyLayers() {
  const want = get().layers, c = ctx!; 
  for (const [id, l] of layers) if (!want.some((w) => w.id === id) && l.fader.deck.to === 1) l.fader.go(0, 2);
  for (const w of want) {
    const l = layers.get(w.id), v = w.volume ** 1.4;
    if (l) { l.volume.gain.setTargetAtTime(v, c.currentTime, 0.06); if (l.fader.deck.to === 0) l.fader.go(1, 2); continue; }
    const volume = c.createGain(), drift = c.createGain(); volume.gain.value = v; volume.connect(bus.ambience); drift.connect(volume);
    const n: Layer = { volume, drift, nextDrift: 0, src: null, fader: new Fader({ key: w.id, p0: 0, at: c.currentTime, to: 1, dur: 2 }, drift) };
    layers.set(w.id, n); void openLayer(w.id, n);
  }
}
async function openLayer(id: string, l: Layer) {
  const own = HAS_AMBIENCE(id) ? await replacement(id, 'umgebung') : ((await db.entities.get(id)) as Entity<'sound'> | undefined);
  const b = own?.data.assetId ? await assetBuffer(own.data.assetId) : null;
  if (own) set((s) => ({ layerNames: { ...s.layerNames, [id]: own.name } }));
  if (!b && HAS_AMBIENCE(id)) await Promise.all(ambienceFiles(id).map(recording));
  if (l.dead || layers.get(id) !== l || !ctx) return;
  if (b) { const x = new Bench(kit); x.loop(l.fader.node, b, 0.7 * (own!.data.volume ?? 1)); l.src = { planned: Infinity, stop: () => x.stop() }; }
  else if (HAS_AMBIENCE(id)) { const gen = makeAmbience(kit, id, l.fader.node); l.src = { gen, planned: 0, stop: () => gen.stop() }; }
  else { toast('Diese Umgebung gibt es nicht mehr.', { tone: 'warnung' }); setLayer(id, 0); return; }
  l.fader.go(1, 2); tick();
}
export const layerName = (id: string) => ambienceById(id)?.name ?? get().layerNames[id] ?? 'Eigene Umgebung';

export function playAtmosphere(a: Atmosphere) { set({ musicLevel: a.musicLevel ?? 1 }); drawLevels(0.8); setLayers(a.layers ?? []); return playMusic(a.music ?? null); }

// ------------------------------------------------------------------ clock
function tick() {
  if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime;
  const plan = (p: Playing) => { if (p.src?.gen) { const from = Math.max(p.src.planned, now); if (now + AHEAD > from) { p.src.gen.schedule(from, now + AHEAD); p.src.planned = now + AHEAD; } } };
  const over = (p: Playing) => p.fader.deck.to === 0 && positionAt(p.fader.deck, now - 0.1) <= 0;
  const end = (p: Playing) => { p.dead = true; p.src?.stop(); p.fader.node.disconnect(); };
  for (const [k, p] of decks) if (over(p)) { end(p); decks.delete(k); } else plan(p);
  for (const [k, l] of layers) if (over(l)) { end(l); l.volume.disconnect(); layers.delete(k); } else { plan(l); if (now > l.nextDrift) { l.drift.gain.setTargetAtTime(rnd(0.72, 1.08), now, 2.2); l.nextDrift = now + rnd(4, 9); } }
}

// ------------------------------------------------------------------ effects
let ownSounds: Entity<'sound'>[] = [];
const last = new Map<string, number>(); let voices: number[] = [];
export const playedWithin = (id: string, ms: number) => Date.now() - (last.get(id) ?? 0) < ms;
export interface FxOptions { volume?: number; pan?: number }
export function playFx(id: string, o: FxOptions = {}) {
  if (!ready() || get().paused || ctx!.state === 'closed') return;
  const own = ownSounds.find((e) => e.data.slot === id && e.data.channel === 'effekt' && (e.campaignId === null || e.campaignId === campaignId()));
  if (own) { last.set(id, Date.now()); return playFx(own.id, o); }
  if (id in FX) { fire(id, id, o, (out, t) => playEffect(bench, id, out, t), FX[id].wet); return; }
  void (async () => {
    const e = (await db.entities.get(id)) as Entity<any> | undefined, assetId = e?.kind === 'sound' ? e.data.assetId : (await db.assets.get(id)) ? id : undefined;
    if (assetId) {
      const b = await assetBuffer(assetId); if (!b || !ctx) { failed(e?.name ?? 'Der Klang', 'Die Datei hat ein Format, das dieser Browser nicht kennt.'); return; }
      const voice = e?.data.channel === 'stimme';
      if (voice && !get().ducked) { setDuck(true); setTimeout(() => setDuck(false), b.duration * 1000 + 200); }
      fire(id, id, { ...o, volume: (o.volume ?? 1) * (e?.data.volume ?? 1) }, (out, t) => bench.sample(out, t, b, 0.85), 0, voice ? 'voice' : 'effects'); return;
    }
    const known = effectFor(id); if (known) playFx(known, o);
  })();
}
function fire(id: string, mark: string, o: FxOptions, play: (out: AudioNode, t: number) => void, hall: number, to: Channel = 'effects') {
  const c = ctx!, t = c.currentTime + 0.012; voices = voices.filter((x) => x > t); if (voices.length > 24) return; voices.push(t + 1.2);
  const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = Math.max(0, Math.min(1.5, o.volume ?? 1)); p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
  g.connect(p); p.connect(bus[to]); if (hall) { const s = c.createGain(); s.gain.value = hall; p.connect(s); s.connect(wet); }
  play(g, t); last.set(id, Date.now()); set({ hit: { id: mark, at: Date.now() }, used: get().used });
}

export function stopAll() { void playMusic(null); setLayers([]); bench?.stop(); if (get().ducked) setDuck(false); if (get().paused) { set({ paused: false }); status(); } }

export const engine: SoundEngine = {
  sfx: (id, o) => { if (id) playFx(id, o); },
  music: (id) => { set({ musicLevel: 1 }); drawLevels(0.8); void playMusic(id); },
  ambience: (ids) => { const now = get().layers; setLayers(ids.map((id) => now.find((l) => l.id === normalizeLayer(id)) ?? { id, volume: 0.65 })); },
  duck: setDuck, stopAll,
};
