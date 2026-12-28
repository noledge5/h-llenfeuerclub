import { tokenImageOf } from '@/core/portrait';
import { useMemo, useState } from 'react';
import DiceIcon from '~icons/game-icons/perspective-dice-six-faces-random';
import { createEntity, newId, updateEntity } from '@/core/db';
import { useCampaignId, useEntity } from '@/core/hooks';
import { moduleHref, navigate, openEntity } from '@/core/router';
import { useStage } from '@/core/stage';
import { crLabel, SIZES } from '@/core/rules';
import { toast } from '@/core/store';
import type { Entity, Id, MapData, MonsterData, Token } from '@/core/types';
import { Button, EntityPicker, Field, Modal, NumberInput, Select, TextInput, Toggle } from '@/ui';
import { generateMonster, MONSTER_TYPES, THEMES, type MonsterDraft } from './generator';
import { pbForCr, XP_BY_CR } from '@/core/rules';
import { lightOf, summaryOf } from './lib';
import { parseStatblock } from './parse';
import { CRS, estimateCr, scaleMonster, stepOf } from './rules';
import { StatBlock } from './StatBlock';

type Monster = Entity<'monster'>;
export const crOptions = CRS.map((c) => ({ value: String(c), label: `HG ${crLabel(c)}` }));

/** Free places around the centre of the map, nearest first. */
export function places(m: MapData, count: number, size: number, at?: { x: number; y: number } | null): [number, number][] {
  const cx = at?.x ?? m.w / 2, cy = at?.y ?? m.h / 2, half = size / 2, out: [number, number][] = [];
  const spots: [number, number][] = [];
  for (let y = half; y <= m.h - half; y++) for (let x = half; x <= m.w - half; x++) spots.push([x, y]);
  spots.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  const free = (x: number, y: number) => m.tokens.every((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) >= (t.size + size) / 2 - 0.01) && out.every((o) => Math.max(Math.abs(o[0] - x), Math.abs(o[1] - y)) >= size - 0.01);
  for (const [x, y] of spots) { if (out.length >= count) break; if (free(x, y)) out.push([x, y]); }
  while (out.length < count) out.push([Math.max(half, Math.min(m.w - half, cx)), Math.max(half, Math.min(m.h - half, cy))]);
  return out;
}
/** Puts figures of a monster on a map. Names get numbers when there are several. */
export async function placeOnMap(mapId: Id, e: Monster, count: number, hidden: boolean, at?: { x: number; y: number } | null) {
  const size = SIZES.find((s) => s.id === e.data.size)?.cells ?? 1;
  await updateEntity<'map'>(mapId, (m) => {
    const same = m.data.tokens.filter((t) => t.entityId === e.id).length;
    for (const [i, [x, y]] of places(m.data, count, size, at).entries()) {
      const t: Token = { id: newId(), x, y, size, name: count + same > 1 ? `${e.name} ${same + i + 1}` : e.name, entityId: e.id, image: tokenImageOf(e), figureId: e.data.figureId ?? null, color: lightOf(e.data), side: 'gegner', hidden, hp: e.data.hp, maxHp: e.data.hp, conditions: [] };
      m.data.tokens.push(t);
    }
  });
}

export function ToTable({ monster, onClose }: { monster: Monster; onClose: () => void }) {
  const stage = useStage(), [chosen, setChosen] = useState<Id | null | undefined>(undefined), [count, setCount] = useState(1), [hidden, setHidden] = useState(true);
  const mapId = chosen === undefined ? (stage.mapId ?? null) : chosen, map = useEntity<'map'>(mapId);
  const go = async () => { if (!map) return; await placeOnMap(map.id, monster, count, hidden, stage.mapId === map.id ? stage.camera : null); toast(`${count > 1 ? `${count} Figuren stehen` : 'Eine Figur steht'} auf „${map.name}“.`, { tone: 'gut', action: { label: 'Zur Karte', run: () => void openEntity(map.id) } }); onClose(); };
  return <Modal title={`${monster.name} auf den Spieltisch`} onClose={onClose} footer={<><Button onClick={onClose}>Abbrechen</Button><Button variant="haupt" disabled={!map} onClick={go}>Aufstellen</Button></>}>
    <div className="stapel">
      <Field label="Karte" hint={map && stage.mapId === map.id ? 'Diese Karte sehen gerade alle.' : undefined}><EntityPicker kind="map" value={mapId} onChange={setChosen} allowCreate={false} placeholder="Karte wählen" /></Field>
      <Field label="Anzahl"><NumberInput label="Anzahl" value={count} min={1} max={30} onChange={setCount} /></Field>
      <Toggle checked={hidden} onChange={setHidden}>Zuerst verdeckt aufstellen, nur Du siehst die Figur</Toggle>
    </div>
  </Modal>;
}
export function ToEncounter({ monster, onClose }: { monster: Monster; onClose: () => void }) {
  const [id, setId] = useState<Id | null>(null), [count, setCount] = useState(1);
  const go = async () => {
    if (!id) return;
    const e = await updateEntity<'encounter'>(id, (x) => { const f = x.data.foes.find((q) => q.monsterId === monster.id); if (f) f.count += count; else x.data.foes.push({ id: newId(), monsterId: monster.id, count, behaviour: monster.data.behaviour }); });
    toast(`${count} × ${monster.name} in „${e?.name}“.`, { tone: 'gut', action: { label: 'Zur Begegnung', run: () => void openEntity(id) } }); onClose();
  };
  return <Modal title={`${monster.name} in eine Begegnung`} onClose={onClose} footer={<><Button onClick={onClose}>Abbrechen</Button><Button variant="haupt" disabled={!id} onClick={go}>Hinzufügen</Button></>}>
    <div className="stapel"><Field label="Begegnung" hint="Ein neuer Name legt eine neue Begegnung an."><EntityPicker kind="encounter" value={id} onChange={setId} /></Field><Field label="Anzahl"><NumberInput label="Anzahl" value={count} min={1} max={60} onChange={setCount} /></Field></div>
  </Modal>;
}

