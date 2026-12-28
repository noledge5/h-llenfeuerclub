import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { saveAsset, useAssetUrl } from '@/core/assets';
import { createEntity, db, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityChip, EntityPicker, Field, IconButton, LinkButton, Modal, NumberInput, Page, PageHead, SearchInput, Slider, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/meeple-king';
import Face from '~icons/game-icons/face-to-face';
import Folk from '~icons/game-icons/vitruvian-man';
import Hair from '~icons/game-icons/beard';
import Hood from '~icons/game-icons/hood';
import Magic from '~icons/game-icons/magic-swirl';
import Pack from '~icons/game-icons/knapsack';
import Shirt from '~icons/game-icons/leather-armor';
import Swords from '~icons/game-icons/crossed-swords';
import BackIcon from '~icons/lucide/arrow-left';
import CopyIcon from '~icons/lucide/copy';
import DiceIcon from '~icons/lucide/dices';
import FlipIcon from '~icons/lucide/flip-horizontal-2';
import ImageIcon from '~icons/lucide/image-plus';
import LockIcon from '~icons/lucide/lock';
import OpenIcon from '~icons/lucide/lock-open';
import PinIcon from '~icons/lucide/map-pin';
import PrintIcon from '~icons/lucide/printer';
import RedoIcon from '~icons/lucide/redo-2';
import UndoIcon from '~icons/lucide/undo-2';
import UseIcon from '~icons/lucide/user-round-check';
import { follows } from './garderobe';
import { bakeFigure, designForEntity, equip, putOnMap, releaseFigure, useFigureFor as giveFigure } from './bake';
import { colorsFor, complete, type Design, EFFEKTFARBE, GRUPPEN, type Key, KLASSEN, labelOf, OPTIONS, PALETTEN, type Pose, preset, randomDesign, randomPart, SPEZIES, TIERE, TIERGRUPPEN, KREATUREN, TYPEN } from './design';
import { Figure } from './Figure';
import './figuren.css';

const ICONS: Record<string, any> = { volk: Folk, gesicht: Face, haare: Hair, kleidung: Shirt, kopf: Hood, waffen: Swords, extras: Pack, magie: Magic };
const TITLES: Partial<Record<Key, string>> = { spezies: 'Spezies', koerper: 'Körperbau', groesse: 'Größe', haut: 'Haut', gesicht: 'Gesichtsform', ausdruck: 'Ausdruck', augen: 'Augen', narbe: 'Narbe', tattoo: 'Bemalung', tattooFarbe: 'Farbe der Bemalung', frisur: 'Frisur', haar: 'Haarfarbe', bart: 'Bart', hoerner: 'Hörner', hornFarbe: 'Hornfarbe', kleidung: 'Kleidung und Rüstung', stoff: 'Stoff', stoff2: 'Hose und Futter', leder: 'Leder', metall: 'Metall', akzent: 'Verzierung', kopf: 'Kopfbedeckung', umhang: 'Umhang', umhangFarbe: 'Farbe des Umhangs', rechts: 'Haupthand', links: 'Nebenhand', wappen: 'Wappen', zubehoer: 'Zubehör', fluegel: 'Flügel', fluegelFarbe: 'Farbe der Flügel', schwanz: 'Schwanz', effekt: 'Magische Wirkung', effektFarbe: 'Farbe des Lichts', sockel: 'Sockel', ring: 'Rand des Tokens' };
/** crop of the thumbnails: how close, or the whole figure */
const CLOSE: Partial<Record<Key, number>> = { gesicht: 1.75, ausdruck: 2, narbe: 2, tattoo: 2, frisur: 1.45, bart: 1.6, hoerner: 1.35, kopf: 1.45 };
type Fig = Entity<'figure'>;

export default function View({ id }: ModuleViewProps) {
  const e = useEntity<'figure'>(id);
  if (!id) return <Gallery />;
  if (!e) return null;
  if (e.deletedAt) return <Page><EmptyState icon={Icon} title="Diese Figur liegt im Papierkorb" action={<><Button variant="haupt" onClick={() => void restoreEntity(e.id)}>Zurückholen</Button><LinkButton href="#/m/figuren">Zur Vitrine</LinkButton></>} /></Page>;
  return <Editor key={e.id} e={e} />;
}
async function make(name: string, design: Record<string, any>, campaignId: Id | null, open = true) {
  const f = await createEntity('figure', { name, campaignId, data: { design } });
  if (open) navigate(`m/figuren/${f.id}`);
  void bakeFigure(f.id).catch(() => toast('Das Bild der Figur ließ sich nicht malen', { tone: 'warnung' }));
  return f;
}

// ------------------------------------------------------------------ the display case
function Gallery() {
  const campaignId = useCampaignId(), campaign = useCampaign(), [q, setQ] = useState(''), [print, setPrint] = useState(false), file = useRef<HTMLInputElement>(null);
  const figures = useEntities('figure', { sort: (a, b) => b.updatedAt - a.updatedAt }), people = useEntities(['character', 'npc'] as any, { scope: 'kampagne' }) as Entity<any>[] | undefined;
  const list = (figures ?? []).filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
  const party = campaign?.data.party ?? [], open = (people ?? []).filter((p) => !p.data.figureId && p.data.status !== 'tot').sort((a, b) => Number(party.includes(b.id)) - Number(party.includes(a.id))).slice(0, 12);
  const design = async (p: Entity<any>) => { const f = await make(p.name, await designForEntity(p), campaignId); await giveFigure(f.id, p.id, false); toast(`${p.name} hat jetzt eine Figur`, { tone: 'gut' }); };
  const own = async (f?: File) => { if (!f?.type.startsWith('image/')) return; const a = await saveAsset(f, { max: 2048, folder: 'Figuren' }); await make(f.name.replace(/\.[^.]+$/, '') || 'Eigenes Bild', { ...complete({}), bild: a.id }, campaignId); };
  return <Page>
    <PageHead icon={Icon} title="Figuren" lead="Gestalte Helden, Monster und Leute am Wegesrand. Jede Figur wird Token, Porträt und Papierminiatur." actions={<>
      <Button variant="haupt" icon={DiceIcon} onClick={() => { const d = randomDesign(); void make(`${labelOf('spezies', d.spezies)} ohne Namen`, d, campaignId); }}>Zufällige Figur</Button>
      <Button icon={ImageIcon} onClick={() => file.current?.click()}>Eigenes Bild als Token</Button><input ref={file} type="file" accept="image/*" className="sr" aria-label="Eigenes Bild als Token" onChange={(ev) => void own(ev.target.files?.[0])} />
      {!!figures?.length && <Button icon={PrintIcon} onClick={() => setPrint(true)}>Papierminiaturen</Button>}</>} />
    {!!figures?.length && <section className="fg-vitrine" aria-label="Deine Figuren">
      {figures.length > 8 && <div className="fg-suche"><SearchInput value={q} onChange={setQ} placeholder="Figur suchen" /></div>}
      <div className="fg-bretter">{list.slice(0, 60).map((f) => <a key={f.id} href={`#/m/figuren/${f.id}`} className="fg-stueck"><Shown e={f} /><b>{f.name}</b></a>)}</div>
      {list.length > 60 && <p className="leise">Die 60 neuesten von {list.length}. Suche nach dem Namen, um weitere zu sehen.</p>}{!list.length && <p className="leise">Keine Figur heißt so.</p>}
    </section>}
    {!!open.length && <section className="stapel"><h2>Noch ohne Figur</h2><p className="leise">Spezies, Klasse und Ausrüstung sind der Anfang, den Rest formst du.</p><div className="reihe">{open.map((p) => <Button key={p.id} icon={UseIcon} onClick={() => void design(p)}>{p.name}</Button>)}</div></section>}
    <section className="stapel"><h2>Mit einer Vorlage beginnen</h2><div className="fg-vorlagen">{[...KLASSEN, ...TYPEN, ...TIERE].map((k, i) => { const d = template(k.w, i); return <button type="button" key={k.id} className="fg-stueck" onClick={() => void make(k.name, d, campaignId)}><Figure design={d} simple fit="eng" title={k.name} /><b>{k.name}</b></button>; })}</div></section>
    {print && <PrintSheet figures={figures ?? []} onClose={() => setPrint(false)} />}
  </Page>;
}
const FOLK = ['ork', 'mensch', 'elf', 'tiefling', 'mensch', 'zwerg', 'mensch', 'goliath', 'mensch', 'halbling', 'elf', 'drachenbluetig'];
const template = (w: Partial<Design>, i: number) => preset(w, w.spezies ? {} : { spezies: FOLK[i % FOLK.length] });
const Shown = ({ e, fit = 'eng' }: { e: Fig; fit?: 'eng' | 'hoehe' }) => (e.data.design?.bild ? <PictureToken id={e.data.tokenAsset} /> : <Figure design={e.data.design} simple fit={fit} title={e.name} />);
/** Own picture: exactly the token that was cut from it. */
function PictureToken({ id }: { id?: Id | null }) {
  const url = useAssetUrl(id);
  return <span className="fg-bildtoken">{url && <img src={url} alt="" />}</span>;
}

// ------------------------------------------------------------------ editor
function Editor({ e }: { e: Fig }) {
  const [d, setD] = useState<Design>(() => complete(e.data.design)), past = useRef<Design[]>([]), future = useRef<Design[]>([]), [, tick] = useState(0);
  const [tab, setTab] = useState('volk'), [locked, setLocked] = useState<string[]>([]), [use, setUse] = useState(false), [print, setPrint] = useState(false), [view, setView] = useState<'ganz' | 'portraet' | 'token' | 'oben'>('ganz');
  const dirty = useRef(false), now = useRef(d), lastKey = useRef(''), lastAt = useRef(0);
  now.current = d;
  // write after a short pause, paint the pictures after a longer one
  useEffect(() => { if (!dirty.current) return; const t = setTimeout(() => void updateEntity<'figure'>(e.id, { data: { design: d } }), 250), b = setTimeout(() => { dirty.current = false; void bakeFigure(e.id); }, 1800); return () => { clearTimeout(t); clearTimeout(b); }; }, [d, e.id]);
  useEffect(() => () => { if (dirty.current) void updateEntity<'figure'>(e.id, { data: { design: now.current } }).then(() => bakeFigure(e.id)); }, [e.id]);
  useEffect(() => { if (!e.data.tokenAsset) { if (!Object.keys(e.data.design ?? {}).length) dirty.current = true; void updateEntity<'figure'>(e.id, { data: { design: now.current } }, { version: false }).then(() => bakeFigure(e.id)); } }, [e.id]);
  const set = (next: Partial<Design>, key = '') => {
    // dragging a slider or a colour field is one step back, not fifty
    if (!key || key !== lastKey.current || Date.now() - lastAt.current > 900) { past.current = [...past.current.slice(-59), now.current]; future.current = []; }
    lastKey.current = key; lastAt.current = Date.now(); dirty.current = true; now.current = { ...now.current, ...next }; setD(now.current);
  };
  const step = (from: typeof past, to: typeof past) => { const x = from.current.pop(); if (!x) return; to.current.push(now.current); dirty.current = true; lastKey.current = ''; now.current = x; setD(x); tick((n) => n + 1); };
  useEffect(() => { const f = (ev: KeyboardEvent) => { if (!(ev.ctrlKey || ev.metaKey) || (ev.target as HTMLElement).matches('input:not([type=range]):not([type=color]), textarea')) return; if (ev.key === 'z' && !ev.shiftKey) { ev.preventDefault(); step(past, future); } else if (ev.key === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey)) { ev.preventDefault(); step(future, past); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const beast = KREATUREN.includes(d.spezies), groups = beast ? TIERGRUPPEN : GRUPPEN, group = groups.find((g) => g.id === tab) ?? groups[0], isLocked = locked.includes(group.id);
  const kept = () => Object.fromEntries(GRUPPEN.filter((g) => locked.includes(g.id)).flatMap((g) => g.keys.map((k) => [k, d[k]]))) as Partial<Design>;
  const remove = async () => { await deleteEntity(e.id); navigate('m/figuren'); toast(`${e.name} liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); };
  const copy = async () => { await updateEntity<'figure'>(e.id, { data: { design: d } }); const c = await duplicateEntity<'figure'>(e.id); if (c) navigate(`m/figuren/${c.id}`); };
  return <div className="fg-editor">
    <section className="fg-buehne" aria-label="Bühne" data-effekt={d.effekt}>
      <div className="fg-kopfzeile"><LinkButton href="#/m/figuren" variant="geist" icon={BackIcon}>Vitrine</LinkButton><TextInput className="fg-name" aria-label="Name der Figur" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} />
        <span className="fg-werkzeuge"><IconButton icon={UndoIcon} label="Rückgängig" disabled={!past.current.length} onClick={() => step(past, future)} /><IconButton icon={RedoIcon} label="Wiederholen" disabled={!future.current.length} onClick={() => step(future, past)} /><IconButton icon={CopyIcon} label="Kopieren" onClick={() => void copy()} /><IconButton icon={PrintIcon} label="Papierminiatur drucken" onClick={() => setPrint(true)} /></span></div>
      {d.bild ? <Crop d={d} set={set} /> : <div className={`fg-figur ${view}`}><Figure design={d} view={view} fit="eng" animate title={e.name} /></div>}
      <div className="fg-fuss">
        {!d.bild && <><div className="segment" role="group" aria-label="Ansicht">{([['ganz', 'Figur'], ['portraet', 'Porträt'], ['token', 'Token'], ...(beast ? [] : [['oben', 'Von oben']] as const)] as const).map(([v, l]) => <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{l}</button>)}</div>
          {view === 'ganz' && <div className="segment" role="group" aria-label="Pose">{OPTIONS.pose!.filter(([v]) => !beast || v === 'stand' || v === 'gefallen').map(([v, l]) => <button type="button" key={v} aria-pressed={d.pose === v} onClick={() => set({ pose: v as Pose })}>{l}</button>)}</div>}</>}
        <div className="reihe fg-taten">{!d.bild && <Button icon={DiceIcon} onClick={() => set(randomDesign({ keep: kept(), spezies: beast ? d.spezies : undefined }))}>Neu würfeln</Button>}<Button variant="haupt" icon={UseIcon} onClick={() => setUse(true)}>Verwenden</Button></div>
      </div>
    </section>
    <section className="fg-pult" aria-label="Gestaltung">
      {d.bild ? <div className="stapel fg-felder"><h2>Eigenes Bild</h2><p className="leise">Ziehe das Bild unter dem Kreis zurecht. Token und Porträt werden daraus geschnitten.</p>
        <Field label="Zoom"><Slider label="Zoom" min={1} max={5} step={0.05} value={d.bildZoom ?? 1} onChange={(v) => set({ bildZoom: v }, 'zoom')} /></Field><Colors k="ring" d={d} set={set} /><Button icon={Icon} onClick={() => set({ bild: null })}>Lieber eine Figur gestalten</Button></div> : <>
        <nav className="fg-gruppen" aria-label="Teile der Figur">{groups.map((g) => { const I = ICONS[g.id]; return <button type="button" key={g.id} aria-current={g === group || undefined} onClick={() => setTab(g.id)}><I aria-hidden /><span>{g.name}</span>{locked.includes(g.id) && <LockIcon className="fg-schloss" aria-label="festgehalten" />}</button>; })}</nav>
        <div className="fg-felder stapel" key={group.id}>
          <header className="reihe"><h2>{group.name}</h2><Button size="klein" icon={DiceIcon} disabled={isLocked} onClick={() => set(randomPart(d, group.keys))}>Nur das würfeln</Button><Button size="klein" pressed={isLocked} icon={isLocked ? LockIcon : OpenIcon} onClick={() => setLocked(isLocked ? locked.filter((x) => x !== group.id) : [...locked, group.id])}>{isLocked ? 'Bleibt so' : 'Festhalten'}</Button></header>
          {group.id === 'kleidung' && <div><h3>Farbklang</h3><div className="reihe">{PALETTEN.map((p) => <button type="button" key={p.name} className="fg-klang" onClick={() => set(p.w)}><i>{[p.w.stoff, p.w.stoff2, p.w.umhangFarbe, p.w.akzent].map((c, i) => <b key={i} style={{ background: c }} />)}</i>{p.name}</button>)}</div></div>}
          {group.keys.map((k) => <Part key={k} k={k} d={d} set={set} />)}
          {group.id === 'volk' && <Toggle checked={d.spiegeln} onChange={(v) => set({ spiegeln: v })}>Schaut in die andere Richtung</Toggle>}
          {group.id === 'magie' && <div className="reihe"><Toggle checked={d.verwundet} onChange={(v) => set({ verwundet: v })}>Verwundet</Toggle><Toggle checked={d.unsichtbar} onChange={(v) => set({ unsichtbar: v })}>Durchscheinend</Toggle><Toggle checked={d.vergroessert} onChange={(v) => set({ vergroessert: v })}>Vergrößert</Toggle></div>}
        </div></>}
      <footer className="reihe fg-felder"><ConfirmButton onConfirm={() => void remove()}>Figur löschen</ConfirmButton></footer>
    </section>
    {use && <UseDialog e={e} d={d} set={set} onClose={() => setUse(false)} />}
    {print && <PrintSheet figures={[e]} onClose={() => setPrint(false)} />}
  </div>;
}
type SetFn = (d: Partial<Design>, key?: string) => void;
const beastly = (d: Design) => KREATUREN.includes(d.spezies);
const NEEDS: Partial<Record<Key, (d: Design) => boolean>> = { hoerner: (d) => !beastly(d) || d.spezies === 'drache', stoff: (d) => !beastly(d) || d.spezies === 'spinne', tattooFarbe: (d) => d.tattoo !== 'keins', hornFarbe: (d) => d.hoerner !== 'keine' || ['drachenbluetig', 'drache'].includes(d.spezies), umhangFarbe: (d) => d.umhang !== 'keiner' || d.kleidung === 'felle', fluegelFarbe: (d) => d.fluegel !== 'keine' || d.spezies === 'drache', wappen: (d) => ['schild', 'rundschild'].includes(d.links) || ['kette', 'platte'].includes(d.kleidung), haar: (d) => d.frisur !== 'glatze' || d.bart !== 'keiner', frisur: (d) => d.spezies !== 'drachenbluetig', bart: (d) => !['drachenbluetig', 'skelett'].includes(d.spezies), gesicht: (d) => !['drachenbluetig', 'skelett'].includes(d.spezies), ausdruck: (d) => !['drachenbluetig', 'skelett'].includes(d.spezies) };
function Part({ k, d, set }: { k: Key; d: Design; set: SetFn }) {
  if (NEEDS[k] && !NEEDS[k]!(d)) return null;
  if (k === 'groesse') return <Field label="Größe"><Slider label="Größe" min={0.85} max={1.15} step={0.01} value={d.groesse} onChange={(v) => set({ groesse: v }, k)} /></Field>;
  if (colorsFor(k)) return <Colors k={k} d={d} set={set} />;
  const many = k === 'zubehoer', pick = (v: string): Partial<Design> => (many ? { zubehoer: d.zubehoer.includes(v) ? d.zubehoer.filter((x) => x !== v) : [...d.zubehoer, v] } : k === 'spezies' ? { ...SPEZIES[v], spezies: v, ...(beastly(d) && !KREATUREN.includes(v) && !SPEZIES[v].augen ? { augen: '#5c3d23' } : {}), ...(SPEZIES[v].haut ? {} : { haut: '#d39a6a' }), ...(v === 'mensch' ? { frisur: d.frisur } : {}) } : k === 'effekt' && EFFEKTFARBE[v] ? { effekt: v, effektFarbe: EFFEKTFARBE[v] } : { [k]: v });
  return <div><h3>{TITLES[k]}</h3><div className={`fg-wahl${CLOSE[k] ? ' nah' : ''}`}>{OPTIONS[k]!.map(([v, l]) => <Thumb key={v} design={{ ...d, ...pick(v), ...(many ? { zubehoer: [v], umhang: 'keiner' } : {}), ...(CLOSE[k] ? { rechts: 'nichts', links: 'nichts' } : {}), ...(CLOSE[k] && k !== 'kopf' ? { kopf: 'nichts' } : {}), pose: 'stand', effekt: k === 'effekt' ? v : 'keiner' } as Design} zoom={CLOSE[k]} on={many ? d.zubehoer.includes(v) : d[k] === v} label={l} onClick={() => set(pick(v))} />)}</div></div>;
}
function Thumb({ design, zoom, on, label, onClick }: { design: Design; zoom?: number; on: boolean; label: string; onClick: () => void }) {
  const key = JSON.stringify(design), pic = useMemo(() => <Figure design={design} simple view={zoom ? 'portraet' : 'ganz'} fit="eng" zoom={zoom} title={label} />, [key]);
  return <button type="button" className="fg-bildwahl" aria-pressed={on} onClick={onClick}>{pic}<span>{label}</span></button>;
}
function Colors({ k, d, set }: { k: Key; d: Design; set: SetFn }) {
  const v = d[k] as string, list = colorsFor(k) ?? [];
  return <div><h3>{TITLES[k]}</h3><div className="fg-farben">{list.map((c, i) => <button type="button" key={c + i} style={{ background: c }} aria-label={`${TITLES[k]} ${i + 1}`} aria-pressed={c === v} onClick={() => set({ [k]: c })} />)}<label className="fg-eigene" title="Eigene Farbe"><input type="color" aria-label={`${TITLES[k]}: eigene Farbe`} value={v} onChange={(e) => set({ [k]: e.target.value }, k)} /></label></div></div>;
}
/** Own picture: drag it below the circle, wheel or slider zooms. */
function Crop({ d, set }: { d: Design; set: SetFn }) {
  const url = useAssetUrl(d.bild), [size, setSize] = useState<[number, number]>([1, 1]), start = useRef<[number, number, number, number] | null>(null), box = useRef<HTMLDivElement>(null), z = d.bildZoom ?? 1, x = d.bildX ?? 0.5, y = d.bildY ?? 0.5;
  // half of the visible part, as share of the picture: the circle never leaves it
  const m = Math.min(...size), hx = m / size[0] / z / 2, hy = m / size[1] / z / 2, clamp = (v: number, h: number) => Math.max(h, Math.min(1 - h, v)), cx = clamp(x, hx), cy = clamp(y, hy);
  const move = (dx: number, dy: number, from: [number, number]) => { const w = box.current?.clientWidth ?? 1; set({ bildX: clamp(from[0] - (dx / w) * hx * 2, hx), bildY: clamp(from[1] - (dy / w) * hy * 2, hy) }, 'schieben'); };
  return <div className="fg-zuschnitt" ref={box} style={{ borderColor: d.ring }} tabIndex={0} role="group" aria-label="Bildausschnitt, mit Pfeiltasten verschieben" onWheel={(e) => set({ bildZoom: Math.max(1, Math.min(5, z * (e.deltaY < 0 ? 1.08 : 0.93))) }, 'zoom')}
    onKeyDown={(e) => { const v = { ArrowLeft: [14, 0], ArrowRight: [-14, 0], ArrowUp: [0, 14], ArrowDown: [0, -14] }[e.key]; if (v) { e.preventDefault(); move(v[0], v[1], [cx, cy]); } }}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = [e.clientX, e.clientY, cx, cy]; }} onPointerMove={(e) => { const s = start.current; if (s) move(e.clientX - s[0], e.clientY - s[1], [s[2], s[3]]); }} onPointerUp={() => { start.current = null; }} onPointerCancel={() => { start.current = null; }}>
    {url && <img src={url} alt="Dein Bild" draggable={false} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} style={{ width: `${50 / hx}%`, height: `${50 / hy}%`, left: `${50 - (cx * 50) / hx}%`, top: `${50 - (cy * 50) / hy}%` }} />}
  </div>;
}

// ------------------------------------------------------------------ use it
function UseDialog({ e, d, set, onClose }: { e: Fig; d: Design; set: SetFn; onClose: () => void }) {
  const users = (useEntities(['character', 'npc', 'monster'] as any, { filter: (x: any) => x.data.figureId === e.id }) ?? []) as Entity<any>[], [who, setWho] = useState<Id | null>(null), [pic, setPic] = useState(true), [map, setMap] = useState<Id | null>(null), campaign = useCampaign(), target = useEntity(who);
  useEffect(() => { void db.entities.where('kind').equals('map').filter((m) => !m.deletedAt && m.campaignId === campaign?.id).toArray().then((l) => setMap((v) => v ?? l.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? null)); }, [campaign?.id]);
  const save = () => updateEntity<'figure'>(e.id, { data: { design: d } });
  const give = async () => { if (!who || !target) return; await save(); const r = await giveFigure(e.id, who, pic); if (r) toast(`${target.name} trägt jetzt diese Figur${r.tokens ? `, ${r.tokens} Token auf Karten sind neu` : ''}`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void r.undo() } }); setWho(null); };
  const place = async () => { if (!map) return; await save(); if (await putOnMap(e.id, map)) { onClose(); toast(`${e.name} steht auf der Karte`, { tone: 'gut', action: { label: 'Zum Spieltisch', run: () => navigate(`m/spieltisch/${map}`) } }); } };
  const hero = users.find((u) => u.kind === 'character' && u.data.inventory?.some((i: any) => i.equipped));
  return <Modal title={`${e.name} verwenden`} onClose={onClose}><div className="stapel" style={{ '--s': '20px' } as any}>
    <section className="stapel"><h3>Für einen Charakter, eine Person oder ein Monster</h3>
      <EntityPicker kind={['character', 'npc', 'monster']} allowCreate={false} value={who} onChange={(id) => setWho(id)} placeholder="Name suchen" exclude={users.map((u) => u.id)} />
      {who && <Toggle checked={pic} onChange={setPic}>Auch als Porträtbild einsetzen{target?.image ? ' (ersetzt das jetzige Bild)' : ''}</Toggle>}
      <div className="reihe"><Button variant="haupt" icon={UseIcon} disabled={!who} onClick={() => void give()}>Figur zuweisen</Button></div>
      {users.length > 0 && <div className="reihe"><span className="leise">Benutzt von</span>{users.map((u) => <span key={u.id} className="reihe"><EntityChip id={u.id} /><Button size="klein" variant="geist" onClick={() => void releaseFigure(u.id)}>Lösen</Button></span>)}</div>}
      {hero && <div className="reihe"><Button icon={Swords} onClick={() => void equip(d, hero).then((n) => { set(n); toast(`Zeigt jetzt, was ${hero.name} angelegt hat`); })}>Ausrüstung vom Bogen übernehmen</Button></div>}
      {users.some((u) => u.kind === 'character') && <Toggle checked={follows(e)} onChange={(v) => void updateEntity<'figure'>(e.id, { data: { gearFollows: v } as any })}>Zieht sich um, sobald sich am Bogen etwas ändert</Toggle>}
    </section>
    <section className="stapel"><h3>Auf eine Karte stellen</h3><EntityPicker kind="map" allowCreate={false} value={map} onChange={(id) => setMap(id)} placeholder="Karte suchen" /><div className="reihe"><Button icon={PinIcon} disabled={!map} onClick={() => void place()}>Als Token auf die Karte</Button></div></section>
  </div></Modal>;
}

// ------------------------------------------------------------------ paper miniatures
function PrintSheet({ figures, onClose }: { figures: Fig[]; onClose: () => void }) {
  const [n, setN] = useState<Record<Id, number>>(() => Object.fromEntries(figures.slice(0, 12).map((f) => [f.id, 1]))), all = figures.slice(0, 60), sheet = all.flatMap((f) => Array.from({ length: n[f.id] ?? 0 }, (_, i) => ({ f, i, of: n[f.id] })));
  useEffect(() => { document.documentElement.classList.add('fg-druckt'); return () => document.documentElement.classList.remove('fg-druckt'); }, []);
  return <><Modal title="Papierminiaturen" onClose={onClose} width={680} footer={<Button variant="haupt" icon={PrintIcon} disabled={!sheet.length} onClick={() => window.print()}>{sheet.length === 1 ? '1 Figur drucken' : `${sheet.length} Figuren drucken`}</Button>}>
    <div className="stapel"><p>Auf A4 in Originalgröße drucken (100 %), am besten auf festem Papier. Außen schneiden, an der gepunkteten Linie über dem Kopf falten, die beiden Füße übereinander kleben. Der Fuß passt auf ein Feld von 25 mm.</p>
      <div className="fg-auswahl">{all.map((f) => <div key={f.id}><Shown e={f} /><b>{f.name}</b><NumberInput label={`Anzahl ${f.name}`} min={0} max={20} value={n[f.id] ?? 0} onChange={(v) => setN({ ...n, [f.id]: Math.round(v) })} /></div>)}</div></div>
  </Modal>{createPortal(<div className="fg-bogen" aria-hidden>{sheet.map(({ f, i, of }) => <Mini key={f.id + i} f={f} label={of > 1 ? `${f.name} ${i + 1}` : f.name} />)}</div>, document.body)}</>;
}
function Mini({ f, label }: { f: Fig; label: string }) {
  const foot = (c: ReactNode, up?: boolean) => <div className={`fg-lasche${up ? ' oben' : ''}`}>{c}</div>, big = complete(f.data.design).vergroessert;
  return <div className={`fg-mini${big ? ' gross' : ''}`}>{foot(label, true)}<div className="fg-hinten"><Shown e={f} fit="hoehe" /></div><div className="fg-vorn"><Shown e={f} fit="hoehe" /></div>{foot(label)}</div>;
}
