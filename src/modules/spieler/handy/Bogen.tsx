import { type CSSProperties, useState } from 'react';
import { ABILITIES, conditionName, CONDITIONS, damageName, signed, SKILLS } from '@/core/rules';
import type { CharacterData, Entity } from '@/core/types';
import { speedText } from '@/modules/charaktere/gestaltRegeln';
import { Button, Chip, EntityImage, Markdown, NumberInput, Segmented } from '@/ui';
import PhotoIcon from '~icons/lucide/image-up';
import type { Werte } from '../projektion';
import type { Teile, Wunsch } from '../typen';
import { Gefolge } from './Gefolge';
import type { Bildziel } from './Portraet';
import { TatBlende, Taten, type Waffe } from './Tat';
import { type Bitte, Blende, d20, type Modus, W, wuerfelbar, type Wurfbitte } from './teile';

export type Blattteil = 'kampf' | 'proben' | 'zauber' | 'koennen' | 'gepaeck';
export function Wahl({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const { frei, freieWahl } = teile.runde!;
  return <main className="rd-seite"><h1>Wen spielst du?</h1>{frei.length ? frei.map((c) => <button key={c.id} type="button" className="rd-knopfreihe" onClick={() => bitte({ a: 'figur', characterId: c.id })}><EntityImage entity={{ kind: 'character', name: c.name, image: c.image ?? undefined }} size={58} /><span style={{ flex: 1 }}><b>{c.name}</b><small>{c.text}</small></span></button>)
    : <p>{freieWahl ? 'Gerade ist keine Figur frei. Deine Spielleitung kann eine anlegen oder dir eine geben.' : 'Deine Spielleitung gibt dir gleich deine Figur.'}</p>}</main>;
}
function Perlen({ max, used, onChange, label, darf = true }: { max: number; used: number; onChange: (used: number) => void; label: string; darf?: boolean }) {
  return <div className="rd-perlen" role="group" aria-label={`${label}: ${max - used} von ${max} übrig`}>{Array.from({ length: max }, (_, i) => { const left = i < max - used; return <button key={i} type="button" disabled={!darf} className={left ? '' : 'weg'} aria-label={left ? `${label} verbrauchen` : `${label} zurückholen`} onClick={() => onChange(left ? used + 1 : used - 1)} />; })}</div>;
}
/** The sheet in five parts instead of one long scroll. What a fight needs stands first. */
export function Bogen({ e, teile, bitte, wurf, teil, setTeil, onBild }: { onBild: (z: Bildziel) => void; e: Entity<'character'>; teile: Partial<Teile>; bitte: Bitte; wurf: Wurfbitte; teil: Blattteil; setTeil: (t: Blattteil) => void }) {
  const d = e.data as CharacterData & { werte: Werte | null }, w = d.werte, r = teile.runde!.du.rechte, buch = teile.buch, [mode, setMode] = useState<Modus>('normal'), [tat, setTat] = useState<{ waffe?: Waffe; zauber?: string } | null>(null);
  const bogen = (x: Extract<Wunsch, { a: 'bogen' }>['d']) => bitte({ a: 'bogen', d: x }), probe = (bonus: number, label: string) => { wurf(d20(bonus + (w?.d20 ?? 0)), label, mode); setMode('normal'); };
  const zauber = !!w?.slots.length || !!d.spells?.length, hier = teil === 'zauber' && !zauber ? 'kampf' : teil;
  const teile5: { value: Blattteil; label: string }[] = [{ value: 'kampf', label: 'Kampf' }, { value: 'proben', label: 'Proben' }, ...(zauber ? [{ value: 'zauber' as const, label: 'Zauber' }] : []), { value: 'koennen', label: 'Können' }, { value: 'gepaeck', label: 'Gepäck' }];
  return <main className="rd-seite rd-blattseite" key={hier}>
    <nav className="rd-reiter" role="tablist" aria-label="Teile des Bogens">{teile5.map((x) => <button key={x.value} type="button" role="tab" aria-selected={hier === x.value} onClick={() => setTeil(x.value)}>{x.label}</button>)}</nav>
    {hier === 'kampf' && <Kampf e={e} teile={teile} bitte={bitte} bogen={bogen} wurf={wurf} probe={probe} onTat={setTat} onBild={onBild} />}
    {hier === 'proben' && w && <>
      <Segmented label="Nächster Wurf" value={mode} onChange={setMode} options={[{ value: 'nachteil', label: 'Nachteil' }, { value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }]} />
      <h2 className="rd-titel">Werte</h2><div className="rd-werte">{ABILITIES.map((a) => <button key={a.id} type="button" disabled={!r.wuerfeln} aria-label={`${a.name} würfeln`} onClick={() => probe(w.mods[a.id], a.name)}><small>{a.short}</small><b>{signed(w.mods[a.id])}</b></button>)}</div>
      <h2 className="rd-titel">Rettungswürfe</h2><div className="rd-werte">{ABILITIES.map((a) => <button key={a.id} type="button" disabled={!r.wuerfeln} data-geuebt={w.saves[a.id].prof || undefined} aria-label={`Rettungswurf ${a.name}`} onClick={() => probe(w.saves[a.id].value, `Rettungswurf ${a.name}`)}><small>{a.short}</small><b>{signed(w.saves[a.id].value)}</b></button>)}</div>
      <h2 className="rd-titel">Fertigkeiten</h2><div className="rd-zwei">{SKILLS.map((k) => ({ ...k, ...(w.skills[k.id] ?? { value: 0, prof: 0 }) })).sort((a, b) => Number(b.prof >= 1) - Number(a.prof >= 1) || a.name.localeCompare(b.name, 'de')).map((k) => <button key={k.id} type="button" className="rd-knopfreihe" data-geuebt={k.prof >= 1 || undefined} disabled={!r.wuerfeln} onClick={() => probe(k.value, k.name)}><b>{k.name}</b><em>{signed(k.value)}</em></button>)}</div>
      <p className="leise">Umrandet ist, was du geübt hast. Deine passive Wahrnehmung ist {w.passive}, dein Übungsbonus {signed(w.pb)}.</p></>}
    {hier === 'zauber' && w && <>
      {!!w.slots.length && <section className="rd-plaetze"><h2 className="rd-titel">Zauberplätze</h2>{w.slots.map((x) => <div key={x.level} className="reihe"><b>Grad {x.level}</b><Perlen darf={r.bogen} label={`Platz Grad ${x.level}`} max={x.max} used={d.slotsUsed[x.level] ?? 0} onChange={(used) => bogen({ platz: { stufe: x.level, used } })} /></div>)}{w.casting[0] && <p>{signed(w.casting[0].attack)} auf Treffer, Rettungswürfe gegen SG {w.casting[0].dc}</p>}</section>}
      {[...new Set((buch?.zauber ?? []).map((z) => z.level))].map((l) => <section key={l} className="stapel" style={{ '--s': '6px' } as CSSProperties}><h2 className="rd-titel">{l ? `${l}. Grad` : 'Zaubertricks'}</h2>{buch!.zauber.filter((z) => z.level === l).map((z) => <button key={z.id} type="button" className={`rd-knopfreihe${z.bereit ? '' : ' rd-ruht'}`} onClick={() => setTat({ zauber: z.id })}><span><b>{z.name}</b><small>{[z.kurz || z.zeile, z.konzentration && 'Konzentration', !z.bereit && 'nicht vorbereitet'].filter(Boolean).join(', ')}</small></span></button>)}</section>)}</>}
    {hier === 'koennen' && <>
      {!!d.features?.length && d.features.map((x, i) => <details key={i} className="rd-knopfreihe rd-aufklapp"><summary><b>{x.name}</b></summary><Markdown text={x.text} /></details>)}
      {!d.features?.length && <p>Auf deinem Bogen stehen noch keine Fähigkeiten.</p>}
      {!!d.languages?.length && <><h2 className="rd-titel">Sprachen</h2><p>{d.languages.map((x) => x[0].toUpperCase() + x.slice(1)).join(', ')}</p></>}</>}
    {hier === 'gepaeck' && <>
      <div className="rd-geld"><span><b>{d.coins.gm}</b> Gold</span><span><b>{d.coins.sm}</b> Silber</span><span><b>{d.coins.km}</b> Kupfer</span></div>
      {d.inventory?.length ? d.inventory.map((x) => { const i = buch?.dinge[x.id], kopf = <span><b>{x.qty > 1 ? `${x.qty} × ` : ''}{x.name}</b>{(i?.art || x.equipped) && <small>{[i?.art, x.equipped && 'angelegt'].filter(Boolean).join(', ')}</small>}</span>; return i?.text ? <details key={x.id} className="rd-knopfreihe rd-aufklapp"><summary>{kopf}</summary><Markdown text={i.text} /></details> : <div key={x.id} className="rd-knopfreihe rd-still">{kopf}</div>; }) : <p>Dein Rucksack ist leer.</p>}</>}
    {hier === 'koennen' && r.portraet && <Button icon={PhotoIcon} onClick={() => onBild({ id: e.id, name: e.name })}>Eigenes Bild für {e.name}</Button>}
    {hier === 'koennen' && teile.runde!.freieWahl && <Button variant="geist" onClick={() => bitte({ a: 'figur', characterId: null })}>Andere Figur wählen</Button>}
    {tat && <TatBlende teile={teile} waffe={tat.waffe} zauberId={tat.zauber} bitte={bitte} wurf={wurf} onClose={() => setTat(null)} />}
  </main>;
}
function Kampf({ e, teile, bitte, bogen, wurf, probe, onTat, onBild }: { onBild: (z: Bildziel) => void; e: Entity<'character'>; teile: Partial<Teile>; bitte: Bitte; bogen: (x: Extract<Wunsch, { a: 'bogen' }>['d']) => void; wurf: Wurfbitte; probe: (bonus: number, label: string) => void; onTat: (t: { waffe?: Waffe; zauber?: string }) => void }) {
  const d = e.data as CharacterData & { werte: Werte | null }, w = d.werte, r = teile.runde!.du.rechte, [n, setN] = useState(1), [zustand, setZustand] = useState(false), p = d.maxHp ? d.hp / d.maxHp : 0;
  const magie = (teile.buch?.zauber ?? []).filter((z) => z.bereit && (z.attack !== undefined || z.save || z.stufen.some((s) => s.damage.length || s.heal)));
  return <>
    <section className="rd-leben" aria-label="Trefferpunkte" style={{ '--p': `${Math.min(1, p) * 100}%`, '--f': p > 0.5 ? 'var(--gut)' : p > 0.25 ? 'var(--gold)' : 'var(--blut)' } as CSSProperties}>
      <Button variant="gefahr" disabled={!r.bogen} aria-label={`${n} Schaden`} onClick={() => { bogen({ schaden: n }); setN(1); }}>−</Button><div><strong>{d.hp}</strong><small>von {d.maxHp} Trefferpunkten{d.tempHp ? `, dazu ${d.tempHp} temporäre` : ''}</small></div><Button disabled={!r.bogen} aria-label={`${n} Heilung`} onClick={() => { bogen({ heilung: n }); setN(1); }}>+</Button>
      {r.bogen && <div className="betrag"><span>Wie viel?</span><NumberInput label="Betrag" value={n} min={1} max={999} onChange={setN} /><button type="button" className="rd-temp" onClick={() => { bogen({ tempHp: n }); setN(1); }}>als temporäre</button></div>}</section>
    {d.hp <= 0 && <section className="rd-tod"><h2 className="rd-titel">Todesrettung</h2>{(['success', 'fail'] as const).map((k) => <div key={k} className={`reihe ist-${k}`}><b>{k === 'success' ? 'Erfolge' : 'Fehlschläge'}</b><span className="rd-perlen">{[1, 2, 3].map((i) => <button key={i} type="button" disabled={!r.bogen} className={i <= d.deathSaves[k] ? '' : 'weg'} aria-label={`${k === 'success' ? 'Erfolg' : 'Fehlschlag'} ${i}`} aria-pressed={i <= d.deathSaves[k]} onClick={() => bogen({ tod: { ...d.deathSaves, [k]: i === d.deathSaves[k] ? i - 1 : i } })} />)}</span></div>)}<Button variant="haupt" disabled={!r.wuerfeln} onClick={() => wurf('1d20', 'Todesrettung')}>Todesrettung würfeln</Button><p>Ab 10 ist es ein Erfolg. Eine 20 bringt dich sofort zurück, eine 1 zählt doppelt.</p></section>}
    <Taten list={teile.taten ?? []} />
    <div className="reihe">{d.conditions.map((c) => <Chip key={c.id} color={CONDITIONS.find((x) => x.id === c.id)?.color} title={CONDITIONS.find((x) => x.id === c.id)?.short} onRemove={r.bogen ? () => bogen({ zustand: { id: c.id, an: false } }) : undefined}>{conditionName(c.id)}</Chip>)}{d.concentration && <Chip onRemove={r.bogen ? () => bogen({ konzentration: null }) : undefined}>Konzentration: {d.concentration}</Chip>}{d.inspiration && <Button size="klein" disabled={!r.bogen} onClick={() => bogen({ inspirationWeg: true })}>Inspiration einsetzen</Button>}{r.bogen && <Button size="klein" onClick={() => setZustand(true)}>Zustand eintragen</Button>}</div>
    {d.gestalt && <section className="rd-gestalt"><EntityImage entity={{ kind: 'monster', name: d.gestalt.name, image: d.gestalt.image ?? undefined }} size={64} /><div><small>Du bist gerade</small><b>{d.gestalt.name}</b><span>{d.gestalt.tp === 'tausch' ? `Darunter warten ${d.gestalt.eigen.hp} von ${d.gestalt.eigen.maxHp} eigenen TP.` : d.gestalt.tp === 'puffer' ? 'Endet mit dem letzten temporären TP.' : 'Deine eigenen TP zählen weiter.'}</span></div><Button size="klein" disabled={!r.bogen} onClick={() => bitte({ a: 'gestalt', id: null })}>Zurück</Button></section>}
    {w && <div className="rd-zahlen"><div><b>{w.ac}</b><small>Rüstung</small></div><div><b>{String(w.speed).replace('.', ',')} m</b><small>{speedText(w) || 'Tempo'}</small></div><button type="button" disabled={!r.wuerfeln} aria-label="Initiative würfeln" onClick={() => probe(w.initiative, 'Initiative')}><b>{signed(w.initiative)}</b><small>Initiative</small></button>{w.casting[0] ? <div><b>{w.casting[0].dc}</b><small>Zauber-SG</small></div> : <div><b>{signed(w.pb)}</b><small>Übung</small></div>}</div>}
    {!!w?.attacks.length && <><h2 className="rd-titel">Angriffe</h2>{w.attacks.map((a) => <div key={a.id} className="rd-angriff"><button type="button" className="rd-knopfreihe" disabled={!r.wuerfeln && !r.kaempfen} onClick={() => onTat({ waffe: a })}><span><b>{a.name}</b><small>{[a.type && damageName(a.type as any), a.range, a.note].filter(Boolean).join(', ')}</small></span><em>{signed(a.bonus)}</em></button>{wuerfelbar(a.damage) && <Button disabled={!r.wuerfeln} aria-label={`Schaden von ${a.name} würfeln`} onClick={() => wurf(a.damage, `${a.name}, Schaden`, 'normal')}>{W(a.damage)}</Button>}</div>)}</>}
    {!!magie.length && <><h2 className="rd-titel">Zauber im Kampf</h2>{magie.map((z) => <button key={z.id} type="button" className="rd-knopfreihe" disabled={!r.wuerfeln && !r.kaempfen} onClick={() => onTat({ zauber: z.id })}><span><b>{z.name}</b><small>{[z.kurz, z.level ? `Grad ${z.level}` : ''].filter(Boolean).join(', ')}</small></span>{z.attack !== undefined ? <em>{signed(z.attack)}</em> : z.save ? <em>SG {z.save.dc}</em> : null}</button>)}</>}
    <Gefolge teile={teile} bitte={bitte} wurf={wurf} onBild={onBild} />
    {!!d.resources.length && <><h2 className="rd-titel">Kräfte</h2>{d.resources.map((x) => <div key={x.id} className="rd-kraft"><b>{x.name}</b>{x.max <= 10 ? <Perlen darf={r.bogen} label={x.name} max={x.max} used={x.used} onChange={(used) => bogen({ ressource: { id: x.id, used } })} /> : <span className="reihe"><NumberInput label={x.name} min={0} max={x.max} value={x.max - x.used} onChange={(v) => bogen({ ressource: { id: x.id, used: x.max - v } })} /> von {x.max}</span>}</div>)}</>}
    {zustand && <Blende title="Zustand eintragen" onClose={() => setZustand(false)}><div className="stapel" style={{ '--s': '6px' } as CSSProperties}>{CONDITIONS.map((c) => <button key={c.id} type="button" className="rd-knopfreihe" onClick={() => { bogen({ zustand: { id: c.id, an: true } }); setZustand(false); }}><span><b>{c.name}</b><small>{c.short}</small></span></button>)}</div></Blende>}
  </>;
}
