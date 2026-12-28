import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createEntity, deleteEntity, newId, purgeEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useSetting } from '@/core/hooks';
import { moduleById, type ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, Drawer, EmptyState, Field, IconButton, LinkButton, Segmented, TextInput, Toggle } from '@/ui';
import OwnIcon from '~icons/game-icons/scroll-unfurled';
import Screen from '~icons/game-icons/tabletop-players';
import Add from '~icons/lucide/plus';
import Back from '~icons/lucide/minimize-2';
import Big from '~icons/lucide/maximize-2';
import Close from '~icons/lucide/x';
import CopyIcon from '~icons/lucide/copy';
import Min from '~icons/lucide/minus';
import Out from '~icons/lucide/external-link';
import Reset from '~icons/lucide/rotate-ccw';
import Settings from '~icons/lucide/settings-2';
import Tidy from '~icons/lucide/layout-grid';
import Trash from '~icons/lucide/trash-2';
import { Fittings } from './Fittings';
import { REPEATABLE } from './instance';
import { firstFree, snapMove, snapResize } from './layout';
import { fillPreset, presetById, PRESETS } from './presets';
import { SCREEN, screenKey, type ScreenState, type Win } from './types';
import { widgetById, WidgetHost, widgetsFor } from './WidgetHost';
import { WidgetPicker } from './WidgetPicker';
import './board.css';
import './schirm.css';

type Layout = Entity<'layout'>;
const PAD = 8;
const areaOf = (widget: string) => moduleById(widgetById(widget)?.moduleId ?? '')?.area ?? 'spielen';

export default function SchirmView({ id, sub, query }: ModuleViewProps) {
  if (id === 'fenster' && sub[0]) return <Solo widgetId={sub[0]} instanceKey={query.get('key') ?? sub[0]} boardId={query.get('brett') ?? 'fenster'} />;
  return <Board openId={id} />;
}

