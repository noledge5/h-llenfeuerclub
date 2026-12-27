import { useMemo, useRef, useState } from 'react';
import { createEntity, db, deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { DAMAGE_TYPES } from '@/core/rules';
import { sound } from '@/core/sound';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { EffectData, Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, Field, IconButton, Page, SearchInput, Segmented, Select, Slider, TextInput, useDraft } from '@/ui';
import Icon from '~icons/game-icons/fireball';
import CopyIcon from '~icons/lucide/copy';
import PauseIcon from '~icons/lucide/pause';
import PlayIcon from '~icons/lucide/play';
import PlusIcon from '~icons/lucide/plus';
import RestartIcon from '~icons/lucide/rotate-ccw';
import TableIcon from '~icons/lucide/monitor-play';
import TrashIcon from '~icons/lucide/trash-2';
import { CATEGORIES, isBuiltin } from './builtin';
import type { Step, Vec } from './engine';
import { playAtTable } from './fx';
import { Arena, Tile } from './stage';
import { type FieldId, newStep, STEP_DEFS, stepDef } from './steps';
import { Timeline } from './Timeline';
import './effekte.css';

type Fx = Entity<'effect'>;
const SOUNDS: [string, string][] = [['feuerball', 'Feuer'], ['blitz', 'Blitz'], ['eis', 'Eis'], ['donner', 'Donner'], ['heilung', 'Heilung'], ['teleport', 'Teleport'], ['magie', 'Magie'], ['schwert', 'Schwert'], ['pfeil', 'Pfeil'], ['treffer', 'Treffer'], ['bruellen', 'Gebrüll'], ['falle', 'Falle'], ['herzschlag', 'Herzschlag'], ['glocke', 'Glocke']];
const soundOptions = SOUNDS.map(([value, label]) => ({ value, label }));
const GROUPS = ['Flug', 'Einschlag', 'Licht', 'Boden', 'Magie'] as const;
const num = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

function Regler({ label, value, min, max, step, unit = '', onChange, disabled }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void; disabled?: boolean }) {
  const [v, set] = useDraft(value, onChange, 220);
  return <label className="fx-regler"><span>{label}<b>{num(v)}{unit}</b></span><fieldset disabled={disabled}><Slider label={label} min={min} max={max} step={step} value={v} onChange={set} /></fieldset></label>;
}
function Farbe({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [v, set] = useDraft(value, onChange, 220);
  return <label className="fx-farbe"><input type="color" value={v} disabled={disabled} onChange={(e) => set(e.target.value)} /><span>{label}</span></label>;
}

function StepPanel({ step, onChange, onCopy, onRemove, locked, last }: { step: Step; onChange: (p: Partial<Step>) => void; onCopy: () => void; onRemove: () => void; locked: boolean; last: boolean }) {
  const def = stepDef(step.type); if (!def) return null;
  const has = (f: FieldId) => def.fields.includes(f);
  return <fieldset className="fx-schritt" disabled={locked}>
    <header><div><h3>{def.label}</h3><p>{def.hint}</p></div>{!locked && <><IconButton size="klein" icon={CopyIcon} label="Schritt verdoppeln" onClick={onCopy} />{!last && <IconButton size="klein" icon={TrashIcon} label="Schritt entfernen" onClick={onRemove} />}</>}</header>
    <div className="fx-zwei">
      {def.forms && <Field label="Form"><Select label="Form" value={step.form ?? def.forms[0][0]} options={def.forms.map(([value, label]) => ({ value, label }))} onChange={(form) => onChange({ form })} /></Field>}
      {has('path') && <Field label="Bahn"><Select label="Bahn" value={step.path ?? 'gerade'} options={[{ value: 'gerade', label: 'Gerade' }, { value: 'bogen', label: 'Bogen' }, { value: 'spirale', label: 'Spirale' }, ...(step.type === 'tornado' ? [{ value: 'punkt' as const, label: 'Bleibt am Ziel' }] : [])]} onChange={(path) => onChange({ path: path as Step['path'] })} /></Field>}
      {has('at') && <Field label="Ort"><Select label="Ort" value={step.at ?? 'ziel'} options={[{ value: 'ziel', label: 'Am Ziel' }, { value: 'start', label: 'Beim Zaubernden' }, { value: 'weg', label: 'Auf halbem Weg' }]} onChange={(at) => onChange({ at })} /></Field>}
      {has('sound') && <Field label="Klang dazu"><Select label="Klang dazu" value={step.sound ?? ''} empty="Keiner" options={soundOptions} onChange={(v) => { onChange({ sound: v || undefined }); if (v) sound.sfx(v); }} /></Field>}
    </div>
    <div className="fx-farben"><Farbe label="Farbe" value={step.color ?? '#ff8a3c'} disabled={locked} onChange={(color) => onChange({ color })} />{has('color2') && <Farbe label="Kern" value={step.color2 ?? '#ffffff'} disabled={locked} onChange={(color2) => onChange({ color2 })} />}
      {!locked && <div className="fx-tupfer" role="group" aria-label="Farbe einer Schadensart">{DAMAGE_TYPES.filter((d) => d.id !== 'stich' && d.id !== 'wucht').map((d) => <button type="button" key={d.id} title={d.name} aria-label={`Farbe ${d.name}`} aria-pressed={step.color === d.color} style={{ background: d.color }} onClick={() => onChange({ color: d.color })} />)}</div>}</div>
    <div className="fx-zwei">
      <Regler label="Beginn" value={(step.delay ?? 0) / 1000} min={0} max={5} step={0.02} unit=" s" disabled={locked} onChange={(v) => onChange({ delay: Math.round(v * 1000) })} />
      <Regler label="Dauer" value={(step.duration ?? 600) / 1000} min={0.1} max={6} step={0.05} unit=" s" disabled={locked} onChange={(v) => onChange({ duration: Math.round(v * 1000) })} />
      {has('size') && <Regler label="Größe" value={step.size ?? 1} min={0.2} max={8} step={0.1} unit=" Felder" disabled={locked} onChange={(size) => onChange({ size })} />}
      {has('count') && <Regler label="Anzahl" value={step.count ?? 1} min={1} max={(def.defaults.count ?? 20) > 20 ? 200 : 24} step={1} disabled={locked} onChange={(count) => onChange({ count })} />}
      {has('speed') && <Regler label="Tempo" value={step.speed ?? 1} min={0.2} max={4} step={0.1} unit="×" disabled={locked} onChange={(speed) => onChange({ speed })} />}
      {has('shake') && <Regler label="Beben" value={step.shake ?? 0} min={0} max={18} step={1} disabled={locked} onChange={(shake) => onChange({ shake })} />}
    </div>
  </fieldset>;
}

export default function View({ id }: ModuleViewProps) {
  const all = useEntities('effect'), campaign = useCampaignId(), stage = useStage();
  const [q, setQ] = useState(''), [cat, setCat] = useState('alle'), [hot, setHot] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true), [rate, setRate] = useState('1'), [take, setTake] = useState(0), [picked, setPicked] = useState<{ id?: string; i: number }>({ i: 0 });
  const head = useRef<HTMLElement>(null), top = useRef<HTMLDivElement>(null);
  const fx = all?.find((e) => e.id === id) ?? (id ? undefined : all?.find((e) => e.id === 'fx-feuerball') ?? all?.[0]);
  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return (all ?? []).filter((e) => (cat === 'alle' || (cat === 'eigene' ? !isBuiltin(e.id) : e.data.category === cat)) && (!s || `${e.name} ${e.summary ?? ''}`.toLowerCase().includes(s))); }, [all, q, cat]);
  if (!all) return null;
  const locked = !!fx && isBuiltin(fx.id), steps = fx?.data.steps ?? [], sel = Math.min(picked.id === fx?.id ? picked.i : 0, steps.length - 1);
  const save = (data: Partial<EffectData>) => { if (fx && !locked) void updateEntity<'effect'>(fx.id, { data }); };
  // write against the newest state, sliders hand on their value a moment later
  const edit = (f: (s: Step[]) => Step[]) => { if (fx && !locked) void updateEntity<'effect'>(fx.id, (e) => { e.data.steps = f(e.data.steps); }); };
  const pick = (i: number) => setPicked({ id: fx?.id, i });
  const open = (e: Fx) => { navigate(`m/effekte/${e.id}`); setPlaying(true); setTake((n) => n + 1); if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: 'start' }); };
  const copy = async () => { if (!fx) return; const e = await createEntity('effect', { name: `${fx.name} (eigener)`, summary: fx.summary, campaignId: campaign, data: structuredClone(fx.data), source: 'eigen' }); open(e); toast(`„${e.name}“ angelegt. Jetzt kannst du alles verändern.`, { tone: 'gut' }); };
  const fresh = async () => open(await createEntity('effect', { name: 'Neuer Effekt', campaignId: campaign, source: 'eigen', data: { radius: 1.5, category: 'arkan', steps: [newStep('sog'), newStep('ausbruch', { delay: 650, form: 'sterne', color: '#d18cff', color2: '#ffffff' })] } }));
  const remove = async () => { if (!fx) return; const gone = fx; await deleteEntity(gone.id); navigate('m/effekte'); toast(`„${gone.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(gone.id) } }); };
  const table = async () => {
    if (!fx) return;
    const maps = (await db.entities.where('kind').equals('map').toArray()).filter((m) => !m.deletedAt && (m.campaignId === campaign || m.id === stage.mapId)).sort((a, b) => b.updatedAt - a.updatedAt);
    const map = maps.find((m) => m.id === stage.mapId) ?? maps[0];
    if (!map) { toast('Auf dem Spieltisch liegt noch keine Karte.', { tone: 'warnung', action: { label: 'Zum Spieltisch', run: () => navigate('m/spieltisch') } }); return; }
    const t = (map.data.tokens ?? []).filter((x: any) => !x.hidden && !x.dead), a = t.find((x: any) => x.side === 'held'), b = t.find((x: any) => x.side === 'gegner') ?? t.find((x: any) => x !== a);
    const to: Vec = b ? [b.x, b.y] : [map.data.w / 2, map.data.h / 2], from: Vec = a ? [a.x, a.y] : [to[0] - 5, to[1] + 0.5];
    playAtTable({ effect: fx.id, mapId: map.id, from, to });
    toast(`„${fx.name}“ läuft auf „${map.name}“.`, { tone: 'gut', action: { label: 'Zum Spieltisch', run: () => { playAtTable({ effect: fx.id, mapId: map.id, from, to }); navigate(`m/spieltisch/${map.id}`); } } });
  };
  const cats = [{ value: 'alle', label: 'Alle' }, { value: 'eigene', label: 'Eigene' }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.name }))];
  const groups = [{ id: 'eigene', name: 'Deine Effekte', color: 'var(--glut)', list: shown.filter((e) => !isBuiltin(e.id)) }, ...CATEGORIES.map((c) => ({ ...c, list: shown.filter((e) => isBuiltin(e.id) && e.data.category === c.id) }))].filter((g) => g.list.length);

  return <Page className="fx-seite">
    <div ref={top} className="fx-werkbank">
      {fx ? <>
        <section className="fx-buehne">
          <Arena data={fx.data} playing={playing} rate={Number(rate)} take={take} onTime={(ms) => { const h = head.current; if (h) h.style.left = `${Math.min(100, (ms / Number(h.dataset.spanne)) * 100)}%`; }} />
          <div className="fx-titel"><h1>{fx.name}</h1>{fx.summary && <p>{fx.summary}</p>}</div>
          <div className="fx-steuer">
            <IconButton icon={playing ? PauseIcon : PlayIcon} label={playing ? 'Anhalten' : 'Weiter'} onClick={() => setPlaying(!playing)} />
            <IconButton icon={RestartIcon} label="Von vorn, mit Klang" onClick={() => { setPlaying(true); setTake(take + 1); if (fx.data.sound) sound.sfx(fx.data.sound); }} />
            <Segmented label="Zeitlupe" value={rate} onChange={setRate} options={[{ value: '1', label: '1×' }, { value: '0.5', label: '½' }, { value: '0.2', label: '⅕' }]} />
            <Button variant="haupt" icon={TableIcon} className="rechts" onClick={() => void table()}>Am Spieltisch abspielen</Button>
          </div>
        </section>
        <aside className="fx-seitenleiste">
          {locked ? <div className="fx-hinweis"><p>Mitgelieferter Effekt. Mit einer Kopie kannst du Farben, Zeiten und Schritte verändern.</p><Button variant="haupt" icon={CopyIcon} onClick={() => void copy()}>Als eigenen Effekt kopieren</Button></div>
            : <div className="fx-kopfdaten"><Field label="Name"><TextInput value={fx.name} onChange={(name) => void updateEntity(fx.id, { name })} /></Field>
              <div className="fx-zwei"><Field label="Gruppe"><Select label="Gruppe" value={fx.data.category} empty="Ohne" options={CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} onChange={(category) => save({ category })} /></Field><Field label="Klang"><Select label="Klang" value={fx.data.sound} empty="Keiner" options={soundOptions} onChange={(v) => { save({ sound: v || undefined }); if (v) sound.sfx(v); }} /></Field></div>
              <div className="reihe"><Button size="klein" icon={CopyIcon} onClick={() => void copy()}>Kopieren</Button><ConfirmButton size="klein" icon={TrashIcon} onConfirm={() => void remove()}>Löschen</ConfirmButton></div></div>}
          {steps[sel] && <StepPanel key={`${fx.id}-${sel}`} step={steps[sel]} locked={locked} last={steps.length === 1} onChange={(p) => edit((s) => s.map((x, i) => (i === sel ? { ...x, ...p } : x)))} onCopy={() => { edit((s) => [...s.slice(0, sel + 1), { ...s[sel], delay: (s[sel].delay ?? 0) + 200 }, ...s.slice(sel + 1)]); pick(sel + 1); }} onRemove={() => { edit((s) => s.filter((_, i) => i !== sel)); pick(Math.max(0, sel - 1)); }} />}
        </aside>
        <section className="fx-ablauf">
          <header><h2>Ablauf</h2>{!locked && <select className="eingabe" aria-label="Schritt hinzufügen" value="" onChange={(e) => { const type = e.target.value; if (!type) return; edit((s) => [...s, newStep(type, { delay: s[sel]?.delay ?? 0 })]); pick(steps.length); }}><option value="">Schritt hinzufügen</option>{GROUPS.map((g) => <optgroup key={g} label={g}>{STEP_DEFS.filter((d) => d.group === g).map((d) => <option key={d.type} value={d.type}>{d.label}: {d.hint}</option>)}</optgroup>)}</select>}</header>
          <Timeline steps={steps} selected={sel} onSelect={pick} locked={locked} head={head} onChange={(s) => save({ steps: s })} />
        </section>
      </> : <EmptyState icon={Icon} title="Diesen Effekt gibt es nicht mehr" action={<Button variant="haupt" onClick={() => navigate('m/effekte')}>Alle Effekte</Button>}>Er wurde gelöscht oder gehört zu einer anderen Kampagne.</EmptyState>}
    </div>
    <section className="fx-wand">
      <header><h2>Alle Effekte</h2><div className="fx-suche"><SearchInput value={q} onChange={setQ} placeholder="Effekt suchen" /></div><Button icon={PlusIcon} onClick={() => void fresh()}>Neuer Effekt</Button></header>
      <Segmented label="Gruppe" value={cat} onChange={setCat} options={cats} />
      {groups.map((g) => <div key={g.id} className="fx-gruppe" style={{ '--g': g.color } as React.CSSProperties}><h3>{g.name}</h3><div className="fx-kacheln">
        {g.list.slice(0, 120).map((e) => <a key={e.id} href={moduleHref('effekte', e.id)} className="fx-kachel" aria-current={e.id === fx?.id} onClick={(ev) => { ev.preventDefault(); open(e); }} onPointerEnter={() => setHot(e.id)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(e.id)} onBlur={() => setHot(null)}><Tile data={e.data} active={hot === e.id} /><b>{e.name}</b></a>)}
      </div></div>)}
      {!groups.length && <EmptyState icon={Icon} title={cat === 'eigene' && !q ? 'Noch kein eigener Effekt' : 'Nichts gefunden'} action={cat === 'eigene' && !q ? <Button variant="haupt" icon={PlusIcon} onClick={() => void fresh()}>Neuer Effekt</Button> : <Button onClick={() => { setQ(''); setCat('alle'); }}>Alle zeigen</Button>}>{cat === 'eigene' && !q ? 'Beginne leer oder kopiere oben einen mitgelieferten Effekt.' : 'Versuche ein anderes Wort oder eine andere Gruppe.'}</EmptyState>}
    </section>
  </Page>;
}
