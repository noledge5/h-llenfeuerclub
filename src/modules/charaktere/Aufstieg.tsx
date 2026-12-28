import { useMemo, useState } from 'react';
import { emit } from '@/core/bus';
import { roll } from '@/core/dice';
import { ABILITIES, abilityName, SKILLS, signed } from '@/core/rules';
import { toast } from '@/core/store';
import type { Ability, CharacterData } from '@/core/types';
import { Button, Modal, Segmented, TextInput } from '@/ui';
import { classRule } from './daten/klassen';
import { useOwnRules } from './eigen';
import { applyLevelUp, averageDie, classesFor, kindOf, type Derived, edition, featsFor, levelForXp, levelUpInfo, totalLevel } from './regeln';
import { classIcon } from './symbole';
import { change, type Hero } from './teile';
import { SpellPicker } from './Zauber';
import { summaryOf } from './bauen';
import { updateEntity } from '@/core/db';

const mayTake = (d: CharacterData, id: string) => { const r = classRule(id)!; return kindOf(r) === 'kaempfer' ? r.primary.some((a) => d.abilities[a] >= 13) : r.primary.every((a) => d.abilities[a] >= 13); };

export function Aufstieg({ hero, x, onClose }: { hero: Hero; x: Derived; onClose: () => void }) {
  const d = hero.data, ed = edition(d), mine = d.classes.map((c) => classRule(c.id)?.id).filter(Boolean) as string[];
  const [classId, setClass] = useState(mine[0] ?? 'kaempfer'), [multi, setMulti] = useState(!mine.length), [rolled, setRolled] = useState<number | null>(null);
  const [mode, setMode] = useState<'attribut' | 'talent'>('attribut'), [asi, setAsi] = useState<Partial<Record<Ability, number>>>({}), [feat, setFeat] = useState(''), [sub, setSub] = useState(''), [ownSub, setOwnSub] = useState(''), [style, setStyle] = useState(''), [exp, setExp] = useState<string[]>([]), [spells, setSpells] = useState<CharacterData['spells']>([]);
  const own = useOwnRules(), info = useMemo(() => levelUpInfo(d, classId), [d, classId, own]);
  if (!info) return null;
  const pick = (id: string) => { setClass(id); setRolled(null); setSpells([]); setExp([]); setSub(''); setStyle(''); };
  const hp = rolled ?? averageDie(info.hitDie), points = Object.values(asi).reduce((s, n) => s + (n ?? 0), 0), need = info.epic ? 0 : 2;
  const feats = featsFor(ed, info.epic ? 'episch' : undefined, hero.campaignId).filter((f) => f.group !== 'kampfstil' && f.group !== (info.epic ? '' : 'episch') && !d.feats.some((y) => y.name === f.name));
  const styles = featsFor(ed, 'kampfstil', hero.campaignId).filter((f) => !d.feats.some((y) => y.name === f.name));
  const open = [info.needsSubclass && !sub && !ownSub.trim() && 'Unterklasse wählen', info.asi && (mode === 'attribut' && !info.epic ? points < need && 'Attribute verbessern' : !feat && 'Talent wählen'), info.style && !style && 'Kampfstil wählen', info.expertise > 0 && exp.length < Math.min(info.expertise, SKILLS.filter((s) => d.skills[s.id] === 1).length) && 'Expertise wählen'].filter(Boolean) as string[];
  const done = async () => {
    const f = [...feats, ...styles].filter((y) => (mode === 'talent' || info.epic) && y.id === feat || y.id === style), con = info.asi && mode === 'attribut' && !info.epic ? asi : {};
    let after: CharacterData | undefined;
    await change(hero.id, (c) => {
      let n = applyLevelUp(c, { classId, hpRoll: hp, asi: con, subclass: ownSub.trim() || sub || undefined, subclassId: ownSub.trim() ? undefined : info.subclasses.find((y) => y.name === sub)?.id, skills: Object.fromEntries(exp.map((s) => [s, 2])), spells });
      n = { ...n, feats: [...n.feats, ...f.map((y) => ({ name: y.name, text: y.text, ...(y.own ? { id: y.id, bonus: y.bonus } : {}) }))] };
      after = n; return n;
    });
    if (!after) return;
    await updateEntity(hero.id, { summary: summaryOf(after) });
    const level = totalLevel(after);
    emit('character.levelup', { characterId: hero.id, name: hero.name, level }); toast(`${hero.name} ist jetzt Stufe ${level}!`, { tone: 'gut' }); onClose();
  };
  const slots = info.slots.slots.map((n, i) => n - info.slotsBefore.slots[i]).map((n, i) => n > 0 && `${n} mehr auf Grad ${i + 1}`).filter(Boolean), pact = info.slots.pact && JSON.stringify(info.slots.pact) !== JSON.stringify(info.slotsBefore.pact) ? `Paktmagie: ${info.slots.pact.count} Plätze auf Grad ${info.slots.pact.level}` : '';
  return <Modal title={`${hero.name} steigt auf Stufe ${x.level + 1} auf`} width={820} onClose={onClose} footer={<><span className="leise" style={{ flex: 1 }}>{open.length ? `Noch offen: ${open.join(', ')}` : 'Alles gewählt.'}</span><Button variant="haupt" disabled={open.length > 0} onClick={() => void done()}>Stufe {x.level + 1} erreichen</Button></>}>
    <div className="stapel cb-aufstieg" style={{ '--s': '20px' } as any}>
      {levelForXp(d.xp) <= x.level && <p className="leise">Die Erfahrungspunkte reichen noch nicht. Ihr könnt trotzdem aufsteigen, zum Beispiel nach einem Kapitel.</p>}
      <section><h3>Klasse</h3><div className="reihe">{mine.map((id) => { const I = classIcon(id); return <Button key={id} icon={I} pressed={classId === id} onClick={() => { pick(id); setMulti(false); }}>{classRule(id)!.name}</Button>; })}<Button variant="geist" pressed={multi} onClick={() => setMulti(!multi)}>Zweite Klasse beginnen</Button></div>
        {multi && <div className="reihe cb-mehr">{classesFor(hero.campaignId).filter((c) => !mine.includes(c.id)).map((c) => { const ok = !mine.length || (mayTake(d, c.id) && mine.every((m) => mayTake(d, m))); return <Button key={c.id} size="klein" icon={classIcon(c.id)} pressed={classId === c.id} disabled={!ok} title={ok ? c.motto : `Braucht 13 in ${c.primary.map(abilityName).join(kindOf(c) === 'kaempfer' ? ' oder ' : ' und ')} und im Hauptattribut deiner Klassen`} onClick={() => pick(c.id)}>{c.name}</Button>; })}</div>}</section>
      <section><h3>Trefferpunkte</h3><div className="reihe"><Button pressed={rolled === null} onClick={() => setRolled(null)}>Fester Wert {averageDie(info.hitDie)}</Button><Button pressed={rolled !== null} disabled={rolled !== null} onClick={() => setRolled(roll(`1d${info.hitDie}`, { label: 'Neue Trefferpunkte', characterId: hero.id, by: hero.name }).total)}>{rolled === null ? `W${info.hitDie} würfeln` : `Gewürfelt: ${rolled}`}</Button><span>{hp} {signed(x.mods.con)} KON = <b>{Math.max(1, hp + x.mods.con)} TP mehr</b></span></div></section>
      {(!!info.features.length || !!info.subFeatures.length || !!slots.length || pact) && <section><h3>Neu auf Stufe {info.next}</h3><ul className="cb-neu">{[...info.features, ...info.subFeatures].map((f) => <li key={f.name}><b>{f.name}</b><p>{f.text}</p></li>)}{(!!slots.length || pact) && <li><b>Zauberplätze</b><p>{[...slots, pact].filter(Boolean).join(', ')}</p></li>}</ul></section>}
      {info.needsSubclass && <section><h3>Unterklasse</h3><div className="cb-karten">{info.subclasses.map((u) => <button key={u.id ?? u.name} type="button" className="cb-karte" aria-pressed={sub === u.name} onClick={() => { setSub(u.name); setOwnSub(''); }}><b>{u.name}</b><p>{u.text} {u.features.filter((f) => f.level <= info.next).map((f) => f.name).join(', ')}</p></button>)}</div><p className="leise">Oder eine andere aus deinem Regelbuch, deren Merkmale du selbst einträgst:</p><TextInput aria-label="Andere Unterklasse" value={ownSub} onChange={(v) => { setOwnSub(v); if (v.trim()) setSub(''); }} wait={0} placeholder="Name der Unterklasse" /></section>}
      {info.asi && <section><h3>{info.epic ? 'Epische Gabe' : 'Stärker werden'}</h3>{!info.epic && <Segmented value={mode} onChange={setMode} options={[{ value: 'attribut', label: 'Attribute verbessern' }, { value: 'talent', label: 'Talent lernen' }]} />}
        {mode === 'attribut' && !info.epic ? <><p>Verteile 2 Punkte. {2 - points} übrig.</p><div className="cb-punkte">{ABILITIES.map((a) => { const v = asi[a.id] ?? 0; return <div key={a.id}><span>{a.name}</span><b>{d.abilities[a.id] + v}</b><div><button type="button" aria-label={`${a.name} verringern`} disabled={!v} onClick={() => setAsi({ ...asi, [a.id]: v - 1 })}>−</button><button type="button" aria-label={`${a.name} erhöhen`} disabled={points >= 2 || d.abilities[a.id] + v >= 20} onClick={() => setAsi({ ...asi, [a.id]: v + 1 })}>+</button></div></div>; })}</div></>
          : <div className="cb-karten">{feats.map((f) => <button key={f.id} type="button" className="cb-karte" aria-pressed={feat === f.id} onClick={() => setFeat(f.id)}><b>{f.name}</b><p>{f.condition && `Braucht ${f.condition}. `}{f.text}</p></button>)}</div>}
        {feat && (mode === 'talent' || info.epic) && /\+1/.test(feats.find((f) => f.id === feat)?.text ?? '') && <p className="leise">Das Attribut +1 trägst du danach unter Über, Werte von Hand ändern ein.</p>}</section>}
      {info.style && <section><h3>Kampfstil</h3><div className="cb-karten">{styles.map((f) => <button key={f.id} type="button" className="cb-karte" aria-pressed={style === f.id} onClick={() => setStyle(f.id)}><b>{f.name}</b><p>{f.text}</p></button>)}</div></section>}
      {info.expertise > 0 && <section><h3>Expertise</h3><p>Doppelter Übungsbonus. Wähle {info.expertise === 1 ? 'eine Fertigkeit' : `${info.expertise} Fertigkeiten`}.</p><div className="reihe">{SKILLS.filter((s) => d.skills[s.id] === 1).map((s) => <Button key={s.id} size="klein" pressed={exp.includes(s.id)} disabled={!exp.includes(s.id) && exp.length >= info.expertise} onClick={() => setExp(exp.includes(s.id) ? exp.filter((y) => y !== s.id) : [...exp, s.id])}>{s.name}</Button>)}</div></section>}
      {(info.newCantrips > 0 || info.newSpells > 0) && <section><h3>Neue Zauber</h3><SpellPicker key={classId} classIds={[classId]} maxLevel={info.maxLevel} chosen={spells} limits={{ cantrips: Math.max(0, info.newCantrips), spells: info.newSpells }} onToggle={(s) => setSpells((o) => (o.some((y) => y.name === s.name) ? o.filter((y) => y.name !== s.name) : d.spells.some((y) => y.name === s.name) ? (toast(`${s.name} steht schon im Bogen.`), o) : [...o, s]))} /></section>}
    </div>
  </Modal>;
}
