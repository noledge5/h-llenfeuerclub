import { useState } from 'react';
import Calc from '~icons/game-icons/abacus';
import Plus from '~icons/lucide/plus';
import Read from '~icons/lucide/scan-text';
import Trash from '~icons/lucide/trash-2';
import Up from '~icons/lucide/arrow-up';
import Down from '~icons/lucide/arrow-down';
import { isDice } from '@/core/dice';
import { updateEntity } from '@/core/db';
import { ABILITIES, CONDITIONS, crLabel, DAMAGE_TYPES, mod, pbForCr, signed, SIZES, SKILLS, XP_BY_CR } from '@/core/rules';
import type { Ability, Action, DamageType, Entity, MonsterData } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityPicker, Field, IconButton, ImagePicker, MarkdownEditor, NumberInput, Panel, Select, Tabs, TagsInput, TextArea, TextInput, Toggle } from '@/ui';
import { crOptions } from './dialogs';
import { BEHAVIOURS, HABITATS, keepsSummary, summaryOf } from './lib';
import { normDice, parseAction, showDice, TYPES } from './parse';
import { estimateCr, hitDiceFor } from './rules';
import { StatBlock } from './StatBlock';

type Monster = Entity<'monster'>;
type ListKey = 'traits' | 'actions' | 'bonusActions' | 'reactions' | 'lair' | 'legendary';
const DMG = () => DAMAGE_TYPES.map((d) => ({ value: d.id, label: d.name }));
const SOUNDS = ['schwert', 'pfeil', 'treffer', 'feuerball', 'feuer', 'eis', 'blitz', 'donner', 'magie', 'bruellen', 'falle', 'teleport', 'heilung'];
const SOUND_NAMES: Record<string, string> = { schwert: 'Schwert', pfeil: 'Pfeil', treffer: 'Treffer', feuerball: 'Feuerball', feuer: 'Feuer', eis: 'Eis', blitz: 'Blitz', donner: 'Donner', magie: 'Magie', bruellen: 'Gebrüll', falle: 'Falle', teleport: 'Teleport', heilung: 'Heilung' };
const Grid = ({ min = 130, children }: { min?: number; children: React.ReactNode }) => <div className="best-gitter" style={{ '--min': `${min}px` } as React.CSSProperties}>{children}</div>;

/** Dice text like 2W6+3. Keeps the last valid value until the input can be read. */
function DiceInput({ value, onChange, label }: { value?: string; onChange: (v: string) => void; label: string }) {
  const [bad, setBad] = useState(false);
  return <span><TextInput aria-label={label} placeholder="2W6+3" value={value ? showDice(value).replace(/ /g, '') : ''} onChange={(v) => { const d = normDice(v); const ok = isDice(d); setBad(!!v && !ok); if (ok) onChange(d); }} />{bad && <small role="alert" style={{ color: 'var(--blut)' }}>So: 2W6+3</small>}</span>;
}
function DamageRows({ value, onChange, title }: { value?: Action['damage']; onChange: (v: Action['damage']) => void; title: string }) {
  const l = value ?? [];
  return <div className="stapel" style={{ '--s': '6px' } as React.CSSProperties}>{l.map((d, i) => <div className="reihe" key={i} style={{ flexWrap: 'nowrap' }}><DiceInput label={title} value={d.dice} onChange={(dice) => onChange(l.map((x, k) => (k === i ? { ...x, dice } : x)))} /><Select label="Schadensart" value={d.type} options={DMG()} onChange={(type) => onChange(l.map((x, k) => (k === i ? { ...x, type: type as DamageType } : x)))} /><IconButton size="klein" icon={Trash} label="Schaden entfernen" onClick={() => { const n = l.filter((_, k) => k !== i); onChange(n.length ? n : undefined); }} /></div>)}<Button size="klein" icon={Plus} onClick={() => onChange([...l, { dice: '1d6', type: 'wucht' }])}>{title}</Button></div>;
}

