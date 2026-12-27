import { type PointerEvent as RPointer, useEffect, useMemo, useRef, useState } from 'react';
import { saveAsset, useAssetUrl } from '@/core/assets';
import { createEntity, updateEntity } from '@/core/db';
import { moduleById } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, EntityImage, IconButton, LinkButton, Panel, SearchInput } from '@/ui';
import Dice from '~icons/lucide/dices';
import Fit from '~icons/lucide/maximize';
import Upload from '~icons/lucide/image-plus';
import ZoomIn from '~icons/lucide/zoom-in';
import ZoomOut from '~icons/lucide/zoom-out';
import Party from '~icons/game-icons/campfire';
import MapIcon from '~icons/game-icons/treasure-map';
import PinIcon from '~icons/game-icons/position-marker';
import { moveParty } from './actions';
import { drawWorld } from './art';
import { iconOf } from './icons';
import { ancestors, placeType, seedOf, stateInfo } from './model';

interface Pin { mapId: Id; x: number; y: number }
type View = { x: number; y: number; k: number };
const setAtlas = (campaign: Entity<'campaign'>, mapId: Id | null) => updateEntity<'campaign'>(campaign.id, { data: { atlasMapId: mapId } }, { version: false });
/** A picture becomes a map entity, so the atlas also works on the table and for journeys. */
async function atlasFrom(blob: Blob, campaign: Entity<'campaign'>, name: string) {
  const a = await saveAsset(blob, { name, tags: ['weltkarte'], license: blob instanceof File ? undefined : 'selbst erzeugt' });
  const w = 64, h = Math.max(8, Math.round((w * (a.h ?? 1000)) / (a.w ?? 1600)));
  const m = await createEntity('map', { name, campaignId: campaign.id, data: { type: 'welt', w, h, cell: Math.max(8, Math.round((a.w ?? 1600) / w)), grid: { type: 'keins', visible: false, unit: 10_000 }, background: { assetId: a.id } } });
  await setAtlas(campaign, m.id);
}

/** First visit: throw dice for a coast, take a picture, or use a map that exists. */
function ChooseAtlas({ all, campaign, cancel }: { all: Entity<any>[]; campaign: Entity<'campaign'>; cancel?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), [seed, setSeed] = useState(() => seedOf(campaign.id)), [land, setLand] = useState(0.5), [busy, setBusy] = useState(false);
  const maps = all.filter((e) => e.kind === 'map').sort((a, b) => Number(['welt', 'region'].includes(b.data.type)) - Number(['welt', 'region'].includes(a.data.type)));
  useEffect(() => { if (ref.current) drawWorld(ref.current, { w: 1024, h: 640, seed, land, rose: true }); }, [seed, land]);
  const take = async (f?: File | null) => { if (f?.type.startsWith('image/')) { setBusy(true); await atlasFrom(f, campaign, f.name.replace(/\.\w+$/, '')); cancel?.(); } };
  const use = async () => { setBusy(true); const c = document.createElement('canvas'); drawWorld(c, { w: 2048, h: 1280, seed, land, rose: true }); const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.9)); if (b) await atlasFrom(b, campaign, `Weltkarte ${campaign.name}`); cancel?.(); };
  return <div className="welt-anfang"><div className="stapel"><canvas ref={ref} className="welt-vorschau" role="img" aria-label="Vorschau der ausgelosten Weltkarte" />
    <div className="reihe"><Button icon={Dice} onClick={() => setSeed((Math.random() * 2 ** 31) | 0)}>Neue Küsten</Button><div className="segment" role="group" aria-label="Landmasse">{([['Inseln', 0.36], ['Küsten', 0.5], ['Festland', 0.66]] as const).map(([l, v]) => <button type="button" key={l} aria-pressed={land === v} onClick={() => setLand(v)}>{l}</button>)}</div><Button className="rechts" variant="haupt" disabled={busy} onClick={use}>{busy ? 'Wird gezeichnet' : 'Diese Welt nehmen'}</Button></div></div>
    <div className="stapel" style={{ '--s': '16px' } as any}><h2>Welche Karte liegt auf dem Tisch?</h2><p>Lose Dir eine Welt aus, nimm ein eigenes Bild oder eine Karte aus dem Karteneditor. Danach steckst Du Nadeln für Deine Orte.</p>
      <label className="knopf"><Upload aria-hidden />Eigenes Bild<input type="file" accept="image/*" className="sr" onChange={(e) => void take(e.target.files?.[0])} /></label>
      {maps.slice(0, 8).map((m) => <button type="button" key={m.id} className="eintrag" onClick={() => { void setAtlas(campaign, m.id); cancel?.(); }}><MapIcon aria-hidden style={{ width: 26, height: 26 }} /><div><b>{m.name}</b><small>{m.data.w} × {m.data.h} Felder</small></div></button>)}
      {cancel && <Button variant="geist" onClick={cancel}>Zurück zur Karte</Button>}</div></div>;
}

