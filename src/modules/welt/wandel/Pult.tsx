import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { DAY, formatDate } from '@/core/clock';
import { assetUrl } from '@/core/assets';
import { useSetting } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import type { CalendarData, Entity, Id, Pt } from '@/core/types';
import { Shield, Wappen } from '@/modules/fraktionen/Wappen';
import { armsOf } from '@/modules/fraktionen/arms';
import { DateField } from '@/modules/zeitleiste/Editor';
import { Button, Chip, ConfirmButton, EntityPicker, Field, IconButton, LinkButton, Modal, Panel, Segmented, Select, Slider, TextArea, TextInput, Toggle } from '@/ui';
import Brush from '~icons/lucide/brush';
import Bucket from '~icons/lucide/paint-bucket';
import Eraser from '~icons/lucide/eraser';
import Drop from '~icons/lucide/droplet';
import Undo from '~icons/lucide/undo-2';
import Redo from '~icons/lucide/redo-2';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Trash from '~icons/lucide/trash-2';
import Check from '~icons/lucide/check';
import Plus from '~icons/lucide/plus';
import Play from '~icons/lucide/play';
import Stop from '~icons/lucide/square';
import Cast from '~icons/lucide/cast';
import Clock from '~icons/game-icons/sands-of-time';
import Banner from '~icons/game-icons/vertical-banner';
import Crystal from '~icons/game-icons/crystal-ball';
import { byTime, currentStand, isPublic, landFrom, type Macht, MAX_REALMS, type Realm, realmInfo, type Stand, type Zug } from './grenzen';
import { addStand, canRedo, canUndo, change, comesTrue, putRealm, removeStand, rulerOf, setStand, step } from './taten';

export type Werkzeug = 'pinsel' | 'fuellen' | 'radierer' | 'wasser';
export interface Pinsel { tool: Werkzeug; k: number; r: number }

// ------------------------------------------------------------------ land under the brush
const seen = new Map<string, Promise<Uint8Array | null>>();
async function readLand(assetId: Id, gw: number, gh: number, wasser?: Pt | null) {
  const url = await assetUrl(assetId); if (!url) return null;
  const img = new Image(); img.src = url; await img.decode();
  // in steps, so that thin ink lines blur into the ground instead of being picked by chance
  let src: CanvasImageSource = img, w = img.naturalWidth, h = img.naturalHeight; const W = gw * 3, H = gh * 3;
  const to = (x: number, y: number) => { const c = document.createElement('canvas'); c.width = x; c.height = y; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0, w, h, 0, 0, x, y); src = c; w = x; h = y; return g; };
  while (w > W * 2 && h > H * 2) to(Math.round(w / 2), Math.round(h / 2));
  return landFrom(to(W, H).getImageData(0, 0, W, H).data, gw, gh, wasser);
}
/** Land of a picture, read once. */
export function loadLand(assetId: Id, m: Pick<Macht, 'gw' | 'gh' | 'wasser'>): Promise<Uint8Array | null> {
  const key = landKey(assetId, m);
  if (!seen.has(key)) { if (seen.size > 6) seen.delete(seen.keys().next().value!); seen.set(key, readLand(assetId, m.gw, m.gh, m.wasser).catch(() => null)); }
  return seen.get(key)!;
}
const landKey = (assetId: Id, m: Pick<Macht, 'gw' | 'gh' | 'wasser'>) => `${assetId}:${m.gw}:${m.gh}:${m.wasser?.join() ?? ''}`;
/** undefined while it loads, null without a clear sea */
export function useLand(assetId: Id | null | undefined, m?: Macht): Uint8Array | null | undefined {
  const key = assetId && m ? landKey(assetId, m) : '', [land, setLand] = useState<{ key: string; land: Uint8Array | null } | null>(null);
  useEffect(() => {
    if (!key) return; let on = true;
    void loadLand(assetId!, m!).then((l) => on && setLand({ key, land: l }));
    return () => { on = false; };
  }, [key]);
  return !assetId ? null : land?.key === key ? land.land : undefined;
}

