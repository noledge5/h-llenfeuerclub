import { useLiveQuery } from 'dexie-react-hooks';
import { type ComponentType, useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '@/core/assets';
import { tokenPicture } from './bild';
import { emit, on } from '@/core/bus';
import { db, newId } from '@/core/db';
import { useEntity, useSetting } from '@/core/hooks';
import { hasWebgl } from '@/core/webgl';
import { useStage, type StageState } from '@/core/stage';
import type { Entity, Id, MapData, WeatherKind } from '@/core/types';
import { combatForPlayers, initiativeOrder, mapForPlayers, sceneryOf } from '@/core/visibility';
import type { Raum, RaumSettings } from '@/modules/tisch3d/raum';
import { Tisch, type Camera, type TischEvents } from './tisch';
import { change } from './verlauf';
import './spieltisch.css';

export interface MapViewProps {
  mapId: Id;
  /** 'spieler' shows exactly what mapForPlayers() lets through, plus sight and fog */
  role: 'dm' | 'spieler';
  /** players see through the eyes of this character and may move only its figure */
  characterId?: Id | null;
  interactive?: boolean;
  /** ready player data for devices without a database */
  data?: MapData;
  /** address of a picture, for devices without a database */
  loadAsset?: (id: Id) => Promise<string | undefined>;
  /** centre in cells, zoom = cells across the width. undefined = follow the stage, null = whole map */
  camera?: StageState['camera'];
  /** figure whose turn it is; found in the running combat by itself when the database is there */
  activeTokenId?: Id | null;
  /** a player moved a figure. Without it the move goes into the database. */
  onTokenMove?: (tokenId: Id, x: number, y: number) => void;
  events?: Partial<TischEvents>;
  /** the map stands in space. undefined = follow the stage. Falls back to the flat table where 3D is not possible. */
  drei?: boolean;
  onRaum?: (r: Raum | null) => void;
  onReady?: (t: Tisch | null) => void;
}

type LayerModule = { EffectLayer?: ComponentType<any>; WeatherLayer?: ComponentType<any> };
const layerFiles = import.meta.glob<LayerModule>('../effekte/layer.tsx');
/** Weather can be chosen as soon as the effects module draws it. */
export const hasWeather = Object.keys(layerFiles).length > 0;
let layerCache: LayerModule | null = null;

type Room = { Raum: typeof Raum; RAUM: RaumSettings; bareGround: (m: MapData) => Promise<string | undefined> };
const roomFiles = import.meta.glob<Room>('../tisch3d/raum.ts');
/** Is there a 3D table, and can this device draw it? */
export const canDrei = () => Object.keys(roomFiles).length > 0 && hasWebgl();
let roomCache: Room | null = null;
const WEATHER_CAM: Camera = { x: 0, y: 0, zoom: 40 };

/** Pings reach every window of this browser; the bus lives in one page only. */
export interface PingMessage { id: string; mapId: Id; x: number; y: number; by?: string; color?: string }
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hfc-ping');
export function sendPing(p: Omit<PingMessage, 'id'>) { emit('map.ping', p); channel?.postMessage({ ...p, id: newId() }); }

export function MapView({ mapId, role, characterId, interactive = true, data, loadAsset, camera, activeTokenId, onTokenMove, events, onReady, drei, onRaum }: MapViewProps) {
  const host = useRef<HTMLDivElement>(null), table = useRef<Tisch | null>(null);
  const entity = useEntity<'map'>(data ? null : mapId);
  const raw = data ?? entity?.data;
  const [layers, setLayers] = useState<LayerModule | null>(layerCache);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const needCam = useRef(false); needCam.current = !!layers;

  // the stage is the camera and the way to look for everybody without an own wish
  const stage = useStage(), staged = !data && role === 'spieler' && stage.mode === 'karte' && stage.mapId === mapId;
  const [broken, setBroken] = useState(false), wants = (drei ?? (staged && !!stage.raum)) && !broken && canDrei(), [mod, setMod] = useState(roomCache);
  useEffect(() => { if (wants && !mod) void Object.values(roomFiles)[0]().then((m) => { roomCache = m; setMod(m); }).catch(() => setBroken(true)); }, [wants, !mod]);
  const deep = wants && !!mod, scenery = useMemo(() => (deep && raw && role === 'dm' ? sceneryOf(raw) : undefined), [deep, role, raw?.editor, raw?.scenery]);
  const map = useMemo(() => (raw && role === 'spieler' && !data ? mapForPlayers(raw) : raw && scenery ? { ...raw, scenery } : raw), [raw, role, data, scenery]);
  const [cam, setCam] = useState<Camera | null>(null);
  const source = useRef(raw); source.current = raw;
  const room = useRef<Raum | null>(null), [own] = useSetting<Partial<RaumSettings>>('tisch3d:ansicht', {}), [power] = useSetting<string>('leistung', 'hoch');

  const cb = useRef({ events, onTokenMove, mapId, role }); cb.current = { events, onTokenMove, mapId, role };
  useEffect(() => {
    const call = (k: keyof TischEvents) => (...a: any[]) => (cb.current.events?.[k] as any)?.(...a);
    const plain = loadAsset ?? assetUrl, load = !deep ? plain : async (id: Id) => { const m = source.current; return (m && m.background?.assetId === id && (await mod!.bareGround(m))) || plain(id); }; let r: Raum | null = null;
    if (deep) try { r = new mod!.Raum(host.current!, { role, loadAsset: load, low: power === 'niedrig' }); r.settings = { ...mod!.RAUM, ...own }; } catch (e) { console.warn('3D ist hier nicht möglich', e); setBroken(true); return; }
    const lost = () => setBroken(true); host.current!.addEventListener('t3-verloren', lost); const el = host.current!;
    const t = new Tisch(host.current!, {
      role, characterId, interactive, loadAsset: load, space: r ?? undefined,
      events: {
        change: (label, fn, o) => { const c = cb.current; if (c.events?.change) c.events.change(label, fn, o); else if (c.role === 'dm') void change(c.mapId, label, fn, o); else if (!c.onTokenMove) void change(c.mapId, label, fn, o); },
        moved: (tok, path) => { cb.current.onTokenMove?.(tok.id, tok.x, tok.y); cb.current.events?.moved?.(tok, path); },
        ping: (x, y) => (cb.current.events?.ping ? cb.current.events.ping(x, y) : sendPing({ mapId: cb.current.mapId, x, y })),
        camera: (c) => { if (needCam.current) setCam(c); cb.current.events?.camera?.(c); },
        select: call('select'), door: call('door'), object: call('object'), light: call('light'), template: call('template'), hover: call('hover'),
      },
    });
    r?.attach(t); room.current = r; table.current = t; onReady?.(t); onRaum?.(r);
    if (import.meta.env.DEV) { (window as any).__tisch = t; (window as any).__raum = r; }
    return () => { el.removeEventListener('t3-verloren', lost); t.destroy(); r?.destroy(); room.current = null; table.current = null; onReady?.(null); onRaum?.(null); };
  }, [role, characterId, interactive, deep, power]);
  useEffect(() => { if (mod) room.current?.setSettings({ ...mod.RAUM, ...own }); }, [own, deep]);
  useEffect(() => { if (map) table.current?.setData(map); }, [map, role, characterId, interactive, deep, power]);

  // optional layers of the effects module
  useEffect(() => { const load = Object.values(layerFiles)[0]; if (!layers && load) void load().then((m) => { layerCache = m; setLayers(m); }).catch(() => undefined); }, []);
  useEffect(() => { if (!layers || !host.current) return; if (table.current) setCam(table.current.cam); const el = host.current, ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect(); }, [layers]);

  // camera of the stage
  const wish = camera !== undefined ? camera : staged ? stage.camera ?? null : null;
  const loaded = !!map;
  useEffect(() => { const t = table.current; if (!t || !loaded || role !== 'spieler') return; if (wish && room.current && wish.turn !== undefined) room.current.show({ tilt: 48, ...wish, turn: wish.turn }); else if (wish) t.look(wish.x, wish.y, t.W / wish.zoom); else if (camera !== null || !t.autoFit) t.fit(); }, [wish?.x, wish?.y, wish?.zoom, wish?.turn, wish?.tilt, wish?.eye, loaded, role, characterId, interactive, deep]);

  // whose turn it is
  const turn = useLiveQuery(async () => {
    if (data) return null;
    const rows = (await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[];
    const e = rows.filter((c) => !c.deletedAt && c.data.status === 'laeuft' && c.data.mapId === mapId).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!e) return null;
    if (role === 'dm') return initiativeOrder(e.data)[e.data.turn]?.tokenId ?? null;
    const p = combatForPlayers(e);
    return p?.order.find((c) => c.id === p.activeId)?.tokenId ?? null;
  }, [mapId, role, !data]);
  const active = activeTokenId !== undefined ? activeTokenId : turn ?? null;
  useEffect(() => table.current?.setActive(active), [active, role, characterId, interactive, deep, power]);

  // figures without an own picture borrow the one of their entity
  const missing = data ? '' : (map?.tokens ?? []).filter((t) => !t.image && (t.figureId || t.entityId)).map((t) => `${t.id}:${t.figureId ?? ''}:${t.entityId ?? ''}`).join(' ');
  const pictures = useLiveQuery(async () => {
    const out = new Map<Id, Id>();
    for (const part of missing.split(' ').filter(Boolean)) {
      const [id, figureId, entityId] = part.split(':'), pic = await tokenPicture({ image: null, figureId: figureId || null, entityId: entityId || null });
      if (pic) out.set(id, pic);
    }
    return out;
  }, [missing]);
  useEffect(() => { if (pictures) table.current?.setPictures(pictures); }, [pictures, role, characterId, interactive, deep, power]);

  // pings from this page and from other windows
  useEffect(() => {
    const show = (p: { mapId: Id; x: number; y: number; by?: string; color?: string }) => { if (p.mapId === mapId) table.current?.ping({ x: p.x, y: p.y, by: p.by, color: p.color ?? '#ffc27a' }); };
    const far = (e: MessageEvent) => show(e.data);
    channel?.addEventListener('message', far);
    const off = on('map.ping', show);
    return () => { off(); channel?.removeEventListener('message', far); };
  }, [mapId]);

  const readMap = useMemo(() => (data && mapId.startsWith('film:') ? () => source.current : undefined), [!data, mapId]);
  const weather = map?.weather as WeatherKind | null | undefined, E = layers?.EffectLayer, W = layers?.WeatherLayer, k = map ? Math.min(34, 1500 / Math.max(map.w, map.h)) : 1, flatCam = useMemo<Camera>(() => ({ x: 0, y: 0, zoom: k }), [k]);
  return <div ref={host} className={`st-tisch ${role}`} data-werkzeug="auswahl" role="img" aria-label={role === 'dm' ? `Spieltisch: ${entity?.name ?? 'Karte'}` : 'Karte'}>
    {deep && map && size.w > 0 && <>
      {E && <div className="st-quelle" aria-hidden style={{ width: map.w * k, height: map.h * k }}><E mapId={mapId} readMap={readMap} camera={flatCam} width={map.w * k} height={map.h * k} onFrame={(c: HTMLCanvasElement | null) => room.current?.effects(c)} onShake={(x: number, y: number) => room.current?.quake(x, y)} /></div>}
      {W && weather && weather !== 'klar' && <div className="st-wirkung" aria-hidden><W kind={weather} camera={WEATHER_CAM} width={size.w} height={size.h} /></div>}
    </>}
    {!deep && cam && size.w > 0 && <div className="st-wirkung" aria-hidden>
      {W && weather && weather !== 'klar' && <W kind={weather} camera={cam} width={size.w} height={size.h} />}
      {E && <E mapId={mapId} readMap={readMap} camera={cam} width={size.w} height={size.h} />}
    </div>}
  </div>;
}
export default MapView;
