import { useEffect, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { type FaceCut, guessCut } from '@/core/portrait';
import type { Id } from '@/core/types';
import { Button, Field, Meter, Slider } from '@/ui';
import { PictureCut } from '@/ui/Portraet';
import DropIcon from '~icons/lucide/image-plus';
import { stuecke } from '../sync';
import { STUECK, TAKT, verkleinere } from '../portraet';
import type { Teile } from '../typen';
import { type Bitte, Blende } from './teile';

export interface Bildziel { id: Id; name: string; image?: Id | null; /** a companion instead of the hero */ begleiter?: boolean }
const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The own hero's picture, big, and the way to a new one: choose, move the face into the circle, send, wait for the yes. */
export function PortraetBlende({ ziel, teile, bitte, onClose }: { ziel: Bildziel; teile: Partial<Teile>; bitte: Bitte; onClose: () => void }) {
  const url = useAssetUrl(ziel.image), darf = teile.runde!.du.rechte.portraet, p = teile.portraet, input = useRef<HTMLInputElement>(null);
  const [bild, setBild] = useState<{ blob: Blob; url: string } | null>(null), [cut, setCut] = useState<FaceCut>({ x: 0.5, y: 0.5, zoom: 1 }), [weg, setWeg] = useState<{ id: string; anteil: number } | null>(null), [fehler, setFehler] = useState(''), da = useRef(true);
  useEffect(() => { da.current = true; return () => { da.current = false; }; }, []);
  useEffect(() => () => { if (bild) URL.revokeObjectURL(bild.url); }, [bild]);
  const wartet = p?.fuer === ziel.id && p.stand === 'offen', angekommen = !!weg && p?.id === weg.id;
  useEffect(() => { if (angekommen) { setWeg(null); setBild(null); } }, [angekommen]);
  // everything is sent, but no word that it arrived
  useEffect(() => { if (!weg || weg.anteil < 1) return; const x = setTimeout(() => { setWeg(null); setFehler('Das Bild kam nicht an. Versuch es noch einmal.'); }, 10_000); return () => clearTimeout(x); }, [weg?.id, weg?.anteil]);
  const nimm = async (f: Blob) => { setFehler(''); try { const v = await verkleinere(f); setCut(guessCut(v.w, v.h)); setBild({ blob: v.blob, url: URL.createObjectURL(v.blob) }); } catch { setFehler('Dieses Bild lässt sich nicht lesen. Nimm ein anderes, zum Beispiel ein Foto oder ein Bildschirmfoto.'); } };
  const schicke = async () => {
    if (!bild) return;
    const id = crypto.getRandomValues(new Uint32Array(3)).join('-'), parts = await stuecke(bild.blob, (STUECK * 3) / 4); setFehler(''); setWeg({ id, anteil: 0 });
    for (let i = 0; i < parts.length; i++) {
      if (!bitte({ a: 'bild', id, fuer: ziel.id, i, n: parts.length, type: bild.blob.type, b: parts[i], cut: i === parts.length - 1 ? cut : undefined })) { if (da.current) { setWeg(null); setFehler('Die Verbindung ist abgerissen. Versuch es noch einmal.'); } return; }
      if (da.current) setWeg({ id, anteil: (i + 1) / parts.length }); await warte(TAKT);
    }
  };
  const wahl = <input ref={input} type="file" accept="image/*" className="sr" tabIndex={-1} aria-label="Bild wählen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void nimm(f); }} />;
  return <Blende title={ziel.name} onClose={onClose} footer={!darf ? undefined : <div className="rd-tatfuss">{bild ? <><Button variant="haupt" size="gross" disabled={!!weg} onClick={() => void schicke()}>{weg ? 'Wird geschickt' : 'Abschicken'}</Button><Button variant="geist" disabled={!!weg} onClick={() => input.current?.click()}>Anderes Bild</Button></>
    : <Button variant={wartet ? 'normal' : 'haupt'} size="gross" onClick={() => input.current?.click()}>{wartet ? 'Doch ein anderes Bild' : 'Neues Bild wählen'}</Button>}</div>}>
    <div className="rd-tat rd-portraet">{wahl}
      {bild ? <><PictureCut url={bild.url} cut={cut} onChange={(c) => !weg && setCut((o) => ({ ...o, ...c }))} />{weg ? <Meter value={weg.anteil} max={1} label="Übertragung" /> : <Field label="Näher heran"><Slider label="Näher heran" min={1} max={5} step={0.05} value={cut.zoom} onChange={(zoom) => setCut((o) => ({ ...o, zoom }))} /></Field>}<p>Zieh das Gesicht in den Kreis. So sieht deine Figur auf der Karte und im Kampf aus.</p></>
        : <>{url ? <img className="gross" src={url} alt={`Porträt von ${ziel.name}`} /> : <div className="rd-ohnebild"><DropIcon aria-hidden /><span>Noch kein eigenes Bild</span></div>}
          {wartet ? <p role="status">Dein neues Bild liegt bei der Spielleitung.</p> : p?.fuer === ziel.id && p.stand === 'nein' ? <p role="status">Dieses Bild hat die Spielleitung nicht genommen. Schick gern ein anderes.</p> : p?.fuer === ziel.id && url ? <p role="status">{ziel.begleiter ? `So sehen jetzt alle ${ziel.name}.` : 'So sehen jetzt alle deine Figur.'}</p> : darf && <p>Nimm ein Bild von deinem Handy. Deine Spielleitung schaut es sich an, bevor es alle sehen.</p>}</>}
      {fehler && <p role="alert" className="portraet-fehler">{fehler}</p>}
    </div></Blende>;
}
