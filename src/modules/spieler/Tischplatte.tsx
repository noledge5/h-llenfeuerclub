import { Suspense, useEffect, useRef, useState } from 'react';
import { useEntity, useSetting } from '@/core/hooks';
import type { Id } from '@/core/types';
import { Button, Field, IconButton, NumberInput, Slider, Toggle } from '@/ui';
import Up from '~icons/lucide/arrow-up'; import Down from '~icons/lucide/arrow-down'; import Left from '~icons/lucide/arrow-left'; import Right from '~icons/lucide/arrow-right'; import Turn from '~icons/lucide/rotate-cw';
import { MapView } from './Buehne';
import { ausschnitt, heldenMitte, KARTE_CM, platz, ppcAusZoll, schiebeTisch, setzeTisch, TISCH, TISCHMASS, type Tischmass } from './tischmass';

export const useTisch = (): Tischmass => ({ ...TISCHMASS, ...useSetting<Partial<Tischmass>>(TISCH, {})[0] });
const useFenster = () => { const [s, set] = useState({ w: innerWidth, h: innerHeight }); useEffect(() => { const f = () => set({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return s; };

/** The map in true size on the players' window. Drag or arrow keys move it, nothing else does. */
export function Tischplatte({ mapId }: { mapId: Id }) {
  const t = useTisch(), f = useFenster(), map = useEntity<'map'>(mapId), griff = useRef<{ x: number; y: number } | null>(null), [messen, setMessen] = useState(false);
  const m = map && platz(map), a = m && ausschnitt(t, f.w, f.h, m), px = (t.ppc ?? 38) * t.feld;
  /** a way on the screen as a way on the turned map */
  const weg = (x: number, y: number) => { let [dx, dy] = [x, y]; for (let i = 0; i < t.drehung; i++) [dx, dy] = [dy, -dx]; return [dx, dy] as const; };
  useEffect(() => {
    if (!m || !a) return;
    const key = (e: KeyboardEvent) => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (d && !(e.target as Element).closest?.('input')) { const [x, y] = weg(d[0] * 2, d[1] * 2); void setzeTisch({ mitte: { mapId: m.id, x: a.x, y: a.y } }).then(() => schiebeTisch(m, x, y)); } else if (e.key.toLowerCase() === 'm') setMessen(true); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [m?.id, a?.x, a?.y, t.drehung]);
  if (!m || !a || !MapView) return null;
  return <div className="rd-platte" onPointerDown={(e) => { griff.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerUp={(e) => { const g = griff.current; griff.current = null; if (!g || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8) return; const [x, y] = weg((g.x - e.clientX) / px, (g.y - e.clientY) / px); void setzeTisch({ mitte: { mapId: m.id, x: a.x + x, y: a.y + y } }); }}>
    <div style={{ width: a.W, height: a.H, transform: `translate(-50%, -50%) rotate(${t.drehung * 90}deg)` }}><Suspense fallback={null}><MapView mapId={mapId} role="spieler" interactive={false} drei={false} camera={{ x: a.x, y: a.y, zoom: a.cols }} /></Suspense></div>
    {(t.ppc === null || messen) && <Messen t={t} zu={() => setMessen(false)} />}
  </div>;
}
/** Every bank card in the world is 8.56 cm wide, so a card measures the screen better than any data sheet. */
function Messen({ t, zu }: { t: Tischmass; zu: () => void }) {
  const [ppc, setPpc] = useState(t.ppc ?? 38), [zoll, setZoll] = useState<number>(0);
  return <div className="rd-messen" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}><section className="stapel">
    <h2>Wie groß ist dieser Bildschirm?</h2><p>Leg eine Bankkarte auf den Rahmen und zieh den Regler, bis er genau so breit ist wie die Karte.</p>
    <div className="rd-karterahmen" style={{ width: ppc * KARTE_CM, height: ppc * 5.4 }}><span>8,56 cm</span></div>
    <Slider label="Breite des Rahmens" min={8} max={90} step={0.1} value={ppc} onChange={setPpc} />
    <Field label="Oder die Bilddiagonale in Zoll" hint="Steht auf der Verpackung. Gilt, wenn das Fenster den ganzen Bildschirm nutzt."><NumberInput label="Bilddiagonale in Zoll" min={0} max={120} value={zoll} onChange={(v) => { setZoll(v); if (v >= 7) setPpc(ppcAusZoll(v, screen.width, screen.height)); }} /></Field>
    <Button variant="haupt" size="gross" onClick={() => { void setzeTisch({ ppc }); zu(); }}>Passt</Button>
  </section></div>;
}
/** The switches at the game master's desk. */
export function TischRegie({ mapId }: { mapId: Id }) {
  const t = useTisch(), map = useEntity<'map'>(mapId); if (!map) return null;
  const m = platz(map), los = (x: number, y: number) => () => { for (let i = 0; i < t.drehung; i++) [x, y] = [y, -x]; void schiebeTisch(m, x, y); };
  return <div className="rd-tischregie"><Toggle checked={t.an} onChange={(an) => void setzeTisch({ an })}>In echter Größe, der Bildschirm liegt auf dem Tisch</Toggle>
    {t.an && <div className="reihe">{t.ppc === null ? <p className="rd-band">Auf dem Beamerfenster steht jetzt ein Rahmen. Miss ihn einmal mit einer Bankkarte aus, dann passen eure Figuren auf die Felder.</p> : <>
      <IconButton size="klein" icon={Left} label="Ausschnitt nach links" onClick={los(-3, 0)} /><IconButton size="klein" icon={Up} label="Ausschnitt nach oben" onClick={los(0, -3)} /><IconButton size="klein" icon={Down} label="Ausschnitt nach unten" onClick={los(0, 3)} /><IconButton size="klein" icon={Right} label="Ausschnitt nach rechts" onClick={los(3, 0)} />
      <Button size="klein" onClick={() => void setzeTisch({ mitte: { mapId, ...heldenMitte(map.data) } })}>Zu den Helden</Button><Button size="klein" icon={Turn} onClick={() => void setzeTisch({ drehung: (t.drehung + 1) % 4 })}>Drehen</Button>
      <span className="rd-feldmass"><NumberInput label="Zentimeter je Feld" min={1} max={6} step={0.1} value={t.feld} onChange={(feld) => void setzeTisch({ feld })} />cm je Feld</span><Button size="klein" variant="geist" onClick={() => void setzeTisch({ ppc: null })}>Neu ausmessen</Button></>}</div>}
  </div>;
}
