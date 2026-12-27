import { useLiveQuery } from 'dexie-react-hooks';
import { type ComponentType, useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '@/core/assets';
import { emit, on } from '@/core/bus';
import { db, newId } from '@/core/db';
import { useEntity } from '@/core/hooks';
import { useStage, type StageState } from '@/core/stage';
import type { Entity, Id, MapData, WeatherKind } from '@/core/types';
import { combatForPlayers, initiativeOrder, mapForPlayers } from '@/core/visibility';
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
  onReady?: (t: Tisch | null) => void;
}

type LayerModule = { EffectLayer?: ComponentType<any>; WeatherLayer?: ComponentType<any> };
const layerFiles = import.meta.glob<LayerModule>('../effekte/layer.tsx');
/** Weather can be chosen as soon as the effects module draws it. */
export const hasWeather = Object.keys(layerFiles).length > 0;
let layerCache: LayerModule | null = null;

/** Pings reach every window of this browser; the bus lives in one page only. */
export interface PingMessage { id: string; mapId: Id; x: number; y: number; by?: string; color?: string }
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hfc-ping');
export function sendPing(p: Omit<PingMessage, 'id'>) { emit('map.ping', p); channel?.postMessage({ ...p, id: newId() }); }

export function MapView({ mapId, role, characterId, interactive = true, data, loadAsset, camera, activeTokenId, onTokenMove, events, onReady }: MapViewProps) {
  const host = useRef<HTMLDivElement>(null), table = useRef<Tisch | null>(null);
  const entity = useEntity<'map'>(data ? null : mapId);
  const raw = data ?? entity?.data;
  const map = useMemo(() => (raw && role === 'spieler' && !data ? mapForPlayers(raw) : raw), [raw, role, data]);
  const [cam, setCam] = useState<Camera | null>(null);
  const [layers, setLayers] = useState<LayerModule | null>(layerCache);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const needCam = useRef(false); needCam.current = !!layers;

  const cb = useRef({ events, onTokenMove, mapId, role }); cb.current = { events, onTokenMove, mapId, role };
  useEffect(() => {
    const call = (k: keyof TischEvents) => (...a: any[]) => (cb.current.events?.[k] as any)?.(...a);
    const t = new Tisch(host.current!, {
      role, characterId, interactive, loadAsset: loadAsset ?? assetUrl,
      events: {
        change: (label, fn, o) => { const c = cb.current; if (c.events?.change) c.events.change(label, fn, o); else if (c.role === 'dm') void change(c.mapId, label, fn, o); else if (!c.onTokenMove) void change(c.mapId, label, fn, o); },
        moved: (tok, path) => { cb.current.onTokenMove?.(tok.id, tok.x, tok.y); cb.current.events?.moved?.(tok, path); },
        ping: (x, y) => (cb.current.events?.ping ? cb.current.events.ping(x, y) : sendPing({ mapId: cb.current.mapId, x, y })),
        camera: (c) => { if (needCam.current) setCam(c); cb.current.events?.camera?.(c); },
        select: call('select'), door: call('door'), object: call('object'), light: call('light'), template: call('template'), hover: call('hover'),
      },
    });
    table.current = t; onReady?.(t);
    if (import.meta.env.DEV) (window as any).__tisch = t;
    return () => { t.destroy(); table.current = null; onReady?.(null); };
  }, [role, characterId, interactive]);
  useEffect(() => { if (map) table.current?.setData(map); }, [map, role, characterId, interactive]);

  // optional layers of the effects module
  useEffect(() => { const load = Object.values(layerFiles)[0]; if (!layers && load) void load().then((m) => { layerCache = m; setLayers(m); }).catch(() => undefined); }, []);
  useEffect(() => { if (!layers || !host.current) return; if (table.current) setCam(table.current.cam); const el = host.current, ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect(); }, [layers]);

  // camera of the stage
  const stage = useStage(), wish = camera !== undefined ? camera : !data && role === 'spieler' && stage.mode === 'karte' && stage.mapId === mapId ? stage.camera ?? null : null;
  const loaded = !!map;
  useEffect(() => { const t = table.current; if (!t || !loaded || role !== 'spieler') return; if (wish) t.look(wish.x, wish.y, t.W / wish.zoom); else if (camera !== null || !t.autoFit) t.fit(); }, [wish?.x, wish?.y, wish?.zoom, loaded, role, characterId, interactive]);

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
  useEffect(() => table.current?.setActive(active), [active, role, characterId, interactive]);

  // figures without an own picture borrow the one of their entity
  const missing = data ? '' : (map?.tokens ?? []).filter((t) => !t.image && (t.figureId || t.entityId)).map((t) => `${t.id}:${t.figureId ?? ''}:${t.entityId ?? ''}`).join(' ');
  const pictures = useLiveQuery(async () => {
    const out = new Map<Id, Id>();
    for (const part of missing.split(' ').filter(Boolean)) {
      const [id, fig, ent] = part.split(':'), e = ent ? await db.entities.get(ent) : undefined, f = fig || e?.data?.figureId ? await db.entities.get(fig || e!.data.figureId) : undefined;
      const pic = f?.data?.tokenAsset ?? e?.image ?? f?.data?.portraitAsset;
      if (pic) out.set(id, pic);
    }
    return out;
  }, [missing]);
  useEffect(() => { if (pictures) table.current?.setPictures(pictures); }, [pictures, role, characterId, interactive]);

  // pings from this page and from other windows
  useEffect(() => {
    const show = (p: { mapId: Id; x: number; y: number; by?: string; color?: string }) => { if (p.mapId === mapId) table.current?.ping({ x: p.x, y: p.y, by: p.by, color: p.color ?? '#ffc27a' }); };
    const far = (e: MessageEvent) => show(e.data);
    channel?.addEventListener('message', far);
    const off = on('map.ping', show);
    return () => { off(); channel?.removeEventListener('message', far); };
  }, [mapId]);

  const weather = map?.weather as WeatherKind | null | undefined, E = layers?.EffectLayer, W = layers?.WeatherLayer;
  return <div ref={host} className={`st-tisch ${role}`} data-werkzeug="auswahl" role="img" aria-label={role === 'dm' ? `Spieltisch: ${entity?.name ?? 'Karte'}` : 'Karte'}>
    {cam && size.w > 0 && <div className="st-wirkung" aria-hidden>
      {W && weather && weather !== 'klar' && <W kind={weather} camera={cam} width={size.w} height={size.h} />}
      {E && <E mapId={mapId} camera={cam} width={size.w} height={size.h} />}
    </div>}
  </div>;
}
export default MapView;
