import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { emit } from '@/core/bus';
import { db, updateEntity } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { useEntities, useLog } from '@/core/hooks';
import { moduleById } from '@/core/registry';
import { navigate, openEntity } from '@/core/router';
import { CONDITIONS, damageName, signed } from '@/core/rules';
import { sound } from '@/core/sound';
import type { Action, Area, Entity, Id, MapData, Token } from '@/core/types';
import { initiativeOrder } from '@/core/visibility';
import { Button, ConfirmButton, Field, IconButton, LinkButton, NumberInput, Segmented, Select, Slider, Tabs, TextArea, TextInput, Toggle } from '@/ui';
import CloseIcon from '~icons/lucide/panel-right-close';
import CopyIcon from '~icons/lucide/copy';
import EyeIcon from '~icons/lucide/eye';
import EyeOffIcon from '~icons/lucide/eye-off';
import GroupIcon from '~icons/lucide/group';
import TurnIcon from '~icons/lucide/rotate-cw';
import OutIcon from '~icons/lucide/x';
import { begleiterVon, werdeWieder } from '@/modules/charaktere/gestaltTaten';
import { carryLight, fightOn, fitGrid, freeSpot, hit, place, setConditions } from './aktionen';
import { toast } from '@/core/store';
import { hits } from './flaechen';
import { LIGHTS, type Tisch, type ToolSettings } from './tisch';
import { change } from './verlauf';
import { useTokenPicture } from './bild';
import { hpColor, initials, OBJECTS, SIDE, SIDE_NAME } from './zeichnen';

const GestaltWahl = lazy(() => import('@/modules/charaktere/Gestalt').then((m) => ({ default: m.GestaltWahl })));
export type Pick = { k: 'licht' | 'objekt' | 'flaeche'; id: Id } | null;
const german = (dice: string) => dice.replace(/d/g, 'W').replace(/-/g, '−');

/** Attacks and quick actions of the chosen figure. */
export function ActionBar({ map, tokens, entity, onHide, onDuplicate, onGroup, onDelete, onTurn, onArea }: { map: Entity<'map'>; tokens: Token[]; entity?: Entity<any>; onHide: () => void; onDuplicate: () => void; onGroup: () => void; onDelete: () => void; onTurn: () => void; onArea: (a: Area) => void }) {
  const one = tokens.length === 1 ? tokens[0] : null, stat = useLiveQuery(async () => (entity?.kind === 'npc' && entity.data.statblockId ? await db.entities.get(entity.data.statblockId) : entity), [entity?.id, entity?.updatedAt]);
  const d = stat?.data, actions: Action[] = one && d && stat?.kind !== 'character' ? [...(d.actions ?? []), ...(d.bonusActions ?? [])].filter((a: Action) => a.attack || a.damage?.length || a.area) : [];
  const attack = (a: Action) => { const r = roll(`1d20${a.attack!.bonus < 0 ? '' : '+'}${a.attack!.bonus}`, { label: `${one!.name}: ${a.name}`, by: one!.name }); sound.sfx('schwert'); return r; };
  const damage = (a: Action) => a.damage!.forEach((x) => isDice(x.dice) && roll(x.dice, { label: `${a.name}, ${damageName(x.type)}`, by: one!.name }));
  const same = tokens.length > 1 && tokens.every((t) => t.groupId && t.groupId === tokens[0].groupId), allHidden = tokens.every((t) => t.hidden);
  return <div className="st-aktionen">
    <b className="st-wer">{one ? one.name : `${tokens.length} Figuren`}</b>
    {actions.slice(0, 8).map((a, i) => <span key={i} className="st-angriff" title={a.text}>
      {a.attack ? <button type="button" onClick={() => attack(a)}><b>{a.name}</b><small>{signed(a.attack.bonus)}</small></button> : <button type="button" onClick={() => (a.area ? onArea(a.area) : damage(a))}><b>{a.name}</b><small>{a.area ? `Fläche ${a.area.size.toLocaleString('de-DE')} m` : a.save ? `SG ${a.save.dc}` : 'Schaden'}</small></button>}
      {!!a.damage?.length && <button type="button" aria-label={`Schaden von ${a.name} würfeln`} onClick={() => damage(a)}>{german(a.damage[0].dice)}</button>}
    </span>)}
    <span className="st-knoepfe"><IconButton size="klein" icon={allHidden ? EyeIcon : EyeOffIcon} label={allHidden ? 'Den Spielenden zeigen (X)' : 'Verstecken (X)'} onClick={onHide} /><IconButton size="klein" icon={TurnIcon} label="Drehen (R)" onClick={onTurn} /><IconButton size="klein" icon={CopyIcon} label="Duplizieren (Strg D)" onClick={onDuplicate} />{tokens.length > 1 && <IconButton size="klein" icon={GroupIcon} pressed={same} label={same ? 'Gruppe lösen (Strg G)' : 'Gruppieren (Strg G)'} onClick={onGroup} />}<IconButton size="klein" icon={OutIcon} label="Vom Tisch nehmen (Entf)" onClick={onDelete} /></span>
  </div>;
}

