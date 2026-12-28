import { type PointerEvent as RP, useEffect, useMemo, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { newId, updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import type { Entity } from '@/core/types';
import { Button, EntityPicker, Field, IconButton, LinkButton, NumberInput, Panel, Select, TextArea, TextInput, Toggle } from '@/ui';
import Up from '~icons/lucide/arrow-up';
import Trash from '~icons/lucide/trash';
import Plus from '~icons/lucide/plus';
import In from '~icons/lucide/zoom-in';
import Out from '~icons/lucide/zoom-out';
import RouteIcon from '~icons/game-icons/path-distance';
import MapIcon from '~icons/game-icons/treasure-map';
import { type Journey, patch, type Travel } from './state';
import { hexAt, hexCorners, hexId, hexList, parseHex } from './hex';
import { type Stop, type TerrainId, TERRAINS } from './travel';

const GROUND = TERRAINS.map((t) => ({ value: t.id, label: t.name }));
export const stopFrom = (e: Entity<any>, mapId: string | null | undefined, terrain: TerrainId): Stop => ({ id: newId(), name: e.name, placeId: e.id, terrain, ...(e.data.pin?.mapId && e.data.pin.mapId === mapId ? { x: e.data.pin.x, y: e.data.pin.y } : {}) });

export function Halte({ j, t }: { j: Journey; t: Travel }) {
  const { stops } = j.data, last = stops[stops.length - 1];
  const save = (f: (s: Stop[]) => Stop[]) => void patch(j, (d) => ({ stops: f(d.stops) })), edit = (i: number, p: Partial<Stop>) => { const id = stops[i].id; save((a) => a.map((s) => (s.id === id ? { ...s, ...p } : s))); };
  const [n, setN] = useState(0);
  const add = (e?: Entity<any>) => { const mapId = j.data.mapId ?? e?.data.pin?.mapId ?? null, terrain = last?.terrain ?? 'strasse'; void patch(j, (d) => ({ mapId, stops: [...d.stops, e ? stopFrom(e, mapId, terrain) : { id: newId(), name: `Wegpunkt ${d.stops.length}`, terrain }] })); setN(n + 1); };
  return <Panel title="Route" icon={RouteIcon}><ol className="rei-halte">{stops.map((s, i) => { const leg = t.legs[i - 1]; return <li key={s.id}>
    {leg && <div className="rei-strecke"><NumberInput label={`Kilometer bis ${s.name}`} min={0} step={1} value={leg.km} onChange={(v) => { if (v !== leg.km) edit(i, { km: v }); }} /><span>km</span><Select label={`Gelände bis ${s.name}`} value={s.terrain} options={GROUND} onChange={(terrain) => edit(i, { terrain })} />{s.km != null && t.scale !== null && s.x !== undefined && stops[i - 1].x !== undefined && <Button size="klein" variant="geist" onClick={() => edit(i, { km: null })}>Von der Karte messen</Button>}</div>}
    <div className="rei-halt"><TextInput aria-label={i ? `Halt ${i}` : 'Start'} value={s.name} onChange={(name) => edit(i, { name })} /><IconButton size="klein" icon={Up} label={`${s.name} früher`} disabled={!i} onClick={() => save((a) => { const c = [...a]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })} /><IconButton size="klein" icon={Trash} label={`${s.name} entfernen`} onClick={() => save((a) => a.filter((x) => x.id !== s.id))} /></div></li>; })}</ol>
    <div className="rei-neu"><EntityPicker key={n} kind="place" exclude={last?.placeId ? [last.placeId] : undefined} placeholder={stops.length ? 'Nächster Halt: Ort suchen' : 'Start: Ort suchen'} onChange={(_id, e) => { if (e) add(e); }} /><Button icon={Plus} onClick={() => add()}>Freier Wegpunkt</Button></div></Panel>;
}

/** Map with pins, route and hexes. */
export function Karte({ j, t }: { j: Journey; t: Travel }) {
  const maps = useEntities('map', { scope: 'kampagne' }) ?? [], places = useEntities('place', { scope: 'kampagne' }) ?? [], url = useAssetUrl(t.map?.data.background?.assetId);
  const svg = useRef<SVGSVGElement>(null), W = t.map?.data.w ?? 1, H = t.map?.data.h ?? 1;
  const [box, setBox] = useState({ x: 0, y: 0, w: W }), [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null), [mode, setMode] = useState<'route' | 'hex'>('route'), [sel, setSel] = useState<string | null>(null);
  const hold = useRef<{ x: number; y: number; id?: string; moved: boolean; bx: number; by: number } | null>(null);
  useEffect(() => setBox({ x: 0, y: 0, w: W }), [W, H, t.map?.id]);
  // about 30 hexes across the map until somebody chooses a size
  const hexKm: number = j.data.hex?.km ?? Math.max(1, Math.ceil((W * (t.scale ?? 1)) / 150) * 5), hexSize = hexKm / (t.scale ?? 1), cells = (j.data.hex?.cells ?? {}) as Record<string, { explored?: boolean; terrain?: TerrainId; note?: string }>;
  const hexes = useMemo(() => (mode === 'hex' && t.scale ? hexList(W, H, hexSize) : []), [mode, W, H, hexSize, t.scale]);
  const pts = j.data.stops.filter((s) => s.x !== undefined).map((s) => (drag?.id === s.id ? { ...s, x: drag.x, y: drag.y } : s)) as (Stop & { x: number; y: number })[];
  const leg = t.legs.find((l) => j.data.progress <= l.start + l.km), k = leg && leg.km ? (j.data.progress - leg.start) / leg.km : 0;
  const here = leg && leg.from.x !== undefined && leg.to.x !== undefined ? { x: leg.from.x + (leg.to.x - leg.from.x) * k, y: leg.from.y! + (leg.to.y! - leg.from.y!) * k } : pts[0];
  // hexes the party has walked through count as explored
  const walked = useMemo(() => { const out = new Set<string>(); if (mode !== 'hex') return out; for (const l of t.legs) if (l.from.x !== undefined && l.to.x !== undefined && l.km) for (let i = 0; i <= 60; i++) { const f = i / 60; if (l.start + l.km * f > j.data.progress) break; out.add(hexId(hexAt(l.from.x + (l.to.x - l.from.x) * f, l.from.y! + (l.to.y! - l.from.y!) * f, hexSize))); } return out; }, [mode, t.legs, j.data.progress, hexSize]);
  const at = (e: { clientX: number; clientY: number }) => { const m = svg.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }; };
  const zoom = (f: number) => setBox((b) => { const w = Math.min(W, Math.max(W / 14, b.w * f)), h = w * H / W; return { w, x: Math.max(0, Math.min(W - w, b.x + (b.w - w) / 2)), y: Math.max(0, Math.min(H - h, b.y + (b.w * H / W - h) / 2)) }; });
  if (!t.map) return <Panel title="Karte" icon={MapIcon}><div className="stapel"><p>Ohne Karte trägst du die Kilometer von Hand ein. Mit Karte misst die App selbst.</p>{maps.length > 0 && <Select label="Karte" value="" empty="Karte wählen" options={maps.map((m) => ({ value: m.id, label: m.name }))} onChange={(mapId) => void patch(j, { mapId, stops: j.data.stops.map((s) => { const pin = places.find((p) => p.id === s.placeId)?.data.pin; return pin?.mapId === mapId ? { ...s, x: pin.x, y: pin.y } : { ...s, x: undefined, y: undefined }; }) })} />}<LinkButton href="#/m/welt?ansicht=karte" icon={MapIcon}>Weltkarte anlegen</LinkButton></div></Panel>;
  const r = box.w / 52;
  const down = (id?: string) => (e: RP) => { e.stopPropagation(); svg.current!.setPointerCapture(e.pointerId); hold.current = { x: e.clientX, y: e.clientY, id, moved: false, bx: box.x, by: box.y }; };
  const move = (e: RP) => { const o = hold.current; if (!o) return; if (Math.hypot(e.clientX - o.x, e.clientY - o.y) > 6) o.moved = true; if (!o.moved) return; if (o.id) setDrag({ id: o.id, ...at(e) }); else { const s = box.w / svg.current!.getBoundingClientRect().width; setBox((b) => ({ ...b, x: Math.max(0, Math.min(W - b.w, o.bx - (e.clientX - o.x) * s)), y: Math.max(0, Math.min(H - b.w * H / W, o.by - (e.clientY - o.y) * s)) })); } };
  const up = (e: RP) => { const o = hold.current, p = at(e); hold.current = null; setDrag(null); if (!o) return;
    if (mode === 'hex') { if (!o.moved) setSel(hexId(hexAt(p.x, p.y, hexSize))); return; }
    if (o.id && o.moved) void patch(j, { stops: j.data.stops.map((s) => (s.id === o.id ? { ...s, ...p, km: null } : s)) });
    else if (!o.moved && !o.id) void patch(j, { stops: [...j.data.stops, { id: newId(), name: `Wegpunkt ${j.data.stops.length}`, terrain: j.data.stops[j.data.stops.length - 1]?.terrain ?? 'ebene', ...p }] }); };
  const putHex = (id: string, p: object) => void patch(j, (d) => ({ hex: { ...d.hex, cells: { ...d.hex?.cells, [id]: { ...d.hex?.cells?.[id], ...p } } } }));
  const now = sel ? cells[sel] ?? {} : {};
  return <Panel title={t.map.name} icon={MapIcon} flush className="rei-karte" actions={<><IconButton size="klein" icon={Out} label="Verkleinern" onClick={() => zoom(1.4)} /><IconButton size="klein" icon={In} label="Vergrößern" onClick={() => zoom(.7)} /></>}>
    <svg ref={svg} className="rei-flaeche" viewBox={`${box.x} ${box.y} ${box.w} ${box.w * H / W}`} onPointerDown={down()} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { hold.current = null; setDrag(null); }}>
      <rect width={W} height={H} fill={t.map.data.background?.color ?? '#7f8f63'} />{url && <image href={url} width={W} height={H} preserveAspectRatio="none" />}
      {hexes.map((h) => { const id = hexId(h), c = cells[id], known = c?.explored ?? walked.has(id); return <polygon key={id} points={hexCorners(h, hexSize)} fill={known ? (c?.terrain ? TERRAINS.find((x) => x.id === c.terrain)!.color : '#fff') : '#0b0813'} fillOpacity={known ? (c?.terrain ? .45 : .04) : .55} stroke={id === sel ? '#ffc27a' : '#f3dca0'} strokeOpacity={id === sel ? 1 : .35} strokeWidth={id === sel ? r / 4 : r / 14} />; })}
      {hexes.filter((h) => cells[hexId(h)]?.note).map((h) => { const [x, y] = parseHex(h, hexSize); return <circle key={hexId(h)} cx={x} cy={y} r={r * .4} fill="#ffc27a" stroke="#2a1306" strokeWidth={r / 10} />; })}
      {pts.length > 1 && <><polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#2a1306" strokeOpacity=".7" strokeWidth={r * .55} strokeLinejoin="round" /><polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#ffc27a" strokeWidth={r * .26} strokeDasharray={`${r * .7} ${r * .45}`} strokeLinejoin="round" /></>}
      {mode === 'route' && places.filter((p) => p.data.pin?.mapId === t.map!.id).map((p) => <g key={p.id} className="rei-pin" transform={`translate(${p.data.pin.x} ${p.data.pin.y})`} onPointerDown={(e) => e.stopPropagation()} onClick={() => void patch(j, { stops: [...j.data.stops, stopFrom(p, t.map!.id, j.data.stops[j.data.stops.length - 1]?.terrain ?? 'strasse')] })}><title>{`${p.name}: als Halt anhängen`}</title><circle r={r * .55} fill="#1c6a53" stroke="#fff6e0" strokeWidth={r * .14} /><text className="rei-pinname" y={r * 1.5} style={{ fontSize: r * .95, strokeWidth: r * .24 }}>{p.name}</text></g>)}
      {pts.filter((s) => !s.placeId).map((s) => <g key={s.id} className="rei-punkt" transform={`translate(${s.x} ${s.y})`} onPointerDown={down(s.id)}><circle r={r * .5} fill="#ff8a3c" stroke="#2a1306" strokeWidth={r * .12} /><text className="rei-pinname" y={r * 1.5} style={{ fontSize: r * .85, strokeWidth: r * .24 }}>{s.name}</text></g>)}
      {here && <g transform={`translate(${here.x} ${here.y}) scale(${r / 14})`} pointerEvents="none"><path d="M0 0V-34" stroke="#2a1306" strokeWidth="5" /><path d="M0-34H24L18-26 24-18H0Z" fill="#c2342f" stroke="#ffd98a" strokeWidth="2" /></g>}
    </svg>
    <div className="rei-karte-fuss"><Toggle checked={mode === 'hex'} onChange={(v) => { setMode(v ? 'hex' : 'route'); setSel(null); }}>Hexfelder erkunden</Toggle><label>km je Feld<NumberInput label="Kilometer je Kartenfeld" min={.05} step={1} value={t.scale ?? 10} onChange={(v) => void updateEntity(t.map!.id, { data: { kmPerCell: v } }, { version: false })} /></label>{mode === 'hex' && <label>Hexfeld in km<NumberInput label="Größe eines Hexfelds in km" min={1} max={200} value={hexKm} onChange={(v) => void patch(j, { hex: { ...j.data.hex, km: v } })} /></label>}<Button size="klein" variant="geist" onClick={() => void patch(j, { mapId: null })}>Andere Karte</Button></div>
    {mode === 'route' ? <p className="rei-tipp">Tippe auf eine Nadel, um dort Halt zu machen, oder ins Land für einen freien Wegpunkt.</p> : !t.scale ? <p className="rei-tipp">Trage zuerst ein, wie viele Kilometer ein Kartenfeld misst.</p> : !hexes.length ? <p className="rei-tipp">So kleine Hexfelder wären zu viele. Nimm größere.</p> : !sel ? <p className="rei-tipp">Tippe auf ein Hexfeld. Wo die Gruppe entlangzieht, wird es von selbst hell.</p>
      : <div className="rei-hex"><Toggle checked={now.explored ?? walked.has(sel)} onChange={(explored) => putHex(sel, { explored })}>Erkundet</Toggle><Field label="Gelände"><Select label="Gelände im Hexfeld" value={now.terrain ?? ''} empty="wie auf der Karte" options={GROUND} onChange={(v) => putHex(sel, { terrain: v || undefined })} /></Field><Field label="Was gibt es hier?"><TextArea key={sel} rows={2} value={now.note} placeholder="Ruine, Quelle, Räuberlager" onChange={(note) => putHex(sel, { note })} /></Field></div>}
  </Panel>;
}
