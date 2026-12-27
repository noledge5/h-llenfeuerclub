import { useState } from 'react';
import { useCampaign, useEntities } from '@/core/hooks';
import { ABILITIES, abilityName, signed, SKILLS } from '@/core/rules';
import { moduleHref } from '@/core/router';
import type { Entity } from '@/core/types';
import { Button, EmptyState, Field, LinkButton, NumberInput, Panel, Segmented, Toggle } from '@/ui';
import Party from '~icons/game-icons/three-friends';
import { DiceLine } from './Plate';
import { characterBonus, type GroupCheck, groupSuccess } from './logic';
import { quickRoll } from './state';
import { MODES, OPENNESS, OPENNESS_TEXT } from './Tray';
import type { Openness, RollMode } from './types';
import type { RollResult } from '@/core/dice';

const parse = (v: string): GroupCheck => { const [k, a] = v.split(':'); return k === 'skill' ? { kind: 'skill', id: a, ability: SKILLS.find((s) => s.id === a)!.ability } : k === 'initiative' ? { kind: 'initiative' } : { kind: k as 'save' | 'ability', ability: a as any }; };
const title = (c: GroupCheck) => (c.kind === 'skill' ? SKILLS.find((s) => s.id === c.id)!.name : c.kind === 'save' ? `${abilityName(c.ability)}-Rettungswurf` : c.kind === 'initiative' ? 'Initiative' : `${abilityName(c.ability)}-Probe`);

/** One check for the whole party, bonuses from the character sheets. */
export function GroupRoll() {
  const campaign = useCampaign(), all = useEntities('character', { scope: 'kampagne' });
  const party = (campaign?.data.party ?? []).map((id) => all?.find((c) => c.id === id)).filter(Boolean) as Entity<'character'>[], team = party.length ? party : all ?? [];
  const [what, setWhat] = useState('skill:wahrnehmung'), [dc, setDc] = useState(13), [open, setOpen] = useState<Openness>('offen'), [modes, setModes] = useState<Record<string, RollMode>>({}), [off, setOff] = useState<string[]>([]);
  const [result, setResult] = useState<{ title: string; dc: number; rows: Record<string, RollResult>; useDc: boolean } | null>(null);
  const check = parse(what), useDc = check.kind !== 'initiative', going = team.filter((c) => !off.includes(c.id));
  if (all && !team.length) return <EmptyState icon={Party} title="Noch keine Gruppe" action={<LinkButton variant="haupt" href={moduleHref('charaktere')}>Charaktere anlegen</LinkButton>}>Sobald es Charakterbögen gibt, würfelst du hier für alle zugleich, mit ihren eigenen Boni.</EmptyState>;
  const go = () => { const rows: Record<string, RollResult> = {}; for (const c of going) { const b = characterBonus(c.data, check); rows[c.id] = quickRoll(`1d20${b ? (b > 0 ? `+${b}` : b) : ''}`, { label: title(check), characterId: c.id, by: c.name, mode: modes[c.id], openness: open }); } setResult({ title: title(check), dc, rows, useDc }); };
  const list = result ? Object.values(result.rows) : [], passed = result ? list.filter((r) => r.total >= result.dc).length : 0;
  return <Panel title="Alle würfeln zugleich" icon={Party}><div className="stapel">
    <div className="wu-form">
      <Field label="Probe"><select className="eingabe" value={what} onChange={(e) => { setWhat(e.target.value); setResult(null); }}><optgroup label="Fertigkeiten">{SKILLS.map((s) => <option key={s.id} value={`skill:${s.id}`}>{s.name}</option>)}</optgroup><optgroup label="Rettungswürfe">{ABILITIES.map((a) => <option key={a.id} value={`save:${a.id}`}>{a.name}, Rettung</option>)}</optgroup><optgroup label="Attribute">{ABILITIES.map((a) => <option key={a.id} value={`ability:${a.id}`}>{a.name}</option>)}</optgroup><option value="initiative">Initiative</option></select></Field>
      {useDc && <div className="feld eng"><span>Schwierigkeit</span><NumberInput label="Schwierigkeit" value={dc} min={1} max={40} onChange={setDc} /></div>}
      <div className="feld eng"><span>Sichtbar</span><Segmented label="Wer sieht den Wurf" value={open} onChange={setOpen} options={OPENNESS} /></div>
      <Button variant="haupt" disabled={!going.length} onClick={go}>Für {going.length} würfeln</Button>
    </div>
    <p className="leise">{OPENNESS_TEXT[open]}</p>
    {result && <div className="wu-urteil" role="status"><span><b>{result.useDc ? `${passed} von ${list.length}` : Math.max(...list.map((r) => r.total))}</b>{result.useDc ? `schaffen ${result.title} gegen ${result.dc}` : 'höchste Initiative'}</span>{result.useDc && <span className={groupSuccess(passed, list.length) ? 'wu-gut' : 'wu-schlecht'}>{groupSuccess(passed, list.length) ? 'Gruppenprobe gelungen' : 'Gruppenprobe misslungen'} (mindestens die Hälfte)</span>}</div>}
    <div className="rollt"><table className="liste"><thead><tr><th>Charakter</th><th>Bonus</th><th>Wurfart</th><th>Ergebnis</th></tr></thead><tbody>{team.map((c) => { const r = result?.rows[c.id]; return <tr key={c.id}>
      <td><Toggle checked={!off.includes(c.id)} onChange={(v) => setOff(v ? off.filter((x) => x !== c.id) : [...off, c.id])}>{c.name}</Toggle></td><td className="fett">{signed(characterBonus(c.data, check))}</td>
      <td><Segmented label={`Wurfart ${c.name}`} value={modes[c.id] ?? 'normal'} onChange={(m) => setModes({ ...modes, [c.id]: m })} options={MODES} /></td>
      <td>{r && <div className="reihe" style={{ flexWrap: 'nowrap' }}><DiceLine dice={r.dice} size={34} /><b style={{ fontSize: 24 }}>{r.total}</b>{result!.useDc && <span className={r.total >= result!.dc ? 'wu-gut' : 'wu-schlecht'}>{r.total >= result!.dc ? 'geschafft' : 'verfehlt'}</span>}</div>}</td></tr>; })}</tbody></table></div>
  </div></Panel>;
}
