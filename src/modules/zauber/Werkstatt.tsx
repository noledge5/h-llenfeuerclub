import Play from '~icons/lucide/volume-2';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/x';
import { isDice } from '@/core/dice';
import { updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { ABILITIES, DAMAGE_TYPES } from '@/core/rules';
import { sound } from '@/core/sound';
import type { Ability, Area, DamageType, Entity, SpellData } from '@/core/types';
import { Button, Field, IconButton, ImagePicker, MarkdownEditor, NumberInput, Panel, Select, TextInput, Toggle } from '@/ui';
import { CLASSES, EFFECTS, german, metres, SCHOOLS, SHAPES, SOUNDS } from './logic';
import { Sigil } from './Sigil';

const opt = (l: [string, string][]) => l.map(([value, label]) => ({ value, label }));
const internal = (s: string) => s.trim().replace(/[wW](?=\d)/g, 'd').replace(/−/g, '-').replace(/\s+/g, '');
/** Accepts 2W6+3. Wrong formulas keep the old value and say so. */
export function DiceInput({ value, onChange, label }: { value?: string; onChange: (v: string) => void; label: string }) {
  return <TextInput aria-label={label} placeholder="z. B. 2W6" value={value ? german(value) : ''} onChange={(v) => { const x = internal(v); if (!x || isDice(x)) onChange(x); }} />;
}
export function DamageRows({ value, onChange }: { value?: { dice: string; type: DamageType }[]; onChange: (v: { dice: string; type: DamageType }[]) => void }) {
  const list = value ?? [];
  return <div className="stapel" style={{ '--s': '8px' } as any}>{list.map((x, i) => <div className="zb-schaden" key={i}><DiceInput label={`Schaden ${i + 1}`} value={x.dice} onChange={(dice) => onChange(dice ? list.map((y, k) => (k === i ? { ...y, dice } : y)) : list)} /><Select label={`Schadensart ${i + 1}`} value={x.type} options={DAMAGE_TYPES.map((t) => ({ value: t.id, label: t.name }))} onChange={(type) => onChange(list.map((y, k) => (k === i ? { ...y, type } : y)))} /><IconButton icon={Trash} label="Schaden entfernen" onClick={() => onChange(list.filter((_, k) => k !== i))} /></div>)}
    <div><Button size="klein" icon={Plus} onClick={() => onChange([...list, { dice: '1d6', type: 'feuer' }])}>Schaden</Button></div></div>;
}
export function EffectFields({ effect, sfx, onEffect, onSound }: { effect?: string; sfx?: string; onEffect: (v: string) => void; onSound: (v: string) => void }) {
  const own = useEntities('effect') ?? [], known = new Set(EFFECTS.map((e) => e[0]));
  return <><Field label="Effekt auf dem Spieltisch"><Select label="Effekt" value={effect} empty="Kein Effekt" options={[...opt(EFFECTS), ...own.filter((e) => !known.has(e.id) && !EFFECTS.some((x) => x[1] === e.name)).map((e) => ({ value: e.id, label: e.name }))]} onChange={onEffect} /></Field>
    <div className="feld"><span>Klang</span><div className="reihe" style={{ flexWrap: 'nowrap' }}><Select label="Klang" value={sfx} empty="Stumm" options={opt(SOUNDS)} onChange={(v) => { onSound(v); if (v) sound.sfx(v); }} /><IconButton icon={Play} label="Klang anhören" disabled={!sfx} onClick={() => sfx && sound.sfx(sfx)} /></div></div></>;
}

const TIMES = ['Aktion', 'Bonusaktion', 'Reaktion', '1 Minute', '10 Minuten', '1 Stunde'], LENGTHS = ['Unmittelbar', '1 Runde', '1 Minute', '10 Minuten', '1 Stunde', '8 Stunden', '24 Stunden', 'Bis aufgehoben'];
/** The builder. Everything saves itself, the page beside it shows the result. */
export default function Werkstatt({ spell }: { spell: Entity<'spell'> }) {
  const d = spell.data, put = (data: Partial<SpellData>) => void updateEntity<'spell'>(spell.id, { data }), up = d.up ?? {};
  const bare = d.duration.replace(/^Konzentration, bis zu /, ''), length = (v: string, k = !!d.concentration) => put({ concentration: k, duration: k ? `Konzentration, bis zu ${v}` : v });
  const kind = d.rangeM === 0 ? 'selbst' : d.rangeM === 1.5 ? 'beruehrung' : 'weite';
  return <div className="stapel zb-werkstatt">
    <Panel title="Wesen des Zaubers"><div className="stapel">
      <Field label="Name"><TextInput value={spell.name} onChange={(name) => name.trim() && void updateEntity(spell.id, { name })} /></Field>
      <div className="feld"><span>Schule</span><div className="zb-schulwahl" role="radiogroup" aria-label="Schule">{SCHOOLS.map((s) => <button type="button" key={s.id} role="radio" aria-checked={d.school === s.id} title={s.name} aria-label={s.name} style={{ '--schein': s.light } as any} onClick={() => put({ school: s.id })}><Sigil school={s.id} size={44} /></button>)}</div></div>
      <div className="zb-felder"><Field label="Grad (0 = Zaubertrick)"><NumberInput label="Grad" min={0} max={9} value={d.level} onChange={(level) => put({ level })} /></Field>
        <Field label="Zeitaufwand"><Select label="Zeitaufwand" value={d.castingTime} options={[...new Set([...TIMES, d.castingTime])].map((v) => ({ value: v, label: v }))} onChange={(castingTime) => put({ castingTime })} /></Field>
        <Field label="Dauer"><Select label="Dauer" value={bare} options={[...new Set([...LENGTHS, bare])].map((v) => ({ value: v, label: v }))} onChange={(v) => length(v)} /></Field>
        <Field label="Reichweite"><Select label="Reichweite" value={kind} options={[{ value: 'selbst', label: 'Selbst' }, { value: 'beruehrung', label: 'Berührung' }, { value: 'weite', label: 'Entfernung' }]} onChange={(v) => put(v === 'selbst' ? { range: 'Selbst', rangeM: 0 } : v === 'beruehrung' ? { range: 'Berührung', rangeM: 1.5 } : { range: '18 m', rangeM: 18 })} /></Field>
        {kind === 'weite' && <Field label="Meter" hint={`${Math.round((d.rangeM ?? 18) / 1.5)} Felder`}><NumberInput label="Reichweite in Metern" min={3} max={1500} step={3} value={d.rangeM ?? 18} onChange={(rangeM) => put({ rangeM, range: metres(rangeM) })} /></Field>}</div>
      <div className="reihe" style={{ gap: 18 }}><Toggle checked={d.concentration} onChange={(k) => length(bare === 'Unmittelbar' && k ? '1 Minute' : bare, k)}>Konzentration</Toggle><Toggle checked={d.ritual} onChange={(ritual) => put({ ritual })}>Ritual</Toggle><Toggle checked={d.components.v} onChange={(v) => put({ components: { ...d.components, v } })}>Verbal</Toggle><Toggle checked={d.components.s} onChange={(s) => put({ components: { ...d.components, s } })}>Gesten</Toggle></div>
      <Field label="Material"><TextInput placeholder="leer = kein Material" value={d.components.m || ''} onChange={(m) => put({ components: { ...d.components, m: m || false } })} /></Field>
      <div className="feld"><span>Klassen</span><div className="reihe">{CLASSES.map(([id, name]) => <Button size="klein" key={id} pressed={d.classes.includes(id)} onClick={() => put({ classes: d.classes.includes(id) ? d.classes.filter((x) => x !== id) : [...d.classes, id].sort() })}>{name}</Button>)}</div></div>
    </div></Panel>
    <Panel title="Kraft"><div className="stapel">
      <div className="feld"><span>Schaden</span><DamageRows value={d.damage} onChange={(damage) => put({ damage: damage.length ? damage : undefined })} /></div>
      <div className="zb-felder"><Field label="Heilung"><DiceInput label="Heilung" value={d.heal} onChange={(v) => put({ heal: v || undefined })} /></Field>
        <Field label="Zauberangriff"><Select label="Zauberangriff" value={d.attack ?? ''} empty="Keiner" options={[{ value: 'nah', label: 'Nahkampf' }, { value: 'fern', label: 'Fernkampf' }]} onChange={(v) => put({ attack: (v || undefined) as any })} /></Field>
        <Field label="Rettungswurf"><Select label="Rettungswurf" value={d.save ?? ''} empty="Keiner" options={ABILITIES.map((a) => ({ value: a.id, label: a.name }))} onChange={(v) => put({ save: (v || undefined) as Ability | undefined })} /></Field>
        <Field label="Wirkungsbereich"><Select label="Wirkungsbereich" value={d.area?.shape ?? ''} empty="Einzelnes Ziel" options={SHAPES.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => put({ area: v ? { shape: v as Area['shape'], size: d.area?.size ?? 6, ...(v === 'linie' ? { width: 1.5 } : {}) } : undefined })} /></Field>
        {d.area && <Field label={d.area.shape === 'kreis' || d.area.shape === 'aura' ? 'Radius (m)' : 'Größe (m)'}><NumberInput label="Größe in Metern" min={1.5} max={150} step={1.5} value={d.area.size} onChange={(size) => put({ area: { ...d.area!, size } })} /></Field>}</div>
      <div className="reihe" style={{ gap: 18 }}>{d.save && <Toggle checked={d.halfOnSave} onChange={(halfOnSave) => put({ halfOnSave })}>Erfolg halbiert den Schaden</Toggle>}<Toggle checked={d.addMod} onChange={(addMod) => put({ addMod })}>Zaubermodifikator addieren</Toggle></div>
      {d.level > 0 ? <div className="zb-felder">{!!d.damage?.length && <Field label="Mehr Schaden je Grad"><DiceInput label="Mehr Schaden je Grad" value={up.damage} onChange={(v) => put({ up: { ...up, damage: v || undefined } })} /></Field>}{d.heal && <Field label="Mehr Heilung je Grad"><DiceInput label="Mehr Heilung je Grad" value={up.heal} onChange={(v) => put({ up: { ...up, heal: v || undefined } })} /></Field>}<Field label="Mehr Ziele je Grad"><NumberInput label="Mehr Ziele je Grad" min={0} max={5} value={up.targets ?? 0} onChange={(t) => put({ up: { ...up, targets: t || undefined } })} /></Field></div>
        : <Toggle checked={d.cantrip === 'schaden'} onChange={(k) => put({ cantrip: k ? 'schaden' : undefined })}>Schaden wächst auf Stufe 5, 11 und 17</Toggle>}
    </div></Panel>
    <Panel title="Text und Wirkung am Tisch"><div className="stapel">
      <MarkdownEditor label="Beschreibung" value={spell.body} onChange={(body) => void updateEntity(spell.id, { body, summary: body.replace(/[*#[\]]/g, '').slice(0, 140) })} placeholder="Was geschieht, wenn der Zauber wirkt?" />
      <Field label={d.level ? 'Auf höheren Graden' : 'Mit der Stufe'}><TextInput value={d.higher} onChange={(higher) => put({ higher: higher || undefined })} /></Field>
      <div className="zb-felder"><EffectFields effect={d.effect} sfx={d.sound} onEffect={(effect) => put({ effect: effect || undefined })} onSound={(s) => put({ sound: s || undefined })} /></div>
      <ImagePicker value={spell.image} height={120} onChange={(image) => void updateEntity(spell.id, { image })} />
    </div></Panel>
  </div>;
}
