import { db } from '@/core/db';
import { useSetting } from '@/core/hooks';
import { STARTBILDER, useStartbild } from '@/app/home/Kulisse';
import { toast } from '@/core/store';
import { Button, Meter, Panel, Segmented, Select, Toggle } from '@/ui';

const THEMES = [
  { id: 'nacht', name: 'Nacht', hint: 'Violetter Schiefer und Glut' }, { id: 'pergament', name: 'Pergament', hint: 'Hell, für sonnige Räume' },
  { id: 'tiefenwald', name: 'Tiefenwald', hint: 'Moosgrün und Bernstein' }, { id: 'hochkontrast', name: 'Hochkontrast', hint: 'Schwarz, Weiß, klare Kanten' },
];
export function Appearance() {
  const [theme, setTheme] = useSetting('theme', 'nacht'), [size, setSize] = useSetting('schriftgroesse', 1), [colors, setColors] = useSetting<'normal' | 'sicher'>('farben', 'normal'), [motion, setMotion] = useSetting<'system' | 'ruhig'>('bewegung', 'system'), [power, setPower] = useSetting<'hoch' | 'mittel' | 'niedrig'>('leistung', 'hoch'), [bild, setBild] = useStartbild(), [words, setWords] = useSetting('woerter', true);
  return <>
    <section><h2>Farben</h2><div className="einstellungen-themen">{THEMES.map((t) => <button type="button" key={t.id} aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}><div className="einstellungen-probe" data-theme={t.id} aria-hidden><i /><div><b>Rabengrund</b><u /><s>{['--glut', '--gold', '--gruenspan', '--blut'].map((c) => <em key={c} style={{ '--f': `var(${c})` } as any} />)}</s></div></div><span><b>{t.name}</b><small>{t.hint}</small></span></button>)}</div></section>
    <div className="einstellungen-zwei">
      <Panel title="Lesbarkeit"><div className="stapel" style={{ '--s': '18px' } as any}>
        <div className="feld"><span>Schriftgröße</span><Segmented label="Schriftgröße" value={String(size)} onChange={(v) => setSize(Number(v))} options={[{ value: '0.9', label: 'Klein' }, { value: '1', label: 'Normal' }, { value: '1.15', label: 'Groß' }, { value: '1.3', label: 'Riesig' }]} /><small>Gilt für Seiten und Dialoge. Am Spieltisch zählt der Zoom der Karte.</small></div>
        <div className="feld"><Toggle checked={colors === 'sicher'} onChange={(v) => setColors(v ? 'sicher' : 'normal')}>Farbensicht unterstützen</Toggle><small>Blau und Orange statt Grün und Rot, dazu Muster in Balken und Zeichen an Schaltern.</small><Meter value={60} max={100} color="var(--gut)" label="Beispiel gut" /><Meter value={35} max={100} color="var(--blut)" label="Beispiel Gefahr" /></div></div></Panel>
      <Panel title="Hilfe"><div className="stapel" style={{ '--s': '18px' } as any}><div className="feld"><Toggle checked={words} onChange={setWords}>Begriffe erklären</Toggle><small>Bleibt die Maus auf einem Kürzel wie RK oder TP stehen, sagt dir ein Zettel, was es heißt.</small></div>
        <div className="feld"><Button onClick={() => void db.kv.where('key').startsWith('einstieg:').delete().then(() => toast('Die Schritte stehen beim nächsten Öffnen wieder da.'))}>Erste Schritte wieder zeigen</Button><small>Holt die kurzen Anleitungen zurück, die du mit „Verstanden“ weggeklickt hast.</small></div></div></Panel>
      {STARTBILDER.length > 1 && <Panel title="Startbildschirm"><div className="feld"><Select label="Hintergrund" value={bild} onChange={setBild} options={STARTBILDER} /><small>{STARTBILDER.find((s) => s.value === bild)?.hint}. Bei weniger Bewegung und niedriger Leistung steht das Bild still.</small></div></Panel>}
      <Panel title="Tempo"><div className="stapel" style={{ '--s': '18px' } as any}>
        <div className="feld"><Toggle checked={motion === 'ruhig'} onChange={(v) => setMotion(v ? 'ruhig' : 'system')}>Weniger Bewegung</Toggle><small>Übergänge und Animationen fallen weg. Ohne den Schalter gilt die Einstellung deines Geräts.</small></div>
        <div className="feld"><span>Leistung</span><Segmented label="Leistung" value={power} onChange={setPower} options={[{ value: 'hoch', label: 'Hoch' }, { value: 'mittel', label: 'Mittel' }, { value: 'niedrig', label: 'Niedrig' }]} /><small>{{ hoch: 'Alle Effekte, volles Panorama. Für Computer und neue Tablets.', mittel: 'Weniger Teilchen und ruhigeres Licht. Gut für Tablets.', niedrig: 'Nur das Nötigste. Für ältere Geräte und lange Akkulaufzeit.' }[power]}</small></div></div></Panel>
    </div></>;
}
