import { createPortal } from 'react-dom';
import { ABILITIES, damageName, SKILLS, signed } from '@/core/rules';
import { useAssetUrl } from '@/core/assets';
import { type Derived, totalLevel } from './regeln';
import { german, type Hero } from './teile';

/** A4 sheet, black on white. On screen it is hidden, print CSS swaps it with the app. */
export function Druck({ hero, x }: { hero: Hero; x: Derived }) {
  const d = hero.data, url = useAssetUrl(hero.image), box = (n: number) => '☐'.repeat(Math.min(20, Math.max(0, n)));
  const spells = [...(d.spells ?? [])].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'de')), levels = [...new Set(spells.map((s) => s.level))];
  return createPortal(<div className="cb-druck" aria-hidden>
    <header>{url && <img src={url} alt="" />}<div><h1>{hero.name}</h1><p>{[d.species, d.classes.map((c) => `${c.name} ${c.level}${c.subclass ? ` (${c.subclass})` : ''}`).join(', '), d.background].filter(Boolean).join(', ')}</p><p>Gespielt von: {d.player || '______________________'}   Erfahrung: {d.xp}</p></div></header>
    <div className="p-werte">{([['Rüstungsklasse', x.ac], ['Initiative', signed(x.initiative)], ['Bewegung', `${String(x.speed).replace('.', ',')} m`], ['Übungsbonus', signed(x.pb)], ['Passive Wahrn.', x.passive], ...(x.casting[0] ? [['Zauber-SG', x.casting[0].dc], ['Zauberangriff', signed(x.casting[0].attack)]] : [])] as [string, any][]).map(([k, v]) => <div key={k}><b>{v}</b><span>{k}</span></div>)}</div>
    <div className="p-attribute">{ABILITIES.map((a) => <div key={a.id}><span>{a.name}</span><b>{signed(x.mods[a.id])}</b><i>{x.scores[a.id]}</i><small>{x.saves[a.id].prof ? '●' : '○'} Rettung {signed(x.saves[a.id].value)}</small></div>)}</div>
    <div className="p-spalten"><section><h2>Fertigkeiten</h2>{SKILLS.map((s) => <p key={s.id} className="p-zeile"><span>{x.skills[s.id].prof >= 2 ? '◆' : x.skills[s.id].prof >= 1 ? '●' : '○'} {s.name}</span><b>{signed(x.skills[s.id].value)}</b></p>)}<h2>Sprachen und Übung</h2><p>{[...d.languages, ...d.proficiencies].join(', ')}</p></section>
      <section><h2>Trefferpunkte</h2><div className="p-tp"><div>Höchstwert <b>{d.maxHp}</b></div><div>Aktuell</div><div>Temporär</div></div><p>Trefferwürfel {totalLevel(d)} ({[...new Set(d.classes.map((c) => `W${c.hitDie}`))].join(', ')}) {box(totalLevel(d))}   Todesrettung ✓ ☐☐☐ ✗ ☐☐☐</p>
        <h2>Angriffe</h2><table><tbody>{x.attacks.map((a) => <tr key={a.id}><td>{a.name}</td><td><b>{signed(a.bonus)}</b></td><td>{german(a.damage)} {a.type && damageName(a.type)}</td><td>{a.range}</td></tr>)}{x.sneak && <tr><td>Hinterhältiger Angriff</td><td /><td>{german(x.sneak)}</td><td /></tr>}</tbody></table>
        {!!d.resources.length && <><h2>Kräfte</h2>{d.resources.map((r) => <p key={r.id} className="p-zeile"><span>{r.name}</span><span>{r.max > 20 ? `Vorrat ${r.max === 99 ? 'unbegrenzt' : r.max}` : box(r.max)}</span></p>)}</>}
        {(x.slots.some(Boolean) || x.pact) && <><h2>Zauberplätze</h2><p>{x.slots.map((n, i) => n > 0 && `Grad ${i + 1} ${box(n)}`).filter(Boolean).join('   ')}{x.pact && ` Pakt (Grad ${x.pact.level}) ${box(x.pact.count)}`}</p></>}
        <h2>Ausrüstung</h2><p>{d.inventory.map((e) => `${e.qty > 1 ? `${e.qty} ` : ''}${e.name}`).join(', ')}</p><p>Münzen: {d.coins.gm} GM, {d.coins.sm} SM, {d.coins.km} KM   Traglast {Math.round(x.carried)} von {x.capacity} kg</p></section></div>
    <section className="p-merkmale"><h2>Merkmale</h2>{[...d.features, ...d.feats].map((f, i) => <p key={i}><b>{f.name}.</b> {f.text}</p>)}</section>
    {!!spells.length && <section><h2>Zauber</h2>{levels.map((l) => <p key={l}><b>{l ? `Grad ${l}` : 'Zaubertricks'}:</b> {spells.filter((s) => s.level === l).map((s) => s.name).join(', ')}</p>)}</section>}
    <section><h2>Über mich</h2>{([['Persönlichkeit', d.traits?.personality], ['Ideale', d.traits?.ideals], ['Bindungen', d.traits?.bonds], ['Schwächen', d.traits?.flaws], ['Geschichte', d.traits?.backstory], ...(d.ownFields ?? []).map((f: any) => [f.name, f.value])] as [string, string][]).filter(([, v]) => v).map(([k, v], i) => <p key={i}><b>{k}:</b> {v}</p>)}</section>
    <footer>Regelinhalte aus dem SRD {d.rules === '2014' ? '5.1' : '5.2'} (CC BY 4.0), eigene Kurzfassungen.</footer>
  </div>, document.body);
}