type Tab = 'auswahl' | 'reihe' | 'karte' | 'log';
export function RightBar(p: { map: Entity<'map'>; tokens: Token[]; entity?: Entity<any>; pick: Pick; table: Tisch | null; set: ToolSettings; patch: (s: Partial<ToolSettings>) => void; onPick: (p: Pick) => void; onSelect: (ids: Id[]) => void; onClose: () => void; onDelete: () => void }) {
  const { map, tokens, pick } = p, chosen = pick ? `${pick.k}:${pick.id}` : tokens.map((t) => t.id).join();
  const [tab, setTab] = useState<Tab>('reihe');
  useEffect(() => { setTab((t) => (chosen ? 'auswahl' : t === 'auswahl' ? 'reihe' : t)); }, [chosen]);
  return <aside className="st-seite st-rechts" aria-label="Details">
    <header><h2>{tab === 'auswahl' ? (pick ? { licht: 'Lichtquelle', objekt: 'Objekt', flaeche: 'Zauberfläche' }[pick.k] : tokens.length > 1 ? `${tokens.length} Figuren` : 'Figur') : tab === 'reihe' ? 'Am Tisch' : tab === 'karte' ? 'Karte' : 'Protokoll'}</h2><IconButton icon={CloseIcon} label="Details einklappen" onClick={p.onClose} /></header>
    <Tabs value={tab} onChange={setTab} tabs={[...(chosen ? [{ value: 'auswahl' as Tab, label: 'Auswahl' }] : []), { value: 'reihe', label: 'Figuren' }, { value: 'karte', label: 'Karte' }, { value: 'log', label: 'Protokoll' }]} />
    <div className="st-inhalt" key={tab === 'auswahl' ? chosen : tab}>
      {tab === 'auswahl' && (pick?.k === 'licht' ? <LightPanel map={map} id={pick.id} onPick={p.onPick} /> : pick?.k === 'objekt' ? <ObjectPanel map={map} id={pick.id} onPick={p.onPick} /> : pick?.k === 'flaeche' ? <AreaPanel map={map} id={pick.id} onPick={p.onPick} /> : tokens.length === 1 ? <TokenPanel map={map} t={tokens[0]} entity={p.entity} /> : <ManyPanel map={map} tokens={tokens} />)}
      {tab === 'reihe' && <Order map={map} onSelect={p.onSelect} />}
      {tab === 'karte' && <MapPanel map={map} table={p.table} set={p.set} patch={p.patch} onDelete={p.onDelete} />}
      {tab === 'log' && <LogPanel />}
    </div>
  </aside>;
}

