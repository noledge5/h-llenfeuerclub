import BackIcon from '~icons/lucide/arrow-left';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ComponentType, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emit } from '@/core/bus';
import { zieheMit } from '@/core/gestalt';
import { createEntity, db, deleteEntity, newId, restoreEntity, setSetting } from '@/core/db';
import { useCampaignId, useEntities, useEntity, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { openPlayerWindow, setStage, useStage } from '@/core/stage';
import { toast } from '@/core/store';
import { isDice, roll } from '@/core/dice';
import type { Entity, Id, MapData, MapObject, Pt, Token, WeatherKind } from '@/core/types';
import { Button, EmptyState, IconButton, LinkButton, Modal, Segmented, Select, Slider, Toggle } from '@/ui';
import BoardIcon from '~icons/game-icons/checkered-diamond';
import SwordsIcon from '~icons/game-icons/crossed-swords';
import TorchIcon from '~icons/game-icons/torch';
import WallIcon from '~icons/game-icons/brick-wall';
import ChestIcon from '~icons/game-icons/locked-chest';
import FieldIcon from '~icons/game-icons/field';
import CloudIcon from '~icons/lucide/cloud-rain';
import CursorIcon from '~icons/lucide/mouse-pointer-2';
import EyeIcon from '~icons/lucide/eye';
import FitIcon from '~icons/lucide/maximize';
import FogIcon from '~icons/lucide/cloud-fog';
import HandIcon from '~icons/lucide/hand';
import CropIcon from '~icons/lucide/crop';
import CubeIcon from '~icons/lucide/box';
import KeysIcon from '~icons/lucide/keyboard';
import LeftIcon from '~icons/lucide/panel-left-open';
import MinusIcon from '~icons/lucide/minus';
import PencilIcon from '~icons/lucide/pencil';
import PingIcon from '~icons/lucide/radio';
import PlusIcon from '~icons/lucide/plus';
import RedoIcon from '~icons/lucide/redo-2';
import RightIcon from '~icons/lucide/panel-right-open';
import RulerIcon from '~icons/lucide/ruler';
import ScreenIcon from '~icons/lucide/monitor';
import ShapeIcon from '~icons/lucide/cone';
import UndoIcon from '~icons/lucide/undo-2';
import PictureIcon from '~icons/lucide/image-plus';
import PencilRulerIcon from '~icons/lucide/pencil-ruler';
import { findNext } from '@/core/faden';
import { mapFromPicture, place, startCombat, toggleDoor } from './aktionen';
import { FOREIGN } from './fremdkarte';
import { createExampleMap } from './beispiel';
import { hits, SHAPES, type Template } from './flaechen';
import { LeftBar } from './Links';
import type { Raum } from '@/modules/tisch3d/raum';
import type { Zeile } from '@/modules/kampf/aktionswerte';
import { canDrei, hasWeather, MapView } from './MapView';
import { explore } from './nebel';
import { ActionBar, RightBar, type Pick } from './Rechts';
import { visibleFor } from './sicht';
import { LIGHTS, SETTINGS, shinesOf, viewersOf, type Tisch, type TischEvents, type Tool, type ToolSettings } from './tisch';
import { change, redo, undo, useVerlauf } from './verlauf';
import { OBJECTS } from './zeichnen';
import './spieltisch.css';

const TOOLS: { id: Tool; name: string; /** the word under the icon */ kurz: string; key: string; icon: ComponentType<any> }[] = [
  { id: 'auswahl', name: 'Auswählen', kurz: 'Figuren', key: 'V', icon: CursorIcon }, { id: 'hand', name: 'Karte schieben', kurz: 'Schieben', key: 'H', icon: HandIcon },
  { id: 'messen', name: 'Messen', kurz: 'Messen', key: 'M', icon: RulerIcon }, { id: 'flaeche', name: 'Zauberfläche', kurz: 'Zauber', key: 'F', icon: ShapeIcon }, { id: 'zeichnen', name: 'Zeichnen', kurz: 'Zeichnen', key: 'Z', icon: PencilIcon }, { id: 'ping', name: 'Hierher zeigen', kurz: 'Zeigen', key: 'P', icon: PingIcon },
  { id: 'nebel', name: 'Nebel', kurz: 'Nebel', key: 'N', icon: FogIcon }, { id: 'licht', name: 'Licht', kurz: 'Licht', key: 'L', icon: TorchIcon }, { id: 'wand', name: 'Wände und Türen', kurz: 'Wände', key: 'W', icon: WallIcon }, { id: 'zone', name: 'Gelände', kurz: 'Gelände', key: 'G', icon: FieldIcon }, { id: 'objekt', name: 'Objekte', kurz: 'Objekte', key: 'O', icon: ChestIcon },
];
/** Playing needs six tools. The ones that change the map itself lie behind "Gestalten". */
const PLAY = TOOLS.slice(0, 6), BUILD = TOOLS.slice(6);
export const WEATHER: { value: WeatherKind; label: string }[] = [{ value: 'klar', label: 'Klar' }, { value: 'wolkig', label: 'Wolkig' }, { value: 'regen', label: 'Regen' }, { value: 'gewitter', label: 'Gewitter' }, { value: 'schnee', label: 'Schnee' }, { value: 'nebel', label: 'Nebelschwaden' }, { value: 'sturm', label: 'Sturm' }, { value: 'asche', label: 'Ascheregen' }];
const COLORS = ['#ff8a3c', '#f0585c', '#ffd36b', '#74d39a', '#8fd8ff', '#8fb6ff', '#b9a1ff', '#f3eada'];
const KEYS: [string, string][] = [['V, H, M, F, Z, P', 'Auswählen, Schieben, Messen, Fläche, Zeichnen, Zeigen'], ['N, L, W, G, O', 'Nebel, Licht, Wände, Gelände, Objekte'], ['Leertaste halten', 'Karte schieben, beim Ziehen: Wegpunkt'], ['Mausrad, +, −, 0', 'Zoom, ganze Karte'], ['Pfeiltasten', 'Figur ein Feld bewegen'], ['Umschalt + Klick', 'Mehrere Figuren wählen'], ['Alt + Klick', 'Ping, beim Ziehen: durch Wände'], ['Strg beim Ziehen', 'Frei ablegen, ohne Raster'], ['R, Umschalt + R', 'Figur drehen'], ['X', 'Verstecken oder zeigen'], ['3', 'Flache Karte oder 3D-Ansicht'], ['Q, E, Bild auf, Bild ab', 'In 3D: drehen und neigen'], ['Strg + D', 'Duplizieren'], ['Strg + G', 'Gruppieren oder lösen'], ['Entf', 'Vom Tisch nehmen'], ['Strg + Z, Strg + Y', 'Rückgängig, Wiederholen'], ['T', 'Im Kampf: weiter zum nächsten Zug'], ['Esc', 'Abbrechen']];
const wide = () => innerWidth > 1000;
/** Room for both side panels and still a map worth the name. */
const both = () => innerWidth > 1240;
type Fight = typeof import('@/modules/kampf/AmTisch');
const fightFiles = import.meta.glob<Fight>('../kampf/AmTisch.tsx'), part = <K extends 'Taten' | 'Angriff' | 'Zug'>(k: K) => (Object.values(fightFiles)[0] ? lazy(async () => ({ default: (await Object.values(fightFiles)[0]())[k] as ComponentType<any> })) : null);
/** The fight module brings attacks and turns to the table. */
const Taten = part('Taten'), Angriff = part('Angriff'), Zug = part('Zug');
const barFiles = import.meta.glob<{ Leiste: ComponentType<any> }>('../tisch3d/Leiste.tsx');
const Leiste = Object.values(barFiles)[0] ? lazy(async () => ({ default: (await Object.values(barFiles)[0]()).Leiste })) : null;
/** Arrow keys follow the picture when the table is turned. */
const along = (turn: number, dx: number, dy: number): Pt => { let [x, y] = [dx, dy]; for (let i = ((Math.round(turn / 90) % 4) + 4) % 4; i > 0; i--) [x, y] = [y, -x]; return [x || 0, y || 0]; };

export default function Spieltisch({ id }: ModuleViewProps) {
  const campaign = useCampaignId();
  const maps = useEntities('map', { scope: 'kampagne' });
  /** A running fight wins, then the scene if it is new, then the map that was open last, then the map of the scene to come. */
  const last = useLiveQuery(async () => {
    const of = (kind: string, f: (e: any) => boolean) => db.entities.where('[campaignId+kind]').equals([campaign ?? '', kind]).filter((e) => !e.deletedAt && f(e)).first() as Promise<Entity<any> | undefined>;
    const fight = campaign ? await of('combat', (c) => (c.data.status === 'laeuft' || c.data.status === 'pause') && !!c.data.mapId) : undefined; if (fight) return { v: fight.data.mapId as Id };
    const c = campaign ? ((await db.entities.get(campaign)) as Entity<'campaign'> | undefined) : undefined, scene = c?.data.currentSceneId ? ((await db.entities.get(c.data.currentSceneId)) as Entity<'scene'> | undefined) : undefined;
    const seen = (await db.kv.get(`spieltisch:szene:${campaign}`))?.value as Id | undefined;
    const latest = (await db.kv.get(`spieltisch:letzte:${campaign}`))?.value as Id | undefined;
    return { v: scene?.data.mapId && scene.id !== seen ? scene.data.mapId : latest ?? (campaign ? (await findNext(campaign)).scene?.data.mapId ?? undefined : undefined) };
  }, [campaign]);
  const map = useEntity<'map'>(id);
  useEffect(() => { if (id && map && !map.deletedAt) void setSetting(`spieltisch:letzte:${campaign}`, id).then(async () => { const c = campaign ? await db.entities.get(campaign) : undefined; if ((c as Entity<'campaign'> | undefined)?.data.currentSceneId) await setSetting(`spieltisch:szene:${campaign}`, (c as Entity<'campaign'>).data.currentSceneId); }); }, [id, !!map, campaign]);
  useEffect(() => { if (id || !maps?.length || !last) return; navigate(`m/spieltisch/${maps.find((m) => m.id === last.v)?.id ?? maps[0].id}`, true); }, [id, maps, last]);
  if (!id) return maps && !maps.length ? <Empty campaign={campaign} /> : null;
  if (!map || map.deletedAt) return maps ? <div className="st-leer"><EmptyState icon={BoardIcon} title="Diese Karte liegt nicht auf dem Tisch" action={<LinkButton href="#/m/spieltisch">Andere Karte öffnen</LinkButton>}>Sie wurde gelöscht oder gehört zu einem anderen Gerät.</EmptyState></div> : null;
  return <Table key={map.id} map={map} />;
}

export async function openExample(campaign: Id | null) { const m = await createExampleMap(campaign); navigate(`m/spieltisch/${m.id}`); }
function Empty({ campaign }: { campaign: Id | null }) {
  const [busy, setBusy] = useState(false);
  const run = (f: () => Promise<unknown>) => { setBusy(true); void f().catch((e) => { console.error(e); toast('Das hat nicht geklappt.', { tone: 'gefahr' }); }).finally(() => setBusy(false)); };
  return <div className="st-leer"><div className="st-tor" aria-hidden><BoardIcon /></div>
    <h1>Der Tisch ist gedeckt</h1><p>Öffne die Krypta unter der Kapelle und probiere Licht, Türen und Figuren sofort aus. Oder nimm eine eigene Karte.</p>
    <div className="reihe"><Button variant="haupt" size="gross" icon={TorchIcon} disabled={busy} onClick={() => run(() => openExample(campaign))}>{busy ? 'Wird gemalt …' : 'Beispielkarte öffnen'}</Button><PictureButton campaign={campaign} /><Button size="gross" icon={PlusIcon} onClick={() => run(() => newMap(campaign))}>Leere Karte</Button></div>
  </div>;
}
async function openPicture(f: File, campaign: Id | null) { try { navigate(`m/spieltisch/${(await mapFromPicture(f, campaign)).id}`); } catch (e) { toast(`Diese Karte lässt sich nicht öffnen. ${(e as Error).message}`, { tone: 'gefahr' }); } }
export async function newMap(campaign: Id | null) { const m = await createEntity('map', { name: 'Neue Karte', campaignId: campaign, data: { type: 'dungeon' } }); navigate(`m/spieltisch/${m.id}`); }
export function PictureButton({ campaign, small }: { campaign: Id | null; small?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return <><Button size={small ? 'klein' : 'gross'} icon={PictureIcon} onClick={() => input.current?.click()}>Bild als Karte</Button><input ref={input} type="file" accept="image/*,.dd2vtt,.uvtt,.df2vtt" aria-label="Kartenbild oder Datei aus Dungeondraft" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void openPicture(f, campaign); }} /></>;
}