// ------------------------------------------------------------------ the band of time
export function Zeitband({ map, m, now, cal, sel, onPick, running, onRun, shown, onShow, onNew }: { map: Entity<any>; m: Macht; now: number; cal: CalendarData; sel?: Stand; onPick: (s: Stand) => void; running: boolean; onRun: () => void; /** moment the group looks at */ shown: Id | null; onShow: () => void; onNew: () => void }) {
  const list = byTime(m.staende), cur = currentStand(m, now), bar = useRef<HTMLOListElement>(null), past = list.filter((s) => !s.geplant && s.at <= now), next = list.filter((s) => s.geplant || s.at > now), open = !!sel && isPublic(sel, now), other = shown && shown !== sel?.id ? list.find((s) => s.id === shown) : undefined;
  useEffect(() => { const b = bar.current, a = b?.querySelector<HTMLElement>('[aria-pressed=true]'); if (b && a) b.scrollTo({ left: a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); }, [sel?.id, list.length]);
  const one = (s: Stand) => { const due = s.geplant && s.at <= now; return <li key={s.id} className={`${s.geplant ? 'plan' : ''}${due ? ' faellig' : ''}`}><button type="button" aria-pressed={s.id === sel?.id} onClick={() => onPick(s)}><i aria-hidden /><small>{due ? 'Fällig' : s.id === cur?.id ? `Seit ${formatDate(s.at, cal)}` : formatDate(s.at, cal)}{s.geheim && !s.geplant && <EyeOff aria-label="nur für dich" />}{shown === s.id && <Cast aria-label="Das sieht die Gruppe" />}</small><b>{s.name}</b></button></li>; };
  return <section className="wn-zeit" aria-label="Zeitstände der Weltkarte">
    <div className="wn-zeit-kopf"><IconButton icon={running ? Stop : Play} label={running ? 'Zeitraffer anhalten' : 'Zeitraffer vom Anfang bis heute'} disabled={past.length < 2 && !running} onClick={onRun} /></div>
    <ol ref={bar}>{past.map(one)}<li className="heute" aria-label="Heute"><span>Heute</span></li>{next.map(one)}</ol>
    <div className="wn-zeit-taten"><Button size="klein" icon={Plus} onClick={onNew}>Neuer Stand</Button><Button size="klein" icon={Cast} pressed={!!shown} disabled={!open && !shown} title={open || shown ? undefined : 'Geplantes und Geheimes bleibt bei dir'} onClick={onShow}>{shown ? 'Nicht mehr zeigen' : 'Der Gruppe zeigen'}</Button></div>
    {other && <p className="wn-zeit-hinweis" role="status">Die Gruppe sieht weiter: {other.name}. {map.name && !open ? 'Dieser Stand bleibt bei dir.' : ''}</p>}
  </section>;
}

/** A new moment: today, earlier or planned. Takes the borders that held at that time as a start. */
export function NeuerStandDialog({ map, m, now, cal, events, onClose, onDone }: { map: Entity<any>; m: Macht; now: number; cal: CalendarData; events: Entity<'event'>[]; onClose: () => void; onDone: (s: Stand) => void }) {
  const [when, setWhen] = useState<'heute' | 'frueher' | 'geplant'>('heute'), [at, setAt] = useState(now), [name, setName] = useState(''), [text, setText] = useState(''), [ev, setEv] = useState(''), [log, setLog] = useSetting('welt:stand-ereignis', true), [geheim, setGeheim] = useState(false);
  const first = byTime(m.staende)[0], fits = events.filter((e) => !e.data.era && (when === 'geplant' ? e.data.time > now : when === 'frueher' ? e.data.time < now : false) && !m.staende.some((s) => s.eventId === e.id)).sort((a, b) => b.data.time - a.data.time);
  const turn = (w: typeof when) => { setWhen(w); setEv(''); setAt(w === 'heute' ? now : w === 'geplant' ? now + 30 * DAY : (first?.at ?? now) - 360 * DAY); };
  const take = (id: string) => { setEv(id); const e = events.find((x) => x.id === id); if (e) { setAt(e.data.time); setName(e.name); if (e.summary) setText(e.summary); } };
  const wrong = when === 'frueher' ? at > now : when === 'geplant' ? at <= now : false;
  const go = async () => { const before = byTime(m.staende).filter((s) => s.at <= at && (when === 'geplant' || !s.geplant)).pop() ?? first; onDone(await addStand(map, { at, name: name.trim(), text: text.trim(), cells: before?.cells ?? new Uint8Array(m.gw * m.gh), geplant: when === 'geplant', geheim: geheim && when !== 'geplant', eventId: ev || null }, { event: log ? {} : undefined })); onClose(); };
  return <Modal title="Neuer Stand der Welt" onClose={onClose} footer={<Button variant="haupt" disabled={!name.trim() || wrong} onClick={() => void go()}>Anlegen</Button>}><div className="stapel" style={{ '--s': '15px' } as CSSProperties}>
    <Segmented label="Wann?" value={when} onChange={turn} options={[{ value: 'heute', label: 'Ab heute' }, { value: 'frueher', label: 'Früher' }, { value: 'geplant', label: 'Geplant' }]} />
    {!!fits.length && <Field label="Aus der Zeitleiste"><Select value={ev} onChange={take} empty="Kein Ereignis" options={fits.slice(0, 80).map((e) => ({ value: e.id, label: `${e.name}, ${formatDate(e.data.time, cal)}` }))} /></Field>}
    {when !== 'heute' && <DateField label="Zeitpunkt" time={at} cal={cal} onChange={setAt} />}{wrong && <p className="leise">{when === 'geplant' ? 'Geplantes liegt nach dem heutigen Tag.' : 'Früher heißt: vor dem heutigen Tag.'}</p>}
    <Field label="Was ist geschehen?"><TextInput wait={0} value={name} onChange={setName} placeholder="Der Süden erhebt sich" /></Field>
    <Field label="Ein Satz dazu" hint="Den liest die Gruppe, wenn du ihr diesen Stand zeigst."><TextArea rows={2} value={text} onChange={setText} /></Field>
    {when !== 'geplant' && <Toggle checked={geheim} onChange={setGeheim}>Nur für mich</Toggle>}
    {!ev && <Toggle checked={log} onChange={setLog}>Auch in die Zeitleiste schreiben</Toggle>}
    <p className="leise">{when === 'geplant' ? 'Der Stand bleibt bei dir, bis die Spielzeit ihn erreicht und du ihn bestätigst.' : 'Die Grenzen beginnen so, wie sie zu dieser Zeit lagen. Danach zeichnest du, was sich ändert.'}</p>
  </div></Modal>;
}

/** Everything about the chosen moment. */
export function StandPanel({ map, s, now, cal, heute, onPaint, onGone }: { map: Entity<any>; s: Stand; now: number; cal: CalendarData; heute: boolean; onPaint: (neu: boolean) => void; onGone: () => void }) {
  const [edit, setEdit] = useState(false), set = (p: Partial<Stand>) => void setStand(map.id, s.id, p, true); useEffect(() => setEdit(false), [s.id]);
  return <Panel title={s.name} icon={Clock}><div className="stapel" key={s.id}>
    <div className="reihe"><Chip color={s.geplant ? '#b9a1ff' : undefined}>{s.geplant ? (s.at <= now ? 'Fällig' : 'Geplant') : heute ? 'Gilt heute' : 'Vergangenheit'}</Chip>{s.geheim && !s.geplant && <Chip icon={EyeOff}>Nur für dich</Chip>}{s.eventId && <LinkButton size="klein" variant="geist" href={moduleHref('zeitleiste', s.eventId)}>In der Zeitleiste</LinkButton>}</div>
    {!edit && s.text && <p>{s.text}</p>}
    {s.geplant && s.at <= now && <Button variant="haupt" icon={Check} onClick={() => void comesTrue(map, s, now)}>Ist eingetreten</Button>}
    {heute && s.at < now - DAY ? <div className="reihe"><Button variant="haupt" icon={Brush} onClick={() => onPaint(true)}>Grenzen ab heute ändern</Button><Button size="klein" variant="geist" onClick={() => onPaint(false)}>Diesen Stand berichtigen</Button></div> : <Button variant={s.geplant && s.at <= now ? 'normal' : 'haupt'} icon={Brush} onClick={() => onPaint(false)}>Grenzen zeichnen</Button>}
    {edit ? <><Field label="Name"><TextInput value={s.name} onChange={(v) => v.trim() && set({ name: v.trim() })} /></Field><Field label="Ein Satz für die Gruppe"><TextArea rows={2} value={s.text} onChange={(text) => set({ text: text || undefined })} /></Field>
      <DateField label="Zeitpunkt" time={s.at} cal={cal} onChange={(at) => set({ at: s.geplant ? at : Math.min(now, at) })} />
      {!s.geplant && <Toggle checked={!!s.geheim} onChange={(geheim) => set({ geheim })}>Nur für mich</Toggle>}
      <div className="reihe"><Button size="klein" onClick={() => setEdit(false)}>Fertig</Button><ConfirmButton size="klein" className="rechts" icon={Trash} onConfirm={() => { onGone(); void removeStand(map, s); }}>Stand entfernen</ConfirmButton></div></>
      : <Button size="klein" variant="geist" onClick={() => setEdit(true)}>Name, Datum und Text ändern</Button>}
  </div></Panel>;
}

// ------------------------------------------------------------------ brush
export function MalPanel({ map, m, s, pinsel: p, set, land, coast, setCoast, all, onDone }: { map: Entity<any>; m: Macht; s: Stand; pinsel: Pinsel; set: (p: Pinsel) => void; land: Uint8Array | null | undefined; coast: boolean; setCoast: (v: boolean) => void; all: Entity<any>[]; onDone: () => void }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest?.('input, textarea')) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); void step(map.id, k === 'y' || e.shiftKey ? 'fwd' : 'back'); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [map.id]);
  const who = m.realms.find((r) => r.k === p.k), nameOf = (r: Realm) => realmInfo(r, (id) => all.find((e) => e.id === id)).name;
  return <Panel title="Grenzen zeichnen" icon={Banner}><div className="stapel wn-malen">
    <p className="leise">Du zeichnest: {s.name}</p>
    <div className="wn-farben" role="group" aria-label="Reich">{m.realms.map((r) => <button type="button" key={r.k} aria-pressed={p.tool !== 'radierer' && p.k === r.k} onClick={() => set({ ...p, k: r.k, tool: p.tool === 'radierer' || p.tool === 'wasser' ? 'pinsel' : p.tool })} style={{ '--r': r.color } as CSSProperties}><i aria-hidden />{nameOf(r)}</button>)}</div>
    {!m.realms.length && <p>Leg zuerst unten ein Reich an, dann hat der Pinsel eine Farbe.</p>}
    <Segmented label="Werkzeug" value={p.tool} onChange={(tool) => set({ ...p, tool })} options={[{ value: 'pinsel', label: 'Pinsel', icon: Brush }, { value: 'fuellen', label: 'Füllen', icon: Bucket }, { value: 'radierer', label: 'Radierer', icon: Eraser }]} />
    {(p.tool === 'pinsel' || p.tool === 'radierer') && <Slider label="Breite" min={1} max={24} value={p.r} onChange={(r) => set({ ...p, r })} />}
    <p className="leise">{p.tool === 'fuellen' ? `Tippe auf ein Gebiet, es geht ganz an ${who ? nameOf(who) : 'das gewählte Reich'}.` : p.tool === 'radierer' ? 'Male über Land, das niemandem gehören soll.' : p.tool === 'wasser' ? 'Tippe auf der Karte ins Wasser.' : 'Male mit einem Finger, verschiebe und zoome mit zweien. Am Rechner zoomst du mit dem Mausrad.'}</p>
    {land ? <><Toggle checked={coast} onChange={setCoast}>An der Küste halten</Toggle><Button size="klein" variant="geist" icon={Drop} pressed={p.tool === 'wasser'} onClick={() => set({ ...p, tool: p.tool === 'wasser' ? 'pinsel' : 'wasser' })}>Das Meer ist woanders</Button></> : land === null && map.data.background?.assetId && <Button size="klein" variant="geist" icon={Drop} pressed={p.tool === 'wasser'} onClick={() => set({ ...p, tool: p.tool === 'wasser' ? 'pinsel' : 'wasser' })}>Zeig mir, wo Wasser ist</Button>}
    <div className="reihe"><IconButton icon={Undo} label="Rückgängig" disabled={!canUndo(map.id)} onClick={() => void step(map.id, 'back')} /><IconButton icon={Redo} label="Wiederholen" disabled={!canRedo(map.id)} onClick={() => void step(map.id, 'fwd')} /><Button className="rechts" variant="haupt" icon={Check} onClick={onDone}>Fertig</Button></div>
  </div></Panel>;
}