function HitBox({ onHit }: { onHit: (n: number) => void }) {
  const [v, setV] = useState('');
  const go = (sign: 1 | -1) => { let n = Number(v.replace(',', '.')); if (!Number.isFinite(n) && isDice(v)) n = roll(v, { label: sign < 0 ? 'Schaden' : 'Heilung' }).total; if (n > 0) { onHit(sign * Math.round(n)); setV(''); } };
  return <div className="st-treffer"><input className="eingabe" inputMode="text" placeholder="8 oder 2W6" aria-label="Schaden oder Heilung" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(e.shiftKey ? 1 : -1); }} /><Button className="st-schaden" onClick={() => go(-1)}>Schaden</Button><Button className="st-heilung" onClick={() => go(1)}>Heilen</Button></div>;
}
const Conditions = ({ on, toggle }: { on: (id: string) => boolean; toggle: (id: string) => void }) => <div className="st-zustaende">{CONDITIONS.map((c) => <button key={c.id} type="button" aria-pressed={on(c.id)} title={c.short} style={{ '--z': c.color } as any} onClick={() => toggle(c.id)}>{c.name}</button>)}</div>;

function TokenPanel({ map, t, entity }: { map: Entity<'map'>; t: Token; entity?: Entity<any> }) {
  const edit = (label: string, fn: (k: Token) => void) => void change(map.id, label, (d) => { const k = d.tokens.find((q) => q.id === t.id); if (k) fn(k); });
  const f = t.maxHp ? Math.max(0, (t.hp ?? t.maxHp) / t.maxHp) : 0, hero = entity?.kind === 'character', unit = map.data.grid.unit || 1.5, light = map.data.lights.find((l) => l.tokenId === t.id);
  const preset = light ? LIGHTS.find((l) => l.color === light.color && l.dim === light.dim)?.id ?? 'eigen' : '';
  return <>
    <TextInput aria-label="Name" className="st-name" value={t.name} onChange={(v) => edit('Umbenannt', (k) => { k.name = v || k.name; })} />
    <div className="st-leben" style={{ '--f': f, '--l': hpColor(f) } as any}><span><b>{t.hp ?? '?'}</b> / {t.maxHp ?? '?'} Trefferpunkte</span><i /></div>
    <HitBox onHit={(n) => void hit(map.id, t.id, n)} />
    {!hero && <div className="reihe"><Field label="Maximum"><NumberInput plain label="Maximale Trefferpunkte" min={1} value={t.maxHp} onChange={(v) => edit('Maximum', (k) => { k.hp = k.maxHp === k.hp || k.hp === undefined ? v : Math.min(k.hp, v); k.maxHp = v; })} /></Field><Toggle checked={t.dead} onChange={(v) => edit(v ? 'Besiegt' : 'Wieder auf den Beinen', (k) => { k.dead = v; })}>Besiegt</Toggle></div>}
    <h4>Zustände</h4><Conditions on={(id) => !!t.conditions?.includes(id)} toggle={(id) => void setConditions(map.id, t, id)} />
    <h4>Auf dem Tisch</h4>
    <Segmented label="Seite" value={t.side} onChange={(v) => edit('Seite', (k) => { k.side = v; })} options={(Object.keys(SIDE_NAME) as Token['side'][]).map((value) => ({ value, label: SIDE_NAME[value] }))} />
    <Toggle checked={t.hidden} onChange={(v) => edit(v ? 'Versteckt' : 'Aufgedeckt', (k) => { k.hidden = v; })}>Vor den Spielenden versteckt</Toggle>
    <div className="st-zwei">
      <Field label="Größe"><Select label="Größe" value={String(t.size)} onChange={(v) => edit('Größe', (k) => { k.size = Number(v); [k.x, k.y] = freeSpot({ ...map.data, tokens: [] }, [k.x, k.y], k.size); })} options={[['0.5', 'Winzig'], ['1', 'Mittelgroß'], ['2', 'Groß'], ['3', 'Riesig'], ['4', 'Gigantisch']].map(([value, label]) => ({ value, label }))} /></Field>
      <Field label="Trägt Licht"><Select label="Trägt Licht" value={preset} empty="Keins" onChange={(v) => void carryLight(map.id, t, v || null)} options={[...LIGHTS.map((l) => ({ value: l.id, label: l.name })), ...(preset === 'eigen' ? [{ value: 'eigen', label: 'Eigenes' }] : [])]} /></Field>
      <Field label="Dunkelsicht (m)"><NumberInput plain label="Dunkelsicht in Metern" min={0} step={1.5} value={Math.round((t.vision?.dark ?? 0) * unit * 10) / 10} onChange={(v) => edit('Dunkelsicht', (k) => { k.vision = { range: k.vision?.range ?? 60, dark: v / unit }; })} /></Field>
      <Field label="Höhe (m)"><NumberInput plain label="Höhe in Metern" step={1.5} value={t.elevation ?? 0} onChange={(v) => edit('Höhe', (k) => { k.elevation = v; })} /></Field>
      <Field label="Aura (m)"><NumberInput plain label="Aura in Metern" min={0} step={1.5} value={(t.aura?.size ?? 0) * unit} onChange={(v) => edit('Aura', (k) => { k.aura = v ? { size: v / unit, color: k.aura?.color ?? SIDE[k.side] } : null; })} /></Field>
      <Field label="Drehung"><NumberInput plain label="Drehung in Grad" step={45} value={t.rotation ?? 0} onChange={(v) => edit('Drehung', (k) => { k.rotation = ((v % 360) + 360) % 360; })} /></Field>
    </div>
    {hero && <Gefolge map={map} t={t} hero={entity as Entity<'character'>} />}
    {t.reitet && <Button onClick={() => edit('Abgesessen', (k) => { k.reitet = null; k.elevation = 0; [k.x, k.y] = freeSpot(map.data, [k.x + 1, k.y], k.size); })}>Absitzen</Button>}
    {entity && <Button onClick={() => void openEntity(entity.id)}>{hero ? 'Charakterbogen öffnen' : entity.kind === 'monster' ? 'Werte öffnen' : 'Eintrag öffnen'}</Button>}
  </>;
}
/** Shape and companions of a hero, right at the figure. */
function Gefolge({ map, t, hero }: { map: Entity<'map'>; t: Token; hero: Entity<'character'> }) {
  const [form, setForm] = useState(false), g = hero.data.gestalt, list = (useLiveQuery(() => begleiterVon(hero.id), [hero.id]) ?? []).filter((e) => !map.data.tokens.some((k) => k.entityId === e.id));
  return <>
    <h4>{g ? `In Gestalt: ${g.name}` : 'Gestalt und Begleiter'}</h4>
    <div className="reihe">{g ? <Button size="klein" onClick={() => void werdeWieder(hero.id)}>Zurückverwandeln</Button> : <Button size="klein" onClick={() => setForm(true)}>Verwandeln</Button>}
      {list.map((e) => <Button key={e.id} size="klein" onClick={() => void place(map.id, e, [t.x + 1, t.y])}>{e.name} aufstellen</Button>)}</div>
    {form && <Suspense fallback={null}><GestaltWahl name={hero.name} hero={hero} stufe={hero.data.derived?.level ?? 1} onClose={() => setForm(false)} /></Suspense>}
  </>;
}
function ManyPanel({ map, tokens }: { map: Entity<'map'>; tokens: Token[] }) {
  return <><p>Schaden, Heilung und Zustände gelten für alle gewählten Figuren.</p><HitBox onHit={async (n) => { for (const t of tokens) await hit(map.id, t.id, n); }} /><Conditions on={(id) => tokens.every((t) => t.conditions?.includes(id))} toggle={async (id) => { const all = tokens.every((t) => t.conditions?.includes(id)); for (const t of tokens) if (!!t.conditions?.includes(id) === all) await setConditions(map.id, t, id); }} /><div className="st-figuren">{tokens.map((t) => <Row key={t.id} t={t} />)}</div></>;
}
function Row({ t, active, ini, onClick }: { t: Token; active?: boolean; ini?: number | null; onClick?: () => void }) {
  const f = t.maxHp ? Math.max(0, (t.hp ?? t.maxHp) / t.maxHp) : null;
  return <button type="button" className={`st-figur${t.dead ? ' tot' : ''}`} aria-current={active || undefined} style={{ '--s': t.color || SIDE[t.side] } as any} onClick={onClick} disabled={!onClick}><Muenze t={t} /><span><b>{t.name}</b>{f !== null && <em style={{ '--f': f, '--l': hpColor(f) } as any} />}</span>{t.hidden && <EyeOffIcon aria-label="versteckt" />}<small>{ini !== undefined ? ini ?? '?' : t.maxHp ? `${t.hp ?? t.maxHp}/${t.maxHp}` : ''}</small></button>;
}
function Order({ map, onSelect }: { map: Entity<'map'>; onSelect: (ids: Id[]) => void }) {
  const fight = useLiveQuery(() => fightOn(map.id), [map.id]), order = fight ? initiativeOrder(fight.data) : [], running = fight?.data.status === 'laeuft', tokens = map.data.tokens;
  if (fight) return <>
    <div className="st-runde"><b>{running ? `Runde ${fight.data.round}` : 'Kampf in Vorbereitung'}</b><LinkButton size="klein" variant="haupt" href={`#/m/kampf/${fight.id}`}>Zum Kampf</LinkButton></div>
    <div className="st-figuren">{order.map((c, i) => { const t = tokens.find((k) => k.id === c.tokenId); return <Row key={c.id} t={t ? { ...t, hp: c.hp, maxHp: c.maxHp, dead: c.dead } : ({ id: c.id, name: c.name, side: c.side, hp: c.hp, maxHp: c.maxHp, dead: c.dead, x: 0, y: 0, size: 1 } as Token)} ini={c.initiative} active={running && i === fight.data.turn} onClick={t ? () => onSelect([t.id]) : undefined} />; })}</div>
  </>;
  if (!tokens.length) return <div className="st-nichts"><p>Noch steht niemand auf der Karte. Zieh Helden und Monster aus der Bibliothek links auf den Tisch.</p></div>;
  return <>{(['held', 'verbuendet', 'neutral', 'gegner'] as const).map((s) => { const l = tokens.filter((t) => t.side === s); return l.length ? <section key={s}><h4>{{ held: 'Helden', verbuendet: 'Verbündete', neutral: 'Neutrale', gegner: 'Gegner' }[s]}</h4><div className="st-figuren">{l.slice(0, 80).map((t) => <Row key={t.id} t={t} onClick={() => onSelect([t.id])} />)}</div></section> : null; })}</>;
}

