import { useLiveQuery } from 'dexie-react-hooks';
import { type PointerEvent as RPointer, useEffect, useMemo, useRef, useState } from 'react';
import { saveAsset, useAssetUrl } from '@/core/assets';
import { campaignCalendar, DAY, DEFAULT_CALENDAR, formatDate } from '@/core/clock';
import { createEntity, newId, updateEntity } from '@/core/db';
import { useSetting } from '@/core/hooks';
import { useStage } from '@/core/stage';
import { moduleById } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id, Pt } from '@/core/types';
import { armsOf } from '@/modules/fraktionen/arms';
import { Button, Chip, EntityImage, Field, IconButton, LinkButton, Panel, SearchInput, Select, Toggle } from '@/ui';
import Borders from '~icons/lucide/spline';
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
import { ancestors, placeType, seedOf, stateInfo, STATES } from './model';
import { byTime, currentStand, fill, grow, isPublic, type Kraft, ownerAt, pack, paint, an4, placeAt, rasterFor, realmInfo, type Seed, shares, type Stand, takeOver, unpack, whatIf, type Zug } from './wandel/grenzen';
import { Grenzen } from './wandel/Grenzen';
import { Anfang, IdeePanel, loadLand, MalPanel, NeuerStandDialog, type Pinsel, ReichePanel, StandPanel, useLand, Zeitband } from './wandel/Pult';
import { addStand, change, machtOf, putRealm, rulerOf, seatsOf, setStand, setStateAt, shownStand, showStand, step, takeDown, toRaster } from './wandel/taten';
import { RUINS } from './wandel/Weltschau';
import './wandel/wandel.css';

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