// ------------------------------------------------------------------ realms
const isPower = (e: Entity<any>) => e.kind === 'faction' || e.data.type === 'reich';
export function ReichePanel({ map, m, share, factions, places, onPick, onIdea, canIdea }: { map: Entity<any>; m: Macht; share: Map<number, number>; factions: Entity<any>[]; places: Entity<any>[]; /** new realm: take the brush */ onPick: (k: number) => void; onIdea: () => void; canIdea: boolean }) {
  const [open, setOpen] = useState<number | null>(null), [add, setAdd] = useState(false), [name, setName] = useState('');
  const put = async (r: Parameters<typeof putRealm>[1]) => { let k = 0; await change(map.id, (x) => { k = putRealm(x, r); }); setAdd(false); setName(''); if (k) onPick(k); };
  const set = (k: number, p: Partial<Realm>) => void change(map.id, (x) => { const r = x.realms.find((y) => y.k === k); if (r) Object.assign(r, p); }, { still: true });
  const drop = (r: Realm) => void change(map.id, (x) => { x.realms = x.realms.filter((y) => y.k !== r.k); const c = String.fromCharCode(65 + r.k); for (const s of x.staende) s.cells = s.cells.replaceAll(c, 'A'); });
  return <Panel title="Reiche" icon={Banner}><div className="stapel">
    {[...m.realms].sort((a, b) => (share.get(b.k) ?? 0) - (share.get(a.k) ?? 0)).map((r) => { const { faction: f, known, name: title } = realmInfo(r, (id) => factions.find((x) => x.id === id) ?? places.find((x) => x.id === id)), part = Math.round((share.get(r.k) ?? 0) * 100); return <div key={r.k} className="wn-reich" style={{ '--r': r.color } as CSSProperties}>
      <button type="button" aria-expanded={open === r.k} onClick={() => setOpen(open === r.k ? null : r.k)}>{f ? <Wappen entity={f} size={26} /> : <i aria-hidden />}<span><b>{title}</b><small>{part ? `${part} % des Landes` : share.has(r.k) ? 'Unter 1 % des Landes' : 'Zu dieser Zeit ohne Land'}</small></span></button>
      <IconButton size="klein" icon={known ? Eye : EyeOff} label={known ? `Die Gruppe kennt ${title}. Verbergen` : `Die Gruppe weiß nichts von ${title}. Bekannt machen`} onClick={() => set(r.k, { geheim: known })} />
      {open === r.k && <div className="stapel">{f || r.placeId ? <div className="reihe">{r.placeId && <LinkButton size="klein" href={moduleHref('welt', r.placeId)}>Zum Reich</LinkButton>}{f && <LinkButton size="klein" href={moduleHref('fraktionen', f.id)}>Zur Fraktion</LinkButton>}</div> : <Field label="Name"><TextInput value={r.name} onChange={(v) => v.trim() && set(r.k, { name: v.trim() })} /></Field>}<div className="reihe"><label className="wn-farbwahl">Farbe<input type="color" value={r.color} onChange={(e) => set(r.k, { color: e.target.value })} /></label><ConfirmButton size="klein" className="rechts" icon={Trash} onConfirm={() => drop(r)} ask="Aus allen Zeiten?">Entfernen</ConfirmButton></div></div>}
    </div>; })}
    {add ? <div className="stapel wn-neu"><EntityPicker kind={['faction', 'place']} value={null} placeholder="Fraktion oder Reich wählen" allowCreate={false} filter={isPower} exclude={m.realms.flatMap((r) => [r.placeId ? null : r.factionId, r.placeId]).filter((x): x is Id => !!x)} onChange={(id) => { const f = factions.find((x) => x.id === id), p = places.find((x) => x.id === id); if (f) void put({ name: f.name, faction: f }); else if (p) void put({ name: p.name, place: p, faction: rulerOf(p, places, factions) }); }} />
      <form className="reihe" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void put({ name: name.trim() }); }}><TextInput wait={0} value={name} onChange={setName} aria-label="Eigener Name" placeholder="Oder ein eigener Name" /><Button type="submit" disabled={!name.trim()}>Anlegen</Button></form></div>
      : m.realms.length < MAX_REALMS && <Button size="klein" icon={Plus} onClick={() => setAdd(true)}>Reich hinzufügen</Button>}
    {canIdea && <Button size="klein" icon={Crystal} onClick={onIdea}>Was könnte geschehen?</Button>}
  </div></Panel>;
}

