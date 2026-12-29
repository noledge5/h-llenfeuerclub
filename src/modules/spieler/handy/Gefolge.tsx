import { useState } from 'react';
import { signed } from '@/core/rules';
import { wegText } from '@/modules/charaktere/gestaltRegeln';
import { Button, EntityImage } from '@/ui';
import type { Teile } from '../typen';
import type { Bildziel } from './Portraet';
import { type Bitte, Blende, d20, W, type Wurfbitte } from './teile';

/** Shapes to choose from, and everybody who follows the hero. */
export function Gefolge({ teile, bitte, wurf, onBild }: { onBild: (z: Bildziel) => void; teile: Partial<Teile>; bitte: Bitte; wurf: Wurfbitte }) {
  const g = teile.gestalten, r = teile.runde!.du.rechte, [form, setForm] = useState<string | null>(null);
  if (!g) return null;
  const wahl = g.formen.find((f) => f.id === form);
  return <>
    {!!g.formen.length && !teile.bogen?.data.gestalt && <><h2 className="rd-titel">Wilde Gestalt</h2><p>{g.frei > 0 ? `Noch ${g.frei} ${g.frei === 1 ? 'Verwandlung' : 'Verwandlungen'} übrig.` : 'Gerade keine Verwandlung übrig. Raste, dann geht es wieder.'}</p>
      <div className="rd-formen">{g.formen.map((f) => <button key={f.id} type="button" disabled={!r.bogen || g.frei <= 0} onClick={() => setForm(f.id)}><EntityImage entity={{ kind: 'monster', name: f.name, image: f.image ?? undefined }} size={54} /><b>{f.name}</b><small>{f.text}</small></button>)}</div></>}
    {!!g.begleiter.length && <><h2 className="rd-titel">An deiner Seite</h2>{g.begleiter.map((b) => <section key={b.id} className={`rd-begleiter${b.hp <= 0 ? ' weg' : ''}`}>
      <header><button type="button" className="rd-gesichtsknopf" aria-label={`Bild von ${b.name}`} onClick={() => onBild({ id: b.id, name: b.name, begleiter: true })}><EntityImage entity={{ kind: 'monster', name: b.name, image: b.image ?? undefined }} size={54} /></button><div><b>{b.name}</b><small>{[b.art, `RK ${b.ac}`, wegText(b.speed)].join(', ')}</small></div><span className="rd-btp">{b.art !== 'Beschworen' && <Button size="klein" disabled={!r.bogen} aria-label={`${b.name}: 1 Schaden`} onClick={() => bitte({ a: 'begleiter', id: b.id, schaden: 1 })}>−</Button>}<b>{b.hp}/{b.maxHp}</b>{b.art !== 'Beschworen' && <Button size="klein" disabled={!r.bogen} aria-label={`${b.name}: 1 Heilung`} onClick={() => bitte({ a: 'begleiter', id: b.id, heilung: 1 })}>+</Button>}</span></header>
      {b.attacks.filter((a) => a.attack).map((a) => <div key={a.name} className="reihe" style={{ flexWrap: 'nowrap' }}><button type="button" className="rd-knopfreihe" disabled={!r.wuerfeln} onClick={() => wurf(d20(a.attack!.bonus), `${b.name}: ${a.name}`, 'normal', a.damage?.[0] && { expr: a.damage[0].dice, label: `${b.name}: ${a.name}, Schaden` })}><b>{a.name}</b><em>{signed(a.attack!.bonus)}</em></button>{a.damage?.[0] && <Button disabled={!r.wuerfeln} style={{ minHeight: 48 }} onClick={() => wurf(a.damage![0].dice, `${b.name}: ${a.name}, Schaden`, 'normal')}>{W(a.damage[0].dice)}</Button>}</div>)}
      {b.traits.map((t) => <details key={t.name}><summary>{t.name}</summary><p>{t.text}</p></details>)}
    </section>)}</>}
    {wahl && <Blende title={`${wahl.name} werden?`} onClose={() => setForm(null)} footer={<Button variant="haupt" size="gross" onClick={() => { bitte({ a: 'gestalt', id: wahl.id }); setForm(null); }}>Verwandeln</Button>}><p>{wahl.text}. Das kostet eine deiner {g.frei} Verwandlungen.</p></Blende>}
  </>;
}