function ActionForm({ a, change, remove, move, plain, legendary }: { a: Action; change: (f: (a: Action) => void) => void; remove: () => void; move: (d: -1 | 1) => void; plain?: boolean; legendary?: boolean }) {
  const put = (p: Partial<Action>) => change((x) => { Object.assign(x, p); for (const k of Object.keys(x) as (keyof Action)[]) if (x[k] === undefined) delete x[k]; });
  return <details className="best-form" open={!a.text}><summary><b>{a.name || 'Ohne Namen'}</b><span className="leise">{[a.attack && signed(a.attack.bonus), a.damage?.map((d) => showDice(d.dice)).join(', '), a.save && `SG ${a.save.dc}`].filter(Boolean).join(' · ')}</span></summary>
    <div className="stapel">
      <Field label="Name"><TextInput value={a.name} onChange={(name) => put({ name })} /></Field>
      <Field label="Text"><TextArea rows={4} value={a.text} onChange={(text) => put({ text })} /></Field>
      <Button size="klein" icon={Read} style={{ alignSelf: 'flex-start' }} onClick={() => { const p = parseAction(a.name, a.text); change((x) => { const { name: _n, text: _t, ...nums } = p; Object.assign(x, nums, { name: p.name }); }); }}>Zahlen aus dem Text lesen</Button>
      {!plain && <>
        <Toggle checked={!!a.attack} onChange={(v) => put({ attack: v ? { bonus: 4, reach: 1.5, kind: 'nah' } : undefined })}>Angriffswurf</Toggle>
        {a.attack && <Grid><Field label="Bonus"><NumberInput label="Angriffsbonus" value={a.attack.bonus} onChange={(bonus) => put({ attack: { ...a.attack!, bonus } })} /></Field><Field label="Art"><Select label="Angriffsart" value={a.attack.kind ?? 'nah'} options={[{ value: 'nah', label: 'Nahkampf' }, { value: 'fern', label: 'Fernkampf' }, { value: 'zauber', label: 'Zauber' }]} onChange={(kind) => put({ attack: kind === 'fern' ? { bonus: a.attack!.bonus, kind, range: a.attack!.range ?? [24, 96] } : { ...a.attack!, kind, reach: a.attack!.reach ?? 1.5 } })} /></Field>
          {a.attack.kind !== 'fern' && <Field label="Reichweite (m)"><NumberInput label="Reichweite" step={1.5} min={0} value={a.attack.reach ?? 1.5} onChange={(reach) => put({ attack: { ...a.attack!, reach } })} /></Field>}
          {a.attack.range && <><Field label="Weite (m)"><NumberInput label="Normale Weite" step={1.5} min={0} value={a.attack.range[0]} onChange={(n) => put({ attack: { ...a.attack!, range: [n, Math.max(n, a.attack!.range![1])] } })} /></Field><Field label="Höchstens (m)"><NumberInput label="Größte Weite" step={1.5} min={0} value={a.attack.range[1]} onChange={(n) => put({ attack: { ...a.attack!, range: [a.attack!.range![0], n] } })} /></Field></>}</Grid>}
        <DamageRows title="Schaden" value={a.damage} onChange={(damage) => put({ damage })} />
        <Toggle checked={!!a.save} onChange={(v) => put({ save: v ? { ability: 'dex', dc: 12, half: !a.attack || undefined } : undefined, saveDamage: v ? a.saveDamage : undefined })}>Rettungswurf der Ziele</Toggle>
        {a.save && <><Grid><Field label="Attribut"><Select label="Attribut des Rettungswurfs" value={a.save.ability} options={ABILITIES.map((x) => ({ value: x.id, label: x.name }))} onChange={(ability) => put({ save: { ...a.save!, ability: ability as Ability } })} /></Field><Field label="SG"><NumberInput label="Schwierigkeitsgrad" min={1} max={30} value={a.save.dc} onChange={(dc) => put({ save: { ...a.save!, dc } })} /></Field></Grid><Toggle checked={a.save.half} onChange={(half) => put({ save: { ...a.save!, half } })}>Bei Erfolg halber Schaden</Toggle>{a.attack && <DamageRows title="Schaden bei Misserfolg" value={a.saveDamage} onChange={(saveDamage) => put({ saveDamage })} />}</>}
        <Toggle checked={!!a.area} onChange={(v) => put({ area: v ? { shape: 'kegel', size: 4.5 } : undefined })}>Wirkt auf eine Fläche</Toggle>
        {a.area && <Grid><Field label="Form"><Select label="Form" value={a.area.shape} options={[{ value: 'kegel', label: 'Kegel' }, { value: 'kreis', label: 'Kreis' }, { value: 'linie', label: 'Linie' }, { value: 'wuerfel', label: 'Würfel' }, { value: 'aura', label: 'Umkreis' }]} onChange={(shape) => put({ area: { ...a.area!, shape, width: shape === 'linie' ? a.area!.width ?? 1.5 : undefined } })} /></Field><Field label="Größe (m)"><NumberInput label="Größe der Fläche" step={1.5} min={1.5} value={a.area.size} onChange={(size) => put({ area: { ...a.area!, size } })} /></Field>{a.area.shape === 'linie' && <Field label="Breite (m)"><NumberInput label="Breite" step={1.5} min={1.5} value={a.area.width ?? 1.5} onChange={(width) => put({ area: { ...a.area!, width } })} /></Field>}</Grid>}
      </>}
      <Grid min={150}>
        <Field label="Aufladung"><Select label="Aufladung" value={a.recharge ?? ''} empty="immer bereit" options={[{ value: '6', label: 'bei 6' }, { value: '5-6', label: 'bei 5–6' }, { value: '4-6', label: 'bei 4–6' }, { value: 'kurze Rast', label: 'kurze Rast' }, { value: 'lange Rast', label: 'lange Rast' }]} onChange={(r) => put({ recharge: r || undefined })} /></Field>
        <Field label="Anwendungen je Tag"><NumberInput label="Anwendungen je Tag" min={0} max={20} value={a.uses?.max ?? 0} onChange={(max) => put({ uses: max ? { max, per: a.uses?.per ?? 'tag' } : undefined })} /></Field>
        {legendary && <Field label="Kosten"><NumberInput label="Kosten in legendären Aktionen" min={1} max={5} value={a.cost ?? 1} onChange={(cost) => put({ cost: cost > 1 ? cost : undefined })} /></Field>}
        {!plain && <Field label="Klang"><Select label="Klang" value={a.sound ?? ''} empty="kein Klang" options={SOUNDS.map((s) => ({ value: s, label: SOUND_NAMES[s] }))} onChange={(s) => put({ sound: s || undefined })} /></Field>}
      </Grid>
      {!plain && <Field label="Effekt auf dem Spieltisch"><EntityPicker kind="effect" value={a.effect} allowCreate={false} placeholder="Effekt suchen" onChange={(id) => put({ effect: id ?? undefined })} /></Field>}
      <div className="reihe"><IconButton size="klein" icon={Up} label="Nach oben" onClick={() => move(-1)} /><IconButton size="klein" icon={Down} label="Nach unten" onClick={() => move(1)} /><ConfirmButton size="klein" icon={Trash} className="rechts" onConfirm={remove}>Entfernen</ConfirmButton></div>
    </div>
  </details>;
}
function ActionList({ m, k, title }: { m: Monster; k: ListKey; title: string }) {
  const list = (k === 'legendary' ? m.data.legendary?.actions : m.data[k]) as Action[] | undefined;
  const edit = (f: (l: Action[]) => Action[] | void) => void updateEntity<'monster'>(m.id, (e) => {
    if (k === 'legendary') { const g = (e.data.legendary ??= { count: 3, actions: [] }); g.actions = f(g.actions) ?? g.actions; if (!g.actions.length) delete e.data.legendary; } else { const l = (e.data[k] ?? []) as Action[]; e.data[k] = (f(l) ?? l) as any; }
  });
  return <section className="stapel" style={{ '--s': '6px' } as React.CSSProperties}><h3>{title}</h3>
    {k === 'legendary' && m.data.legendary && <Field label="Legendäre Aktionen je Runde"><NumberInput label="Legendäre Aktionen je Runde" min={1} max={10} value={m.data.legendary.count} onChange={(count) => void updateEntity<'monster'>(m.id, (e) => { if (e.data.legendary) e.data.legendary.count = count; })} /></Field>}
    {list?.map((a, i) => <ActionForm key={`${i}/${list.length}`} a={a} plain={k === 'traits'} legendary={k === 'legendary'} change={(f) => edit((l) => { if (l[i]) f(l[i]); })} remove={() => edit((l) => l.filter((_, x) => x !== i))} move={(d) => edit((l) => { const j = i + d; if (l[j]) [l[i], l[j]] = [l[j], l[i]]; })} />)}
    <Button size="klein" icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={() => edit((l) => [...l, { name: k === 'traits' ? 'Neues Merkmal' : 'Neue Aktion', text: '' }])}>{k === 'traits' ? 'Merkmal' : 'Aktion'}</Button></section>;
}
function Choices<T extends string>({ label, value, options, onChange }: { label: string; value?: T[]; options: { id: T; name: string }[]; onChange: (v: T[]) => void }) {
  const v = value ?? [];
  return <div className="feld"><span>{label}</span><div className="reihe" style={{ gap: 5 }}>{v.map((x) => <Chip key={x} onRemove={() => onChange(v.filter((y) => y !== x))}>{options.find((o) => o.id === x)?.name ?? x}</Chip>)}<Select<string> className="best-dazu" label={`${label} hinzufügen`} value="" empty="+ hinzufügen" options={options.filter((o) => !v.includes(o.id)).map((o) => ({ value: o.id, label: o.name }))} onChange={(x) => { if (x) onChange([...v, x as T]); }} /></div></div>;
}