function LightPanel({ map, id, onPick }: { map: Entity<'map'>; id: Id; onPick: (p: Pick) => void }) {
  const l = map.data.lights.find((k) => k.id === id), unit = map.data.grid.unit || 1.5;
  if (!l) return null;
  const edit = (fn: (k: MapData['lights'][number]) => void) => void change(map.id, 'Licht geändert', (d) => { const k = d.lights.find((q) => q.id === id); if (k) fn(k); });
  return <><Toggle checked={l.on} onChange={(v) => edit((k) => { k.on = v; })}>Brennt</Toggle>
    <Field label={`Heller Schein ${(l.bright * unit).toLocaleString('de-DE')} m`}><Slider label="Heller Schein" min={0} max={20} step={0.5} value={l.bright} onChange={(v) => edit((k) => { k.bright = v; k.dim = Math.max(k.dim, v); })} /></Field>
    <Field label={`Schwacher Schein ${(l.dim * unit).toLocaleString('de-DE')} m`}><Slider label="Schwacher Schein" min={1} max={40} step={0.5} value={l.dim} onChange={(v) => edit((k) => { k.dim = v; k.bright = Math.min(k.bright, v); })} /></Field>
    <Field label="Flackern"><Segmented label="Flackern" value={l.flicker ?? 'keins'} onChange={(v) => edit((k) => { k.flicker = v; })} options={[{ value: 'keins', label: 'Ruhig' }, { value: 'fackel', label: 'Feuer' }, { value: 'magie', label: 'Magie' }]} /></Field>
    <Field label="Farbe"><input type="color" className="eingabe" value={l.color} onChange={(e) => { const v = e.target.value; edit((k) => { k.color = v; }); }} /></Field>
    <ConfirmButton onConfirm={() => { void change(map.id, 'Licht entfernt', (d) => { d.lights = d.lights.filter((k) => k.id !== id); }); onPick(null); }}>Licht entfernen</ConfirmButton></>;
}
function ObjectPanel({ map, id, onPick }: { map: Entity<'map'>; id: Id; onPick: (p: Pick) => void }) {
  const o = map.data.objects?.find((k) => k.id === id), maps = useEntities('map', { scope: 'kampagne', filter: (m) => m.id !== map.id, deps: [map.id] });
  if (!o) return null;
  const kind = OBJECTS[o.type], edit = (fn: (k: NonNullable<MapData['objects']>[number]) => void) => change(map.id, `${o.name} geändert`, (d) => { const k = d.objects?.find((q) => q.id === id); if (k) fn(k); });
  const travel = async () => {
    const heroes = map.data.tokens.filter((t) => t.side === 'held' && !t.dead); if (!o.targetMapId || !heroes.length) return;
    await change(o.targetMapId, 'Gruppe angekommen', (d) => { const at = o.targetXY ?? [d.w / 2, d.h / 2]; for (const t of heroes) { d.tokens = d.tokens.filter((k) => !t.entityId || k.entityId !== t.entityId); const [x, y] = freeSpot(d, at, t.size); d.tokens.push({ ...t, x, y }); d.lights.push(...map.data.lights.filter((l) => l.tokenId === t.id && !d.lights.some((k) => k.id === l.id))); } });
    await change(map.id, 'Gruppe weitergezogen', (d) => { const s = new Set(heroes.map((t) => t.id)); d.tokens = d.tokens.filter((t) => !s.has(t.id)); d.lights = d.lights.filter((l) => !l.tokenId || !s.has(l.tokenId)); });
    navigate(`m/spieltisch/${o.targetMapId}`);
  };
  return <><TextInput aria-label="Name" className="st-name" value={o.name} onChange={(v) => void edit((k) => { k.name = v || k.name; })} />
    {kind.states.length > 0 && <Segmented label="Zustand" value={o.state ?? kind.states[0]} onChange={(v) => void edit((k) => { k.state = v; }).then(() => { emit('map.object', { mapId: map.id, objectId: id, name: o.name, state: v }); sound.sfx(o.type === 'truhe' ? 'truhe' : o.type === 'hebel' ? 'hebel' : 'klick'); })} options={kind.states.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />}
    <Toggle checked={o.hidden} onChange={(v) => void edit((k) => { k.hidden = v; })}>Vor den Spielenden versteckt</Toggle>
    <Field label="Notiz, nur für dich"><TextArea rows={4} value={o.text} placeholder="Was passiert hier?" onChange={(v) => void edit((k) => { k.text = v; })} /></Field>
    {(o.type === 'portal' || o.type === 'treppe') && <><Field label="Führt zu"><Select label="Zielkarte" value={o.targetMapId} empty="Kein Ziel" onChange={(v) => void edit((k) => { k.targetMapId = v || null; })} options={(maps ?? []).map((m) => ({ value: m.id, label: m.name }))} /></Field>{o.targetMapId && <div className="reihe"><Button variant="haupt" onClick={() => void travel()}>Gruppe hindurchführen</Button><LinkButton href={`#/m/spieltisch/${o.targetMapId}`}>Nur ansehen</LinkButton></div>}</>}
    <ConfirmButton onConfirm={() => { void change(map.id, `${o.name} entfernt`, (d) => { d.objects = d.objects?.filter((k) => k.id !== id); }); onPick(null); }}>Entfernen</ConfirmButton></>;
}
function AreaPanel({ map, id, onPick }: { map: Entity<'map'>; id: Id; onPick: (p: Pick) => void }) {
  const t = map.data.templates?.find((k) => k.id === id), [expr, setExpr] = useState('8W6'), [sum, setSum] = useState<number | null>(null), [saved, setSaved] = useState<Id[]>([]), [out, setOut] = useState<Id[]>([]);
  if (!t) return null;
  const list = hits(t, map.data.tokens).filter((k) => !k.dead), unit = map.data.grid.unit || 1.5, clear = () => { void change(map.id, 'Fläche entfernt', (d) => { d.templates = d.templates?.filter((k) => k.id !== id); }); onPick(null); };
  const flip = (l: Id[], x: Id) => (l.includes(x) ? l.filter((k) => k !== x) : [...l, x]);
  return <><p className="st-gross">{(t.size * unit).toLocaleString('de-DE')} m, {list.length === 1 ? 'eine Figur' : `${list.length} Figuren`} im Bereich</p>
    <div className="st-treffer"><input className="eingabe" aria-label="Schaden der Fläche" value={expr} onChange={(e) => setExpr(e.target.value)} /><Button disabled={!isDice(expr)} onClick={() => setSum(roll(expr, { label: 'Flächenschaden' }).total)}>Würfeln</Button>{sum !== null && <b className="st-summe">{sum}</b>}</div>
    <div className="st-figuren">{list.map((k) => <div key={k.id} className={`st-opfer${out.includes(k.id) ? ' aus' : ''}`}><Toggle checked={!out.includes(k.id)} onChange={() => setOut(flip(out, k.id))}>{k.name}</Toggle><button type="button" aria-pressed={saved.includes(k.id)} onClick={() => setSaved(flip(saved, k.id))}>{saved.includes(k.id) ? 'Halber Schaden' : 'Voller Schaden'}</button></div>)}</div>
    <div className="reihe">{sum !== null && list.length > 0 && <Button variant="haupt" onClick={async () => { for (const k of list) if (!out.includes(k.id)) await hit(map.id, k.id, -(saved.includes(k.id) ? Math.floor(sum / 2) : sum)); clear(); }}>Schaden austeilen</Button>}<Button onClick={clear}>Fläche entfernen</Button></div></>;
}
function MapPanel({ map, table, set, patch, onDelete }: { map: Entity<'map'>; table: Tisch | null; set: ToolSettings; patch: (s: Partial<ToolSettings>) => void; onDelete: () => void }) {
  const m = map.data, edit = (label: string, fn: (d: MapData) => void) => void change(map.id, label, fn), [walls, setWalls] = useState(table?.showWalls ?? false), [busy, setBusy] = useState(false);
  return <><TextInput aria-label="Name der Karte" className="st-name" value={map.name} onChange={(v) => void updateEntity(map.id, { name: v || map.name })} />
    <Field label="Raster"><Segmented label="Raster" value={m.grid.type} onChange={(v) => edit('Raster', (d) => { d.grid.type = v; })} options={[{ value: 'quadrat', label: 'Quadrate' }, { value: 'hex', label: 'Sechsecke' }, { value: 'keins', label: 'Ohne' }]} /></Field>
    <div className="st-zwei"><Field label="Breite (Felder)"><NumberInput plain label="Breite in Feldern" min={4} max={200} value={m.w} onChange={(v) => edit('Breite', (d) => { const k = v / d.w; d.w = v; if (d.background?.assetId) d.h = Math.max(1, Math.round(d.h * k)); })} /></Field><Field label="Höhe (Felder)"><NumberInput plain label="Höhe in Feldern" min={4} max={200} value={m.h} onChange={(v) => edit('Höhe', (d) => { d.h = v; })} /></Field><Field label="Ein Feld (m)"><NumberInput plain label="Meter je Feld" min={0.5} step={0.5} value={m.grid.unit} onChange={(v) => edit('Maßstab', (d) => { d.grid.unit = v; })} /></Field></div>
    {m.background?.assetId && !m.editor && <Button size="klein" disabled={busy} onClick={() => { setBusy(true); void fitGrid(map).then((t) => toast(t ? `Raster erkannt: ${t}` : 'Auf diesem Bild finde ich kein Raster. Stell die Felder von Hand ein.', { tone: t ? 'gut' : 'warnung' })).finally(() => setBusy(false)); }}>{busy ? 'Ich suche …' : 'Raster im Bild finden'}</Button>}
    <Toggle checked={m.grid.visible} onChange={(v) => edit('Raster', (d) => { d.grid.visible = v; })}>Raster zeigen</Toggle>
    <Toggle checked={m.vision} onChange={(v) => edit('Sichtlinien', (d) => { d.vision = v; })}>Spielende sehen nur, was ihre Figuren sehen</Toggle>
    <Toggle checked={!m.plainLook} onChange={(v) => edit('Aussehen der Figuren', (d) => { d.plainLook = !v; })}>Wunden und Zustände verändern das Aussehen der Figuren</Toggle>
    <Toggle checked={walls} onChange={(v) => { setWalls(v); if (table) { table.showWalls = v; table.markAll(); } }}>Wandlinien einblenden</Toggle>
    <h4>So bewegen sich Figuren</h4>
    <Toggle checked={set.snap} onChange={(v) => patch({ snap: v })}>Am Raster einrasten</Toggle><Toggle checked={set.collide} onChange={(v) => patch({ collide: v })}>Wände halten Figuren auf</Toggle><Toggle checked={set.names} onChange={(v) => patch({ names: v })}>Namen zeigen</Toggle>
    <Toggle checked={set.diagonal === 'wechselnd'} onChange={(v) => patch({ diagonal: v ? 'wechselnd' : 'einfach' })}>Jede zweite Diagonale zählt doppelt</Toggle>
    <div className="reihe"><Button size="klein" disabled={!m.drawings?.length && !m.templates?.length} onClick={() => edit('Tisch aufgeräumt', (d) => { d.drawings = []; d.templates = []; })}>Zeichnungen und Flächen wegwischen</Button>{moduleById('karteneditor') && <LinkButton size="klein" href={`#/m/karteneditor/${map.id}`}>Im Karteneditor bearbeiten</LinkButton>}<ConfirmButton size="klein" onConfirm={onDelete}>Karte löschen</ConfirmButton></div></>;
}
const LINE: Record<string, (p: any) => string> = {
  'dice.rolled': (p) => `${p.label ?? german(p.expr)}: ${p.total}`, 'creature.damaged': (p) => `${p.name} verliert ${p.amount} TP (${p.hp}/${p.maxHp})`, 'creature.healed': (p) => `${p.name} erhält ${p.amount} TP (${p.hp}/${p.maxHp})`, 'creature.defeated': (p) => `${p.name} ist besiegt`,
  'combat.started': () => 'Der Kampf beginnt', 'combat.ended': (p) => `Kampf vorbei nach ${p.rounds} Runden`, 'spell.cast': (p) => `Zauber: ${p.name}`, 'scene.started': (p) => `Szene: ${p.name}`, 'note.logged': (p) => p.text,
};
function LogPanel() {
  const log = (useLog({ limit: 120 }) ?? []).filter((e) => LINE[e.type]).slice(0, 60);
  if (!log.length) return <div className="st-nichts"><p>Hier erscheinen Würfe, Schaden und Szenen, sobald etwas geschieht.</p></div>;
  return <ol className="st-log">{log.map((e) => <li key={e.id} data-art={e.type.split('.')[1]}><time>{new Date(e.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</time>{LINE[e.type](e.payload ?? {})}</li>)}</ol>;
}
/** Round picture of a token, its initials when there is none. */
function Muenze({ t }: { t: Token }) { const url = useAssetUrl(useTokenPicture(t)); return <i className="st-muenze">{url ? <img src={url} alt="" /> : initials(t.name)}</i>; }