const Werkzeug = ({ icon: I, label, pressed, onClick, children }: { icon: ComponentType<any>; label: string; pressed?: boolean; onClick: () => void; children: string }) => <button type="button" className="knopf geist" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}><I aria-hidden /><small>{children}</small></button>;
function Table({ map }: { map: Entity<'map'> }) {
  const id = map.id, m = map.data, campaign = useCampaignId(), stage = useStage(), hist = useVerlauf(id);
  const [table, setTable] = useState<Tisch | null>(null), [raum, setRaum] = useState<Raum | null>(null), [deep, setDeep] = useSetting<boolean>('tisch3d:an', false), drei = deep && canDrei();
  const flip = () => { if (!canDrei()) { toast('Dieser Browser kann hier kein 3D zeichnen. Die flache Karte kann alles, was du zum Spielen brauchst.'); return; } table?.cancel(); setDeep(!deep); };
  const [tool, setTool] = useState<Tool>('auswahl');
  const [bauen, setBauen] = useState(false);
  useEffect(() => { if (tool !== 'auswahl' && tool !== 'hand') setBauen(BUILD.some((t) => t.id === tool)); }, [tool]);
  const [saved, setSaved] = useSetting<Partial<ToolSettings>>('spieltisch:werkzeug', {});
  const set = useMemo(() => ({ ...SETTINGS, ...saved }), [saved]);
  const [sel, setSel] = useState<Id[]>([]), [pick, setPick] = useState<Pick>(null);
  const [left, setLeft] = useState(both), [right, setRight] = useState(wide), [help, setHelp] = useState(false), [preview, setPreview] = useState(false), [weather, setWeather] = useState(false);
  // turning a tablet upright would leave both side panels lying over the map
  useEffect(() => { let was = wide(), two = both(); const f = () => { const now = wide(), n2 = both(); if (two && !n2) setLeft(false); if (was && !now) { setLeft(false); setRight(false); } was = now; two = n2; }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const patch = (p: Partial<ToolSettings>) => setSaved({ ...saved, ...p });
  const tokens = m.tokens.filter((t) => sel.includes(t.id)), one = tokens.length === 1 ? tokens[0] : undefined;
  const entity = useEntity<any>(one?.entityId);

  useEffect(() => { table?.setTool(tool, set); }, [table, tool, set]);
  const speed = entity?.kind === 'character' ? entity.data.speed : entity?.data?.speed?.gehen ?? entity?.data?.speed?.fliegen;
  useEffect(() => { table?.setSpeed(one ? Math.floor((Number(speed) || 9) / (m.grid.unit || 1.5)) : 0); }, [table, one?.id, speed, m.grid.unit]);

  // the table is the place where the group explores: remember what they have seen
  useEffect(() => {
    if (!m.vision) return;
    const t = setTimeout(() => { const v = viewersOf(m), s = shinesOf(m); if (!v.length) return; const text = explore(m.fog.explored, m.w, m.h, (x, y) => visibleFor(v, s, m.ambient, x, y)); if (text) void change(id, '', (d) => { d.fog = { ...d.fog, explored: text }; }, { undo: false }); }, 120);
    return () => clearTimeout(t);
  }, [m.vision, m.tokens, m.walls, m.lights, m.ambient, m.fog.explored]);
  // hit points and conditions of heroes always follow the character sheet
  const sheets = useLiveQuery(async () => ((await db.entities.bulkGet(m.tokens.filter((t) => t.side === 'held' && t.entityId).map((t) => t.entityId!))) as Entity<any>[]).filter((e) => e?.kind === 'character'), [m.tokens.map((t) => t.entityId).join()]);
  useEffect(() => {
    const stale = (t: Token) => { const e = sheets?.find((s) => s.id === t.entityId); if (!e) return null; const c = (e.data.conditions ?? []).map((k: any) => k.id); return t.hp !== e.data.hp || t.maxHp !== e.data.maxHp || JSON.stringify(t.conditions ?? []) !== JSON.stringify(c) ? { hp: e.data.hp, maxHp: e.data.maxHp, conditions: c } : null; };
    if (sheets?.length && m.tokens.some(stale)) void change(id, '', (d) => { for (const t of d.tokens) Object.assign(t, stale(t) ?? {}); }, { undo: false });
  }, [sheets]);

  // ---- an attack on its way: who, what, against whom
  const [tat, setTat] = useState<{ von: Id; z: Zeile; n: number; vorwahl?: Id[]; flaeche?: Id } | null>(null), [ziel, setZiel] = useState<Id | null>(null), [tipp, setTipp] = useState<{ id: Id; n: number }>();
  const now = useRef({ tat, m }), waits = useRef<{ von: Id; z: Zeile } | null>(null); now.current = { tat, m };
  const greifAn = (von: Id, z: Zeile, more: { vorwahl?: Id[]; flaeche?: Id } = {}) => { setZiel(null); setTipp(undefined); setPick(null); setTat({ von, z, n: Date.now(), ...more }); setSel([von]); table?.select([von]); setTool('auswahl'); setRight(true); if (!both()) setLeft(false); };
  const fertig = () => { const f = tat?.flaeche; setTat(null); setZiel(null); if (f) void change(id, 'Fläche entfernt', (d) => { d.templates = d.templates?.filter((k) => k.id !== f); }, { undo: false }); if (!wide()) setRight(false); };
  const tue = (von: Token, z: Zeile) => {
    const a = z.a, cell = m.grid.unit || 1.5, others = m.tokens.filter((t) => t.id !== von.id && !t.dead);
    if (a.area && !a.attack) {
      if (a.area.shape === 'aura' && a.save) { greifAn(von.id, z, { vorwahl: hits({ id: '', shape: 'aura', x: von.x, y: von.y, size: a.area.size / cell + von.size / 2, angle: 0, color: '' } as Template, others).map((t) => t.id) }); return; }
      waits.current = a.save ? { von: von.id, z } : null;
      patch({ shape: a.area.shape, size: a.area.size / cell, width: (a.area.width ?? 1.5) / cell }); setTool('flaeche'); toast(`${a.name}: Zieh die Fläche auf die Karte.`); return;
    }
    if (others.length) { greifAn(von.id, z); return; }
    // nobody there to hit: just the dice
    if (a.attack) roll(`1d20${a.attack.bonus < 0 ? '' : '+'}${a.attack.bonus}`, { label: `${von.name}: ${a.name}`, by: von.name });
    else a.damage?.forEach((x) => isDice(x.dice) && roll(x.dice, { label: a.name, by: von.name }));
  };
  useEffect(() => { table?.setAim(tat ? { from: tat.von, to: ziel ? [ziel] : [] } : null); }, [table, tat, ziel]);
  useEffect(() => { if (tat && !m.tokens.some((t) => t.id === tat.von)) setTat(null); }, [m.tokens]);
  useEffect(() => { if (tool !== 'flaeche') waits.current = null; }, [tool]);

  const events: Partial<TischEvents> = useMemo(() => ({
    select: (ids) => {
      const { tat: t } = now.current;
      // while somebody attacks, a tap names the target
      if (t) { const other = ids.find((x) => x !== t.von); if (other && !now.current.m.tokens.find((k) => k.id === other)?.dead) { if (t.z.a.attack || !t.z.a.save) setZiel(other); setTipp({ id: other, n: Date.now() }); } table?.select([t.von]); return; }
      setSel(ids); if (ids.length) setPick(null); },
    door: (w) => void toggleDoor(id, w.id), light: (k) => { setPick({ k: 'licht', id: k }); setSel([]); table?.select([]); if (wide()) setRight(true); },
    object: (o) => { setPick({ k: 'objekt', id: o.id }); setSel([]); setRight(true); },
    template: (t, on) => { const w = waits.current; if (w) { waits.current = null; greifAn(w.von, w.z, { vorwahl: on.filter((k) => !k.dead && k.id !== w.von).map((k) => k.id), flaeche: t.id }); return; } setPick({ k: 'flaeche', id: t.id }); setSel([]); setRight(true); setTool('auswahl'); },
    moved: (t, path) => {
      emit('map.entered', { mapId: id, tokenId: t.id, name: t.name, x: t.x, y: t.y });
      if (t.side !== 'held') return;
      void change(id, '', (d) => { const text = exploreWay(d, t.id, path); if (text) d.fog = { ...d.fog, explored: text }; }, { undo: false });
      void db.entities.get(id).then((e) => { const trap = (e?.data.objects as MapObject[] | undefined)?.find((o) => o.type === 'falle' && (o.state ?? 'scharf') === 'scharf' && onWay(path, o)); if (trap) toast(`${t.name} betritt: ${trap.name}`, { tone: 'gefahr', action: { label: 'Auslösen', run: () => { void change(id, 'Falle ausgelöst', (d) => { const o = d.objects?.find((k) => k.id === trap.id); if (o) { o.state = 'ausgelöst'; o.hidden = false; } }); emit('map.object', { mapId: id, objectId: trap.id, name: trap.name, state: 'ausgelöst' }); setPick({ k: 'objekt', id: trap.id }); setRight(true); } } }); });
    },
  }), [id, table]);

  // ---- actions on the selection
  const select = useCallback((ids: Id[]) => { setTat(null); setZiel(null); setSel(ids); setPick(null); table?.select(ids); }, [table]);
  const edit = (label: string, fn: (t: Token) => void) => { const s = new Set(sel); return change(id, label, (d) => { d.tokens.filter((t) => s.has(t.id)).forEach(fn); }); };
  const remove = () => { if (!sel.length) return; const s = new Set(sel); void change(id, 'Vom Tisch genommen', (d) => { d.tokens = d.tokens.filter((t) => !s.has(t.id)); d.lights = d.lights.filter((l) => !l.tokenId || !s.has(l.tokenId)); }); select([]); };
  const duplicate = () => { const s = new Set(sel), fresh: Id[] = []; void change(id, 'Dupliziert', (d) => { for (const t of d.tokens.filter((k) => s.has(k.id))) { const n = newId(); fresh.push(n); d.tokens.push({ ...structuredClone(t), id: n, groupId: null, x: Math.min(d.w - 0.5, t.x + t.size), name: nextName(t.name, d.tokens) }); } }).then(() => select(fresh)); };
  const group = () => { if (tokens.length < 2) return; const same = tokens.every((t) => t.groupId && t.groupId === tokens[0].groupId), g = same ? null : newId(); void edit(same ? 'Gruppe gelöst' : 'Gruppiert', (t) => { t.groupId = g; }); };
  const hide = () => { const h = !tokens.every((t) => t.hidden); void edit(h ? 'Versteckt' : 'Aufgedeckt', (t) => { t.hidden = h; }); };
  const nudge = (ax: number, ay: number) => { if (!table) return; const [dx, dy] = raum ? along(raum.heading, ax, ay) : [ax, ay]; void change(id, 'Bewegt', (d) => { for (const t of d.tokens) { if (!sel.includes(t.id)) continue; const to: Pt = [t.x + dx, t.y + dy]; if (to[0] < 0 || to[1] < 0 || to[0] > d.w || to[1] > d.h) continue; const way = table.route([t.x, t.y], to); if (way && way.length === 2) [t.x, t.y] = to; } zieheMit(d.tokens, sel); }); };
  /** Chooses a figure and brings it into view if it is not there already. */
  const show1 = (tid: Id) => { select([tid]); const t = now.current.m.tokens.find((k) => k.id === tid); if (t && table && !table.sees(t.x, t.y)) table.look(t.x, t.y); };
  const step = (back: boolean) => void (back ? undo(id) : redo(id)).then((l) => l && toast(`${back ? 'Zurückgenommen' : 'Wiederholt'}: ${l}`));

  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    const el = e.target as HTMLElement;
    if (el.closest?.('input, textarea, select, [contenteditable], [role=dialog]') || preview && e.key !== 'Escape') return;
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, t = !ctrl && !e.altKey && TOOLS.find((q) => q.key.toLowerCase() === k);
    const done = () => { e.preventDefault(); };
    if (ctrl && k === 'z') { done(); step(!e.shiftKey); } else if (ctrl && k === 'y') { done(); step(false); }
    else if (ctrl && k === 'd' && sel.length) { done(); duplicate(); } else if (ctrl && k === 'g') { done(); group(); } else if (ctrl) return;
    else if (e.key === ' ' && !el.closest?.('button, a')) { done(); if (table?.dragging()) { if (!e.repeat) table.waypoint(); } else table?.setSpace(true); }
    else if (e.key === 'Escape') { if (preview) setPreview(false); else if (!table?.cancel()) { if (tat) fertig(); else if (tool !== 'auswahl') setTool('auswahl'); else { select([]); setPick(null); } } }
    else if (e.key === 'Enter' && !el.closest?.('button, a')) table?.finish();
    else if (e.key === 'Delete' || e.key === 'Backspace') { done(); remove(); }
    else if (e.key.startsWith('Arrow') && sel.length) { done(); nudge(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0); }
    else if (k === 'r' && sel.length) void edit('Gedreht', (q) => { q.rotation = (((q.rotation ?? 0) + (e.shiftKey ? -45 : 45)) % 360 + 360) % 360; });
    else if (k === 'x' && sel.length) hide(); else if (k === '+') table?.zoomBy(1.25); else if (k === '-') table?.zoomBy(0.8); else if (k === '0') table?.fit(); else if (k === '?') setHelp(true);
    else if (k === '3') flip(); else if (raum && (k === 'q' || k === 'e')) raum.turn(k === 'q' ? -45 : 45); else if (raum && (e.key === 'PageUp' || e.key === 'PageDown')) { done(); raum.tilt(e.key === 'PageUp' ? 8 : -8); }
    else if (t) setTool(t.id);
  };
  useEffect(() => { const d = (e: KeyboardEvent) => keys.current(e), u = (e: KeyboardEvent) => { if (e.key === ' ') table?.setSpace(false); }; addEventListener('keydown', d); addEventListener('keyup', u); return () => { removeEventListener('keydown', d); removeEventListener('keyup', u); }; }, [table]);

  const drop = async (e: React.DragEvent) => {
    const eid = e.dataTransfer.getData('text/hfc-entity'), file = e.dataTransfer.files[0];
    if (!eid && !file) return;
    e.preventDefault();
    if (file) { if (file.type.startsWith('image/') || FOREIGN.test(file.name)) await openPicture(file, campaign); return; }
    const x = await db.entities.get(eid); if (x && table) put(x, table.fromClient(e.clientX, e.clientY));
  };
  const put = (e: Entity<any>, at?: Pt) => { if (e.kind === 'map') { navigate(`m/spieltisch/${e.id}`); return; } void place(id, e, at ?? table?.centre() ?? [m.w / 2, m.h / 2]).then((t) => { if (t) { setTool('auswahl'); select([t]); } }); };
  const live = stage.mode === 'karte' && stage.mapId === id;
  const show = () => { if (live) { void setStage({ mode: 'titel', mapId: null }); toast('Die Karte ist vom Spielerbildschirm genommen.'); return; } void setStage({ mode: 'karte', mapId: id, camera: null, raum: drei }); toast('Diese Karte ist jetzt auf dem Spielerbildschirm.', { tone: 'gut', action: { label: 'Fenster öffnen', run: () => { openPlayerWindow(); } } }); };
  const crop = () => { if (!table) return; void setStage(raum ? { raum: true, camera: raum.view() } : { raum: false, camera: table.section() }); toast('Die Gruppe sieht jetzt genau deinen Ausschnitt.', { action: { label: 'Ganze Karte', run: () => void setStage({ camera: null }) } }); };
  const pickTool = (t: Tool) => { setTool(t); if (t !== 'licht') { if (pick?.k === 'licht') setPick(null); if (table) table.picked = null; } };

  return <div className={`st${left && !preview ? ' links' : ''}${right && !preview ? ' rechts' : ''}`}>
    {left && !preview && <LeftBar map={map} campaign={campaign} onPut={(e) => { put(e); if (!wide()) setLeft(false); }} onClose={() => setLeft(false)} />}
    <div className="st-mitte" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      {preview ? <MapView key="s" mapId={id} role="spieler" camera={null} drei={drei} /> : <MapView key="d" mapId={id} role="dm" events={events} onReady={setTable} drei={drei} onRaum={setRaum} />}
      {preview ? <div className="st-bedienung st-vorschau"><EyeIcon aria-hidden /><b>So sieht es die Gruppe</b><Button size="klein" onClick={() => setPreview(false)}>Zurück zur Leitung</Button></div> : <>
        <div className="st-bedienung st-oben-leiste">
          {!left && <IconButton icon={LeftIcon} label="Bibliothek zeigen" onClick={() => { setLeft(true); if (!both()) setRight(false); }} />}
          <div className="st-werkzeuge" role="toolbar" aria-label="Werkzeuge">{(bauen ? BUILD : PLAY).map((t, i) => <span key={t.id} className={!bauen && i === 2 ? 'st-luecke' : undefined}><Werkzeug icon={t.icon} label={`${t.name} (${t.key})`} pressed={tool === t.id} onClick={() => pickTool(t.id)}>{t.kurz}</Werkzeug></span>)}
            {bauen ? <><span><Werkzeug icon={CloudIcon} label={hasWeather ? 'Tageslicht und Wetter' : 'Tageslicht'} pressed={weather} onClick={() => setWeather(!weather)}>{hasWeather ? 'Wetter' : 'Tageslicht'}</Werkzeug></span><span className="st-luecke"><Werkzeug icon={BackIcon} label="Zurück zu den Werkzeugen zum Spielen" onClick={() => { setBauen(false); setWeather(false); pickTool('auswahl'); }}>Fertig</Werkzeug></span></>
              : <span className="st-luecke"><Werkzeug icon={PencilRulerIcon} label="Karte gestalten: Nebel, Licht, Wände, Gelände, Objekte, Wetter" onClick={() => { setBauen(true); pickTool('auswahl'); }}>Gestalten</Werkzeug></span>}</div>
          {!right && <IconButton icon={RightIcon} label="Details zeigen" onClick={() => { setRight(true); if (!both()) setLeft(false); }} />}
        </div>
        {(tool !== 'auswahl' && tool !== 'hand' && tool !== 'ping' && tool !== 'messen' || weather) && <div className="st-bedienung st-optionen">
          {weather && <><label className="st-regler"><span>Tageslicht {Math.round(m.ambient * 100)} %</span><Slider label="Tageslicht" value={Math.round(m.ambient * 100)} step={5} onChange={(v) => void change(id, 'Tageslicht', (d) => { d.ambient = v / 100; })} /></label>{hasWeather && <Select label="Wetter" value={m.weather ?? 'klar'} options={WEATHER} onChange={(v) => void change(id, 'Wetter', (d) => { d.weather = v; })} />}</>}
          <Options tool={tool} set={set} patch={patch} map={map} />
        </div>}
        {raum && Leiste && <Suspense fallback={null}><Leiste raum={raum} map={m} live={live} picked={one?.id} /></Suspense>}
        <div className="st-bedienung st-kamera">{Leiste && <IconButton size="klein" icon={CubeIcon} label={drei ? 'Flache Karte (3)' : '3D-Ansicht (3)'} pressed={drei} onClick={flip} />}<IconButton size="klein" icon={PlusIcon} label="Näher (+)" onClick={() => table?.zoomBy(1.3)} /><IconButton size="klein" icon={MinusIcon} label="Weiter weg (−)" onClick={() => table?.zoomBy(0.77)} /><IconButton size="klein" icon={FitIcon} label="Ganze Karte (0)" onClick={() => table?.fit()} /><IconButton size="klein" icon={KeysIcon} label="Tastenkürzel (?)" onClick={() => setHelp(true)} /></div>
        {!!m.levels?.length && <Decks map={map} live={stage.mode === 'karte' ? stage.mapId : null} raum={drei} />}
        <div className="st-bedienung st-unten">
          {tokens.length > 0 && <ActionBar tokens={tokens} taten={one && Taten && <Suspense fallback={null}><Taten key={one.id} token={one} entity={entity} onTat={(z: Zeile) => tue(one, z)} /></Suspense>} onHide={hide} onDuplicate={duplicate} onGroup={group} onDelete={remove} onTurn={() => void edit('Gedreht', (t) => { t.rotation = ((t.rotation ?? 0) + 45) % 360; })} />}
          <div className="st-schnell">
            {m.back && <LinkButton icon={BackIcon} href={m.back.href}>{m.back.label}</LinkButton>}
            <IconButton icon={UndoIcon} label={hist.undo ? `Rückgängig: ${hist.undo}` : 'Rückgängig'} disabled={!hist.undo} onClick={() => step(true)} /><IconButton icon={RedoIcon} className="st-vor" label={hist.redo ? `Wiederholen: ${hist.redo}` : 'Wiederholen'} disabled={!hist.redo} onClick={() => step(false)} />
            <Button icon={EyeIcon} onClick={() => { table?.cancel(); setTable(null); setPreview(true); }} aria-label="Spielersicht" title="Spielersicht"><span className="st-wort">Spielersicht</span></Button>
            <Button icon={ScreenIcon} pressed={live} onClick={show} aria-label={live ? 'Auf Beamer' : 'Auf Beamer zeigen'} title={live ? 'Auf Beamer' : 'Auf Beamer zeigen'}><span className="st-wort">{live ? 'Auf Beamer' : 'Auf Beamer zeigen'}</span></Button>{live && <Button icon={CropIcon} onClick={crop} aria-label="Ausschnitt zeigen" title="Die Gruppe sieht genau deinen Ausschnitt"><span className="st-wort">Ausschnitt zeigen</span></Button>}
            {Zug ? <Suspense fallback={null}><Zug mapId={id} start={() => void startCombat(map, sel)} onDran={show1} /></Suspense> : <Button variant="haupt" icon={SwordsIcon} onClick={() => void startCombat(map, sel)}>Kampf</Button>}
          </div>
        </div>
      </>}
    </div>
    {right && !preview && <RightBar map={map} tokens={tokens} entity={entity} pick={pick} table={table} set={set} patch={patch} onPick={setPick} onSelect={(ids) => show1(ids[0])}
      angriff={tat && Angriff && <Suspense fallback={null}><Angriff key={tat.n} mapId={id} tokens={m.tokens} von={tat.von} zeile={tat.z} ziel={ziel} tipp={tipp} vorwahl={tat.vorwahl} abstand={(a: Id, b: Id) => { const [x, y] = [a, b].map((k) => m.tokens.find((t) => t.id === k)); return x && y && table ? Math.round(table.reachTo(x, y) * (m.grid.unit || 1.5) * 10) / 10 : undefined; }} onZiel={setZiel} onDone={fertig} /></Suspense>} onClose={() => setRight(false)} onDelete={() => { void deleteEntity(id); toast(`${map.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => { void restoreEntity(id); navigate(`m/spieltisch/${id}`); } } }); navigate('m/spieltisch'); }} />}
    {help && <Modal title="Tastenkürzel am Tisch" onClose={() => setHelp(false)} width={560}><dl className="st-tasten">{KEYS.map(([k, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd></div>)}</dl></Modal>}
  </div>;
}
/** Maps that lie above each other. Only the game master's own table changes, the group sees another deck when it is sent there. */
function Decks({ map, live, raum }: { map: Entity<'map'>; live?: Id | null; raum: boolean }) {
  const maps = useEntities('map', { scope: 'kampagne' }), list = (map.data.levels ?? []).filter((l) => l.mapId === map.id || maps?.some((x) => x.id === l.mapId)), heroes = (id: Id) => maps?.find((x) => x.id === id)?.data.tokens.filter((t) => t.side === 'held' && !t.dead).length ?? 0;
  if (list.length < 2) return null;
  const go = (l: (typeof list)[number]) => { navigate(`m/spieltisch/${l.mapId}`); if (live && live !== l.mapId && list.some((k) => k.mapId === live)) toast(`Die Gruppe sieht weiter: ${list.find((k) => k.mapId === live)?.name}`, { action: { label: `${l.name} zeigen`, run: () => void setStage({ mode: 'karte', mapId: l.mapId, camera: null, raum }) } }); };
  return <nav className="st-bedienung st-decks" aria-label="Decks">{list.map((l) => { const n = heroes(l.mapId); return <button key={l.id} type="button" aria-current={l.mapId === map.id ? 'page' : undefined} onClick={() => l.mapId !== map.id && go(l)}>{l.name}{!!n && <i title={n === 1 ? 'Ein Held ist hier' : `${n} aus der Gruppe sind hier`}>{n}</i>}{live === l.mapId && <EyeIcon aria-label="Auf dem Beamer" />}</button>; })}</nav>;
}
/** What a hero sees on the way, not only at its end. */
function exploreWay(d: MapData, tokenId: Id, path: Pt[]): string | undefined {
  if (!d.vision) return undefined;
  let text: string | undefined;
  for (let i = 1; i < path.length; i++) for (const n = Math.max(1, Math.ceil(Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) / 2)), [a, b] = [path[i - 1], path[i]], s = { k: 1 }; s.k <= n; s.k++) {
    const x = a[0] + ((b[0] - a[0]) * s.k) / n, y = a[1] + ((b[1] - a[1]) * s.k) / n, m = { ...d, tokens: d.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) }, v = viewersOf(m), l = shinesOf(m);
    text = explore(text ?? d.fog.explored, d.w, d.h, (px, py) => visibleFor(v, l, d.ambient, px, py)) ?? text;
  }
  return text;
}
export const onWay = (path: Pt[], o: { x: number; y: number }) => path.some((a, i) => { const b = path[i + 1] ?? a, dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((o.x - a[0]) * dx + (o.y - a[1]) * dy) / l)) : 0; return Math.hypot(o.x - a[0] - t * dx, o.y - a[1] - t * dy) < 0.5; });
export function nextName(name: string, all: Token[]) { const base = name.replace(/ \d+$/, ''), n = Math.max(1, ...all.map((t) => (t.name.startsWith(base) ? Number(/ (\d+)$/.exec(t.name)?.[1] ?? 1) : 0))); return `${base} ${n + 1}`; }

function Options({ tool, set, patch, map }: { tool: Tool; set: ToolSettings; patch: (p: Partial<ToolSettings>) => void; map: Entity<'map'> }) {
  const id = map.id, unit = map.data.grid.unit || 1.5, m = (n: number) => `${(n * unit).toLocaleString('de-DE', { maximumFractionDigits: 1 })} m`;
  const colors = (v: string, on: (c: string) => void) => <div className="st-farben" role="group" aria-label="Farbe">{COLORS.map((c) => <button key={c} type="button" aria-label={`Farbe ${c}`} aria-pressed={c === v} style={{ background: c }} onClick={() => on(c)} />)}</div>;
  switch (tool) {
    case 'nebel': return <>
      <Toggle checked={map.data.fog.enabled} onChange={(v) => void change(id, v ? 'Nebel an' : 'Nebel aus', (d) => { d.fog = { ...d.fog, enabled: v }; })}>Nebel</Toggle>
      <Segmented label="Wirkung" value={set.fogShow ? 'auf' : 'zu'} onChange={(v) => patch({ fogShow: v === 'auf' })} options={[{ value: 'auf', label: 'Aufdecken' }, { value: 'zu', label: 'Verhüllen' }]} />
      <Segmented label="Form" value={set.fogShape} onChange={(v) => patch({ fogShape: v })} options={[{ value: 'pinsel', label: 'Pinsel' }, { value: 'rechteck', label: 'Rechteck' }, { value: 'flaeche', label: 'Vieleck' }]} />
      {set.fogShape === 'pinsel' && <label className="st-regler"><span>Pinsel {m(set.fogSize)}</span><Slider label="Pinselgröße" min={1} max={12} step={0.5} value={set.fogSize} onChange={(v) => patch({ fogSize: v })} /></label>}
      <Button size="klein" onClick={() => void change(id, 'Alles verhüllt', (d) => { d.fog = { ...d.fog, enabled: true, ops: [{ k: 'alles', v: false }], explored: undefined }; })}>Alles verhüllen</Button>
      <Button size="klein" onClick={() => void change(id, 'Alles aufgedeckt', (d) => { d.fog = { ...d.fog, enabled: true, ops: [{ k: 'alles', v: true }] }; })}>Alles aufdecken</Button>
      <Toggle checked={map.data.vision} onChange={(v) => void change(id, v ? 'Sichtlinien an' : 'Sichtlinien aus', (d) => { d.vision = v; })}>Nur was Figuren sehen</Toggle></>;
    case 'wand': return <Segmented label="Art" value={set.wallKind} onChange={(v) => patch({ wallKind: v })} options={[{ value: 'wand', label: 'Wand' }, { value: 'tuer', label: 'Tür' }, { value: 'geheimtuer', label: 'Geheimtür' }, { value: 'fenster', label: 'Fenster' }, { value: 'loeschen', label: 'Löschen' }]} />;
    case 'licht': return <Segmented label="Lichtquelle" value={set.light} onChange={(v) => patch({ light: v })} options={LIGHTS.map((l) => ({ value: l.id, label: l.name }))} />;
    case 'objekt': return <Segmented label="Objekt" value={set.objectType} onChange={(v) => patch({ objectType: v })} options={Object.entries(OBJECTS).map(([value, o]) => ({ value: value as MapObject['type'], label: o.name }))} />;
    case 'zone': return <Segmented label="Gelände" value={set.zone} onChange={(v) => patch({ zone: v })} options={[{ value: 'schwierig', label: 'Schwierig' }, { value: 'wasser', label: 'Wasser' }, { value: 'gefahr', label: 'Gefahr' }, { value: 'hoehe', label: 'Höhe' }, { value: 'loeschen', label: 'Löschen' }]} />;
    case 'zeichnen': return <><Segmented label="Art" value={set.drawMode} onChange={(v) => patch({ drawMode: v })} options={[{ value: 'fest', label: 'Bleibt' }, { value: 'fluechtig', label: 'Verblasst' }, { value: 'loeschen', label: 'Löschen' }]} />{colors(set.drawColor, (c) => patch({ drawColor: c }))}<label className="st-regler"><span>Strich</span><Slider label="Strichstärke" min={4} max={40} value={set.drawWidth * 100} onChange={(v) => patch({ drawWidth: v / 100 })} /></label><Toggle checked={set.drawDm} onChange={(v) => patch({ drawDm: v })}>Nur für mich</Toggle></>;
    case 'flaeche': return <><Segmented label="Form" value={set.shape} onChange={(v) => patch({ shape: v })} options={SHAPES.map((s) => ({ value: s.id, label: s.name }))} /><label className="st-regler"><span>Größe {m(set.size)}</span><Slider label="Größe" min={1} max={20} value={set.size} onChange={(v) => patch({ size: v })} /></label>{colors(set.color, (c) => patch({ color: c }))}</>;
    default: return null;
  }
}