/** A move the living world could make. The game master decides. */
export function IdeePanel({ z, place, onTake, onPlan, onNext, onClose }: { z: Zug; place: string; onTake: (besetzt: boolean) => void; onPlan: () => void; onNext: () => void; onClose: () => void }) {
  const [state, setState] = useState(true), art = { angriff: 'Angriff', beitritt: 'Vertrag', aufstand: 'Aufstand', landnahme: 'Landnahme' }[z.art];
  return <Panel title="Was könnte geschehen?" icon={Crystal}><div className="stapel" aria-live="polite"><div className="reihe"><Chip>{art}</Chip></div><h3 style={{ margin: 0 }}>{z.name}</h3><p>{z.text}</p><p className="leise">Die gestrichelte Fläche wechselt den Besitzer.</p>
    {z.art === 'angriff' && <Toggle checked={state} onChange={setState}>{place} gilt danach als besetzt</Toggle>}
    <Button variant="haupt" icon={Check} onClick={() => onTake(z.art === 'angriff' && state)}>So kommt es, ab heute</Button><div className="reihe"><Button size="klein" icon={Clock} onClick={onPlan}>In 30 Tagen einplanen</Button><Button size="klein" onClick={onNext}>Etwas anderes</Button></div><Button size="klein" variant="geist" onClick={onClose}>Alles bleibt, wie es ist</Button></div></Panel>;
}