export default function WorldMap({ all, campaign, focus, stand }: { all: Entity<any>[]; campaign: Entity<'campaign'>; focus?: Id; stand?: Id }) {
  const map = all.find((e) => e.id === campaign.data.atlasMapId && e.kind === 'map'), [choose, setChoose] = useState(false);
  if (!map || choose) return <ChooseAtlas all={all} campaign={campaign} cancel={map ? () => setChoose(false) : undefined} />;
  return <Board key={map.id} map={map} all={all} campaign={campaign} focus={focus} stand={stand} change={() => setChoose(true)} />;
}
const NOBODY = '0';
function Board({ map, all, campaign, focus, stand, change: changeMap }: { map: Entity<any>; all: Entity<any>[]; campaign: Entity<'campaign'>; focus?: Id; stand?: Id; change: () => void }) {
  const url = useAssetUrl(map.data.background?.assetId), box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 14 }), [sel, setSel] = useState<Id | null>(focus ?? null), [placing, setPlacing] = useState<Id | null>(null), [drag, setDrag] = useState<{ id: Id; x: number; y: number } | null>(null), [q, setQ] = useState('');
  const W = map.data.w, H = map.data.h, v = useRef(view); v.current = view;
  const places = useMemo(() => all.filter((e) => e.kind === 'place'), [all]), factions = useMemo(() => all.filter((e) => e.kind === 'faction'), [all]);

  // ---- which moment is on the table
  const m = machtOf(map), now = campaign.data.time ?? 0, cal = useLiveQuery(() => campaignCalendar(campaign), [campaign.data.calendarId]) ?? DEFAULT_CALENDAR, stage = useStage(), shown = shownStand(stage, map.id);
  const [pick, setPick] = useState<Id | null>(stand ?? null), [lines, setLines] = useSetting('welt:grenzen', true), [coast, setCoast] = useSetting('welt:kueste', true), [log] = useSetting('welt:stand-ereignis', true), [asking, setAsking] = useState(false), [run, setRun] = useState(false);
  useEffect(() => { if (stand) setPick(stand); }, [stand]);
  const cur = currentStand(m, now), s = m?.staende.find((x) => x.id === pick) ?? cur ?? byTime(m?.staende ?? [])[0], heute = !s || s.id === cur?.id, T = heute ? now : s!.at;
  const cells = useMemo(() => (m && s ? unpack(s.cells, m) : null), [s?.cells, m?.gw, m?.gh]), land = useLand(m ? map.data.background?.assetId : null, m), mask = coast ? land : null, share = useMemo(() => (cells ? shares(cells, land) : new Map<number, number>()), [cells, land]);
  const show = (x: Stand) => { setPick(x.id === cur?.id ? null : x.id); setPinsel(null); setIdea(null); if (shown && isPublic(x, now)) void showStand(map.id, x.id); };
  // the years go by: every moment stays long enough to be read
  useEffect(() => {
    if (!run || !m) return; const l = byTime(m.staende).filter((x) => !x.geplant && x.at <= now); let i = 0; show(l[0]);
    const t = setInterval(() => { i++; if (i >= l.length) { setRun(false); return; } show(l[i]); }, 3800); return () => clearInterval(t);
  }, [run]);

  const pinOf = (p?: Entity<any>): Pin | undefined => (p?.data.pin?.mapId === map.id ? p!.data.pin : undefined);
  const pinned = places.filter((p) => pinOf(p)), loose = places.filter((p) => !pinOf(p) && p.id !== map.id && p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => placeType(a.data.type).rank - placeType(b.data.type).rank || a.name.localeCompare(b.name, 'de'));
  const spot = [campaign.data.locationId, ...ancestors(places, campaign.data.locationId).map((p) => p.id).reverse()].map((id) => places.find((p) => p.id === id)).find((p) => pinOf(p));
  const chosen = places.find((p) => p.id === sel), hand = places.find((p) => p.id === placing);
  const avoid = useMemo(() => (m ? pinned.filter((p) => placeAt(p.data, T, now).da).map((p) => toRaster(m, map, pinOf(p)!)) : []), [places, T, now, m?.gw]);
  const realms = useMemo(() => (m?.realms ?? []).map((r) => { const { faction: f, name } = realmInfo(r, (id) => all.find((x) => x.id === id)); return { k: r.k, name, color: r.color, arms: f ? armsOf(f) : undefined, image: f?.image }; }), [m?.realms, factions, places]);

  // ---- brush
  const [pinsel, setPinsel] = useState<Pinsel | null>(null), [live, setLive] = useState<Uint8Array | null>(null), work = useRef<Uint8Array | null>(null), last = useRef<Pt | null>(null), frame = useRef(0);
  useEffect(() => { setLive(null); }, [s?.cells]);
  const raster = (px: number, py: number): Pt => { const r = box.current!.getBoundingClientRect(); return toRaster(m!, map, { x: (px - r.left - v.current.x) / v.current.k, y: (py - r.top - v.current.y) / v.current.k }); };
  const stroke = (px: number, py: number) => { const p = raster(px, py), c = work.current!; if (paint(c, m!.gw, m!.gh, last.current ?? p, p, pinsel!.r, pinsel!.tool === 'radierer' ? 0 : pinsel!.k, mask) && !frame.current) frame.current = requestAnimationFrame(() => { frame.current = 0; if (work.current) setLive(work.current.slice()); }); last.current = p; };
  const store = async (c: Uint8Array) => { if (s) await setStand(map.id, s.id, { cells: pack(c) }); };
  const startPaint = async (neu: boolean) => {
    let id = s!.id; if (neu) id = (await addStand(map, { at: now, name: 'Neue Grenzen', cells: s!.cells }, { event: log ? {} : undefined })).id;
    setPick(neu ? null : id === cur?.id ? null : id); setIdea(null); setLines(true); setPinsel({ tool: 'pinsel', k: m!.realms[0]?.k ?? 0, r: 6 });
  };

  // ---- a place changes hands
  const at = (p: Entity<any>) => toRaster(m!, map, pinOf(p)!), owner = (p: Entity<any>) => (cells && m && pinOf(p) ? ownerAt(cells, m.gw, m.gh, ...at(p)) : 0), title = (k: number) => realms.find((r) => r.k === k)?.name ?? 'niemand';
  const passes = (p: Entity<any>, k: number, from: Uint8Array) => { const l = pinned.filter((x) => placeType(x.data.type).rank >= 5 || x.id === p.id); return takeOver(from, m!.gw, m!.gh, l.map(at), l.indexOf(p), k, land, seedOf(p.id)); };
  const give = async (p: Entity<any>, k: number) => {
    if (!cells || !s) return; const next = passes(p, k, cells);
    // today something new happens, in the past and in plans the picture is corrected
    if (heute && s.at < now - DAY) { await addStand(map, { at: now, name: k ? `${p.name} fällt an ${an4(title(k))}` : `${p.name} ist frei`, cells: next }, { event: log ? { placeId: p.id } : undefined }); setPick(null); }
    else { await store(next); toast(`${p.name} gehört jetzt zu: ${title(k)}.`, { action: { label: 'Rückgängig', run: () => void step(map.id, 'back') } }); }
  };

  // ---- what could happen
  const [idea, setIdea] = useState<{ list: Zug[]; i: number } | null>(null), towns = pinned.filter((p) => placeType(p.data.type).rank >= 5 && placeAt(p.data, now, now).da);
  const think = () => {
    if (!m || !cells) return; const by = (k: number) => m.realms.find((r) => r.k === k), fac = (k: number) => factions.find((f) => f.id === by(k)?.factionId);
    const kraft = m.realms.map((r): Kraft => { const f = fac(r.k); return { k: r.k, name: title(r.k), macht: f?.data.influence ?? 45, zu: (k) => f?.data.relations?.find((x: any) => x.to === by(k)?.factionId)?.value ?? 0 }; });
    const seats = new Set([...factions.map((f) => f.data.seatId), ...places.map((p) => p.data.capitalId)].filter(Boolean));
    const list = whatIf(cells, m.gw, m.gh, towns.map((p) => { const [x, y] = at(p); return { x, y, name: p.name, capital: seats.has(p.id) }; }), kraft, Math.random);
    if (!list.length) { toast('Hier bewegt sich gerade nichts. Es braucht Orte mit Nadel in der Nähe einer Grenze.'); return; }
    setPinsel(null); setSel(null); setPick(null); setLines(true); setIdea({ list, i: 0 });
  };
  const z = idea?.list[idea.i], zPlace = z ? towns[z.place] : undefined, after = useMemo(() => (z && zPlace && cells ? passes(zPlace, z.von, cells) : null), [z, cells, land]);
  const vorschau = useMemo(() => (after && cells && z ? { cells: Uint8Array.from(after, (x, i) => (x !== cells[i] ? 1 : 0)), k: z.von, color: m!.realms.find((r) => r.k === z.von)?.color ?? '#3a2414' } : null), [after]);
  const take = async (plan: boolean, besetzt = false) => {
    if (!z || !after || !zPlace) return; setIdea(null);
    if (besetzt) await setStateAt(zPlace.id, 'besetzt', now, now, z.name);
    const n = await addStand(map, { at: plan ? now + 30 * DAY : now, name: z.name, text: z.text, cells: after, geplant: plan }, { event: log ? { placeId: zPlace.id, type: z.art === 'angriff' ? 'krieg' : 'geschichte' } : undefined }); setPick(plan ? n.id : null);
  };

  // ---- first draft
  const powers = useMemo(() => {
    const reiche = places.filter((p) => p.data.type === 'reich'), rl = (r: Entity<any>) => seatsOf({ k: 0, name: '', color: '', placeId: r.id }, places, map.id), with_ = reiche.filter((r) => rl(r).length);
    return [...with_.map((r) => ({ key: r.id, name: r.name, sub: `Reich mit ${rl(r).length === 1 ? 'einer Nadel' : `${rl(r).length} Nadeln`}`, e: r, on: true })),
      ...factions.filter((f) => seatsOf({ k: 0, name: '', color: '', factionId: f.id }, places, map.id, f).length).map((f) => ({ key: f.id, name: f.name, sub: f.data.type || 'Fraktion', e: f, on: !with_.some((r) => f.data.seatId === r.id || ancestors(places, f.data.seatId).some((a) => a.id === r.id)) }))];
  }, [places, factions, map.id]);
  const begin = async (keys: string[]) => {
    const list = powers.filter((p) => keys.includes(p.key)), r = rasterFor(W, H), l = map.data.background?.assetId ? await loadLand(map.data.background.assetId, r) : null;
    const neu = await change(map.id, (x) => {
      const seeds: Seed[] = []; for (const p of list) { const k = putRealm(x, { name: p.name, ...(p.e.kind === 'faction' ? { faction: p.e } : { place: p.e, faction: rulerOf(p.e, places, factions) }) }), realm = x.realms.find((y) => y.k === k); if (realm) for (const o of seatsOf(realm, places, map.id, p.e.kind === 'faction' ? p.e : undefined)) { const [a, b] = toRaster(x, map, o.data.pin); seeds.push({ x: a, y: b, k, macht: (p.e.kind === 'faction' ? p.e : rulerOf(p.e, places, factions))?.data.influence ?? 45 }); } }
      x.staende = [{ id: newId(), at: now, name: 'Ausgangslage', cells: pack(seeds.length ? grow(x.gw, x.gh, seeds, l, seedOf(map.id)) : new Uint8Array(x.gw * x.gh)) }];
    });
    setLines(true); setPick(null); setPinsel(list.length ? null : { tool: 'pinsel', k: neu?.realms[0]?.k ?? 0, r: 6 });
  };

  // ---- hand on the map
  const fitted = useRef(true), fit = () => { fitted.current = true; const r = box.current!.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); setView({ k, x: (r.width - W * k) / 2, y: (r.height - H * k) / 2 }); };
  const clampView = (n: View): View => { const r = box.current!.getBoundingClientRect(), m = 60; return { k: n.k, x: Math.min(r.width - m, Math.max(m - W * n.k, n.x)), y: Math.min(r.height - m, Math.max(m - H * n.k, n.y)) }; };
  const zoom = (px: number, py: number, f: number) => { fitted.current = false; setView((o) => { const r = box.current!.getBoundingClientRect(), k = Math.max(Math.min(r.width / W, r.height / H) * 0.7, Math.min(140, o.k * f)), x = px - r.left, y = py - r.top; return clampView({ k, x: x - ((x - o.x) / o.k) * k, y: y - ((y - o.y) / o.k) * k }); }); };
  useEffect(() => { fit(); const b = box.current!, wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0013)); }; b.addEventListener('wheel', wheel, { passive: false });
    // a turned phone or a resized window: the whole map again, or the same middle if somebody has moved it
    let w = b.clientWidth, h = b.clientHeight; const ro = new ResizeObserver(() => { if (!box.current || !b.clientWidth) return; /* hidden while the next view loads */ const dx = b.clientWidth - w, dy = b.clientHeight - h; if (!dx && !dy) return; w += dx; h += dy; if (fitted.current) fit(); else setView((o) => clampView({ ...o, x: o.x + dx / 2, y: o.y + dy / 2 })); }); ro.observe(b);
    return () => { ro.disconnect(); b.removeEventListener('wheel', wheel); }; }, [map.id]);
  const cell = (px: number, py: number) => { const r = box.current!.getBoundingClientRect(); return { x: Math.max(0, Math.min(W, (px - r.left - v.current.x) / v.current.k)), y: Math.max(0, Math.min(H, (py - r.top - v.current.y) / v.current.k)) }; };
  const put = async (id: Id, x: number, y: number) => { await updateEntity(id, { data: { pin: { mapId: map.id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 } } }); setPlacing(null); setSel(id); };
  const fingers = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(0), grabbed = useRef<Id | null>(null);
  const brush = !!pinsel && !!m && !!s && !!cells, draws = brush && (pinsel.tool === 'radierer' || (pinsel.tool === 'pinsel' && pinsel.k > 0));
  const endStroke = (keep: boolean) => { const c = work.current; work.current = null; last.current = null; cancelAnimationFrame(frame.current); frame.current = 0; if (!c) return; if (keep && c.some((x, i) => x !== cells![i])) { setLive(c); void store(c); } else setLive(null); };
  const down = (id: Id | null) => (e: RPointer) => {
    e.stopPropagation(); box.current!.setPointerCapture(e.pointerId); if (!fingers.current.size) { moved.current = 0; grabbed.current = placing || brush ? null : id; } fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (draws && fingers.current.size === 1 && e.button === 0) { work.current = cells!.slice(); last.current = null; stroke(e.clientX, e.clientY); } else if (work.current) endStroke(false); // a second finger: it was meant as a zoom
  };
  const move = (e: RPointer) => {
    const o = fingers.current.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o.x, dy = e.clientY - o.y, old = [...fingers.current.values()]; moved.current += Math.abs(dx) + Math.abs(dy); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 2) { const [a, b] = old, [p, r] = [...fingers.current.values()]; zoom((p.x + r.x) / 2, (p.y + r.y) / 2, Math.hypot(p.x - r.x, p.y - r.y) / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); setView((x) => clampView({ ...x, x: x.x + dx / 2, y: x.y + dy / 2 })); }
    else if (work.current) stroke(e.clientX, e.clientY);
    else if (grabbed.current) { if (moved.current > 6) setDrag({ id: grabbed.current, ...cell(e.clientX, e.clientY) }); }
    else { fitted.current = false; setView((s) => clampView({ ...s, x: s.x + dx, y: s.y + dy })); }
  };
  const up = (e: RPointer) => {
    const had = fingers.current.delete(e.pointerId); if (!had) return;
    const id = grabbed.current, tap = moved.current <= 6; grabbed.current = null;
    if (work.current) { endStroke(e.type === 'pointerup'); return; }
    if (e.type === 'pointerup') {
      if (drag) void put(drag.id, drag.x, drag.y); else if (tap && placing) { const c = cell(e.clientX, e.clientY); void put(placing, c.x, c.y); }
      else if (tap && brush && !fingers.current.size) {
        const p = raster(e.clientX, e.clientY); if (pinsel.tool === 'wasser') { void change(map.id, (x) => { x.wasser = [Math.round(p[0]), Math.round(p[1])]; }, { still: true }); setPinsel({ ...pinsel, tool: 'pinsel' }); toast('Danke. Die Küste ist neu eingelesen.'); }
        else if (pinsel.tool === 'fuellen' && pinsel.k) { const c = cells.slice(); if (fill(c, m.gw, m.gh, p, pinsel.k, mask)) void store(c); }
      } else if (tap && !brush) setSel(id);
    }
    setDrag(null);
  };
  const newHere = async () => { const r = box.current!.getBoundingClientRect(), c = cell(r.left + r.width / 2, r.top + r.height / 2); const e = await createEntity('place', { name: q.trim(), campaignId: campaign.id, data: { type: 'dorf', pin: { mapId: map.id, ...c } } }); setQ(''); setSel(e.id); toast(`${e.name} steckt in der Mitte der Karte. Zieh die Nadel an ihren Platz.`); };
  const mid = () => { const r = box.current!.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] as const; };
  const there = chosen ? placeAt(chosen.data, T, now) : undefined, st = stateInfo(heute ? chosen?.data.state : there?.state), nextAt = s ? byTime(m!.staende).find((x) => x.at > s.at)?.at ?? now : now;
  return <div className="welt-atlas">
    <div className="wn-tisch">
      <div ref={box} className={`welt-atlas-bild${placing || brush ? ' setzt' : ''}${m && s ? ' mit-zeit' : ''}`} onPointerDown={down(null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="welt-atlas-flaeche" style={{ width: W * view.k, height: H * view.k, transform: `translate(${view.x}px, ${view.y}px)`, background: map.data.background?.color ?? '#cdbf9c' }}>{url && <img src={url} alt="" draggable={false} />}
          {lines && m && s && cells && <Grenzen gw={m.gw} gh={m.gh} cells={live ?? cells} realms={realms} avoid={avoid} sofort={!!live || brush} namen={!live} vorschau={vorschau} />}</div>
        {pinned.map((p) => { const at = drag?.id === p.id ? drag : pinOf(p)!, I = iconOf(p), small = placeType(p.data.type).rank >= 5, t = placeAt(p.data, T, now), state = stateInfo(t.state); if (!t.da && p.id !== sel) return null; return <button type="button" key={p.id} className={`welt-nadel${small ? ' klein' : ''}${p.id === sel ? ' an' : ''}${t.da ? '' : ' fehlt'}${state && RUINS.has(state.id) ? ' ruine' : ''}`} style={{ transform: `translate(calc(${view.x + at.x * view.k}px - 50%), ${view.y + at.y * view.k - (small ? 35 : 47)}px)` }} title={state ? `${p.name}: ${state.name}` : undefined} onPointerDown={down(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(p.id); } }}><i><I aria-hidden /></i><span>{p.name}</span></button>; })}
        {spot && heute && (() => { const at = drag?.id === spot.id ? drag : pinOf(spot)!; return <span className="welt-gruppe" title="Hier ist die Gruppe" style={{ transform: `translate(${view.x + at.x * view.k + 12}px, ${view.y + at.y * view.k - 66}px)` }}><Party aria-label="Hier ist die Gruppe" /></span>; })()}
        {hand ? <div className="welt-atlas-hinweis">Tippe auf die Karte: Wo liegt {hand.name}? <button type="button" className="knopf klein geist" onPointerDown={(e) => e.stopPropagation()} onClick={() => setPlacing(null)}>Abbrechen</button></div> : s && !heute && <div className="welt-atlas-hinweis wn-damals">{s.geplant ? 'Noch nicht geschehen' : formatDate(s.at, cal)}: {s.name} <button type="button" className="knopf klein geist" onPointerDown={(e) => e.stopPropagation()} onClick={() => { setRun(false); if (cur) show(cur); else setPick(null); }}>Zu heute</button></div>}
        <div className="welt-atlas-knoepfe" onPointerDown={(e) => e.stopPropagation()}><IconButton icon={ZoomIn} label="Näher heran" onClick={() => zoom(...mid(), 1.4)} /><IconButton icon={ZoomOut} label="Weiter weg" onClick={() => zoom(...mid(), 1 / 1.4)} /><IconButton icon={Fit} label="Ganze Karte" onClick={fit} />{m && s && <IconButton icon={Borders} label={lines ? 'Grenzen ausblenden' : 'Grenzen einblenden'} pressed={lines} onClick={() => setLines(!lines)} />}</div>
      </div>
      {m && s && <Zeitband map={map} m={m} now={now} cal={cal} sel={s} onPick={(x) => { setRun(false); show(x); }} running={run} onRun={() => setRun(!run)} shown={shown} onShow={() => void (shown ? takeDown() : showStand(map.id, s.id))} onNew={() => setAsking(true)} />}
    </div>
    <div className="welt-atlas-rand">
      {brush ? <><MalPanel map={map} m={m} s={s} pinsel={pinsel} set={setPinsel} land={land} coast={coast} setCoast={setCoast} all={all} onDone={() => setPinsel(null)} /><ReichePanel map={map} m={m} share={share} factions={factions} places={places} canIdea={false} onIdea={think} onPick={(k) => setPinsel({ ...pinsel, k, tool: 'pinsel' })} /></>
      : z && zPlace ? <IdeePanel key={idea!.i} z={z} place={zPlace.name} onTake={(b) => void take(false, b)} onPlan={() => void take(true)} onNext={() => setIdea({ ...idea!, i: (idea!.i + 1) % Math.min(8, idea!.list.length) })} onClose={() => setIdea(null)} /> : <>
      {chosen && <Panel title={chosen.name} icon={iconOf(chosen)}><div className="stapel">{chosen.image && <EntityImage entity={chosen} size="100%" style={{ height: 130 }} />}
        <div className="reihe"><Chip>{placeType(chosen.data.type).one}</Chip>{st && <Chip color={st.color}>{st.name}</Chip>}</div>{chosen.summary && heute && <p>{chosen.summary}</p>}
        {m && s && pinOf(chosen) && <>
          {!heute && <Toggle checked={!!there?.da} onChange={(da) => void updateEntity(chosen.id, { data: { seit: da ? Math.min(s.at, chosen.data.seit ?? s.at) : nextAt } })}>Gibt es hier schon</Toggle>}
          {there?.da && <><Field label={heute ? 'Gehört zu' : s.geplant ? 'Gehört dann zu' : 'Gehörte zu'} hint={heute && s.at < now - DAY ? 'Eine Änderung gilt ab heute und kommt aufs Zeitband.' : undefined}><Select value={String(owner(chosen))} onChange={(k) => void give(chosen, Number(k))} options={[{ value: NOBODY, label: 'Niemandem' }, ...realms.map((r) => ({ value: String(r.k), label: r.name }))]} /></Field>
            {!s.geplant && <Field label={heute ? 'Zustand' : 'Zustand damals'}><Select value={(heute ? chosen.data.state : there.state) && st ? st.id : ''} empty="Nicht festgelegt" onChange={(x) => { if (x) void setStateAt(chosen.id, x, T, now, heute ? undefined : s.name); }} options={STATES.map((x) => ({ value: x.id, label: x.name }))} /></Field>}</>}</>}
        <div className="reihe"><LinkButton variant="haupt" href={moduleHref('welt', chosen.id)}>Aufschlagen</LinkButton>{campaign.data.locationId === chosen.id ? <Chip color="#ff8a3c" icon={Party}>Die Gruppe ist hier</Chip> : <Button icon={Party} onClick={() => moveParty(campaign, chosen)}>Gruppe hierher</Button>}</div>
        <Button size="klein" variant="geist" onClick={() => { const pin = chosen.data.pin; void updateEntity(chosen.id, { data: { pin: null } }); toast('Nadel gezogen. Der Ort bleibt im Weltenbuch.', { action: { label: 'Rückgängig', run: () => void updateEntity(chosen.id, { data: { pin } }) } }); }}>Nadel entfernen</Button></div></Panel>}
      {m && s ? <><StandPanel map={map} s={s} now={now} cal={cal} heute={heute} onPaint={(neu) => void startPaint(neu)} onGone={() => setPick(null)} /><ReichePanel map={map} m={m} share={share} factions={factions} places={places} canIdea={heute && m.realms.length > 0} onIdea={think} onPick={(k) => { setLines(true); setPinsel({ tool: 'pinsel', k, r: 6 }); }} /></> : null}
      <Panel title="Noch ohne Nadel" icon={PinIcon}><div className="stapel"><SearchInput value={q} onChange={setQ} placeholder="Ort suchen oder neu" />
        <div style={{ maxHeight: 340, overflow: 'auto' }}>{loose.slice(0, 80).map((p) => { const I = iconOf(p); return <button type="button" key={p.id} className="welt-zeile" onClick={() => { setPlacing(p.id); box.current!.scrollIntoView({ block: 'nearest' }); }} aria-pressed={placing === p.id}><span className="welt-siegel klein"><I aria-hidden /></span><span><b>{p.name}</b><small>{placeType(p.data.type).one}, antippen zum Setzen</small></span></button>; })}
          {!loose.length && <p className="leise">{q.trim() ? 'Diesen Ort gibt es noch nicht.' : places.length ? 'Alle Orte stecken auf der Karte.' : 'Tippe oben einen Namen und stecke Deinen ersten Ort auf die Karte.'}</p>}</div>
        {q.trim() && !places.some((p) => p.name.toLowerCase() === q.trim().toLowerCase()) && <Button variant="haupt" onClick={newHere}>„{q.trim()}“ auf die Karte setzen</Button>}</div></Panel>
      {!(m && s) && <Anfang list={powers} onStart={(keys) => void begin(keys)} />}
      <div className="reihe"><Button size="klein" onClick={changeMap}>Andere Karte</Button>{moduleById('karteneditor') && <LinkButton size="klein" href={moduleHref('karteneditor', map.id)}>Karte bearbeiten</LinkButton>}</div></>}
    </div>
    {asking && m && <NeuerStandDialog map={map} m={m} now={now} cal={cal} events={all.filter((e) => e.kind === 'event') as Entity<'event'>[]} onClose={() => setAsking(false)} onDone={(x) => { setPick(x.at <= now && !x.geplant && x.at >= (cur?.at ?? 0) ? null : x.id); setSel(null); }} />}
  </div>;
}