/** Stronger or weaker copy; an own monster can also be changed in place. */
export function ScaleDialog({ monster, onClose, own }: { monster: Monster; onClose: () => void; own: boolean }) {
  const campaign = useCampaignId(), [step, setStep] = useState(stepOf(monster.data.cr)), cr = CRS[step];
  const data = useMemo(() => scaleMonster(monster.data, cr), [monster, cr]);
  const hit = (d: MonsterData) => Math.max(0, ...(d.actions ?? []).filter((a) => a.attack).map((a) => a.attack!.bonus));
  const rows: [string, (d: MonsterData) => string | number][] = [['Trefferpunkte', (d) => d.hp], ['Rüstungsklasse', (d) => d.ac], ['Angriffsbonus', (d) => `+${hit(d)}`], ['Schaden je Runde', (d) => Math.round(estimateCr(d).dpr)], ['Erfahrung', (d) => d.xp]];
  const copy = async () => { const e = await createEntity('monster', { name: `${monster.name} (HG ${crLabel(cr)})`, campaignId: campaign, image: monster.image, tags: monster.tags, body: monster.body, summary: summaryOf(data), data, source: 'eigen', links: [{ to: monster.id, rel: 'Variante von' }] }); onClose(); navigate(moduleHref('bestiarium', e.id)); };
  return <Modal title={`${monster.name} skalieren`} onClose={onClose} footer={<>{own && <Button disabled={cr === monster.data.cr} onClick={async () => { await updateEntity<'monster'>(monster.id, { data, summary: summaryOf(data) }); toast('Werte angepasst.', { tone: 'gut' }); onClose(); }}>Hier übernehmen</Button>}<Button variant="haupt" disabled={cr === monster.data.cr} onClick={copy}>Als neue Variante</Button></>}>
    <Field label={<>Herausforderungsgrad: <b>{crLabel(cr)}</b></>}><input type="range" min={0} max={CRS.length - 1} value={step} aria-valuetext={`HG ${crLabel(cr)}`} onChange={(e) => setStep(Number(e.target.value))} /></Field>
    <table className="liste"><thead><tr><th>Wert</th><th>HG {crLabel(monster.data.cr)}</th><th>HG {crLabel(cr)}</th></tr></thead><tbody>{rows.map(([n, f]) => <tr key={n}><td>{n}</td><td>{f(monster.data)}</td><td><b>{f(data)}</b></td></tr>)}</tbody></table>
  </Modal>;
}

export function RandomDialog({ onClose }: { onClose: () => void }) {
  const campaign = useCampaignId(), [type, setType] = useState(''), [theme, setTheme] = useState(''), [cr, setCr] = useState('2');
  const make = (t = type, th = theme, c = cr) => generateMonster({ type: t || undefined, theme: th || undefined, cr: Number(c) });
  const [m, setM] = useState<MonsterDraft>(() => make());
  const keep = async () => { const e = await createEntity('monster', { ...m, campaignId: campaign, source: 'eigen' }); onClose(); navigate(moduleHref('bestiarium', e.id)); };
  return <Modal title="Zufallsmonster" width={820} onClose={onClose} footer={<><Button icon={DiceIcon} onClick={() => setM(make())}>Neu würfeln</Button><Button variant="haupt" onClick={keep}>Behalten</Button></>}>
    <div className="best-filter" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 14 }}>
      <Select label="Art" value={type} empty="Jede Art" options={MONSTER_TYPES.map((t) => ({ value: t, label: t }))} onChange={(v) => { setType(v); setM(make(v)); }} />
      <Select label="Thema" value={theme} empty="Jedes Thema" options={Object.entries(THEMES).map(([value, t]) => ({ value, label: t.name }))} onChange={(v) => { setTheme(v); setM(make(type, v)); }} />
      <Select label="Herausforderungsgrad" value={cr} options={crOptions} onChange={(v) => { setCr(v); setM(make(type, theme, v)); }} />
    </div>
    <StatBlock monster={m} />
  </Modal>;
}