/** First visit: which powers share the land? */
export function Anfang({ list, onStart }: { list: { key: string; name: string; sub: string; e: Entity<any>; on: boolean }[]; onStart: (keys: string[]) => void }) {
  const [off, setOff] = useState<Record<string, boolean>>({}), chosen = useMemo(() => list.filter((x) => (off[x.key] === undefined ? x.on : !off[x.key])), [list, off]);
  return <Panel title="Grenzen und Zeitstände" icon={Banner}><div className="stapel"><p>Wem gehört das Land, und wie war es früher? Zeichne Reiche auf die Karte, halte Kriege und Verträge als Zeitstände fest und lass die Grenzen vor der Gruppe wandern.</p>
    {!!list.length && <div className="stapel wn-wahl" style={{ '--s': '6px' } as CSSProperties}>{list.map((x) => <label key={x.key}><input type="checkbox" checked={chosen.includes(x)} onChange={(e) => setOff({ ...off, [x.key]: !e.target.checked })} />{x.e.kind === 'faction' ? <Shield arms={armsOf(x.e)} size={22} /> : <Banner aria-hidden />}<span><b>{x.name}</b><small>{x.sub}</small></span></label>)}</div>}
    <Button variant="haupt" icon={Brush} onClick={() => onStart(chosen.map((x) => x.key))}>{chosen.length ? 'Grenzen entwerfen' : 'Leer beginnen'}</Button>
    <p className="leise">{chosen.length ? 'Die App zeichnet einen Entwurf rund um die Nadeln. Danach malst du hinein, was nicht passt.' : 'Mit Nadeln auf Reichen oder Fraktionssitzen macht die App einen Entwurf für dich.'}</p></div></Panel>;
}
