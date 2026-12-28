import { useMemo, useState } from 'react';
import Plus from '~icons/lucide/plus';
import Star from '~icons/lucide/book-marked';
import Tome from '~icons/game-icons/spell-book';
import { emit } from '@/core/bus';
import { useEntities, useEntity } from '@/core/hooks';
import { abilityName, damageName, signed } from '@/core/rules';
import { toast } from '@/core/store';
import type { CharacterData, Entity } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, Markdown, Modal, SearchInput, Select } from '@/ui';
import { classRule } from './daten/klassen';
import { cantripDice, type Derived, spellListOf } from './regeln';
import { change, d20, german, type Hero, RollButton } from './teile';

type SpellRef = CharacterData['spells'][number];
const gradeName = (l: number) => (l === 0 ? 'Zaubertricks' : `Grad ${l}`);

export function Zauber({ hero, x }: { hero: Hero; x: Derived }) {
  const d = hero.data, spells = d.spells ?? [], [pick, setPick] = useState(false), [open, setOpen] = useState<SpellRef | null>(null);
  const levels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b), free = d.rules === '2024' && d.classes.some((c) => c.id === 'waldlaeufer') ? 'Zeichen des Jägers' : ''; // always prepared, does not count
  const prepared = spells.filter((s) => s.level > 0 && s.prepared !== false && s.name !== free).length;
  const extra = (d.feats ?? []).filter((f) => f.name.startsWith('In die Magie eingeweiht')).length;
  const limit = x.casting.reduce((s, c) => s + c.prepared, 0) + extra, tricks = x.casting.reduce((s, c) => s + c.cantrips, 0) + extra * 2;
  return <div className="stapel">
    {x.casting.map((c) => <div key={c.classId} className="cb-zauberkopf"><div><b>{c.dc}</b><span>Zauber-SG</span></div><RollButton hero={hero} expr={d20(c.attack, x.d20)} label="Zauberangriff" what="angriff"><b>{signed(c.attack)}</b><span>Zauberangriff</span></RollButton><p>{c.name}, {abilityName(c.ability)}</p></div>)}
    <div className="reihe"><Button icon={Plus} onClick={() => setPick(true)}>Zauber wählen</Button>{!!limit && <span className={prepared > limit ? 'cb-zuviel' : 'leise'}>{prepared} von {limit} vorbereitet, {spells.filter((s) => s.level === 0).length} von {tricks} Zaubertricks</span>}</div>
    {!spells.length && <EmptyState icon={Tome} title="Noch keine Zauber" action={<Button variant="haupt" icon={Plus} onClick={() => setPick(true)}>Zauber wählen</Button>}>{x.casting.length ? 'Such dir aus der Bibliothek aus, was diese Figur kann.' : 'Diese Klasse zaubert nicht. Durch Talente oder Gegenstände kann trotzdem ein Zauber dazukommen.'}</EmptyState>}
    {levels.map((l) => <div key={l} className="cb-grad"><h4>{gradeName(l)}</h4>{spells.filter((s) => s.level === l).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((s) => <div key={s.name} className={`cb-zauber${s.prepared === false && l > 0 ? ' aus' : ''}`}>
      {l > 0 && <button type="button" className="cb-vorb" aria-pressed={s.prepared !== false} aria-label={`${s.name} vorbereiten`} title={s.prepared !== false ? 'Vorbereitet' : 'Nicht vorbereitet'} onClick={() => void change(hero.id, (c) => { c.spells = c.spells.map((y) => (y.name === s.name ? { ...y, prepared: y.prepared === false } : y)); })}><Star aria-hidden /></button>}
      <button type="button" className="cb-zaubername" onClick={() => setOpen(s)}>{s.name}</button><SpellLine id={s.spellId} />
    </div>)}</div>)}
    {pick && <Modal title="Zauber wählen" width={760} onClose={() => setPick(false)}><SpellPicker classIds={x.casting.map((c) => c.classId)} maxLevel={Math.max(1, ...x.casting.map((c) => c.maxLevel))} chosen={spells} onToggle={(s) => void change(hero.id, (c) => { c.spells = c.spells.some((y) => y.name === s.name) ? c.spells.filter((y) => y.name !== s.name) : [...c.spells, s]; })} /></Modal>}
    {open && <Cast hero={hero} x={x} spell={open} onClose={() => setOpen(null)} />}
  </div>;
}
function SpellLine({ id }: { id?: string }) {
  const s = useEntity<'spell'>(id);
  if (!s) return null;
  return <small>{[s.data.castingTime, s.data.range, s.data.concentration && 'Konzentration', s.data.ritual && 'Ritual'].filter(Boolean).join(', ')}</small>;
}
function Cast({ hero, x, spell, onClose }: { hero: Hero; x: Derived; spell: SpellRef; onClose: () => void }) {
  const e = useEntity<'spell'>(spell.spellId), s = e?.data, d = hero.data;
  const c = x.casting.find((k) => s?.classes?.includes(spellListOf(k.classId))) ?? x.casting[0];
  const ways: { key: string; text: string; left: number; level: number }[] = [];
  if (spell.level > 0) { x.slots.forEach((max, i) => { if (i + 1 >= spell.level && max) ways.push({ key: String(i + 1), text: `Grad ${i + 1}`, left: max - (d.slotsUsed?.[i + 1] ?? 0), level: i + 1 }); }); if (x.pact && x.pact.level >= spell.level) ways.push({ key: 'pakt', text: `Paktplatz Grad ${x.pact.level}`, left: x.pact.count - (d.pactUsed ?? 0), level: x.pact.level }); }
  const cast = async (w?: (typeof ways)[number]) => {
    const old = d.concentration;
    await change(hero.id, (n) => { if (w?.key === 'pakt') n.pactUsed = (n.pactUsed ?? 0) + 1; else if (w) n.slotsUsed = { ...n.slotsUsed, [w.key]: (n.slotsUsed?.[w.level] ?? 0) + 1 }; if (s?.concentration) n.concentration = spell.name; });
    emit('spell.cast', { spellId: spell.spellId, name: spell.name, casterId: hero.id, effect: s?.effect });
    toast(`${hero.name} wirkt ${spell.name}${w ? ` (${w.text})` : ''}.${s?.concentration && old && old !== spell.name ? ` Die Konzentration auf ${old} endet.` : ''}`);
  };
  const beams = /Unheimlicher Strahl/.test(spell.name);
  const dice = (q: string) => (spell.level === 0 && !beams ? cantripDice(q, x.level) : q);
  return <Modal title={spell.name} width={640} onClose={onClose} footer={<ConfirmButton onConfirm={() => { void change(hero.id, (n) => { n.spells = n.spells.filter((y) => y.name !== spell.name); }); onClose(); }}>Aus dem Bogen nehmen</ConfirmButton>}>
    <div className="stapel">
      <div className="reihe"><Chip>{spell.level ? `Grad ${spell.level}` : 'Zaubertrick'}</Chip>{s && [s.castingTime, s.range, s.duration].map((t, i) => t && <Chip key={i}>{t}</Chip>)}{s?.concentration && <Chip color="var(--gold)">Konzentration</Chip>}{s?.ritual && <Chip>Ritual</Chip>}</div>
      <div className="reihe">
        {spell.level === 0 && <Button variant="haupt" onClick={() => void cast()}>Wirken</Button>}
        {ways.map((w) => <Button key={w.key} variant={w === ways.find((y) => y.left > 0) ? 'haupt' : 'normal'} disabled={w.left <= 0} onClick={() => void cast(w)}>{w.text} ({Math.max(0, w.left)} frei)</Button>)}
        {s?.ritual && <Button onClick={() => void cast()}>Als Ritual</Button>}
      </div>
      {spell.level > 0 && !ways.length && <p className="leise">Für diesen Grad hat die Figur noch keine Zauberplätze.</p>}
      {c && (s?.attack || s?.save || s?.damage?.length || s?.heal) && <div className="reihe">
        {s?.attack && <RollButton hero={hero} expr={d20(c.attack, x.d20)} label={`${spell.name}, Angriff`} what="angriff" className="cb-klein">Angriff {signed(c.attack)}</RollButton>}
        {s?.save && <Chip color="var(--arkan)">{abilityName(s.save)}-Rettungswurf SG {c.dc}{s.halfOnSave ? ', halber Schaden' : ''}</Chip>}
        {s?.damage?.map((q, i) => <RollButton key={i} hero={hero} plain expr={dice(q.dice)} label={`${spell.name}, Schaden`} className="cb-klein">{german(dice(q.dice))} {damageName(q.type)}</RollButton>)}
        {s?.heal && /\d*d\d/.test(s.heal) && <RollButton hero={hero} plain expr={`${s.heal.match(/\d*d\d+/)![0]}+${x.mods[c.ability]}`.replace('+-', '-')} label={`${spell.name}, Heilung`} className="cb-klein">Heilung {german(s.heal.match(/\d*d\d+/)![0])} {signed(x.mods[c.ability])}</RollButton>}
        {beams && <span className="leise">{x.level >= 17 ? 4 : x.level >= 11 ? 3 : x.level >= 5 ? 2 : 1} Strahlen, je ein Angriff</span>}
      </div>}
      {e ? <Markdown text={e.body} /> : <p className="leise">Zu diesem Zauber gibt es keinen Eintrag in der Bibliothek.</p>}
      {s?.higher && <Markdown text={`**Auf höheren Graden:** ${s.higher}`} />}
    </div>
  </Modal>;
}