export default function Editor({ monster: m }: { monster: Monster }) {
  const [tab, setTab] = useState<'werte' | 'aktionen' | 'wesen'>('werte'), d = m.data, est = estimateCr(d);
  const put = (p: Partial<MonsterData>) => void updateEntity<'monster'>(m.id, (e) => { Object.assign(e.data, p); if (keepsSummary(e)) e.summary = summaryOf(e.data); });
  const num = (k: 'dunkelsicht' | 'blindsicht' | 'wahrsicht' | 'erschuetterungssinn', label: string) => <Field label={label}><NumberInput label={label} min={0} step={1.5} value={d.senses?.[k] ?? 0} onChange={(v) => put({ senses: { ...d.senses, passiv: d.senses?.passiv ?? 10, [k]: v || undefined } })} /></Field>;
  const bonus = (key: 'saves' | 'skills', id: string, v?: number) => { const o: Record<string, number> = { ...(d[key] as any) }; if (v === undefined) delete o[id]; else o[id] = v; put({ [key]: o }); };
  return <div className="best-editor">
    <Panel>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'werte', label: 'Werte' }, { value: 'aktionen', label: 'Aktionen' }, { value: 'wesen', label: 'Wesen und Wissen' }]} />
      <div className="stapel" style={{ '--s': '16px', marginTop: 14 } as React.CSSProperties}>
        {tab === 'werte' && <>
          <Field label="Name"><TextInput value={m.name} onChange={(name) => void updateEntity(m.id, { name: name || 'Ohne Namen' })} /></Field>
          <Grid min={150}><Field label="Größe"><Select label="Größe" value={d.size} options={SIZES.map((s) => ({ value: s.id, label: s.name }))} onChange={(size) => put({ size, ...hitDiceFor(d.hp, size, d.abilities.con) })} /></Field><Field label="Art"><Select label="Art" value={d.type} options={TYPES.map((t) => ({ value: t.id, label: t.id }))} onChange={(type) => put({ type })} /></Field><Field label="Unterart"><TextInput value={d.subtype} onChange={(subtype) => put({ subtype: subtype || undefined })} /></Field><Field label="Gesinnung"><TextInput value={d.alignment} onChange={(alignment) => put({ alignment })} /></Field></Grid>
          <Grid min={150}><Field label="Rüstungsklasse"><NumberInput label="Rüstungsklasse" min={1} max={30} value={d.ac} onChange={(ac) => put({ ac })} /></Field><Field label="Rüstung"><TextInput value={d.acNote} placeholder="natürliche Rüstung" onChange={(acNote) => put({ acNote: acNote || undefined })} /></Field><Field label="Trefferpunkte"><NumberInput label="Trefferpunkte" min={1} max={2000} value={d.hp} onChange={(hp) => put({ hp })} /></Field><Field label="Trefferwürfel"><DiceInput label="Trefferwürfel" value={d.hitDice} onChange={(hitDice) => put({ hitDice })} /></Field></Grid>
          <Button size="klein" style={{ alignSelf: 'flex-start' }} onClick={() => put(hitDiceFor(d.hp, d.size, d.abilities.con))}>Trefferwürfel zu {d.hp} TP berechnen</Button>
          <Grid min={150}>{(['gehen', 'fliegen', 'klettern', 'schwimmen', 'graben'] as const).map((k) => { const label = `${{ gehen: 'Gehen', fliegen: 'Fliegen', klettern: 'Klettern', schwimmen: 'Schwimmen', graben: 'Graben' }[k]} (m)`; return <Field key={k} label={label}><NumberInput label={label} min={0} step={1.5} value={d.speed[k] ?? 0} onChange={(v) => { const speed = { ...d.speed }; if (v || k === 'gehen') speed[k] = v; else delete speed[k]; put({ speed }); }} /></Field>; })}</Grid>
          <div className="best-werte">{ABILITIES.map((a) => { const s = d.saves?.[a.id]; return <div key={a.id}><b>{a.name} {signed(mod(d.abilities[a.id]))}</b><NumberInput label={a.name} min={1} max={30} value={d.abilities[a.id]} onChange={(v) => put({ abilities: { ...d.abilities, [a.id]: v } })} /><Toggle checked={s !== undefined} onChange={(v) => bonus('saves', a.id, v ? mod(d.abilities[a.id]) + d.pb : undefined)}>RW {signed(s ?? mod(d.abilities[a.id]))}</Toggle></div>; })}</div>
          <div className="feld"><span>Fertigkeiten</span><div className="reihe">{Object.entries(d.skills ?? {}).map(([k, v]) => <span className="reihe" key={k} style={{ gap: 4, flexWrap: 'nowrap' }}><Chip onRemove={() => bonus('skills', k)}>{SKILLS.find((s) => s.id === k)?.name ?? k}</Chip><NumberInput plain label={`Bonus ${k}`} value={v} onChange={(n) => bonus('skills', k, n)} /></span>)}<Select className="best-dazu" label="Fertigkeit hinzufügen" value="" empty="+ hinzufügen" options={SKILLS.filter((s) => d.skills?.[s.id] === undefined).map((s) => ({ value: s.id, label: s.name }))} onChange={(k) => { const s = SKILLS.find((x) => x.id === k); if (s) bonus('skills', k, mod(d.abilities[s.ability]) + d.pb); }} /></div></div>
          <Choices label="Resistent" value={d.resistances} options={DAMAGE_TYPES} onChange={(resistances) => put({ resistances })} /><Choices label="Immun" value={d.immunities} options={DAMAGE_TYPES} onChange={(immunities) => put({ immunities })} /><Choices label="Anfällig" value={d.vulnerabilities} options={DAMAGE_TYPES} onChange={(vulnerabilities) => put({ vulnerabilities })} /><Choices label="Immun gegen Zustände" value={d.conditionImmunities as string[]} options={CONDITIONS as { id: string; name: string }[]} onChange={(conditionImmunities) => put({ conditionImmunities })} />
          <Grid min={150}><Field label="Passive Wahrnehmung"><NumberInput label="Passive Wahrnehmung" min={1} max={40} value={d.senses?.passiv ?? 10} onChange={(passiv) => put({ senses: { ...d.senses, passiv } })} /></Field>{num('dunkelsicht', 'Dunkelsicht (m)')}{num('blindsicht', 'Blindsicht (m)')}{num('wahrsicht', 'Wahrsicht (m)')}{num('erschuetterungssinn', 'Erschütterungssinn (m)')}</Grid>
          <Field label="Sprachen"><TextInput value={d.languages} onChange={(languages) => put({ languages })} /></Field>
        </>}
        {tab === 'aktionen' && <><ActionList m={m} k="traits" title="Merkmale" /><ActionList m={m} k="actions" title="Aktionen" /><ActionList m={m} k="bonusActions" title="Bonusaktionen" /><ActionList m={m} k="reactions" title="Reaktionen" /><ActionList m={m} k="legendary" title="Legendäre Aktionen" /><ActionList m={m} k="lair" title="Hortaktionen" />
          <section className="stapel" style={{ '--s': '8px' } as React.CSSProperties}><h3>Phasen</h3>{d.phases?.map((p, i) => <div className="stapel best-phase" key={i} style={{ '--s': '8px' } as React.CSSProperties}><Grid min={160}><Field label="Ab Trefferpunkten (%)"><NumberInput label="Ab Prozent" min={1} max={99} step={5} value={p.atHpPercent} onChange={(atHpPercent) => put({ phases: d.phases!.map((x, k) => (k === i ? { ...x, atHpPercent } : x)) })} /></Field><Field label="Name"><TextInput value={p.name} onChange={(name) => put({ phases: d.phases!.map((x, k) => (k === i ? { ...x, name } : x)) })} /></Field></Grid><TextArea aria-label="Was in dieser Phase geschieht" rows={3} value={p.text} onChange={(text) => put({ phases: d.phases!.map((x, k) => (k === i ? { ...x, text } : x)) })} /><ConfirmButton size="klein" icon={Trash} style={{ alignSelf: 'flex-start' }} onConfirm={() => put({ phases: d.phases!.filter((_, k) => k !== i) })}>Phase entfernen</ConfirmButton></div>)}<Button size="klein" icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={() => put({ phases: [...(d.phases ?? []), { atHpPercent: 50, name: 'Zweite Phase', text: '' }] })}>Phase</Button></section></>}
        {tab === 'wesen' && <>
          <Field label="Bild"><ImagePicker value={m.image} height={210} onChange={(image) => void updateEntity(m.id, { image })} /></Field>
          <div className="feld"><span>Beschreibung</span><MarkdownEditor value={m.body} onChange={(body) => void updateEntity(m.id, { body })} /></div>
          <div className="feld"><span>Nur für Dich</span><MarkdownEditor value={m.secret} onChange={(secret) => void updateEntity(m.id, { secret })} /></div>
          <Grid min={180}><Field label="Verhalten" hint={d.behaviour && BEHAVIOURS[d.behaviour].text}><Select label="Verhalten" value={d.behaviour} empty="nicht festgelegt" options={Object.entries(BEHAVIOURS).map(([value, b]) => ({ value: value as NonNullable<MonsterData['behaviour']>, label: b.name }))} onChange={(v) => put({ behaviour: v || undefined })} /></Field><Field label="Moral" hint="0 flieht sofort, 100 nie"><NumberInput label="Moral" min={0} max={100} step={5} value={d.morale ?? 50} onChange={(morale) => put({ morale })} /></Field><Field label="Familie"><TextInput value={d.family} onChange={(family) => put({ family: family || undefined })} /></Field></Grid>
          <Choices label="Lebensraum" value={d.habitat} options={Object.entries(HABITATS).map(([id, name]) => ({ id, name }))} onChange={(habitat) => put({ habitat })} />
          <Field label="Beutetabelle"><EntityPicker kind="table" value={d.lootTableId} allowCreate={false} placeholder="Zufallstabelle suchen" onChange={(id) => put({ lootTableId: id })} /></Field>
          <Grid min={220}><Field label="Kampfmusik"><Select label="Kampfmusik" value={d.music?.length ? (['kampf', 'boss', 'unheimlich', 'geheimnis'].includes(d.music) ? d.music : 'eigen') : ''} empty="wie eingestellt" options={[{ value: 'kampf', label: 'Kampf' }, { value: 'boss', label: 'Boss' }, { value: 'unheimlich', label: 'Unheimlich' }, { value: 'geheimnis', label: 'Geheimnis' }, ...(d.music && !['kampf', 'boss', 'unheimlich', 'geheimnis'].includes(d.music) ? [{ value: 'eigen', label: 'eigene Playlist' }] : [])]} onChange={(v) => { if (v !== 'eigen') put({ music: v || null }); }} /></Field><Field label="oder eigene Playlist"><EntityPicker kind="playlist" allowCreate={false} value={d.music && !['kampf', 'boss', 'unheimlich', 'geheimnis'].includes(d.music) ? d.music : null} onChange={(id) => put({ music: id })} /></Field></Grid>
          <div className="feld"><span>Was die Gruppe herausfinden kann</span><div className="stapel" style={{ '--s': '8px' } as React.CSSProperties}>{d.lore?.map((l, i) => <div className="reihe" key={i} style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><TextInput aria-label="Fakt" value={l.text} onChange={(text) => put({ lore: d.lore!.map((x, k) => (k === i ? { ...x, text } : x)) })} /></div><span>SG</span><NumberInput plain label="Schwierigkeitsgrad" value={l.dc} onChange={(dc) => put({ lore: d.lore!.map((x, k) => (k === i ? { ...x, dc } : x)) })} /><IconButton size="klein" icon={Trash} label="Fakt entfernen" onClick={() => put({ lore: d.lore!.filter((_, k) => k !== i) })} /></div>)}<Button size="klein" icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={() => put({ lore: [...(d.lore ?? []), { text: '', dc: 12 }] })}>Fakt</Button></div></div>
          <Field label="Schlagworte"><TagsInput value={m.tags} onChange={(tags) => void updateEntity(m.id, { tags })} /></Field>
        </>}
      </div>
    </Panel>
    <div className="best-vorschau">
      <Panel title="Herausforderungsgrad" icon={Calc}>
        <div className="best-schaetzung"><div><b>{crLabel(est.cr)}</b><span>geschätzt</span></div><div><b>{crLabel(est.defensive)}</b><span>Verteidigung</span></div><div><b>{crLabel(est.offensive)}</b><span>Angriff</span></div></div>
        <div className="reihe" style={{ margin: '10px 0' }}><Select className="best-dazu" label="Herausforderungsgrad" value={String(d.cr)} options={crOptions} onChange={(v) => { const cr = Number(v); put({ cr, xp: XP_BY_CR[cr] ?? d.xp, pb: pbForCr(cr) }); }} />{est.cr !== d.cr && <Button size="klein" onClick={() => put({ cr: est.cr, xp: XP_BY_CR[est.cr] ?? d.xp, pb: pbForCr(est.cr) })}>Auf {crLabel(est.cr)} setzen</Button>}</div>
        <details><summary>So wird geschätzt</summary><ul className="best-begruendung">{est.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></details>
      </Panel>
      <StatBlock monster={m} compact />
    </div>
  </div>;
}
