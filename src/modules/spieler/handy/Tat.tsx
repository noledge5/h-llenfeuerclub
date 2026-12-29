import { useState } from 'react';
import { ABILITIES, damageName, signed } from '@/core/rules';
import { Button, EntityImage, Markdown, Segmented } from '@/ui';
import Check from '~icons/lucide/check';
import { type PublicTat, reichtBis, zieleFuer } from '../tat';
import type { Teile } from '../typen';
import { type Bitte, Blende, d20, meter, type Modus, W, wuerfelbar, type Wurfbitte } from './teile';

export interface Waffe { id: string; name: string; bonus: number; damage: string; note?: string; type?: string; range?: string }
/** From the tap on an attack or a spell to the game master: whom, how, with which slot. Without anybody to aim at it is just the dice. */
export function TatBlende({ teile, waffe, zauberId, bitte, wurf, onClose }: { teile: Partial<Teile>; waffe?: Waffe; zauberId?: string; bitte: Bitte; wurf: Wurfbitte; onClose: () => void }) {
  const z = teile.buch?.zauber.find((x) => x.id === zauberId), d = teile.bogen!.data, r = teile.runde!.du.rechte, cid = teile.runde!.du.characterId;
  const plaetze = (z?.level ? z.stufen : []).map((s) => ({ ...s, frei: ((d as any).werte?.slots.find((x: any) => x.level === s.stufe)?.max ?? 0) - (d.slotsUsed[s.stufe] ?? 0) }));
  const [mode, setMode] = useState<Modus>('normal'), [stufe, setStufe] = useState(plaetze.find((s) => s.frei > 0)?.stufe ?? z?.level ?? 0), [ziele, setZiele] = useState<string[]>([]);
  if (!waffe && !z) return null;
  const w = z ? z.stufen.find((s) => s.stufe === stufe) ?? z.stufen[0] : { stufe: 0, damage: [{ dice: waffe!.damage, type: waffe!.type as any }], heal: undefined }, attack = waffe ? waffe.bonus : z!.attack, name = waffe?.name ?? z!.name;
  const zielt = attack !== undefined || !!w?.damage.length || !!w?.heal || !!z?.save, eins = attack !== undefined, weit = waffe ? reichtBis(waffe.range) : reichtBis(z!.weite);
  const alle = zieleFuer(teile.karte, teile.buehne?.combat, cid).filter((t) => (w?.heal ? t.side !== 'gegner' : !t.ich)), kann = r.kaempfen && zielt && alle.length > 0, leer = !!z?.level && !plaetze.some((s) => s.frei > 0), schaden = w?.damage.map((x) => x.dice).filter(wuerfelbar).join('+') ?? '';
  const tippe = (id: string) => setZiele((l) => (l.includes(id) ? l.filter((x) => x !== id) : eins ? [id] : [...l, id]));
  const los = () => { bitte({ a: 'tat', id: waffe?.id ?? z!.id, ziele, stufe: z?.level ? stufe : z ? 0 : undefined, mode: mode === 'normal' ? undefined : mode }); onClose(); };
  const nurWuerfel = () => {
    if (attack !== undefined) wurf(d20(attack), name, mode, schaden ? { expr: schaden, label: `${name}, Schaden` } : undefined); else if (w?.heal) wurf(w.heal, `${name}, Heilung`); else if (schaden) wurf(schaden, name);
    if (z?.level) bitte({ a: 'bogen', d: { platz: { stufe, used: (d.slotsUsed[stufe] ?? 0) + 1 } } }); onClose();
  };
  return <Blende title={name} onClose={onClose} footer={leer ? <p className="rd-fusswort">Kein Zauberplatz mehr frei. Nach einer Rast geht es wieder.</p> : z && !z.bereit ? <p className="rd-fusswort">Gerade nicht vorbereitet.</p> : <div className="rd-tatfuss">
    {kann ? <><Button variant="haupt" size="gross" disabled={!ziele.length} onClick={los}>{!ziele.length ? 'Wähle ein Ziel' : waffe || eins ? 'Angreifen' : 'Wirken'}</Button><Button variant="geist" disabled={!r.wuerfeln} onClick={nurWuerfel}>Nur würfeln</Button></>
      : zielt && (schaden || attack !== undefined || w?.heal) ? <Button variant="haupt" size="gross" disabled={!r.wuerfeln} onClick={nurWuerfel}>{attack !== undefined ? `Angriff würfeln, ${signed(attack)}` : w?.heal ? 'Heilung würfeln' : 'Schaden würfeln'}</Button>
        : z && <Button variant="haupt" size="gross" disabled={!r.kaempfen} onClick={los}>Wirken</Button>}
  </div>}><div className="rd-tat">
    <p className="rd-tatwerte">{attack !== undefined && <b>{signed(attack)} auf Treffer</b>}{z?.save && <b>SG {z.save.dc} {ABILITIES.find((a) => a.id === z.save!.ability)?.name}</b>}{w?.damage.map((x, i) => <b key={i}>{W(x.dice)} {x.type ? damageName(x.type) : 'Schaden'}</b>)}{w?.heal && <b>heilt {W(w.heal)}</b>}</p>
    {plaetze.length > 1 && <Segmented label="Zauberplatz" value={String(stufe)} onChange={(v) => setStufe(Number(v))} options={plaetze.filter((s) => s.frei > 0).map((s) => ({ value: String(s.stufe), label: `Grad ${s.stufe}` }))} />}
    {attack !== undefined && <Segmented label="Wurf" value={mode} onChange={setMode} options={[{ value: 'nachteil', label: 'Nachteil' }, { value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }]} />}
    {kann && <div className="rd-ziele" role="group" aria-label="Ziele">{alle.map((t) => { const fern = t.m !== undefined && t.m > weit + 0.1; return <button key={t.id} type="button" className={`ist-${t.side}`} aria-pressed={ziele.includes(t.id)} onClick={() => tippe(t.id)}><EntityImage entity={{ kind: 'monster', name: t.name, image: t.image ?? undefined }} size={46} /><span><b>{t.ich ? 'Du selbst' : t.name}</b><small className={fern ? 'fern' : undefined}>{[t.stand, t.m !== undefined && `${meter(t.m)}${fern ? ', zu weit weg' : ''}`].filter(Boolean).join(', ')}</small></span>{ziele.includes(t.id) && <Check aria-hidden />}</button>; })}</div>}
    {z && <Zauberblatt z={z} />}{waffe?.note && <p>{waffe.note}</p>}
  </div></Blende>;
}
export function Zauberblatt({ z }: { z: NonNullable<Teile['buch']>['zauber'][number] }) {
  return <div className="rd-zauberblatt">{z.zeit && <dl><div><dt>Zeit</dt><dd>{z.zeit}</dd></div><div><dt>Reichweite</dt><dd>{z.weite}</dd></div><div><dt>Dauer</dt><dd>{z.dauer}</dd></div><div><dt>Komponenten</dt><dd>{z.teile}</dd></div></dl>}{z.text ? <Markdown text={z.text} /> : <p>Zu diesem Zauber steht hier noch kein Text. Frag deine Spielleitung.</p>}</div>;
}

/** What became of the last deeds. The game master has the last word, and that is what it says. */
export function Taten({ list }: { list: PublicTat[] }) {
  const da = list.filter((t) => t.stand !== 'weg').slice(0, 2);
  if (!da.length) return null;
  return <ul className="rd-taten" aria-label="Deine letzten Taten">{da.map((t) => <li key={t.id} data-stand={t.stand}><b>{t.name}{t.an.length ? ` gegen ${t.an.join(', ')}` : ''}</b><span>{t.stand === 'offen' ? 'liegt bei der Spielleitung' : t.ergebnis}</span></li>)}</ul>;
}