export interface MonsterFile { format: 'hoellenfeuerclub-monster'; name: string; summary?: string; body?: string; tags?: string[]; data: MonsterData }
export function exportMonster(m: Monster) {
  const { lootTableId: _l, figureId: _f, ...data } = m.data;
  const file: MonsterFile = { format: 'hoellenfeuerclub-monster', name: m.name, summary: m.summary, body: m.body, tags: m.tags, data: data as MonsterData };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })); a.download = `${m.name.replace(/[^\wäöüÄÖÜß-]+/g, '_')}.monster.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** JSON of this app or a plain text statblock. Fills gaps so that the result is always playable. */
export function readMonster(text: string): { name: string; data: MonsterData; body?: string; summary?: string; tags?: string[]; missing: string[]; found: string[] } | null {
  const t = text.trim(); if (!t) return null;
  const base: MonsterData = { size: 'mittel', type: 'Monstrosität', ac: 10, hp: 10, speed: { gehen: 9 }, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, cr: 0, xp: 10, pb: 2, traits: [], actions: [] };
  if (t.startsWith('{')) { try { const j = JSON.parse(t); if (!j?.data || typeof j.data !== 'object' || Array.isArray(j.data)) return null; const data = { ...base, ...j.data, abilities: { ...base.abilities, ...j.data.abilities } }; for (const k of ['traits', 'actions', 'bonusActions', 'reactions', 'lair', 'phases', 'lore', 'habitat']) if (data[k] !== undefined && !Array.isArray(data[k])) delete data[k]; if (data.legendary && !Array.isArray(data.legendary.actions)) delete data.legendary; for (const k of ['ac', 'hp', 'cr', 'xp', 'pb']) data[k] = Number(data[k]) || base[k]; return { name: String(j.name ?? 'Neues Monster'), summary: j.summary && String(j.summary), body: j.body && String(j.body), tags: Array.isArray(j.tags) ? j.tags.map(String) : [], data, missing: [], found: ['Datei des Höllenfeuerclubs'] }; } catch { return null; } }
  const p = parseStatblock(t), data = { ...base, ...p.data };
  if (p.data.cr === undefined) data.cr = estimateCr(data).cr;
  data.pb = pbForCr(data.cr); if (!p.data.xp) data.xp = XP_BY_CR[data.cr] ?? 10;
  return { name: p.name, data, missing: p.missing, found: p.found };
}
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const campaign = useCampaignId(), [text, setText] = useState(''), [name, setName] = useState<string | null>(null);
  const r = useMemo(() => readMonster(text), [text]);
  const keep = async () => { if (!r) return; const e = await createEntity('monster', { name: name || r.name, campaignId: campaign, source: 'eigen', tags: r.tags, body: r.body, summary: r.summary ?? summaryOf(r.data), data: r.data }); onClose(); navigate(moduleHref('bestiarium', e.id)); };
  return <Modal title="Statblock einlesen" width={900} onClose={onClose} footer={<><Button onClick={onClose}>Abbrechen</Button><Button variant="haupt" disabled={!r || r.found.length === 0} onClick={keep}>Übernehmen</Button></>}>
    <div className="stapel">
      <Field label="Text oder JSON einfügen" hint="Deutsch oder Englisch, Regeln 2014 oder 2024. Fuß werden in Meter umgerechnet."><textarea className="eingabe" rows={7} autoFocus value={text} onChange={(e) => { setText(e.target.value); setName(null); }} /></Field>
      <label className="knopf klein" style={{ alignSelf: 'flex-start' }}>Datei öffnen<input type="file" className="sr" accept=".json,.txt,application/json,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setName(null); } }} /></label>
      {text.trim() && !r && <p role="alert">Das ist kein gültiges Monster-JSON. Prüfe, ob der Text vollständig kopiert ist.</p>}
      {r && <><p>{r.found.length ? <>Erkannt: {r.found.join(', ')}.</> : 'Noch nichts erkannt.'}{!!r.missing.length && <> <b>Nicht gefunden: {r.missing.join(', ')}.</b> Diese Werte kannst Du danach ergänzen.</>}</p>{r.found.length > 0 && <><Field label="Name"><TextInput value={name ?? r.name} onChange={setName} /></Field><StatBlock monster={{ name: name || r.name, data: r.data }} /></>}</>}
    </div>
  </Modal>;
}
