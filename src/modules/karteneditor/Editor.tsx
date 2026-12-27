import { type PointerEvent as PE, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id, MapData, MapObject, Pt } from '@/core/types';
import { Button, ConfirmButton, EntityPicker, Field, IconButton, NumberInput, SearchInput, Segmented, Select, Slider, TextArea, TextInput, Toggle } from '@/ui';
import { snap } from '@/modules/spieltisch/raster';
import { drawDoor, drawObject, gridPath, WALL_COLOR } from '@/modules/spieltisch/zeichnen';
import { LIGHTS } from '@/modules/spieltisch/tisch';
import TableIcon from '~icons/game-icons/checkered-diamond';
import BackIcon from '~icons/lucide/arrow-left';
import BrushIcon from '~icons/lucide/brush';
import CopyIcon from '~icons/lucide/copy';
import DoorIcon from '~icons/lucide/door-open';
import EraserIcon from '~icons/lucide/eraser';
import EyeIcon from '~icons/lucide/eye';
import EyeOffIcon from '~icons/lucide/eye-off';
import FitIcon from '~icons/lucide/maximize';
import FlipIcon from '~icons/lucide/flip-horizontal-2';
import LightIcon from '~icons/lucide/lightbulb';
import LockIcon from '~icons/lucide/lock';
import OpenLockIcon from '~icons/lucide/lock-open';
import PinIcon from '~icons/lucide/map-pin';
import PanelIcon from '~icons/lucide/panel-right';
import PointerIcon from '~icons/lucide/mouse-pointer-2';
import RedoIcon from '~icons/lucide/redo-2';
import RoomIcon from '~icons/lucide/square';
import RouteIcon from '~icons/lucide/route';
import StampIcon from '~icons/lucide/armchair';
import TextIcon from '~icons/lucide/type';
import TurnIcon from '~icons/lucide/rotate-cw';
import UndoIcon from '~icons/lucide/undo-2';
import WallIcon from '~icons/lucide/brick-wall';
import HallIcon from '~icons/lucide/move';
import ZoomIn from '~icons/lucide/zoom-in';
import ZoomOut from '~icons/lucide/zoom-out';
import { backdropOf, saveDoc, thumb } from './backen';
import { dist, rectPts } from './geo';
import { compile, eid, LAYERS, readDoc, resizeDoc, T, TERRAINS, type Doc, type Label, type PathLine, type Stamp } from './model';
import { addCorridor, addRoom, brush, findHit, hitTest, patchHit, placeDoor, removeHit, takeOver, type Hit } from './ops';
import { drawLabel, fontsReady, stampOrder } from './render/compose';
import { renderGround, type Region } from './render/ground';
import { makeCanvas } from './render/ink';
import { drawStamp, GROUPS, STAMP, STAMPS, stampSprite } from './render/stamps';
import { texture } from './render/textures';

type Tool = 'auswahl' | 'gelaende' | 'raum' | 'gang' | 'wand' | 'tuer' | 'objekt' | 'weg' | 'licht' | 'text' | 'marke' | 'radierer';
const TOOLS: { id: Tool; label: string; key: string; icon: any; help: string }[] = [
  { id: 'auswahl', label: 'Auswählen', key: 'V', icon: PointerIcon, help: 'Antippen zum Auswählen, ziehen zum Verschieben. Leere Fläche ziehen bewegt die Karte.' },
  { id: 'gelaende', label: 'Gelände', key: 'B', icon: BrushIcon, help: 'Male Boden, Wasser oder Lava. Im massiven Fels gräbst Du so Höhlen, die Wände entstehen von selbst.' },
  { id: 'raum', label: 'Raum', key: 'R', icon: RoomIcon, help: 'Ziehe einen Raum auf. Überlappende Räume verbinden sich.' },
  { id: 'gang', label: 'Gang', key: 'G', icon: HallIcon, help: 'Ziehe von einem Raum zum nächsten. Der Gang knickt einmal ab und öffnet die Wände.' },
  { id: 'wand', label: 'Wand', key: 'W', icon: WallIcon, help: 'Ziehe von Ecke zu Ecke. Jede Wand hält Blicke und Schritte auf.' },
  { id: 'tuer', label: 'Tür', key: 'T', icon: DoorIcon, help: 'Tippe auf eine Wand.' },
  { id: 'objekt', label: 'Objekte', key: 'O', icon: StampIcon, help: 'Wähle ein Objekt und tippe auf die Karte. R dreht, F spiegelt, + und - ändern die Größe.' },
  { id: 'weg', label: 'Weg und Fluss', key: 'P', icon: RouteIcon, help: 'Zeichne die Linie frei mit gedrückter Taste.' },
  { id: 'licht', label: 'Licht', key: 'L', icon: LightIcon, help: 'Tippe, wo es hell sein soll. Fackeln und Feuer bringen ihr Licht schon mit.' },
  { id: 'text', label: 'Schrift', key: 'X', icon: TextIcon, help: 'Schreibe den Text und tippe auf die Karte.' },
  { id: 'marke', label: 'Marke', key: 'M', icon: PinIcon, help: 'Truhen, Fallen und Hinweise, mit Orten, Personen oder Gegenständen verknüpft.' },
  { id: 'radierer', label: 'Radierer', key: 'E', icon: EraserIcon, help: 'Entfernt, was Du antippst oder überstreichst. Gesperrte Ebenen bleiben.' },
];
const MARKS: { value: MapObject['type']; label: string }[] = [{ value: 'pin', label: 'Notiz' }, { value: 'truhe', label: 'Truhe' }, { value: 'falle', label: 'Falle' }, { value: 'portal', label: 'Portal' }, { value: 'hebel', label: 'Hebel' }, { value: 'treppe', label: 'Treppe' }, { value: 'schild', label: 'Schild' }, { value: 'gegenstand', label: 'Gegenstand' }];
const LAYER_OF: Partial<Record<Tool, keyof Doc['layers']>> = { gelaende: 'gelaende', raum: 'raeume', gang: 'raeume', weg: 'raeume', wand: 'waende', tuer: 'waende', objekt: 'objekte', licht: 'licht', text: 'schrift', marke: 'marken' };
interface Set0 { ground: number; size: number; form: 'rechteck' | 'vieleck'; floor: number; walls: boolean; hall: number; door: 'tuer' | 'fenster' | 'geheimtuer' | 'offen'; stamp: string; rot: number; scale: number; flip: boolean; grid: boolean; path: PathLine['kind']; pathW: number; light: string; text: string; textSize: number; tone: NonNullable<Label['tone']>; textDm: boolean; mark: MapObject['type'] }

