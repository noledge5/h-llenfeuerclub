import { useState } from 'react';
import Plus from '~icons/lucide/plus';
import X from '~icons/lucide/x';
import { newId } from '@/core/db';
import { updateEntity } from '@/core/db';
import { ABILITIES } from '@/core/rules';
import type { Ability, Feature } from '@/core/types';
import { Button, Field, IconButton, ImagePicker, MarkdownEditor, NumberInput, Select, TagsInput, TextArea, TextInput, Toggle } from '@/ui';
import { applyRules, type Derived } from './regeln';
import { change, type Hero, Pips } from './teile';

const GROUPS: [string, (f: Feature) => boolean][] = [['Klasse', (f) => !!f.id?.startsWith('klasse:')], ['Spezies', (f) => !!f.id?.startsWith('spezies:')], ['Hintergrund', (f) => !!f.id?.startsWith('hintergrund:')], ['Eigene', (f) => !/^(klasse|spezies|hintergrund):/.test(f.id ?? '')]];
export function Merkmale({ hero }: { hero: Hero }) {
  const d = hero.data, [name, setName] = useState('');
  const patch = (f: Feature, p: Partial<Feature>) => change(hero.id, (c) => { c.features = c.features.map((y) => ((f.id ? y.id === f.id : y.name === f.name) ? { ...y, ...p } : y)); });
  return <div className="stapel cb-merkmale">
    {GROUPS.map(([title, test]) => { const list = (d.features ?? []).filter(test); return !!list.length && <section key={title}><h4>{title}</h4>{list.map((f, i) => <details key={f.id ?? i}><summary><b>{f.name}</b>{f.uses && <span onClick={(e) => e.preventDefault()}><Pips max={f.uses.max} used={f.uses.used ?? 0} label={f.name} onChange={(u) => void patch(f, { uses: { ...f.uses!, used: Math.max(0, u) } })} /></span>}</summary>{title === 'Eigene' ? <div className="stapel"><TextArea aria-label={`Text zu ${f.name}`} rows={2} value={f.text} onChange={(v) => void patch(f, { text: v })} /><Button size="klein" variant="geist" icon={X} onClick={() => void change(hero.id, (c) => { c.features = c.features.filter((y) => y.id !== f.id); })}>Merkmal entfernen</Button></div> : <p>{f.text}</p>}</details>)}</section>; })}
    {!!d.feats?.length && <section><h4>Talente</h4>{d.feats.map((f, i) => <details key={i}><summary><b>{f.name}</b></summary><p>{f.text}</p><Button size="klein" variant="geist" icon={X} onClick={() => void change(hero.id, (c) => { c.feats = c.feats.filter((_, j) => j !== i); })}>Talent entfernen</Button></details>)}</section>}
    <div className="reihe"><input className="eingabe" style={{ flex: '1 1 160px', width: 'auto' }} aria-label="Eigenes Merkmal" placeholder="Eigenes Merkmal" value={name} onChange={(e) => setName(e.target.value)} /><Button icon={Plus} disabled={!name.trim()} onClick={() => { void change(hero.id, (c) => { c.features = [...c.features, { id: `eigen:${newId()}`, name: name.trim(), text: '' }]; }); setName(''); }}>Merkmal</Button><Button icon={Plus} disabled={!name.trim()} title="Eine Kraft mit Anwendungen, die nach einer langen Rast zurückkommt" onClick={() => { void change(hero.id, (c) => { c.resources = [...c.resources, { id: `eigen:${newId()}`, name: name.trim(), max: 1, used: 0, per: 'lang' }]; }); setName(''); }}>Kraft</Button></div>
    {d.resources.filter((r) => r.id.startsWith('eigen:')).map((r) => <div key={r.id} className="reihe"><b style={{ flex: 1 }}>{r.name}</b><NumberInput label={`Anwendungen ${r.name}`} min={1} max={98} value={r.max} onChange={(v) => void change(hero.id, (c) => { c.resources = c.resources.map((y) => (y.id === r.id ? { ...y, max: v, used: Math.min(v, y.used) } : y)); })} /><Select label="Kommt zurück" value={r.per} options={[{ value: 'kurz', label: 'kurze Rast' }, { value: 'lang', label: 'lange Rast' }]} className="cb-schmal" onChange={(v) => void change(hero.id, (c) => { c.resources = c.resources.map((y) => (y.id === r.id ? { ...y, per: v as 'kurz' } : y)); })} /><IconButton size="klein" icon={X} label={`${r.name} entfernen`} onClick={() => void change(hero.id, (c) => { c.resources = c.resources.filter((y) => y.id !== r.id); })} /></div>)}
  </div>;
}
export function Notizen({ hero }: { hero: Hero }) {
  const [text, setText] = useState(''), j = hero.data.journal ?? [];
  const add = () => { if (!text.trim()) return; void change(hero.id, (c) => { c.journal = [{ id: newId(), at: Date.now(), text: text.trim() }, ...(c.journal ?? [])]; }); setText(''); };
  return <div className="stapel">
    <h4>Tagebuch</h4>
    <div className="stapel" style={{ '--s': '8px' } as any}><textarea className="eingabe" rows={2} aria-label="Neuer Eintrag" placeholder="Was ist passiert?" value={text} onChange={(e) => setText(e.target.value)} /><Button icon={Plus} disabled={!text.trim()} onClick={add}>Eintragen</Button></div>
    {j.map((n) => <article key={n.id} className="cb-eintrag"><time>{new Date(n.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</time><p>{n.text}</p><IconButton size="klein" icon={X} label="Eintrag löschen" onClick={() => void change(hero.id, (c) => { c.journal = (c.journal ?? []).filter((y) => y.id !== n.id); })} /></article>)}
    <h4>Notizen</h4><MarkdownEditor value={hero.body} onChange={(body) => void updateEntity(hero.id, { body })} rows={6} />
    <h4>Nur für die Spielleitung</h4><div className="geheim"><MarkdownEditor value={hero.secret} onChange={(secret) => void updateEntity(hero.id, { secret })} rows={4} label="Geheime Notizen" placeholder="Geheimnisse, die nur du kennst." /></div>
  </div>;
}
export function Ueber({ hero, x }: { hero: Hero; x: Derived }) {
  const d = hero.data, set = (p: Record<string, any>) => void change(hero.id, (c) => { Object.assign(c, p); }), t = d.traits ?? {}, trait = (k: string) => (v: string) => set({ traits: { ...t, [k]: v } });
  const own: { id: string; name: string; value: string }[] = d.ownFields ?? [];
  return <div className="stapel" style={{ '--s': '16px' } as any}>
    <div className="cb-zwei"><ImagePicker value={hero.image} onChange={(image) => void updateEntity(hero.id, { image })} height={190} label="Porträt wählen" /><div className="stapel"><Field label="Name"><TextInput value={hero.name} onChange={(name) => name.trim() && void updateEntity(hero.id, { name })} /></Field><Field label="Gespielt von"><TextInput value={d.player} onChange={(player) => set({ player })} /></Field></div></div>
    <div className="cb-zwei"><Field label="Spezies"><TextInput value={d.species} onChange={(species) => set({ species, speciesId: undefined })} /></Field><Field label="Hintergrund"><TextInput value={d.background} onChange={(background) => set({ background, backgroundId: undefined })} /></Field></div>
    <Field label="Persönlichkeit"><TextArea rows={2} value={t.personality} onChange={trait('personality')} /></Field>
    <div className="cb-zwei"><Field label="Ideale"><TextArea rows={2} value={t.ideals} onChange={trait('ideals')} /></Field><Field label="Bindungen"><TextArea rows={2} value={t.bonds} onChange={trait('bonds')} /></Field></div>
    <Field label="Schwächen"><TextArea rows={2} value={t.flaws} onChange={trait('flaws')} /></Field>
    <Field label="Hintergrundgeschichte"><TextArea rows={5} value={t.backstory} onChange={trait('backstory')} /></Field>
    <div><h4>Sprachen</h4><TagsInput value={d.languages ?? []} onChange={(languages) => set({ languages })} placeholder="Sprache, Enter" /></div>
    <div><h4>Übung mit Werkzeug und Waffen</h4><TagsInput value={d.proficiencies ?? []} onChange={(proficiencies) => set({ proficiencies })} placeholder="Übung, Enter" /><p className="cb-fuss">Kriegswaffen, Schwere Rüstung oder ein Waffenname zählen bei Angriff und RK mit.</p></div>
    <details className="cb-werkbank"><summary><b>Werte von Hand ändern</b></summary><div className="stapel">
      <div className="cb-handwerte">{ABILITIES.map((a) => <Field key={a.id} label={a.name}><NumberInput label={a.name} min={1} max={30} value={d.abilities[a.id]} onChange={(v) => void change(hero.id, (c) => applyRules({ ...c, abilities: { ...c.abilities, [a.id]: v } }))} /></Field>)}
        <Field label="Höchst-TP" hint={`Nach den Regeln ${x.maxHpFixed}`}><NumberInput label="Höchst-TP" min={1} value={d.maxHp} onChange={(v) => set({ maxHp: v, hp: Math.min(d.hp, v) })} /></Field><Field label="Erfahrung"><NumberInput label="Erfahrung" min={0} step={50} value={d.xp} onChange={(xp) => set({ xp })} /></Field><Field label="Grundbewegung (m)"><NumberInput label="Grundbewegung" min={0} step={1.5} value={d.speed} onChange={(speed) => set({ speed })} /></Field><Field label="RK-Bonus"><NumberInput label="RK-Bonus" value={d.acBonus ?? 0} onChange={(acBonus) => set({ acBonus })} /></Field></div>
      <div><h4>Geübte Rettungswürfe</h4><div className="reihe">{ABILITIES.map((a) => <Button key={a.id} size="klein" pressed={d.saves.includes(a.id)} onClick={() => set({ saves: d.saves.includes(a.id) ? d.saves.filter((s) => s !== a.id) : [...d.saves, a.id] })}>{a.name}</Button>)}</div></div>
      <Toggle checked={d.autoNachteil !== false} onChange={(v) => set({ autoNachteil: v })}>Nachteil durch Zustände und laute Rüstung automatisch würfeln</Toggle>
      <Field label="Eigenes Zauberattribut" hint="Für Figuren, die ohne Zauberklasse zaubern"><Select label="Zauberattribut" value={d.spellAbility} empty="Aus der Klasse" options={ABILITIES.map((a) => ({ value: a.id, label: a.name }))} onChange={(v) => set({ spellAbility: (v || undefined) as Ability })} /></Field>
      {!d.resources.length && <Button onClick={() => void change(hero.id, applyRules)}>Merkmale aus den Regeln neu laden</Button>}
    </div></details>
    <div className="stapel"><h4>Eigene Felder</h4>{own.map((f) => <div key={f.id} className="cb-eigen"><TextInput aria-label="Bezeichnung" value={f.name} onChange={(v) => set({ ownFields: own.map((y) => (y.id === f.id ? { ...y, name: v } : y)) })} /><TextInput aria-label={`Wert ${f.name}`} value={f.value} onChange={(v) => set({ ownFields: own.map((y) => (y.id === f.id ? { ...y, value: v } : y)) })} /><IconButton size="klein" icon={X} label="Feld entfernen" onClick={() => set({ ownFields: own.filter((y) => y.id !== f.id) })} /></div>)}<div><Button size="klein" icon={Plus} onClick={() => set({ ownFields: [...own, { id: newId(), name: 'Neues Feld', value: '' }] })}>Feld hinzufügen</Button></div></div>
  </div>;
}

