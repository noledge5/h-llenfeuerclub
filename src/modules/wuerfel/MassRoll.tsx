import { useState } from 'react';
import { db } from '@/core/db';
import { isDice } from '@/core/dice';
import { signed } from '@/core/rules';
import { Button, EntityPicker, Field, NumberInput, Panel, Segmented, TextInput, Toggle } from '@/ui';
import Swords from '~icons/game-icons/swords-emblem';
import { DieShape } from './DieShape';
import { firstAttack, hitChance, massAttack, type MassResult, massSave, type SaveResult } from './logic';
import { announce } from './state';
import { german, MODES } from './Tray';
import type { RollMode } from './types';

const clean = (f: string) => f.replace(/w/gi, 'd').replace(/−/g, '-').trim();
/** Twelve goblins, one tap: who hits, how much does it hurt. */
export function MassRoll() {
  const [kind, setKind] = useState<'angriff' | 'rettung'>('angriff'), [monster, setMonster] = useState<string | null>(null), [name, setName] = useState('Goblins');
  const [count, setCount] = useState(12), [bonus, setBonus] = useState(4), [ac, setAc] = useState(15), [damage, setDamage] = useState('1d6+2'), [mode, setMode] = useState<RollMode>('normal'), [secret, setSecret] = useState(false), [half, setHalf] = useState(true);
  const [attack, setAttack] = useState<{ r: MassResult; ac: number } | null>(null), [save, setSave] = useState<{ r: SaveResult; dc: number } | null>(null);
  const bad = !!damage.trim() && !isDice(damage), chance = hitChance(bonus, ac, mode);
  const pick = async (id: string | null) => { setMonster(id); const m = id ? await db.entities.get(id) : null; if (!m) return; setName(m.name); const a = firstAttack(m.data); if (a) { setBonus(a.bonus); setDamage(a.damage); } };
  const go = () => {
    const dmg = clean(damage), who = `${count} × ${name || 'Gegner'}`;
    if (kind === 'angriff') { const r = massAttack({ count, bonus, ac, damage: dmg, mode }); setAttack({ r, ac }); setSave(null); announce({ expr: `${count}d20${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}`, total: r.damage, label: `${who}: ${r.hits} ${r.hits === 1 ? 'Treffer' : 'Treffer'}, Schaden`, by: name, secret: secret || undefined, dice: r.rows.flatMap((x) => [{ sides: 20, value: x.die }, ...(x.other !== undefined ? [{ sides: 20, value: x.other, dropped: true }] : []), ...x.dice]) }); }
    else { const r = massSave({ count, bonus, dc: ac, damage: dmg, half, mode }); setSave({ r, dc: ac }); setAttack(null); announce({ expr: `${count}d20${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}`, total: r.saved, label: `${who}: Rettungswürfe geschafft`, by: name, secret: secret || undefined, dice: [...r.rows.map((x) => ({ sides: 20, value: x.die })), ...r.dice] }); }
  };
  return <Panel title="Viele auf einmal" icon={Swords} actions={<Segmented label="Art" value={kind} onChange={setKind} options={[{ value: 'angriff', label: 'Angriffe' }, { value: 'rettung', label: 'Rettungswürfe' }]} />}><div className="stapel">
    <div className="wu-form">
      <Field label="Wie viele" className="eng"><NumberInput label="Wie viele" value={count} min={1} max={200} onChange={setCount} /></Field>
      <Field label="Wer"><TextInput value={name} onChange={setName} wait={0} /></Field>
      <div className="feld"><span>Werte aus dem Bestiarium</span><EntityPicker kind="monster" value={monster} onChange={pick} allowCreate={false} placeholder="Monster suchen" /></div>
    </div>
    <div className="wu-form">
      <Field label={kind === 'angriff' ? 'Angriffsbonus' : 'Bonus'} className="eng"><NumberInput label="Bonus" value={bonus} min={-10} max={30} onChange={setBonus} /></Field>
      <Field label={kind === 'angriff' ? 'Rüstungsklasse' : 'Schwierigkeit'} className="eng"><NumberInput label={kind === 'angriff' ? 'Rüstungsklasse' : 'Schwierigkeit'} value={ac} min={1} max={40} onChange={setAc} /></Field>
      <Field label={kind === 'angriff' ? 'Schaden je Treffer' : 'Schaden für alle'}><TextInput value={german(damage)} onChange={(v) => setDamage(clean(v))} wait={0} /></Field>
      <div className="feld eng"><span>Wurfart</span><Segmented label="Wurfart" value={mode} onChange={setMode} options={MODES} /></div>
    </div>
    <div className="reihe"><Button variant="haupt" size="gross" disabled={bad} onClick={go}>{count} × würfeln</Button><Toggle checked={secret} onChange={setSecret}>Geheim</Toggle>{kind === 'rettung' && <Toggle checked={half} onChange={setHalf}>Halber Schaden bei Erfolg</Toggle>}<span className="leise">{bad ? 'Den Schaden verstehe ich nicht. Beispiel: 1W6+2' : kind === 'angriff' ? `Trefferchance ${Math.round(chance * 100)} %, etwa ${(chance * count).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Treffer` : ''}</span></div>
    {attack && <><div className="wu-urteil" role="status"><span><b>{attack.r.hits}</b>von {attack.r.rows.length} treffen RK {attack.ac}</span><span><b>{attack.r.damage}</b>Schaden insgesamt</span>{attack.r.crits > 0 && <span><b>{attack.r.crits}</b>kritisch</span>}</div>
      <div className="wu-massen">{attack.r.rows.slice(0, 60).map((x, i) => <span key={i} className={`wu-treffer${x.hit ? '' : ' daneben'}`} title={`${x.die} ${signed(bonus)} = ${x.total}`}><DieShape sides={20} value={x.die} size={46} tone={x.crit ? 'hoch' : x.die === 1 ? 'tief' : undefined} />{x.hit ? (x.damage ? `${x.damage}` : 'trifft') : 'vorbei'}</span>)}</div></>}
    {save && <><div className="wu-urteil" role="status"><span><b>{save.r.saved}</b>von {save.r.rows.length} retten sich gegen {save.dc}</span>{save.r.full > 0 && <span><b>{save.r.full}</b>Schaden, bei Erfolg {half ? Math.floor(save.r.full / 2) : 0}</span>}</div>
      <div className="wu-massen">{save.r.rows.slice(0, 60).map((x, i) => <span key={i} className={`wu-treffer${x.saved ? ' daneben' : ''}`} title={`${x.die} ${signed(bonus)} = ${x.total}`}><DieShape sides={20} value={x.die} size={46} />{x.saved ? 'rettet' : x.damage || 'verfehlt'}</span>)}</div></>}
  </div></Panel>;
}
