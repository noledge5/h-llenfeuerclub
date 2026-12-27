import { useMemo, useState } from 'react';
import Sparkle from '~icons/game-icons/magic-swirl';
import { emit } from '@/core/bus';
import { updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { useCampaign, useEntities } from '@/core/hooks';
import { ABILITIES, damageName, signed } from '@/core/rules';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Entity, SpellData } from '@/core/types';
import { Button, Chip, Field, Modal, NumberInput, Segmented, Select, Toggle } from '@/ui';
import { casterOf, casting, critical, german } from './logic';
import { Sigil } from './Sigil';
import { inkOf } from './Blatt';

interface Outcome { key: number; attack?: { total: number; crit?: string }; rolls: { label: string; total: number; dice: string; half?: number }[] }

/** Choose slot and caster, roll, tell the table and the sound desk. */
export default function Wirken({ spell, data: d, onClose }: { spell: Entity<'spell'>; data: SpellData; onClose: () => void }) {
  const party = useCampaign()?.data.party, heroes = useEntities('character', { scope: 'kampagne' }) ?? [];
  const sorted = useMemo(() => [...heroes].sort((a, b) => Number(!!party?.includes(b.id)) - Number(!!party?.includes(a.id))), [heroes, party]);
  const [heroId, setHero] = useState(''), hero = sorted.find((h) => h.id === heroId), base = casterOf(hero?.data);
  const [free, setFree] = useState({ level: 5, attack: 7 }), who = hero ? base : { level: free.level, attack: free.attack, mod: free.attack - (2 + Math.floor((free.level - 1) / 4)), dc: 8 + free.attack };
  const [slot, setSlot] = useState(d.level), [mode, setMode] = useState<'normal' | 'vorteil' | 'nachteil'>('normal'), [note, setNote] = useState(true), [out, setOut] = useState<Outcome | null>(null);
  const c = casting(d, slot, who), save = d.save && ABILITIES.find((a) => a.id === d.save), writes = !!hero && note && (d.level > 0 || !!d.concentration);
  const plan = [...c.damage.map((x) => `${c.count > 1 ? `${c.count} × ` : ''}${german(x.expr)} ${damageName(x.type)}`), c.heal && `${german(c.heal)} Heilung`].filter(Boolean).join(' und ');

  const go = async () => {
    const o = { by: hero?.name, characterId: hero?.id }, res: Outcome = { key: Date.now(), rolls: [] };
    emit('spell.cast', { spellId: spell.id, name: spell.name, casterId: hero?.id, effect: d.effect });
    if (d.sound) sound.sfx(d.sound);
    let crit = false;
    for (let i = 0; i < c.count; i++) {
      const n = c.count > 1 ? ` ${i + 1}` : '';
      if (d.attack) { const r = roll(`1d20${who.attack < 0 ? '-' : '+'}${Math.abs(who.attack)}`, { ...o, mode, label: `${spell.name}${n}, Angriff` }); crit = r.crit === 'treffer'; if (c.count === 1) res.attack = { total: r.total, crit: r.crit }; else res.rolls.push({ label: `Angriff${n}${crit ? ', kritisch' : ''}`, total: r.total, dice: r.dice.map((x) => x.value).join(', ') }); }
      for (const [k, x] of c.damage.entries()) { const r = roll(crit && k === 0 ? critical(x.expr) : x.expr, { ...o, label: `${spell.name}${n}, ${damageName(x.type)}` }); res.rolls.push({ label: `${damageName(x.type)}${n}`, total: r.total, dice: r.dice.map((y) => y.value).join(', '), half: d.halfOnSave ? Math.floor(r.total / 2) : undefined }); }
    }
    if (c.heal) { const r = roll(c.heal, { ...o, label: `${spell.name}, Heilung` }); res.rolls.push({ label: 'Heilung', total: r.total, dice: r.dice.map((y) => y.value).join(', ') }); }
    if (writes) await updateEntity<'character'>(hero!.id, (e) => { if (d.level) e.data.slotsUsed = { ...e.data.slotsUsed, [slot]: (e.data.slotsUsed?.[slot] ?? 0) + 1 }; if (d.concentration) e.data.concentration = spell.name; });
    setOut(res);
    if (!res.rolls.length && !res.attack) toast(`${spell.name} gewirkt.`, { tone: 'gut' });
  };
  return <Modal title={`${spell.name} wirken`} onClose={onClose} width={640} footer={<><Button onClick={onClose}>Schließen</Button><Button variant="haupt" icon={Sparkle} onClick={() => void go()}>{out ? 'Noch einmal' : 'Wirken'}</Button></>}>
    <div className="stapel zb-wirken" style={{ ...inkOf(spell), '--s': '16px' } as any}>
      {d.level > 0 && d.level < 9 && <div className="feld"><span>Zauberplatz</span><Segmented label="Zauberplatz" value={String(slot)} onChange={(v) => { setSlot(Number(v)); setOut(null); }} options={Array.from({ length: 10 - d.level }, (_, i) => ({ value: String(d.level + i), label: `${d.level + i}.` }))} /></div>}
      <div className="zb-reihe">
        <Field label="Wer wirkt?"><Select label="Wer wirkt?" value={heroId} empty="Jemand anderes" options={sorted.map((h) => ({ value: h.id, label: h.name }))} onChange={(v) => { setHero(v); setOut(null); }} /></Field>
        {!hero && <><Field label="Stufe"><NumberInput label="Stufe" min={1} max={20} value={free.level} onChange={(level) => setFree({ ...free, level })} /></Field><Field label="Zauberangriff"><NumberInput label="Zauberangriff" min={-2} max={20} value={free.attack} onChange={(attack) => setFree({ ...free, attack })} /></Field></>}
      </div>
      {d.attack && <Segmented label="Angriffswurf" value={mode} onChange={setMode} options={[{ value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }, { value: 'nachteil', label: 'Nachteil' }]} />}
      <div className="zb-plan"><Sigil school={d.school} size={92} className={out ? 'an' : ''} key={out?.key} />
        <div>{plan ? <b>{plan}</b> : <b>Wirkt ohne Würfelwurf</b>}
          <div className="reihe">{d.attack && <Chip>Angriff {signed(who.attack)}</Chip>}{save && <Chip>{save.name}, SG {who.dc}</Chip>}{d.concentration && <Chip>Konzentration</Chip>}{c.targets > 0 && <Chip>{c.targets} {c.targets === 1 ? 'Ziel' : 'Ziele'} mehr</Chip>}</div></div></div>
      {out && <div className="zb-ergebnis" role="status">{out.attack && <div><span>Angriff</span><b>{out.attack.total}</b><small>{out.attack.crit === 'treffer' ? 'Kritischer Treffer, Schaden verdoppelt' : out.attack.crit === 'patzer' ? 'Patzer, geht daneben' : 'gegen die Rüstungsklasse'}</small></div>}
        {out.rolls.map((r, i) => <div key={i}><span>{r.label}</span><b>{r.total}</b><small>{r.half !== undefined ? `bei Erfolg ${r.half}` : r.dice}</small></div>)}</div>}
      {hero && (d.level > 0 || d.concentration) && <Toggle checked={note} onChange={setNote}>{d.level ? 'Zauberplatz' : ''}{d.level && d.concentration ? ' und ' : ''}{d.concentration ? 'Konzentration' : ''} auf dem Bogen eintragen</Toggle>}
    </div>
  </Modal>;
}