function Board({ openId }: { openId?: string }) {
  const campaign = useCampaignId();
  const [raw, setRaw] = useSetting<Partial<ScreenState>>(screenKey(campaign), {}), state: ScreenState = { ...SCREEN, ...raw };
  const [size, setSize] = useSetting<'normal' | 'gross' | 'riesig'>('schirm:schrift', 'normal');
  const layouts = useEntities('layout') as Layout[] | undefined;
  const [adding, setAdding] = useState(false), [panel, setPanel] = useState(false), [local, setLocal] = useState<Win[] | null>(null);
  const phone = usePhone();
  const own = useMemo(() => (layouts ?? []).filter((l) => !l.data.preset).sort((a, b) => (a.data.order ?? a.createdAt) - (b.data.order ?? b.createdAt)), [layouts]);
  // links from the search open a layout by id
  useEffect(() => { const l = openId && layouts?.find((x) => x.id === openId); if (l) { setRaw({ ...state, active: l.data.preset ?? l.id }); navigate('m/schirm', true); } }, [openId, layouts]);
  const preset = presetById(state.active) ?? (own.some((l) => l.id === state.active) ? undefined : PRESETS[0]);
  const entity = preset ? layouts?.find((l) => l.data.preset === preset.id && l.campaignId === campaign) : own.find((l) => l.id === state.active);
  const active = preset?.id ?? state.active, name = preset?.name ?? entity?.name ?? '';
  const stored = useMemo<Win[]>(() => entity?.data.windows ?? (preset ? fillPreset(preset, widgetsFor('schirm')) : []), [entity, preset]);
  useEffect(() => setLocal(null), [entity?.updatedAt, active]);
  const windows = (local ?? stored).filter((w) => widgetById(w.widget));

  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => { tabs.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [active, phone]);

  const save = async (next: Win[]) => {
    setLocal(next);
    if (entity) await updateEntity<'layout'>(entity.id, { data: { windows: next } }, { version: false });
    else if (preset) await createEntity('layout', { id: `layout-${campaign}-${preset.id}`, name: preset.name, summary: 'Anordnung des Spielleiterschirms', campaignId: campaign, data: { preset: preset.id, windows: next } });
  };
  const choose = (next: string) => setRaw({ ...state, active: next, before: undefined });
  const add = (widget: string) => {
    const def = widgetById(widget)!, grid = windows.filter((w) => !w.min).map((w) => ({ key: w.key, widget: w.widget, x: Math.round(w.x * 12), y: Math.round(w.y * 10), w: Math.max(1, Math.round(w.w * 12)), h: Math.max(1, Math.round(w.h * 10)) }));
    const w = Math.max(3, Math.min(6, def.w)), h = Math.min(8, Math.max(3, def.h)), spot = firstFree(grid, w, h);
    // full screen: the new window lies on top in the middle instead of far below
    const at = spot.y + h <= 10 ? spot : { x: 6 - w / 2, y: 2 };
    void save([...windows, { key: newId(), widget, x: at.x / 12, y: at.y / 10, w: w / 12, h: h / 10, z: Math.max(0, ...windows.map((x) => x.z)) + 1 }]);
    toast(`${def.title} liegt auf dem Schirm`);
  };
  const tidy = () => void save([...arrange(windows.filter((w) => !w.min)), ...windows.filter((w) => w.min)]);
  const copy = async () => { const l = await createEntity('layout', { name: `${name} (eigene)`, summary: 'Anordnung des Spielleiterschirms', campaignId: campaign, data: { windows: windows.map((w) => ({ ...w })), order: Date.now() } }); choose(l.id); setPanel(true); };
  const blank = async () => { const l = await createEntity('layout', { name: 'Neuer Schirm', summary: 'Anordnung des Spielleiterschirms', campaignId: campaign, data: { windows: [], order: Date.now() } }); choose(l.id); setAdding(true); };

  if (!campaign) return <EmptyState icon={Screen} title="Kein Schirm ohne Kampagne" action={<LinkButton href="#/m/kampagnen" variant="haupt">Kampagne wählen</LinkButton>}>Die Fenster zeigen, was in deiner Kampagne gerade passiert.</EmptyState>;
  return <div className={`schirm schrift-${size}`}>
    <Fittings />
    <div className="schirm-kopf">
      <div ref={tabs} className="schirm-reiter"><div role="tablist" aria-label="Anordnungen">
        {PRESETS.map((p) => <button key={p.id} type="button" role="tab" aria-label={p.name} aria-selected={active === p.id} onClick={() => choose(p.id)}><p.icon aria-hidden /><span>{p.name}</span></button>)}
        {own.map((l) => <button key={l.id} type="button" role="tab" aria-label={l.name} aria-selected={active === l.id} onClick={() => choose(l.id)}><OwnIcon aria-hidden /><span>{l.name}</span></button>)}
        </div>
        <button type="button" className="schirm-neu" aria-label="Neue Anordnung" title="Neue Anordnung" onClick={() => void blank()}><Add aria-hidden /></button>
      </div>
      <div className="schirm-werkzeug"><Button size="klein" icon={Add} onClick={() => setAdding(true)}>Fenster</Button>{!phone && <IconButton size="klein" icon={Tidy} label="Fenster aufräumen" onClick={tidy} />}<IconButton size="klein" icon={Settings} label="Schirm einrichten" onClick={() => setPanel(true)} /></div>
    </div>
    {!layouts ? <div className="laden" /> : !windows.length ? <div className="schirm-leder leer-schirm"><EmptyState icon={Screen} title="Der Schirm ist frei" action={<Button variant="haupt" icon={Add} onClick={() => setAdding(true)}>Fenster aufstellen</Button>}>Stell dir hin, was du heute im Blick brauchst.</EmptyState></div>
      : phone ? <Stack windows={windows} boardId={active} onClose={(key) => void save(windows.filter((w) => w.key !== key))} /> : <Surface key={active} windows={windows} boardId={active} snap={state.snap} onChange={(next) => void save(next)} />}
    {adding && <WidgetPicker where="schirm" used={windows.filter((w) => !REPEATABLE.has(w.widget)).map((w) => w.widget)} onPick={add} onClose={() => setAdding(false)} />}
    {panel && <Drawer title="Schirm einrichten" onClose={() => setPanel(false)} width={420}><div className="stapel" style={{ '--s': '18px' } as CSSProperties}>
      {!preset && entity && <Field label="Name der Anordnung"><TextInput value={entity.name} onChange={(v) => void updateEntity(entity.id, { name: v || 'Ohne Namen' })} /></Field>}
      {!preset && entity && <Toggle checked={entity.campaignId === null} onChange={(v) => void updateEntity(entity.id, { campaignId: v ? null : campaign })}>In allen Kampagnen verfügbar</Toggle>}
      <div className="reihe"><Button icon={CopyIcon} onClick={() => void copy()}>Als eigene Anordnung kopieren</Button>
        {preset ? entity && <ConfirmButton icon={Reset} ask="Wieder wie am Anfang?" onConfirm={() => { void purgeEntity(entity.id); setLocal(null); }}>Zurücksetzen</ConfirmButton>
          : entity && <ConfirmButton icon={Trash} onConfirm={() => { const gone = entity.id; void deleteEntity(gone); choose('erkundung'); toast('Anordnung im Papierkorb', { action: { label: 'Rückgängig', run: () => { void restoreEntity(gone); } } }); }}>Löschen</ConfirmButton>}</div>
      <hr />
      <Toggle checked={state.autoFight} onChange={(v) => setRaw({ ...state, autoFight: v })}>Bei Kampfbeginn zur Anordnung Kampf wechseln</Toggle>
      <Toggle checked={state.autoFight && state.autoBack} onChange={(v) => setRaw({ ...state, autoBack: v, autoFight: v || state.autoFight })}>Nach dem Kampf zurück zur vorigen</Toggle>
      <Toggle checked={state.snap} onChange={(v) => setRaw({ ...state, snap: v })}>Fenster rasten an Raster und Nachbarn ein</Toggle>
      <Field label="Schrift in den Fenstern"><Segmented value={size} onChange={setSize} label="Schrift in den Fenstern" options={[{ value: 'normal', label: 'Normal' }, { value: 'gross', label: 'Groß' }, { value: 'riesig', label: 'Sehr groß' }]} /></Field>
      <p className="leise">Ziehen an der Titelleiste verschiebt ein Fenster, die Ecke ändert die Größe, ein Doppelklick auf die Titelleiste füllt den ganzen Schirm. Mit der Tastatur: Titelleiste ansteuern, Pfeiltasten verschieben, mit Umschalt ändern sie die Größe.</p>
    </div></Drawer>}
  </div>;
}