export default function WorldMap({ all, campaign, focus }: { all: Entity<any>[]; campaign: Entity<'campaign'>; focus?: Id }) {
  const map = all.find((e) => e.id === campaign.data.atlasMapId && e.kind === 'map'), [choose, setChoose] = useState(false);
  if (!map || choose) return <ChooseAtlas all={all} campaign={campaign} cancel={map ? () => setChoose(false) : undefined} />;
  return <Board key={map.id} map={map} all={all} campaign={campaign} focus={focus} change={() => setChoose(true)} />;
}
function Board({ map, all, campaign, focus, change }: { map: Entity<any>; all: Entity<any>[]; campaign: Entity<'campaign'>; focus?: Id; change: () => void }) {
  const url = useAssetUrl(map.data.background?.assetId), box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 14 }), [sel, setSel] = useState<Id | null>(focus ?? null), [placing, setPlacing] = useState<Id | null>(null), [drag, setDrag] = useState<{ id: Id; x: number; y: number } | null>(null), [q, setQ] = useState('');
  const W = map.data.w, H = map.data.h, v = useRef(view); v.current = view;
  const places = useMemo(() => all.filter((e) => e.kind === 'place'), [all]);
  const pinOf = (p?: Entity<any>): Pin | undefined => (p?.data.pin?.mapId === map.id ? p!.data.pin : undefined);
  const pinned = places.filter((p) => pinOf(p)), loose = places.filter((p) => !pinOf(p) && p.id !== map.id && p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => placeType(a.data.type).rank - placeType(b.data.type).rank || a.name.localeCompare(b.name, 'de'));
  const spot = [campaign.data.locationId, ...ancestors(places, campaign.data.locationId).map((p) => p.id).reverse()].map((id) => places.find((p) => p.id === id)).find((p) => pinOf(p));
  const chosen = places.find((p) => p.id === sel), hand = places.find((p) => p.id === placing);
  const fit = () => { const r = box.current!.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); setView({ k, x: (r.width - W * k) / 2, y: (r.height - H * k) / 2 }); };
  const clampView = (n: View): View => { const r = box.current!.getBoundingClientRect(), m = 60; return { k: n.k, x: Math.min(r.width - m, Math.max(m - W * n.k, n.x)), y: Math.min(r.height - m, Math.max(m - H * n.k, n.y)) }; };
  const zoom = (px: number, py: number, f: number) => setView((o) => { const r = box.current!.getBoundingClientRect(), k = Math.max(Math.min(r.width / W, r.height / H) * 0.7, Math.min(140, o.k * f)), x = px - r.left, y = py - r.top; return clampView({ k, x: x - ((x - o.x) / o.k) * k, y: y - ((y - o.y) / o.k) * k }); });
  useEffect(() => { fit(); const b = box.current!, wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0013)); }; b.addEventListener('wheel', wheel, { passive: false }); return () => b.removeEventListener('wheel', wheel); }, [map.id]);
  const cell = (px: number, py: number) => { const r = box.current!.getBoundingClientRect(); return { x: Math.max(0, Math.min(W, (px - r.left - v.current.x) / v.current.k)), y: Math.max(0, Math.min(H, (py - r.top - v.current.y) / v.current.k)) }; };
  const put = async (id: Id, x: number, y: number) => { await updateEntity(id, { data: { pin: { mapId: map.id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 } } }); setPlacing(null); setSel(id); };
  const fingers = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(0), grabbed = useRef<Id | null>(null);
  const down = (id: Id | null) => (e: RPointer) => { e.stopPropagation(); box.current!.setPointerCapture(e.pointerId); if (!fingers.current.size) { moved.current = 0; grabbed.current = placing ? null : id; } fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e: RPointer) => {
    const o = fingers.current.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o.x, dy = e.clientY - o.y, old = [...fingers.current.values()]; moved.current += Math.abs(dx) + Math.abs(dy); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 2) { const [a, b] = old, [p, r] = [...fingers.current.values()]; zoom((p.x + r.x) / 2, (p.y + r.y) / 2, Math.hypot(p.x - r.x, p.y - r.y) / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); }
    else if (grabbed.current) { if (moved.current > 6) setDrag({ id: grabbed.current, ...cell(e.clientX, e.clientY) }); }
    else setView((s) => clampView({ ...s, x: s.x + dx, y: s.y + dy }));
  };
  const up = (e: RPointer) => {
    const had = fingers.current.delete(e.pointerId); if (!had) return;
    const id = grabbed.current, tap = moved.current <= 6; grabbed.current = null;
    if (e.type === 'pointerup') { if (drag) void put(drag.id, drag.x, drag.y); else if (tap && placing) { const c = cell(e.clientX, e.clientY); void put(placing, c.x, c.y); } else if (tap) setSel(id); }
    setDrag(null);
  };
  const newHere = async () => { const r = box.current!.getBoundingClientRect(), c = cell(r.left + r.width / 2, r.top + r.height / 2); const e = await createEntity('place', { name: q.trim(), campaignId: campaign.id, data: { type: 'dorf', pin: { mapId: map.id, ...c } } }); setQ(''); setSel(e.id); toast(`${e.name} steckt in der Mitte der Karte. Zieh die Nadel an ihren Platz.`); };
  const st = stateInfo(chosen?.data.state), mid = () => { const r = box.current!.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] as const; };
  return <div className="welt-atlas">
    <div ref={box} className={`welt-atlas-bild${placing ? ' setzt' : ''}`} onPointerDown={down(null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="welt-atlas-flaeche" style={{ width: W * view.k, height: H * view.k, transform: `translate(${view.x}px, ${view.y}px)`, background: map.data.background?.color ?? '#cdbf9c' }}>{url && <img src={url} alt="" draggable={false} />}</div>
      {pinned.map((p) => { const at = drag?.id === p.id ? drag : pinOf(p)!, I = iconOf(p), small = placeType(p.data.type).rank >= 5; return <button type="button" key={p.id} className={`welt-nadel${small ? ' klein' : ''}${p.id === sel ? ' an' : ''}`} style={{ transform: `translate(calc(${view.x + at.x * view.k}px - 50%), ${view.y + at.y * view.k - (small ? 35 : 47)}px)` }} onPointerDown={down(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(p.id); } }}><i><I aria-hidden /></i><span>{p.name}</span></button>; })}
      {spot && (() => { const at = drag?.id === spot.id ? drag : pinOf(spot)!; return <span className="welt-gruppe" title="Hier ist die Gruppe" style={{ transform: `translate(${view.x + at.x * view.k + 12}px, ${view.y + at.y * view.k - 66}px)` }}><Party aria-label="Hier ist die Gruppe" /></span>; })()}
      {hand && <div className="welt-atlas-hinweis">Tippe auf die Karte: Wo liegt {hand.name}? <button type="button" className="knopf klein geist" onPointerDown={(e) => e.stopPropagation()} onClick={() => setPlacing(null)}>Abbrechen</button></div>}
      <div className="welt-atlas-knoepfe" onPointerDown={(e) => e.stopPropagation()}><IconButton icon={ZoomIn} label="Näher heran" onClick={() => zoom(...mid(), 1.4)} /><IconButton icon={ZoomOut} label="Weiter weg" onClick={() => zoom(...mid(), 1 / 1.4)} /><IconButton icon={Fit} label="Ganze Karte" onClick={fit} /></div>
    </div>
    <div className="welt-atlas-rand">
      {chosen && <Panel title={chosen.name} icon={iconOf(chosen)}><div className="stapel">{chosen.image && <EntityImage entity={chosen} size="100%" style={{ height: 130 }} />}
        <div className="reihe"><Chip>{placeType(chosen.data.type).one}</Chip>{st && <Chip color={st.color}>{st.name}</Chip>}</div>{chosen.summary && <p>{chosen.summary}</p>}
        <div className="reihe"><LinkButton variant="haupt" href={moduleHref('welt', chosen.id)}>Aufschlagen</LinkButton>{campaign.data.locationId === chosen.id ? <Chip color="#ff8a3c" icon={Party}>Die Gruppe ist hier</Chip> : <Button icon={Party} onClick={() => moveParty(campaign, chosen)}>Gruppe hierher</Button>}</div>
        <Button size="klein" variant="geist" onClick={() => { const pin = chosen.data.pin; void updateEntity(chosen.id, { data: { pin: null } }); toast('Nadel gezogen. Der Ort bleibt im Weltenbuch.', { action: { label: 'Rückgängig', run: () => void updateEntity(chosen.id, { data: { pin } }) } }); }}>Nadel entfernen</Button></div></Panel>}
      <Panel title="Noch ohne Nadel" icon={PinIcon}><div className="stapel"><SearchInput value={q} onChange={setQ} placeholder="Ort suchen oder neu" />
        <div style={{ maxHeight: 340, overflow: 'auto' }}>{loose.slice(0, 80).map((p) => { const I = iconOf(p); return <button type="button" key={p.id} className="welt-zeile" onClick={() => setPlacing(p.id)} aria-pressed={placing === p.id}><span className="welt-siegel klein"><I aria-hidden /></span><span><b>{p.name}</b><small>{placeType(p.data.type).one}, antippen zum Setzen</small></span></button>; })}
          {!loose.length && <p className="leise">{q.trim() ? 'Diesen Ort gibt es noch nicht.' : places.length ? 'Alle Orte stecken auf der Karte.' : 'Tippe oben einen Namen und stecke Deinen ersten Ort auf die Karte.'}</p>}</div>
        {q.trim() && !places.some((p) => p.name.toLowerCase() === q.trim().toLowerCase()) && <Button variant="haupt" onClick={newHere}>„{q.trim()}“ auf die Karte setzen</Button>}</div></Panel>
      <div className="reihe"><Button size="klein" onClick={change}>Andere Karte</Button>{moduleById('karteneditor') && <LinkButton size="klein" href={moduleHref('karteneditor', map.id)}>Karte bearbeiten</LinkButton>}</div>
    </div>
  </div>;
}
