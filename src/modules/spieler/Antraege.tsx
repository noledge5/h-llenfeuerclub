import { useEffect, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';
import { sound } from '@/core/sound';
import { damageName } from '@/core/rules';
import { Button, IconButton, NumberInput, Segmented } from '@/ui';
import Close from '~icons/lucide/x';
import { ANTRAEGE } from './boot';
import { type Antrag, summeVon } from './tat';
import { bestaetige, entscheide, verwirf } from './taten';
import './spieler.css';

/** What the players did on their phones and what waits for a yes. Stands over every page, because the game master may be anywhere. */
export default function Antraege() {
  const [all] = useSetting<Antrag[]>(ANTRAEGE, []), offen = all.filter((a) => a.stand === 'offen'), n = useRef(offen.length);
  useEffect(() => { if (offen.length > n.current) sound.sfx('schwert'); n.current = offen.length; }, [offen.length]);
  if (!offen.length) return null;
  return <section className="rd-antraege" aria-label="Von den Handys">{offen.slice(0, 3).map((a) => <Karte key={a.id} a={a} />)}{offen.length > 3 && <p>und {offen.length - 3} weitere</p>}</section>;
}
function Karte({ a }: { a: Antrag }) {
  const [wert, setWert] = useState<number | undefined>(), [busy, setBusy] = useState(false), summe = wert ?? summeVon(a), offen = a.ziele.some((z) => z.trifft === null), trifft = a.ziele.some((z) => z.trifft) || (!!a.half && !offen), rettung = a.art === 'rettung' && !!a.dc;
  const los = (fn: () => Promise<void>) => { setBusy(true); void fn().finally(() => setBusy(false)); };
  return <article aria-label={`${a.held}: ${a.name}`}>
    <header><div><b>{a.held}: {a.name}</b>{(a.wurf !== undefined || !!a.gruende.length) && <small>{[a.wurf !== undefined && (a.krit === 'treffer' ? `Natürliche 20, gesamt ${a.wurf}` : a.krit === 'patzer' ? 'Natürliche 1' : `${a.wurf} gewürfelt`), ...a.gruende].filter(Boolean).join(', ')}</small>}</div><IconButton size="klein" icon={Close} label="Zurücknehmen, als wäre nichts gewesen" disabled={busy} onClick={() => los(() => verwirf(a))} /></header>
    {a.ziele.map((z) => <div key={z.key} className="ziel"><span><b>{z.name}</b><small>{z.info}</small></span>{a.art !== 'heilung' && <Segmented label={`${a.name} gegen ${z.name}`} value={z.trifft === null ? '' : z.trifft ? 'ja' : 'nein'} onChange={(v) => void entscheide(a, z.key, v === 'ja')} options={rettung ? [{ value: 'ja', label: 'Trifft' }, { value: 'nein', label: a.half ? 'Halb' : 'Rettet sich' }] : [{ value: 'ja', label: 'Trifft' }, { value: 'nein', label: 'Daneben' }]} />}</div>)}
    <footer>{!!a.teile.length && trifft && <NumberInput label={a.art === 'heilung' ? 'Heilung' : 'Schaden'} value={summe} min={0} max={999} onChange={setWert} />}
      <Button variant={trifft && a.art !== 'heilung' ? 'gefahr' : 'haupt'} disabled={offen || busy} onClick={() => los(() => bestaetige(a, wert))}>{offen ? 'Trifft es?' : !trifft ? 'Weiter' : a.art === 'heilung' ? `${summe} heilen` : a.teile.length ? `${summe} ${a.teile.length === 1 && a.teile[0].typ && wert === undefined ? damageName(a.teile[0].typ) : 'Schaden'} anwenden` : 'Gilt'}</Button></footer>
  </article>;
}