/** Tidy arrangement of any number of windows, stretched to fill the height. */
export function arrange(windows: Win[]): Win[] {
  const cols = windows.length <= 1 ? 1 : windows.length <= 4 ? 2 : windows.length <= 9 ? 3 : 4, unit = 12 / cols;
  const heights = windows.map((w) => ({ key: w.key, widget: w.widget, w: unit, h: Math.max(2, Math.min(8, widgetById(w.widget)?.h ?? 3)) }));
  // shortest column first keeps the columns even
  const col = Array.from({ length: cols }, () => [] as typeof heights);
  for (const b of heights) col.reduce((a, c) => (c.reduce((s, x) => s + x.h, 0) < a.reduce((s, x) => s + x.h, 0) ? c : a)).push(b);
  const placed = col.flatMap((c, i) => { const total = c.reduce((s, x) => s + x.h, 0) || 1; let y = 0; return c.map((b) => { const h = b.h / total, r = { key: b.key, x: (i * unit) / 12, y, w: unit / 12, h }; y += h; return r; }); });
  return windows.map((w) => ({ ...w, ...placed.find((p) => p.key === w.key)! }));
}

function usePhone() {
  const [phone, set] = useState(() => matchMedia('(max-width: 760px)').matches);
  useEffect(() => { const m = matchMedia('(max-width: 760px)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return phone;
}
export function openWindow(widget: string, key: string, boardId: string) {
  const def = widgetById(widget);
  return window.open(`${location.href.split('#')[0]}#/m/schirm/fenster/${widget}?${new URLSearchParams({ key, brett: boardId })}`, `hfc-${key}`, `popup,width=${Math.max(420, (def?.w ?? 4) * 110)},height=${Math.max(360, (def?.h ?? 4) * 96)}`);
}

/** The leather surface with free windows. */
function Surface({ windows, boardId, snap, onChange }: { windows: Win[]; boardId: string; snap: boolean; onChange: (w: Win[]) => void }) {
  const ref = useRef<HTMLDivElement>(null), [box, setBox] = useState({ W: 0, H: 0 }), [drag, setDrag] = useState<{ key: string; x: number; y: number; w: number; h: number } | null>(null), [big, setBig] = useState<string | null>(null);
  useEffect(() => { const el = ref.current!; const f = () => setBox({ W: el.clientWidth - PAD * 2, H: el.clientHeight - PAD * 2 }); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []);
  const { W, H } = box, up = windows.filter((w) => !w.min), low = windows.filter((w) => w.min);
  const px = (w: Win) => { const width = Math.min(W, Math.max(200, w.w * W)), height = Math.max(120, w.h * H); return { x: Math.max(0, Math.min(W - width, w.x * W)), y: w.y * H, w: width, h: height }; };
  const top = Math.max(0, ...windows.map((w) => w.z));
  const set = (key: string, patch: Partial<Win>) => onChange(windows.map((w) => (w.key === key ? { ...w, ...patch } : w)));
  const front = (w: Win) => { if (w.z < top) set(w.key, { z: top + 1 }); };
  const options = { W, H, grid: snap ? W / 48 : 0, gap: 0, reach: snap ? 12 : 0 };
  const share = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H });

  const begin = (w: Win, mode: 'move' | 'size') => (e: ReactPointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button.knopf') || big) return;
    e.preventDefault(); (e.currentTarget as HTMLElement).focus?.();
    const el = e.currentTarget as HTMLElement, start = px(w), from = { x: e.clientX, y: e.clientY }, others = up.filter((o) => o.key !== w.key).map(px);
    let r = start, moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - from.x, dy = ev.clientY - from.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      const o = ev.altKey ? { ...options, grid: 0, reach: 0 } : options;
      r = mode === 'move' ? { ...start, ...snapMove({ ...start, x: start.x + dx, y: start.y + dy }, others, o) } : { ...start, ...snapResize({ ...start, w: start.w + dx, h: start.h + dy }, others, o, { w: 200, h: 120 }) };
      setDrag({ key: w.key, ...r });
    };
    const stop = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop);
      setDrag(null);
      if (moved && ev.type === 'pointerup') set(w.key, { ...share(r), z: top + 1 }); else front(w);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
  };
  const keys = (w: Win) => (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d) { if (e.key === 'Enter') setBig(big ? null : w.key); return; }
    e.preventDefault();
    const s = W / 24, r = px(w);
    set(w.key, share(e.shiftKey ? { ...r, w: Math.max(200, Math.min(W - r.x, r.w + d[0] * s)), h: Math.max(120, r.h + d[1] * s) } : { ...r, x: Math.max(0, Math.min(W - r.w, r.x + d[0] * s)), y: Math.max(0, r.y + d[1] * s) }));
  };
  const deep = Math.max(H, ...up.map((w) => { const r = drag?.key === w.key ? drag : px(w); return r.y + r.h; }));
  return <div className="schirm-leder" ref={ref}>
    <i className="scharnier eins" aria-hidden /><i className="scharnier zwei" aria-hidden />
    {W > 0 && <div className="schirm-flaeche" style={{ height: deep + PAD * 2 }}>
      {up.map((w) => {
        const def = widgetById(w.widget)!, r = drag?.key === w.key ? drag : px(w), full = big === w.key;
        return <section key={w.key} data-bereich={areaOf(w.widget)} className={`fenster${drag?.key === w.key ? ' zieht' : ''}${full ? ' ganz' : ''}`} aria-label={def.title} style={full ? undefined : { transform: `translate(${r.x + PAD}px, ${r.y + PAD}px)`, width: r.w, height: r.h, zIndex: drag?.key === w.key ? 9999 : w.z }} onPointerDownCapture={(e) => { if (!(e.target as HTMLElement).closest('.fenster-griff, .fenster-ecke, button, a, input, textarea, select, label')) front(w); }}>
          <header className="fenster-griff" tabIndex={0} role="group" aria-label={`${def.title}: Pfeiltasten verschieben, mit Umschalt ändern sie die Größe`} onPointerDown={begin(w, 'move')} onKeyDown={keys(w)} onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button')) setBig(full ? null : w.key); }}>
            <def.icon aria-hidden /><h3>{def.title}</h3>
            {full ? <IconButton size="klein" icon={Back} label="Wieder klein" onClick={() => setBig(null)} /> : <><IconButton size="klein" icon={Min} label={`${def.title} ablegen`} onClick={() => set(w.key, { min: true })} /><IconButton size="klein" icon={Big} label={`${def.title} groß zeigen`} onClick={() => setBig(w.key)} />
              <IconButton size="klein" icon={Out} label={`${def.title} in eigenem Fenster`} onClick={() => { if (openWindow(w.widget, w.key, boardId)) set(w.key, { min: true }); else toast('Der Browser hat das Fenster blockiert. Erlaube Pop-ups für diese Seite.', { tone: 'warnung' }); }} />
              <IconButton size="klein" icon={Close} label={`${def.title} schließen`} onClick={() => { const before = windows; onChange(windows.filter((x) => x.key !== w.key)); toast(`${def.title} geschlossen`, { action: { label: 'Rückgängig', run: () => onChange(before) } }); }} /></>}
          </header>
          <div className="fenster-inhalt"><WidgetHost widgetId={w.widget} instanceKey={w.key} boardId={boardId} /></div>
          {!full && <span className="fenster-ecke" aria-hidden onPointerDown={begin(w, 'size')} />}
        </section>;
      })}
    </div>}
    {low.length > 0 && <div className="schirm-ablage" aria-label="Abgelegte Fenster">{low.map((w) => { const def = widgetById(w.widget)!; return <button key={w.key} type="button" data-bereich={areaOf(w.widget)} onClick={() => set(w.key, { min: false, z: top + 1 })}><def.icon aria-hidden />{def.title}</button>; })}</div>}
  </div>;
}