export default function Editor({ map }: { map: Entity<'map'> }) {
  const [doc, setDocState] = useState<Doc>(() => { const d = readDoc(map.data.editor, map.data); return map.data.editor ? takeOver(d, map.data, compile(d)) : d; });
  const ref = useRef(doc), past = useRef<Doc[]>([]), future = useRef<Doc[]>([]), [, tick] = useState(0);
  const world = doc.theme === 'welt', [tool, setTool0] = useState<Tool>('auswahl'), [tab, setTab] = useState<'werkzeug' | 'ebenen' | 'karte'>('werkzeug'), [sel, setSel] = useState<Hit | null>(null), [sheet, setSheet] = useState(false), [state, setState] = useState<'gesichert' | 'offen' | 'malt'>('gesichert');
  const [set, patchSet0] = useState<Set0>({ ground: world ? T.land : doc.base === T.fels ? T.hoehle : T.erde, size: world ? 3 : 2, form: 'rechteck', floor: doc.theme === 'haus' ? T.dielen : T.platten, walls: true, hall: 1, door: 'tuer', stamp: world ? 'berg' : 'tisch', rot: 0, scale: 1, flip: false, grid: true, path: world ? 'fluss' : 'weg', pathW: world ? 0.16 : 1.6, light: 'fackel', text: '', textSize: world ? 1 : 0.8, tone: 'tinte', textDm: false, mark: 'pin' });
  
  const grid = map.data.grid, host = useRef<HTMLDivElement>(null), view = useRef<HTMLCanvasElement>(null), cam = useRef({ x: 0, y: 0, k: 30 }), base = useRef<{ c: HTMLCanvasElement; g: number } | null>(null), backdrop = useRef<ImageBitmap | null>(null);
  const live = useRef({ tool, set, sel, grid }); live.current = { tool, set, sel, grid };
  /** written to `live` at once, so a tap right after typing already uses the new value */
  const patchSet = (p: Partial<Set0>) => { live.current.set = { ...live.current.set, ...p }; patchSet0(live.current.set); };
  const hover = useRef<Pt | null>(null), drag = useRef<any>(null), poly = useRef<Pt[]>([]), frame = useRef(0), pointers = useRef(new Map<number, Pt>());

  // ---------------------------------------------------------------- drawing
  const draw = useCallback(() => { frame.current ||= requestAnimationFrame(() => { frame.current = 0; paint(); }); }, []);
  const ground = useCallback((region?: Region) => {
    const d = drag.current?.doc ?? ref.current, g = Math.max(8, Math.min(48, Math.floor(3000 / Math.max(d.w, d.h))));
    if (!base.current || base.current.g !== g || base.current.c.width !== d.w * g || base.current.c.height !== d.h * g) { base.current = { c: makeCanvas(d.w * g, d.h * g)[0], g }; region = undefined; }
    const x = base.current.c.getContext('2d')!;
    if (backdrop.current) { x.globalAlpha = 1; x.drawImage(backdrop.current, 0, 0, d.w * g, d.h * g); } else renderGround(x, d, g, region && { x0: Math.floor(region.x0), y0: Math.floor(region.y0), x1: Math.ceil(region.x1), y1: Math.ceil(region.y1) });
    draw();
  }, [draw]);
  const paint = () => {
    const c = view.current; if (!c || !base.current) return; const x = c.getContext('2d')!, dpr = devicePixelRatio || 1, { x: cx, y: cy, k } = cam.current, L = live.current, d: Doc = drag.current?.doc ?? ref.current, W = c.width / dpr, H = c.height / dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.translate(-cx * k, -cy * k); x.shadowColor = '#000'; x.shadowBlur = 40; x.drawImage(base.current.c, 0, 0, d.w * k, d.h * k); x.shadowBlur = 0;
    const seen = (px: number, py: number, r: number) => px + r > cx && py + r > cy && px - r < cx + W / k && py - r < cy + H / k, q = [12, 20, 32, 50, 80, 128].find((n) => n >= k * dpr * 0.85) ?? 160;
    x.save(); x.beginPath(); x.rect(0, 0, d.w * k, d.h * k); x.clip();
    if (!d.layers.objekte?.hidden) { x.save(); x.scale(k / q, k / q); for (const s of stampOrder(d)) if (seen(s.x, s.y, 5 * s.s)) drawStamp(x, s, q); x.restore(); }
    x.save(); x.scale(k, k);
    if (L.grid.visible && L.grid.type !== 'keins') { x.beginPath(); gridPath(x, { ...map.data, w: d.w, h: d.h, grid: L.grid }, Math.max(0, cx), Math.max(0, cy), Math.min(d.w, cx + W / k), Math.min(d.h, cy + H / k)); x.strokeStyle = 'rgba(30,16,8,.30)'; x.lineWidth = 1 / k; x.stroke(); }
    if (!d.layers.waende?.hidden) for (const w of d.walls) { if (w.kind === 'tuer' || w.kind === 'geheimtuer') drawDoor(x, w, true); else if (w.hide && (L.tool === 'wand' || L.tool === 'radierer')) { x.beginPath(); x.moveTo(...w.a); x.lineTo(...w.b); x.strokeStyle = WALL_COLOR[w.kind]; x.lineWidth = 2 / k; x.stroke(); } }
    if (!d.layers.licht?.hidden) for (const l of d.lights) { const on = L.sel?.id === l.id || L.tool === 'licht'; if (on) { x.beginPath(); x.arc(l.x, l.y, l.dim, 0, 7); x.fillStyle = l.color + '1c'; x.fill(); x.strokeStyle = l.color + '90'; x.lineWidth = 1.5 / k; x.stroke(); x.beginPath(); x.arc(l.x, l.y, l.bright, 0, 7); x.fillStyle = l.color + '26'; x.fill(); } x.beginPath(); x.arc(l.x, l.y, Math.max(0.13, 5 / k), 0, 7); x.fillStyle = l.on ? l.color : '#555'; x.fill(); x.strokeStyle = '#1c0f08'; x.lineWidth = 1.5 / k; x.stroke(); }
    if (!d.layers.marken?.hidden) for (const m of d.marks) drawObject(x, m, !!m.hidden);
    x.restore();
    if (!d.layers.schrift?.hidden) for (const l of d.labels) { x.globalAlpha = l.dm ? 0.6 : 1; drawLabel(x, l, k); x.globalAlpha = 1; }
    x.restore();
    // selection, previews
    x.save(); x.scale(k, k); x.lineWidth = 2 / k; x.strokeStyle = '#ff8a3c'; const s = findHit(d, L.sel);
    if (s && L.sel) {
      if (L.sel.layer === 'objekte') { const t = STAMP.get(s.t)!; x.save(); x.translate(s.x, s.y); x.rotate((s.r * Math.PI) / 180); const w = (t.w * s.s) / 2, h = (t.h * s.s) / 2; x.setLineDash([6 / k, 4 / k]); x.strokeRect(-w, -h, 2 * w, 2 * h); x.setLineDash([]); x.beginPath(); x.moveTo(0, -h); x.lineTo(0, -h - 22 / k); x.stroke(); for (const [px, py] of [[0, -h - 22 / k], [w, h]]) { x.beginPath(); x.arc(px, py, 7 / k, 0, 7); x.fillStyle = '#1b162a'; x.fill(); x.stroke(); } x.restore(); }
      else if (s.a) { x.lineWidth = 5 / k; x.beginPath(); x.moveTo(...(s.a as Pt)); x.lineTo(...(s.b as Pt)); x.stroke(); }
      else if (s.pts) { x.lineWidth = 3 / k; x.beginPath(); (s.pts as Pt[]).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); if (s.floor) x.closePath(); x.stroke(); }
      else { x.beginPath(); x.arc(s.x, s.y, s.text !== undefined && L.sel.layer === 'schrift' ? 0.2 : 0.6, 0, 7); x.stroke(); }
    }
    const g = drag.current, p = hover.current; x.fillStyle = 'rgba(255,138,60,.22)';
    if (g?.kind === 'raum') { const [a, b] = [g.a, g.b]; x.beginPath(); x.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); x.fill(); x.stroke(); }
    if (g?.kind === 'gang') { x.lineWidth = L.set.hall; x.lineCap = 'square'; x.strokeStyle = 'rgba(255,138,60,.4)'; x.beginPath(); bend(g.a, g.b).forEach((q2, i) => (i ? x.lineTo(...q2) : x.moveTo(...q2))); x.stroke(); }
    if (g?.kind === 'wand') { x.lineWidth = 4 / k; x.beginPath(); x.moveTo(...(g.a as Pt)); x.lineTo(...(g.b as Pt)); x.stroke(); }
    if (g?.kind === 'weg') { x.lineWidth = L.set.pathW; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,138,60,.45)'; x.beginPath(); (g.pts as Pt[]).forEach((q2, i) => (i ? x.lineTo(...q2) : x.moveTo(...q2))); x.stroke(); }
    if (poly.current.length) { x.beginPath(); [...poly.current, ...(p ? [corner(p)] : [])].forEach((q2, i) => (i ? x.lineTo(...q2) : x.moveTo(...q2))); x.stroke(); x.beginPath(); x.arc(...poly.current[0], 6 / k, 0, 7); x.fill(); x.stroke(); }
    if (p && !g) {
      if (L.tool === 'gelaende') { x.beginPath(); x.arc(...p, L.set.size / 2, 0, 7); x.stroke(); }
      if (L.tool === 'objekt') { x.save(); x.globalAlpha = 0.75; x.scale(1 / q, 1 / q); const at = place(p); drawStamp(x, { id: 'v', t: L.set.stamp, x: at[0], y: at[1], r: L.set.rot, s: L.set.scale, f: L.set.flip }, q); x.restore(); }
      if ((L.tool === 'raum' && !poly.current.length) || L.tool === 'wand') { x.beginPath(); x.arc(...corner(p), 5 / k, 0, 7); x.fill(); x.stroke(); }
      if (L.tool === 'gang') { const m = mid(p), h = L.set.hall / 2; x.strokeRect(m[0] - h, m[1] - h, 2 * h, 2 * h); }
    }
    x.restore();
  };
  const corner = (p: Pt): Pt => (live.current.set.grid ? [Math.round(p[0]), Math.round(p[1])] : [Math.round(p[0] * 4) / 4, Math.round(p[1] * 4) / 4]);
  const mid = (p: Pt): Pt => (live.current.set.hall % 2 ? [Math.floor(p[0]) + 0.5, Math.floor(p[1]) + 0.5] : [Math.round(p[0]), Math.round(p[1])]);
  const place = (p: Pt): Pt => (live.current.set.grid && !world ? (live.current.grid.type === 'hex' ? snap('hex', p[0], p[1]) : [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2]) : [Math.round(p[0] * 50) / 50, Math.round(p[1] * 50) / 50]);
  const bend = (a: Pt, b: Pt): Pt[] => { const m: Pt = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? [b[0], a[1]] : [a[0], b[1]]; return [a, m, b].filter((p, i, l) => !i || dist(p, l[i - 1]) > 0.01); };
  const fit = useCallback(() => { const h = host.current; if (!h) return; const d = ref.current, k = Math.min((h.clientWidth - 24) / d.w, (h.clientHeight - 24) / d.h); cam.current = { k, x: d.w / 2 - h.clientWidth / k / 2, y: d.h / 2 - h.clientHeight / k / 2 }; draw(); }, [draw]);
  const zoom = (f: number, at?: Pt) => { const h = host.current!, c = cam.current, p = at ?? [h.clientWidth / 2, h.clientHeight / 2], k = Math.max(6, Math.min(140, c.k * f)); cam.current = { k, x: c.x + p[0] / c.k - p[0] / k, y: c.y + p[1] / c.k - p[1] / k }; draw(); };

  // ---------------------------------------------------------------- changes and saving
  const timer = useRef<any>(0), slow = useRef<any>(0), unsaved = useRef(false), stale = useRef(!map.data.background?.assetId), busy = useRef<Promise<unknown>>(Promise.resolve()), name = useRef(map.name); name.current = map.name;
  const save = useCallback((picture: boolean) => { clearTimeout(timer.current); if (picture) { clearTimeout(slow.current); if (!stale.current && !unsaved.current) return busy.current; stale.current = false; setState('malt'); } unsaved.current = false; const d = ref.current; busy.current = busy.current.then(async () => { await saveDoc(map.id, d, name.current, {}, picture); if (picture) { const image = await thumb(d, name.current); await updateEntity(map.id, { image }, { version: false }); setState(stale.current ? 'offen' : 'gesichert'); } }).catch((e) => { stale.current = true; toast(`Speichern fehlgeschlagen: ${(e as Error).message}`, { tone: 'gefahr' }); }); return busy.current; }, [map.id]);
  const later = () => { unsaved.current = stale.current = true; setState('offen'); clearTimeout(timer.current); clearTimeout(slow.current); timer.current = setTimeout(() => void save(false), 700); slow.current = setTimeout(() => void save(true), 5000); };
  const show = (next: Doc, region?: Region | 'nichts') => { ref.current = next; setDocState(next); if (region === 'nichts') draw(); else ground(region); later(); };
  const commit = (next: Doc, region?: Region | 'nichts') => { past.current.push(ref.current); if (past.current.length > 60) past.current.shift(); future.current = []; show(next, region); };
  /** typing in a field is one step, not one per letter */
  const lastEdit = useRef({ key: '', at: 0 });
  const edit = (key: string, next: Doc, region?: Region | 'nichts') => { const now = Date.now(), same = lastEdit.current.key === key && now - lastEdit.current.at < 1500; lastEdit.current = { key, at: now }; if (same) show(next, region); else commit(next, region); };
  const step = (from: { current: Doc[] }, to: { current: Doc[] }) => { const d = from.current.pop(); if (!d) return; to.current.push(ref.current); poly.current = []; const sized = d.backdrop?.assetId !== ref.current.backdrop?.assetId; show(d); if (sized) void backdropOf(d).then((b) => { backdrop.current = b; ground(); }); if (!findHit(d, live.current.sel)) setSel(null); tick((n) => n + 1); };
  const undo = () => step(past, future), redo = () => step(future, past);
  const setTool = (t: Tool) => { setTool0(t); poly.current = []; if (t !== 'auswahl') setSel(null); setTab('werkzeug'); draw(); };
  const drop = (h: Hit) => { const x = findHit(ref.current, h); commit(removeHit(ref.current, h), h.layer === 'raeume' || h.layer === 'waende' ? around(x) : 'nichts'); setSel(null); };
  const around = (x: any): Region | undefined => { const p: Pt[] = x?.pts ?? (x?.a ? [x.a, x.b] : null); if (!p) return undefined; const m = 2.5 + (x.width ?? 0); return { x0: Math.min(...p.map((q) => q[0])) - m, y0: Math.min(...p.map((q) => q[1])) - m, x1: Math.max(...p.map((q) => q[0])) + m, y1: Math.max(...p.map((q) => q[1])) + m }; };

  useEffect(() => { let on = true; void Promise.all([fontsReady(), backdropOf(ref.current)]).then(([, b]) => { if (!on) return; backdrop.current = b; ground(); fit(); }); return () => { on = false; if (unsaved.current || stale.current) void save(true); }; }, []);
  useEffect(() => { const h = host.current!, c = view.current!, ro = new ResizeObserver(() => { const dpr = devicePixelRatio || 1, first = !c.width || c.width === 300; c.width = h.clientWidth * dpr; c.height = h.clientHeight * dpr; if (first) fit(); else paint(); }); ro.observe(h); const wheel = (e: WheelEvent) => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0014), [e.clientX - r.left, e.clientY - r.top]); }; c.addEventListener('wheel', wheel, { passive: false }); const hide = () => { if (document.hidden && unsaved.current) void save(false); }; document.addEventListener('visibilitychange', hide); return () => { ro.disconnect(); c.removeEventListener('wheel', wheel); document.removeEventListener('visibilitychange', hide); }; }, []);
  useEffect(() => { draw(); }, [tool, set, sel, grid.type, grid.visible]);
  // on the phone the open sheet covers the lower part, so the map moves up with it
  const was = useRef(false); useEffect(() => { const h = host.current; if (was.current === sheet || !h) return; was.current = sheet; if (innerWidth <= 900) { cam.current.y += ((sheet ? 1 : -1) * h.clientHeight * 0.27) / cam.current.k; draw(); } }, [sheet]);

  // ---------------------------------------------------------------- pointer
  const at = (e: PE | PointerEvent): Pt => { const r = view.current!.getBoundingClientRect(), c = cam.current; return [c.x + (e.clientX - r.left) / c.k, c.y + (e.clientY - r.top) / c.k]; };
  const space = useRef(false);
  const erase = (p: Pt) => { const g = drag.current, h = hitTest(g.doc, p, 0.25, false); if (!h) return; const x = findHit(g.doc, h); g.doc = removeHit(g.doc, h); g.hit = true; if (h.layer === 'waende' || h.layer === 'raeume') ground(around(x)); else draw(); };
  const down = (e: PE<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.current.size === 2) { if (drag.current?.doc) { drag.current = null; ground(); } drag.current = { kind: 'zwei' }; return; }
    const p = at(e), d = ref.current, L = live.current; hover.current = p;
    if (e.button === 1 || e.button === 2 || space.current) { drag.current = { kind: 'karte', from: [e.clientX, e.clientY], cam: { ...cam.current } }; return; }
    const layer = LAYER_OF[L.tool]; if (layer && (d.layers[layer]?.locked || d.layers[layer]?.hidden)) { toast(`Die Ebene „${LAYERS.find((l) => l.id === layer)!.label}“ ist ${d.layers[layer]?.locked ? 'gesperrt' : 'ausgeblendet'}.`, { tone: 'warnung' }); return; }
    switch (L.tool) {
      case 'auswahl': {
        const s = findHit(d, L.sel);
        if (s && L.sel?.layer === 'objekte') { const t = STAMP.get(s.t)!, a = (s.r * Math.PI) / 180, w = (t.w * s.s) / 2, h = (t.h * s.s) / 2, to = (x: number, y: number): Pt => [s.x + x * Math.cos(a) - y * Math.sin(a), s.y + x * Math.sin(a) + y * Math.cos(a)], near = (q: Pt) => dist(q, p) * cam.current.k < 16; if (near(to(0, -h - 22 / cam.current.k))) { drag.current = { kind: 'drehen', doc: d, id: L.sel }; return; } if (near(to(w, h))) { drag.current = { kind: 'groesse', doc: d, id: L.sel, d0: dist([s.x, s.y], p), s0: s.s }; return; } }
        const h = hitTest(d, p, Math.max(0.25, 8 / cam.current.k)); setSel(h); setTab('werkzeug');
        drag.current = h && findHit(d, h)?.x !== undefined ? { kind: 'schieben', doc: d, id: h, off: [findHit(d, h).x - p[0], findHit(d, h).y - p[1]] } : { kind: 'karte', from: [e.clientX, e.clientY], cam: { ...cam.current } }; break;
      }
      case 'gelaende': { if (d.backdrop) { toast('Unter einem eigenen Bild lässt sich nicht malen. Räume, Wände, Türen, Lichter und Objekte gehen.', { tone: 'warnung' }); return; } const t = d.terrain.slice(); brush(d, t, p, p, L.set.size / 2, L.set.ground); drag.current = { kind: 'malen', doc: { ...d, terrain: t }, last: p }; ground(box(p, p)); break; }
      case 'raum': if (L.set.form === 'vieleck') { const c = corner(p); if (poly.current.length > 2 && dist(c, poly.current[0]) < 0.4) closePoly(); else poly.current.push(c); draw(); } else drag.current = { kind: 'raum', a: corner(p), b: corner(p) }; break;
      case 'gang': drag.current = { kind: 'gang', a: mid(p), b: mid(p) }; break;
      case 'wand': drag.current = { kind: 'wand', a: corner(p), b: corner(p) }; break;
      case 'weg': drag.current = { kind: 'weg', pts: [p] }; break;
      case 'tuer': { const n = placeDoor(d, p, L.set.door); if (n) commit(n, { x0: p[0] - 4, y0: p[1] - 4, x1: p[0] + 4, y1: p[1] + 4 }); else toast('Hier ist keine Wand. Tippe direkt auf eine Wand.', { tone: 'warnung' }); break; }
      case 'objekt': { const q = place(p), s: Stamp = { id: eid(), t: L.set.stamp, x: q[0], y: q[1], r: L.set.rot, s: L.set.scale, f: L.set.flip || undefined }, l = STAMP.get(L.set.stamp)?.light; commit({ ...d, stamps: [...d.stamps, s], lights: l ? [...d.lights, { id: eid(), x: q[0], y: q[1], bright: 4, dim: 8, color: '#ffb066', on: true, ...l }] : d.lights }, 'nichts'); if (world) patchSet({ flip: Math.random() < 0.5 }); break; }
      case 'licht': { const l = LIGHTS.find((x) => x.id === L.set.light) ?? LIGHTS[0], id = eid(); commit({ ...d, lights: [...d.lights, { id, x: +p[0].toFixed(2), y: +p[1].toFixed(2), bright: l.bright, dim: l.dim, color: l.color, flicker: l.flicker, on: true }] }, 'nichts'); break; }
      case 'text': { if (!L.set.text.trim()) { toast('Schreibe zuerst rechts den Text.', { tone: 'warnung' }); setSheet(true); return; } commit({ ...d, labels: [...d.labels, { id: eid(), x: p[0], y: p[1], text: L.set.text.trim(), size: L.set.textSize, tone: L.set.tone, dm: L.set.textDm || undefined }] }, 'nichts'); break; }
      case 'marke': { const id = eid(), q = L.set.grid ? ([Math.floor(p[0]) + 0.5, Math.floor(p[1]) + 0.5] as Pt) : p; commit({ ...d, marks: [...d.marks, { id, x: q[0], y: q[1], type: L.set.mark, name: MARKS.find((m) => m.value === L.set.mark)!.label, hidden: L.set.mark === 'falle' || L.set.mark === 'pin' || undefined, ...(L.set.mark === 'truhe' ? { state: 'zu' } : {}) }] }, 'nichts'); setTool('auswahl'); setSel({ layer: 'marken', id }); setSheet(true); break; }
      case 'radierer': drag.current = { kind: 'radieren', doc: d }; erase(p); break;
    }
    draw();
  };
  const box = (a: Pt, b: Pt): Region => { const m = live.current.set.size / 2 + 1.6; return { x0: Math.min(a[0], b[0]) - m, y0: Math.min(a[1], b[1]) - m, x1: Math.max(a[0], b[0]) + m, y1: Math.max(a[1], b[1]) + m }; };
  const move = (e: PE<HTMLCanvasElement>) => {
    const p = at(e), g = drag.current; hover.current = p; const old = pointers.current.get(e.pointerId);
    if (g?.kind === 'zwei' && old) { const [a, b] = [...pointers.current.values()], l0 = dist(a, b), c0: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pointers.current.set(e.pointerId, [e.clientX, e.clientY]); const [a2, b2] = [...pointers.current.values()]; if (!b2) return; const c1: Pt = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2], r = view.current!.getBoundingClientRect(); cam.current.x -= (c1[0] - c0[0]) / cam.current.k; cam.current.y -= (c1[1] - c0[1]) / cam.current.k; zoom(dist(a2, b2) / (l0 || 1), [c1[0] - r.left, c1[1] - r.top]); return; }
    if (old) pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (g) switch (g.kind) {
      case 'karte': cam.current = { ...g.cam, x: g.cam.x - (e.clientX - g.from[0]) / g.cam.k, y: g.cam.y - (e.clientY - g.from[1]) / g.cam.k }; break;
      case 'malen': if (dist(p, g.last) > 0.12) { const from = g.last; brush(g.doc, g.doc.terrain, from, p, live.current.set.size / 2, live.current.set.ground); g.last = p; ground(box(from, p)); } break;
      case 'raum': case 'wand': g.b = corner(p); break;
      case 'gang': g.b = mid(p); break;
      case 'weg': if (dist(p, g.pts[g.pts.length - 1]) > 0.5) g.pts.push(p); break;
      case 'radieren': erase(p); break;
      case 'schieben': { let q: Pt = [p[0] + g.off[0], p[1] + g.off[1]]; if (g.id.layer === 'objekte' && !e.altKey) q = place(q); else if (g.id.layer === 'marken' && live.current.set.grid && !world) q = [Math.floor(q[0]) + 0.5, Math.floor(q[1]) + 0.5]; else q = [+q[0].toFixed(2), +q[1].toFixed(2)]; const o = findHit(g.doc, g.id); if (o.x !== q[0] || o.y !== q[1]) { const twin = g.id.layer === 'objekte' && STAMP.get(o.t)?.light ? g.doc.lights.find((l: any) => dist([l.x, l.y], [o.x, o.y]) < 0.3) : null; g.doc = patchHit(g.doc, g.id, { x: q[0], y: q[1] }); if (twin) g.doc = patchHit(g.doc, { layer: 'licht', id: twin.id }, { x: q[0], y: q[1] }); g.hit = true; } break; }
      case 'drehen': { const o = findHit(g.doc, g.id), a = (Math.atan2(p[1] - o.y, p[0] - o.x) * 180) / Math.PI + 90, s = e.altKey ? 1 : 15; g.doc = patchHit(g.doc, g.id, { r: (Math.round(a / s) * s + 360) % 360 }); g.hit = true; break; }
      case 'groesse': { const o = findHit(g.doc, g.id); g.doc = patchHit(g.doc, g.id, { s: Math.max(0.25, Math.min(4, Math.round(((g.s0 * dist([o.x, o.y], p)) / (g.d0 || 1)) * 20) / 20)) }); g.hit = true; break; }
    }
    draw();
  };
  const up = (e: PE<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId); const g = drag.current, d = ref.current; if (!g) return; if (g.kind === 'zwei') { if (!pointers.current.size) drag.current = null; return; } drag.current = null;
    if (e.type === 'pointercancel') { ground(); return; }
    if (g.kind === 'malen') commit(g.doc, 'nichts');
    else if (g.kind === 'raum') { const x = Math.min(g.a[0], g.b[0]), y = Math.min(g.a[1], g.b[1]), w = Math.abs(g.a[0] - g.b[0]), h = Math.abs(g.a[1] - g.b[1]); if (w > 0.4 && h > 0.4) room(rectPts(x, y, w, h)); }
    else if (g.kind === 'gang') { const way = bend(g.a, g.b), n = way.length > 1 ? addCorridor(d, way, live.current.set.hall, live.current.set.floor) : addRoom(d, rectPts(g.a[0] - live.current.set.hall / 2, g.a[1] - live.current.set.hall / 2, live.current.set.hall, live.current.set.hall), live.current.set.floor, true, 'gang'); commit(n, around({ pts: [...way, g.a], width: live.current.set.hall })); }
    else if (g.kind === 'wand' && dist(g.a, g.b) > 0.3) commit({ ...d, walls: [...d.walls, { id: eid(), a: g.a, b: g.b, kind: 'wand' }] }, around({ a: g.a, b: g.b }));
    else if (g.kind === 'weg' && g.pts.length > 2) { const pts = (g.pts as Pt[]).map((p) => p.map((n) => +n.toFixed(2)) as Pt); commit({ ...d, paths: [...d.paths, { id: eid(), kind: live.current.set.path, pts, width: live.current.set.pathW }] }, around({ pts, width: live.current.set.pathW })); }
    else if (g.doc && g.hit) commit(g.doc, 'nichts');
    draw();
  };
  const room = (pts: Pt[]) => { commit(addRoom(ref.current, pts, live.current.set.floor, live.current.set.walls), around({ pts })); };
  const closePoly = () => { const p = poly.current; poly.current = []; if (p.length > 2) room(p); draw(); };

  // ---------------------------------------------------------------- keys
  const turn = (by: number) => { const h = live.current.sel, s = findHit(ref.current, h); if (h?.layer === 'objekte' && s) edit(`r${h.id}`, patchHit(ref.current, h, { r: (s.r + by + 360) % 360 }), 'nichts'); else patchSet({ rot: (live.current.set.rot + by + 360) % 360 }); };
  const grow = (f: number) => { const h = live.current.sel, s = findHit(ref.current, h); if (h?.layer === 'objekte' && s) edit(`s${h.id}`, patchHit(ref.current, h, { s: Math.max(0.25, Math.min(4, Math.round(s.s * f * 100) / 100)) }), 'nichts'); else patchSet({ scale: Math.max(0.25, Math.min(4, Math.round(live.current.set.scale * f * 100) / 100)) }); };
  const mirror = () => { const h = live.current.sel, s = findHit(ref.current, h); if (h?.layer === 'objekte' && s) commit(patchHit(ref.current, h, { f: !s.f }), 'nichts'); else patchSet({ flip: !live.current.set.flip }); };
  const twin = () => { const h = live.current.sel, s = findHit(ref.current, h); if (!h || !s || s.x === undefined) return; const id = eid(), k = { objekte: 'stamps', licht: 'lights', schrift: 'labels', marken: 'marks' }[h.layer as 'objekte'] as 'stamps'; commit({ ...ref.current, [k]: [...ref.current[k], { ...s, id, x: s.x + 1, y: s.y + 1 }] }, 'nichts'); setSel({ ...h, id }); };
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    const t = e.target as HTMLElement; if (t.closest?.('input, textarea, select, [contenteditable], [role=dialog]')) return;
    const k = e.key.toLowerCase(), h = live.current.sel, placing = tool === 'objekt' || h?.layer === 'objekte';
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; } if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; } if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); twin(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === ' ' && !t.closest?.('button, a')) { e.preventDefault(); space.current = true; return; }
    if (k === 'escape') { poly.current = []; if (drag.current) { drag.current = null; ground(); } setSel(null); draw(); return; } if (k === 'enter' && poly.current.length > 2 && !t.closest?.('button, a')) { closePoly(); return; }
    if ((k === 'delete' || k === 'backspace') && h) { e.preventDefault(); drop(h); return; }
    if (placing && k === 'r') { turn(e.shiftKey ? -15 : 45); return; } if (placing && k === 'f') { mirror(); return; } if (k === '+' || k === '-') { if (placing) grow(k === '+' ? 1.1 : 1 / 1.1); else zoom(k === '+' ? 1.2 : 1 / 1.2); return; } if (k === '0') { fit(); return; }
    if (k.startsWith('arrow') && h && !t.closest?.('[role=tablist], .segment')) { const s = findHit(ref.current, h); if (s?.x === undefined) return; e.preventDefault(); const n = e.shiftKey ? 1 : 0.1; edit(`m${h.id}`, patchHit(ref.current, h, { x: +(s.x + (k === 'arrowright' ? n : k === 'arrowleft' ? -n : 0)).toFixed(2), y: +(s.y + (k === 'arrowdown' ? n : k === 'arrowup' ? -n : 0)).toFixed(2) }), 'nichts'); return; }
    const to = TOOLS.find((x) => x.key.toLowerCase() === k); if (to) setTool(to.id);
  };
  useEffect(() => { const a = (e: KeyboardEvent) => keys.current(e), b = (e: KeyboardEvent) => { if (e.key === ' ') space.current = false; }; addEventListener('keydown', a); addEventListener('keyup', b); return () => { removeEventListener('keydown', a); removeEventListener('keyup', b); }; }, []);

  const mapPatch = (p: Partial<MapData>) => void updateEntity<'map'>(map.id, { data: p });
  const picture = async (id: Id | null, opacity = 1) => { const n = { ...ref.current, backdrop: id ? { assetId: id, opacity } : null }; backdrop.current = await backdropOf(n); commit(n); };
  const open = async () => { await save(true); await busy.current; navigate(`m/spieltisch/${map.id}`); };
  const chosen = findHit(doc, sel), t = TOOLS.find((x) => x.id === tool)!;
  return <div className={`ke-editor${sheet ? ' offen' : ''}`}>
    <header className="ke-kopf">
      <Button variant="geist" icon={BackIcon} aria-label="Alle Karten" title="Alle Karten" onClick={() => navigate('m/karteneditor')} />
      <TextInput className="ke-name" aria-label="Name der Karte" value={map.name} onChange={(v) => { if (v.trim()) void updateEntity(map.id, { name: v.trim() }); }} />
      <span className="ke-stand" role="status">{{ gesichert: 'Gesichert', offen: 'Wird gesichert', malt: 'Bild wird gemalt' }[state]}</span>
      <IconButton icon={UndoIcon} label="Rückgängig (Strg Z)" disabled={!past.current.length} onClick={undo} /><IconButton icon={RedoIcon} label="Wiederholen (Strg Umschalt Z)" disabled={!future.current.length} onClick={redo} />
      <Button variant="haupt" icon={TableIcon} onClick={open}><span className="ke-lang">Am Spieltisch öffnen</span><span className="ke-kurz">Tisch</span></Button>
      <IconButton className="ke-blatt" icon={PanelIcon} label="Einstellungen zeigen" pressed={sheet} onClick={() => setSheet(!sheet)} />
    </header>
    <nav className="ke-werkzeuge" aria-label="Werkzeuge">{TOOLS.filter((x) => !world || !['tuer', 'gang', 'wand', 'raum'].includes(x.id)).map((x) => <button type="button" key={x.id} aria-pressed={tool === x.id} aria-label={`${x.label} (${x.key})`} title={`${x.label} (${x.key})`} onClick={() => { setTool(x.id); if (tool === x.id) setSheet(!sheet); }}><x.icon aria-hidden /><span>{x.label}</span></button>)}</nav>
    <div className="ke-flaeche" ref={host} data-werkzeug={tool}><canvas ref={view} role="img" aria-label={`Karte ${map.name}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { hover.current = null; draw(); }} onContextMenu={(e) => e.preventDefault()} onDoubleClick={() => { if (poly.current.length > 2) closePoly(); }} />
      <div className="ke-zoom"><IconButton icon={ZoomOut} label="Kleiner" onClick={() => zoom(1 / 1.25)} /><IconButton icon={ZoomIn} label="Größer" onClick={() => zoom(1.25)} /><IconButton icon={FitIcon} label="Ganze Karte (0)" onClick={fit} /></div></div>
    <aside className="ke-panel"><div className="reiter" role="tablist">{(['werkzeug', 'ebenen', 'karte'] as const).map((x) => <button type="button" role="tab" key={x} aria-selected={tab === x} onClick={() => setTab(x)}>{{ werkzeug: chosen ? 'Auswahl' : t.label, ebenen: 'Ebenen', karte: 'Karte' }[x]}</button>)}</div>
      <div className="ke-inhalt">
        {tab === 'ebenen' ? <div className="ke-ebenen">{LAYERS.map((l) => { const s = doc.layers[l.id] ?? {}, put = (p: any) => commit({ ...doc, layers: { ...doc.layers, [l.id]: { ...s, ...p } } }); return <div key={l.id} data-aus={s.hidden || undefined}><b>{l.label}</b><IconButton icon={s.locked ? LockIcon : OpenLockIcon} pressed={s.locked} label={`${l.label} ${s.locked ? 'entsperren' : 'sperren'}`} onClick={() => put({ locked: !s.locked })} /><IconButton icon={s.hidden ? EyeOffIcon : EyeIcon} pressed={s.hidden} label={`${l.label} ${s.hidden ? 'einblenden' : 'ausblenden'}`} onClick={() => put({ hidden: !s.hidden })} /></div>; })}<p className="leise">Ausgeblendetes Gelände, Objekte und Schrift fehlen auch im Bild am Spieltisch. Wände wirken weiter.</p></div>
          : tab === 'karte' ? <MapSettings map={map} doc={doc} onMap={mapPatch} onSize={(w, h) => { const n = resizeDoc(ref.current, w, h); commit(n); setTimeout(fit, 0); }} onDoc={(p) => commit({ ...ref.current, ...p })} onPicture={picture} />
            : chosen && sel ? <Selection key={sel.id} hit={sel} item={chosen} world={world} onPatch={(p, redraw) => edit(`${sel.id}${Object.keys(p)}`, patchHit(ref.current, sel, p), redraw ? around(chosen) : 'nichts')} onDelete={() => drop(sel)} onTurn={turn} onFlip={mirror} onCopy={twin} />
              : <><p className="ke-hilfe">{t.help}</p><ToolPanel tool={tool} set={set} patch={patchSet} world={world} onFill={() => commit({ ...ref.current, base: set.ground || ref.current.base, terrain: new Uint8Array(ref.current.terrain.length) })} /></>}
      </div></aside>
  </div>;
}

function Swatch({ id, size = 58 }: { id: number; size?: number }) { const url = useMemo(() => { const [c, x] = makeCanvas(size * 2, size * 2); x.drawImage(texture(id, 44), 0, 0); return c.toDataURL('image/webp', 0.8); }, [id, size]); return <img src={url} alt="" width={size} height={size} />; }
function Ground({ value, onChange, groups, none }: { value: number; onChange: (v: number) => void; groups: string[]; none?: boolean }) {
  return <div className="ke-boden">{none && <button type="button" aria-pressed={value === 0} onClick={() => onChange(0)}><span className="ke-leer"><EraserIcon aria-hidden /></span>Untergrund</button>}{TERRAINS.filter((t) => groups.includes(t.group)).map((t) => <button type="button" key={t.id} aria-pressed={value === t.id} onClick={() => onChange(t.id)}><Swatch id={t.id} />{t.label}</button>)}</div>;
}
const thumbs = new Map<string, string>();
function StampThumb({ id }: { id: string }) { const url = useMemo(() => { const hit = thumbs.get(id); if (hit) return hit; const d = STAMP.get(id)!, img = stampSprite(id, Math.min(60, 132 / Math.max(d.w, d.h)), 0)!, u = img.toDataURL('image/webp', 0.85); thumbs.set(id, u); return u; }, [id]); return <img src={url} alt="" />; }

function ToolPanel({ tool, set, patch, world, onFill }: { tool: Tool; set: Set0; patch: (p: Partial<Set0>) => void; world: boolean; onFill: () => void }) {
  const [group, setGroup] = useState<string>(world ? 'welt' : 'moebel'), [q, setQ] = useState('');
  const snapRow = <Toggle checked={set.grid} onChange={(grid) => patch({ grid })}>Am Raster ausrichten</Toggle>;
  switch (tool) {
    case 'gelaende': return <div className="stapel"><div className="feld"><span>Pinselgröße: {String(set.size).replace('.', ',')} Felder</span><Slider label="Pinselgröße" min={0.5} max={world ? 14 : 10} step={0.5} value={set.size} onChange={(size) => patch({ size })} /></div><Ground none value={set.ground} onChange={(ground) => patch({ ground })} groups={world ? ['welt'] : ['boden', 'natur', 'gefahr']} />{!!set.ground && <ConfirmButton ask="Alles übermalen?" onConfirm={onFill}>Ganze Karte damit füllen</ConfirmButton>}</div>;
    case 'raum': case 'gang': return <div className="stapel">{tool === 'raum' ? <><Segmented label="Form" value={set.form} onChange={(form) => patch({ form })} options={[{ value: 'rechteck', label: 'Rechteck' }, { value: 'vieleck', label: 'Vieleck' }]} />{set.form === 'vieleck' && <p className="leise">Setze Ecke für Ecke. Tippe auf die erste Ecke oder drücke Enter, um den Raum zu schließen.</p>}<Toggle checked={set.walls} onChange={(walls) => patch({ walls })}>Wände ziehen</Toggle></> : <Segmented label="Breite" value={String(set.hall)} onChange={(v) => patch({ hall: Number(v) })} options={['1', '2', '3'].map((v) => ({ value: v, label: v === '1' ? '1 Feld' : `${v} Felder` }))} />}{tool === 'raum' && snapRow}<div className="feld"><span>Boden</span><Ground value={set.floor} onChange={(floor) => patch({ floor })} groups={['boden', 'natur']} /></div></div>;
    case 'wand': return snapRow;
    case 'tuer': return <div className="stapel ke-auswahl">{([['tuer', 'Tür', 'Öffnen und schließen per Tippen am Spieltisch'], ['geheimtuer', 'Geheimtür', 'Für Spielende eine normale Wand, bis Du sie öffnest'], ['fenster', 'Fenster', 'Hält Schritte auf, aber keine Blicke'], ['offen', 'Durchgang', 'Nur eine Lücke in der Wand']] as const).map(([v, l, x]) => <button type="button" key={v} aria-pressed={set.door === v} onClick={() => patch({ door: v })}><b>{l}</b><small>{x}</small></button>)}</div>;
    case 'objekt': { const list = STAMPS.filter((s) => (q ? s.label.toLowerCase().includes(q.toLowerCase()) : s.group === group)); return <div className="stapel"><SearchInput value={q} onChange={setQ} placeholder="Objekt suchen" />{!q && <Segmented label="Gruppe" value={group} onChange={setGroup} options={GROUPS.map((g) => ({ value: g.id as string, label: g.label }))} />}<div className="reihe"><Button size="klein" icon={TurnIcon} onClick={() => patch({ rot: (set.rot + 45) % 360 })}>{set.rot}°</Button><Button size="klein" icon={FlipIcon} pressed={set.flip} onClick={() => patch({ flip: !set.flip })}>Spiegeln</Button></div><div className="feld"><span>Größe: {Math.round(set.scale * 100)} %</span><Slider label="Größe" min={0.3} max={3} step={0.05} value={set.scale} onChange={(scale) => patch({ scale })} /></div>{!world && snapRow}<div className="ke-stempel">{list.map((s) => <button type="button" key={s.key} aria-pressed={set.stamp === s.key} onClick={() => patch({ stamp: s.key })}><StampThumb id={s.key} /><span>{s.label}</span></button>)}{!list.length && <p className="leise">Dieses Objekt gibt es nicht. Versuche es mit „Kiste“, „Baum“ oder „Altar“.</p>}</div></div>; }
    case 'weg': return <div className="stapel"><Segmented label="Art" value={set.path} onChange={(path) => patch({ path, pathW: world ? (path === 'fluss' ? 0.16 : 0.1) : path === 'fluss' ? 3 : path === 'bach' ? 1.2 : 1.8 })} options={world ? [{ value: 'fluss', label: 'Fluss' }, { value: 'strasse', label: 'Straße' }, { value: 'weg', label: 'Pfad' }, { value: 'grenze', label: 'Grenze' }] : [{ value: 'weg', label: 'Weg' }, { value: 'strasse', label: 'Pflaster' }, { value: 'bach', label: 'Bach' }, { value: 'fluss', label: 'Fluss' }]} />{!world && <div className="feld"><span>Breite: {String(set.pathW).replace('.', ',')} Felder</span><Slider label="Breite" min={0.6} max={8} step={0.2} value={set.pathW} onChange={(pathW) => patch({ pathW })} /></div>}</div>;
    case 'licht': return <div className="ke-lichter">{LIGHTS.map((l) => <button type="button" key={l.id} aria-pressed={set.light === l.id} onClick={() => patch({ light: l.id })}><i style={{ background: `radial-gradient(circle, ${l.color}, transparent 70%)` }} /><b>{l.name}</b></button>)}</div>;
    case 'text': return <div className="stapel"><Field label="Text"><TextInput wait={0} value={set.text} onChange={(text) => patch({ text })} placeholder={world ? 'Name der Region' : 'Alte Schmiede'} /></Field><div className="feld"><span>Größe</span><Slider label="Schriftgröße" min={0.4} max={4} step={0.1} value={set.textSize} onChange={(textSize) => patch({ textSize })} /></div><Tone value={set.tone} onChange={(tone) => patch({ tone })} /><Toggle checked={set.textDm} onChange={(textDm) => patch({ textDm })}>Nur hier im Editor sichtbar</Toggle></div>;
    case 'marke': return <Field label="Art"><Select label="Art der Marke" value={set.mark} onChange={(mark) => patch({ mark })} options={MARKS} /></Field>;
    case 'radierer': return <p className="leise">Gemaltes Gelände nimmst Du mit dem Pinsel und „Untergrund“ zurück.</p>;
    default: return <p className="leise">Entf löscht, Strg D verdoppelt, Pfeiltasten verschieben, Mausrad vergrößert.</p>;
  }
}
const Tone = ({ value, onChange }: { value: NonNullable<Label['tone']>; onChange: (v: NonNullable<Label['tone']>) => void }) => <Segmented label="Farbe" value={value} onChange={onChange} options={[{ value: 'tinte', label: 'Tinte' }, { value: 'rot', label: 'Rot' }, { value: 'hell', label: 'Gewässer' }]} />;

function Selection({ hit, item: x, world, onPatch, onDelete, onTurn, onFlip, onCopy }: { hit: Hit; item: any; world: boolean; onPatch: (p: any, redraw?: boolean) => void; onDelete: () => void; onTurn: (by: number) => void; onFlip: () => void; onCopy: () => void }) {
  const copy = <Button size="klein" icon={CopyIcon} onClick={onCopy}>Verdoppeln</Button>;
  const body = () => {
    switch (hit.layer) {
      case 'objekte': return <><h2>{STAMP.get(x.t)?.label}</h2><div className="reihe"><Button size="klein" icon={TurnIcon} onClick={() => onTurn(45)}>{x.r}°</Button><Button size="klein" icon={FlipIcon} pressed={!!x.f} onClick={onFlip}>Spiegeln</Button>{copy}</div><div className="feld"><span>Drehung</span><Slider label="Drehung" min={0} max={359} value={x.r} onChange={(r) => onPatch({ r })} /></div><div className="feld"><span>Größe: {Math.round(x.s * 100)} %</span><Slider label="Größe" min={0.25} max={4} step={0.05} value={x.s} onChange={(s) => onPatch({ s })} /></div></>;
      case 'licht': return <><h2>Licht</h2><Toggle checked={x.on} onChange={(on) => onPatch({ on })}>Brennt</Toggle><div className="feld"><span>Hell: {String(x.bright * 1.5).replace('.', ',')} m</span><Slider label="Helles Licht" min={0} max={20} value={x.bright} onChange={(bright) => onPatch({ bright, dim: Math.max(bright, x.dim) })} /></div><div className="feld"><span>Dämmrig: {String(x.dim * 1.5).replace('.', ',')} m</span><Slider label="Dämmriges Licht" min={0} max={40} value={x.dim} onChange={(dim) => onPatch({ dim, bright: Math.min(dim, x.bright) })} /></div><Field label="Farbe"><input type="color" className="eingabe" value={x.color} onChange={(e) => onPatch({ color: e.target.value })} /></Field><Field label="Flackern"><Select label="Flackern" value={x.flicker ?? 'keins'} onChange={(flicker) => onPatch({ flicker })} options={[{ value: 'keins', label: 'Ruhig' }, { value: 'fackel', label: 'Wie eine Flamme' }, { value: 'magie', label: 'Magisch pulsierend' }]} /></Field>{copy}</>;
      case 'schrift': return <><h2>Schrift</h2><Field label="Text"><TextInput value={x.text} onChange={(text) => { if (text.trim()) onPatch({ text }); }} /></Field><div className="feld"><span>Größe</span><Slider label="Schriftgröße" min={0.4} max={4} step={0.05} value={x.size} onChange={(size) => onPatch({ size })} /></div><div className="feld"><span>Neigung</span><Slider label="Neigung" min={-90} max={90} value={x.r ?? 0} onChange={(r) => onPatch({ r })} /></div><Tone value={x.tone ?? 'tinte'} onChange={(tone) => onPatch({ tone })} /><Toggle checked={x.dm} onChange={(dm) => onPatch({ dm })}>Nur hier im Editor sichtbar</Toggle></>;
      case 'marken': return <><h2>Marke</h2><Field label="Name"><TextInput value={x.name} onChange={(name) => onPatch({ name })} /></Field><Field label="Art"><Select label="Art der Marke" value={x.type} onChange={(type) => onPatch({ type })} options={MARKS} /></Field><Toggle checked={x.hidden} onChange={(hidden) => onPatch({ hidden })}>Vor Spielenden verstecken</Toggle><Field label="Notiz für Dich"><TextArea rows={3} value={x.text} onChange={(text) => onPatch({ text })} /></Field><div className="feld"><span>Verknüpft mit</span><EntityPicker kind={['place', 'npc', 'item', 'scene', 'quest', 'encounter', 'handout', 'trap']} allowCreate={false} placeholder="Ort, Person, Gegenstand suchen" value={x.entityId} onChange={(id) => onPatch({ entityId: id })} /></div><div className="feld"><span>Führt auf Karte</span><EntityPicker kind="map" allowCreate={false} placeholder="Karte suchen" value={x.targetMapId} onChange={(id) => onPatch({ targetMapId: id })} /></div></>;
      case 'waende': return <><h2>{{ wand: 'Wand', tuer: 'Tür', fenster: 'Fenster', geheimtuer: 'Geheimtür', gelaende: 'Niedrige Mauer' }[x.kind as 'wand']}</h2><Field label="Art"><Select label="Art der Wand" value={x.kind} onChange={(kind) => onPatch({ kind, open: kind === 'tuer' || kind === 'geheimtuer' ? !!x.open : undefined }, true)} options={[{ value: 'wand', label: 'Wand' }, { value: 'tuer', label: 'Tür' }, { value: 'geheimtuer', label: 'Geheimtür' }, { value: 'fenster', label: 'Fenster' }]} /></Field>{(x.kind === 'tuer' || x.kind === 'geheimtuer') && <><Toggle checked={x.open} onChange={(open) => onPatch({ open })}>Offen</Toggle><Toggle checked={x.locked} onChange={(locked) => onPatch({ locked })}>Verschlossen</Toggle></>}</>;
      default: return x.floor ? <><h2>{x.name || (x.purpose === 'gang' ? 'Gang' : 'Raum')}</h2><Field label="Name"><TextInput value={x.name} onChange={(name) => onPatch({ name })} /></Field><div className="feld"><span>Boden</span><Ground value={x.floor} onChange={(floor) => onPatch({ floor }, true)} groups={['boden', 'natur']} /></div></> : <><h2>{{ weg: world ? 'Pfad' : 'Weg', strasse: 'Straße', bach: 'Bach', fluss: 'Fluss', grenze: 'Grenze' }[x.kind as 'weg']}</h2>{!world && <div className="feld"><span>Breite</span><Slider label="Breite" min={0.6} max={8} step={0.2} value={x.width} onChange={(width) => onPatch({ width }, true)} /></div>}</>;
    }
  };
  return <div className="stapel">{body()}<Button variant="gefahr" icon={EraserIcon} onClick={onDelete}>Entfernen</Button></div>;
}

function MapSettings({ map, doc, onMap, onSize, onDoc, onPicture }: { map: Entity<'map'>; doc: Doc; onMap: (p: Partial<MapData>) => void; onSize: (w: number, h: number) => void; onDoc: (p: Partial<Doc>) => void; onPicture: (id: Id | null) => Promise<void> }) {
  const g = map.data.grid, km = g.unit >= 1000, input = useRef<HTMLInputElement>(null);
  return <div className="stapel">
    <div className="feld"><span>Raster</span><Segmented label="Raster" value={g.type} onChange={(type) => onMap({ grid: { ...g, type, visible: type !== 'keins' } })} options={[{ value: 'quadrat', label: 'Quadrate' }, { value: 'hex', label: 'Hexfelder' }, { value: 'keins', label: 'Keins' }]} /></div>
    {g.type !== 'keins' && <Toggle checked={g.visible} onChange={(visible) => onMap({ grid: { ...g, visible } })}>Linien zeigen</Toggle>}
    <div className="reihe"><Field label="Breite (Felder)"><NumberInput plain label="Breite in Feldern" min={5} max={150} value={doc.w} onChange={(w) => onSize(Math.round(w), doc.h)} /></Field><Field label="Höhe (Felder)"><NumberInput plain label="Höhe in Feldern" min={5} max={150} value={doc.h} onChange={(h) => onSize(doc.w, Math.round(h))} /></Field></div>
    <Field label={km ? 'Ein Feld in Kilometern' : 'Ein Feld in Metern'}><NumberInput plain label="Maßstab" min={0.1} max={1000} step={0.5} value={km ? g.unit / 1000 : g.unit} onChange={(v) => onMap({ grid: { ...g, unit: km ? v * 1000 : v } })} /></Field>
    <div className="feld"><span>Helligkeit am Spieltisch: {Math.round(map.data.ambient * 100)} %</span><Slider label="Helligkeit" min={0} max={1} step={0.05} value={map.data.ambient} onChange={(ambient) => onMap({ ambient })} /></div>
    <Toggle checked={map.data.vision} onChange={(vision) => onMap({ vision, fog: { ...map.data.fog, enabled: vision || map.data.fog.enabled } })}>Spielende sehen nur, was ihre Figur sieht</Toggle>
    {doc.theme !== 'welt' && <Segmented label="Mauern" value={doc.wallStyle} onChange={(wallStyle) => onDoc({ wallStyle })} options={[{ value: 'stein', label: 'Steinmauern' }, { value: 'holz', label: 'Holzwände' }]} />}
    <div className="feld"><span>Eigenes Bild</span><div className="reihe"><Button size="klein" onClick={() => input.current?.click()}>{doc.backdrop ? 'Anderes Bild' : 'Bild unterlegen'}</Button>{doc.backdrop && <Button size="klein" onClick={() => void onPicture(null)}>Bild entfernen</Button>}</div><small>Das Bild ersetzt den gemalten Untergrund. Zeichne darüber Wände, Türen und Lichter.</small><input ref={input} type="file" accept="image/*" className="sr" tabIndex={-1} aria-label="Bild unterlegen" onChange={async (e) => { const f = e.target.files?.[0]; if (f?.type.startsWith('image/')) { const { saveAsset } = await import('@/core/assets'); await onPicture((await saveAsset(f)).id); } }} /></div>
    <ConfirmButton onConfirm={async () => { await deleteEntity(map.id); navigate('m/karteneditor'); toast(`„${map.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(map.id) } }); }}>Karte löschen</ConfirmButton>
  </div>;
}
