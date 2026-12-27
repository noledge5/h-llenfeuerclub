import type { CSSProperties } from 'react';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { ABILITIES } from '@/core/rules';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import { ConfirmButton, Field, NumberInput, Select, TextArea, TextInput, Toggle } from '@/ui';
import { OwnIcon } from './Frontispiece';
import { OWN_ICONS } from './icons';
import type { Condition, ConditionEnd } from './types';

const ENDS: { value: ConditionEnd; label: string }[] = [
  { value: 'runden', label: 'Nach Runden' }, { value: 'rettungswurf', label: 'Durch einen Rettungswurf' }, { value: 'kurz', label: 'Bis zur kurzen Rast' }, { value: 'lang', label: 'Bis zur langen Rast' }, { value: 'dauerhaft', label: 'Bis er geheilt wird' },
];
const COLORS = ['#f0585c', '#ff8a3c', '#e5bd68', '#74d39a', '#63cdaa', '#8fd8ff', '#8fb6ff', '#b9a1ff', '#ff8ad4', '#b8b3a8'];

/** Homebrew condition, changed in place. */
export function ConditionEditor({ condition: e }: { condition: Condition }) {
  const d = e.data, dur = d.duration ?? { end: 'runden', rounds: 1 };
  const set = (data: Partial<Condition['data']>) => void updateEntity<'condition'>(e.id, { data });
  const time = (p: Partial<typeof dur>) => set({ duration: { ...dur, ...p } });
  return <article className="rw-artikel rw-eigen">
    <header><span className="rw-zeichen" style={{ '--z': d.color ?? '#b9a1ff' } as CSSProperties}><OwnIcon id={d.icon} /></span><div><p className="rw-rubrik">Eigener Zustand</p><h1>{e.name}</h1></div></header>
    <div className="rw-formular"><Field label="Name"><TextInput value={e.name} onChange={(v) => void updateEntity(e.id, { name: v || 'Eigener Zustand' })} /></Field>
      <Field label="Endet"><Select label="Endet" value={dur.end} onChange={(end) => time({ end })} options={ENDS} /></Field>
      {dur.end === 'runden' && <div className="feld"><span>Runden</span><NumberInput label="Runden" value={dur.rounds ?? 1} min={1} max={100} onChange={(rounds) => time({ rounds })} /></div>}
      {dur.end === 'rettungswurf' && <><Field label="Rettungswurf"><Select label="Rettungswurf" value={dur.save ?? 'con'} onChange={(save) => time({ save })} options={ABILITIES.map((a) => ({ value: a.id, label: a.name }))} /></Field><div className="feld"><span>SG</span><NumberInput label="SG" value={dur.dc ?? 13} min={5} max={30} onChange={(dc) => time({ dc })} /></div></>}
    </div>
    <Field label="In einem Satz" hint="Erscheint auf dem Kärtchen."><TextInput value={e.summary} onChange={(v) => void updateEntity(e.id, { summary: v })} placeholder="Verliert zu Beginn des Zuges 1W4 Trefferpunkte." /></Field>
    <Field label="Wirkung"><TextArea rows={5} value={d.text} onChange={(v) => { set({ text: v }); void updateEntity(e.id, { body: v }); }} placeholder="Was kann die Kreatur nicht mehr? Was fällt anderen leichter?" /></Field>
    <div className="feld"><span>Zeichen</span><div className="rw-wahl" role="group" aria-label="Zeichen">{Object.entries(OWN_ICONS).map(([k, o]) => <button type="button" key={k} title={o.label} aria-label={o.label} aria-pressed={d.icon === k} onClick={() => set({ icon: k })}><o.icon aria-hidden /></button>)}</div></div>
    <div className="feld"><span>Farbe</span><div className="rw-wahl" role="group" aria-label="Farbe">{COLORS.map((c, i) => <button type="button" key={c} aria-label={`Farbe ${i + 1}`} aria-pressed={d.color === c} style={{ background: c }} onClick={() => set({ color: c })} />)}</div></div>
    <div className="reihe"><Toggle checked={e.visibility === 'players'} onChange={(v) => void updateEntity(e.id, { visibility: v ? 'players' : 'dm' })}>Spielende dürfen ihn sehen</Toggle><span className="rechts" />
      <ConfirmButton size="klein" onConfirm={async () => { await deleteEntity(e.id); navigate('m/regelwerk/hausregeln'); toast(`„${e.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div>
  </article>;
}