/** Library of spells for the given classes. Also used by the creation wizard and the level up. */
export function SpellPicker({ classIds, maxLevel, chosen, onToggle, limits, exactLevel }: { classIds: string[]; maxLevel: number; chosen: SpellRef[]; onToggle: (s: SpellRef) => void; limits?: { cantrips: number; spells: number }; exactLevel?: number[] }) {
  const all = useEntities('spell'), [q, setQ] = useState(''), [level, setLevel] = useState(''), [every, setEvery] = useState(!classIds.length), [own, setOwn] = useState('');
  const lists = classIds.map(spellListOf), hits = useMemo(() => { const s = q.trim().toLowerCase(); return (all ?? []).filter((e) => (every || e.data.classes?.some((c) => lists.includes(classRule(c)?.id ?? c))) && (every || e.data.level <= maxLevel) && (!exactLevel || exactLevel.includes(e.data.level)) && (level === '' || e.data.level === Number(level)) && (!s || e.name.toLowerCase().includes(s))).sort((a, b) => a.data.level - b.data.level || a.name.localeCompare(b.name, 'de')); }, [all, q, level, every, classIds.join(), maxLevel]);
  const has = (n: string) => chosen.some((c) => c.name === n), count = (z: boolean) => chosen.filter((c) => (c.level === 0) === z).length;
  const toggle = (e: Entity<'spell'>) => { const z = e.data.level === 0; if (limits && !has(e.name) && count(z) >= (z ? limits.cantrips : limits.spells)) { toast(z ? `Du hast schon ${limits.cantrips} Zaubertricks. Nimm erst einen weg.` : `Du hast schon ${limits.spells} Zauber. Nimm erst einen weg.`); return; } onToggle({ spellId: e.id, name: e.name, level: e.data.level, prepared: true }); };
  return <div className="stapel cb-zauberwahl">
    {limits && <div className="reihe">{!!limits.cantrips && <Chip color="var(--arkan)">{count(true)} von {limits.cantrips} Zaubertricks</Chip>}{!!limits.spells && <Chip color="var(--glut)">{count(false)} von {limits.spells} Zaubern</Chip>}</div>}
    <div className="cb-filter"><SearchInput value={q} onChange={setQ} placeholder="Zauber suchen" /><Select label="Grad" value={level} onChange={setLevel} empty="Alle Grade" options={Array.from({ length: maxLevel + 1 }, (_, i) => ({ value: String(i), label: i ? `Grad ${i}` : 'Zaubertricks' }))} />{!limits && <Button size="klein" pressed={every} onClick={() => setEvery(!every)}>Alle Klassen</Button>}</div>
    {all && !all.length && <div className="stapel"><p className="leise">Die Zauberbibliothek ist noch leer. Trag den Namen selbst ein.</p><div className="reihe"><input className="eingabe" style={{ maxWidth: 260 }} aria-label="Name des Zaubers" value={own} onChange={(e) => setOwn(e.target.value)} /><Button disabled={!own.trim()} onClick={() => { onToggle({ name: own.trim(), level: Number(level || 0), prepared: true }); setOwn(''); }}>Eintragen</Button></div></div>}
    <div className="cb-zauberliste">{hits.slice(0, 120).map((e) => <button key={e.id} type="button" aria-pressed={has(e.name)} onClick={() => toggle(e)}><b>{e.name}</b><em>{e.data.level ? `Grad ${e.data.level}` : 'Trick'}</em><small>{e.summary}</small></button>)}</div>
    {hits.length > 120 && <p className="leise">Weitere {hits.length - 120}. Such nach dem Namen.</p>}
    {!!all?.length && !hits.length && <p className="leise">Kein Zauber passt zu dieser Suche.</p>}
  </div>;
}