/** Phone: one window per page, swipe sideways, tap an icon to jump. */
function Stack({ windows, boardId, onClose }: { windows: Win[]; boardId: string; onClose: (key: string) => void }) {
  const list = [...windows].sort((a, b) => Math.round(a.x * 12) - Math.round(b.x * 12) || a.y - b.y), ref = useRef<HTMLDivElement>(null), [at, setAt] = useState(0);
  const go = (i: number) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'smooth' });
  return <div className="schirm-leder stapelnd">
    <div className="schirm-stapel" ref={ref} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {list.map((w) => { const def = widgetById(w.widget)!; return <section key={w.key} data-bereich={areaOf(w.widget)} className="fenster" aria-label={def.title}><header className="fenster-griff"><def.icon aria-hidden /><h3>{def.title}</h3><IconButton size="klein" icon={Close} label={`${def.title} schließen`} onClick={() => onClose(w.key)} /></header><div className="fenster-inhalt"><WidgetHost widgetId={w.widget} instanceKey={w.key} boardId={boardId} /></div></section>; })}
    </div>
    <nav className="schirm-punkte" aria-label="Fenster">{list.map((w, i) => { const def = widgetById(w.widget)!; return <button key={w.key} type="button" data-bereich={areaOf(w.widget)} aria-label={def.title} aria-current={i === at} onClick={() => go(i)}><def.icon aria-hidden /></button>; })}</nav>
  </div>;
}

/** One widget alone in its own browser window, for the second monitor. Covers the frame of the app. */
function Solo({ widgetId, instanceKey, boardId }: { widgetId: string; instanceKey: string; boardId: string }) {
  const def = widgetById(widgetId), [zoom, setZoom] = useSetting(`schirm:zoom:${widgetId}`, 1);
  useEffect(() => { if (!def) return; const old = document.title; document.title = def.title; return () => { document.title = old; }; }, [def]);
  return createPortal(<div className="schirm-solo" data-bereich={areaOf(widgetId)}>
    {def && <header className="fenster-griff"><def.icon aria-hidden /><h3>{def.title}</h3><IconButton size="klein" icon={Min} label="Kleiner" disabled={zoom <= .8} onClick={() => setZoom(Math.round((zoom - .2) * 10) / 10)} /><span>{Math.round(zoom * 100)} %</span><IconButton size="klein" icon={Add} label="Größer" disabled={zoom >= 2.6} onClick={() => setZoom(Math.round((zoom + .2) * 10) / 10)} /></header>}
    <div className="fenster-inhalt" style={{ zoom } as CSSProperties}><WidgetHost widgetId={widgetId} instanceKey={instanceKey} boardId={boardId} /></div>
  </div>, document.body);
}
