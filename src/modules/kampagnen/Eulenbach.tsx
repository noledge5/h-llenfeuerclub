import { useEffect, useRef, useState } from 'react';
import type { Stand } from '@/eulenbach/spielstand';
import { toast, useApp } from '@/core/store';
import { navigate } from '@/core/router';
import { Button, Modal } from '@/ui';
import Lantern from '~icons/game-icons/old-lantern';
import Group from '~icons/lucide/users';
import Import from '~icons/lucide/file-up';

const load = () => Promise.all([import('@/eulenbach'), import('@/eulenbach/spielstand'), import('@/eulenbach/texte'), import('@/eulenbach/helfer')]);
type Preview = { stand: Stand; yes: string[]; no: string[]; file: string };

/** Lu's own adventure: start fresh, or go on where the old helper stopped. */
export function Eulenbach({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [seen, setSeen] = useState<Preview | null>(null), input = useRef<HTMLInputElement>(null);
  // the helper opened in the same browser: its group is offered without any file
  const [found, setFound] = useState<Stand | null>(null);
  useEffect(() => { let on = true; void load().then(([, , , h]) => { if (on) setFound(h.findStand()); }, () => {}); return () => { on = false; }; }, []);
  const take = async () => {
    setError(''); setBusy('Gruppe wird gelesen …');
    try { const [, m, t, h] = await load(), stand = await h.takeStand(); if (stand) setSeen({ stand, file: 'Aus dem DM-Helfer in diesem Browser', ...m.summary(stand, t.SCENES[stand.scene].name) }); else setFound(null); } catch { setError('Der DM-Helfer in diesem Browser lässt sich gerade nicht lesen. Nimm die exportierte Datei.'); }
    setBusy('');
  };
  const read = async (f?: File) => {
    if (!f) return; setError(''); setBusy('Datei wird gelesen …');
    try { const [, m, t] = await load(), stand = m.readStand(await f.text()); setSeen({ stand, file: f.name, ...m.summary(stand, t.SCENES[stand.scene].name) }); } catch (e) { setError(e instanceof Error ? e.message : 'Die Datei lässt sich nicht lesen.'); }
    setBusy('');
  };
  const start = async (stand?: Stand) => {
    setBusy('Karten und Figuren werden gemalt …');
    try {
      const [e, m] = await load(), id = await e.createEulenbach(stand && ((rows, lib) => m.applyStand(rows, stand, lib))), bad = stand ? await m.takeMedia(stand, id) : 0;
      useApp.getState().setCampaign(id); navigate(`m/kampagnen/${id}`); onClose();
      toast(bad ? `Übernommen. ${bad === 1 ? 'Eine Datei' : `${bad} Dateien`} ließ${bad === 1 ? '' : 'en'} sich nicht lesen.` : stand ? 'Euer Spielstand ist da' : '„Die Laterne von Eulenbach“ ist bereit', { tone: bad ? undefined : 'gut' });
    } catch { setError('Das hat nicht geklappt. Vielleicht ist der Speicher des Browsers voll.'); setBusy(''); }
  };
  return <Modal title="Die Laterne von Eulenbach" width={680} onClose={() => { if (!busy) onClose(); }} footer={busy ? <span className="leise" role="status">{busy}</span> : seen ? <><Button onClick={() => setSeen(null)}>Zurück</Button><Button variant="haupt" icon={Import} onClick={() => void start(seen.stand)}>So übernehmen</Button></> : <><Button icon={Import} onClick={() => input.current?.click()}>{found ? 'Aus Datei' : 'Spielstand übernehmen'}</Button><Button variant={found ? undefined : 'haupt'} icon={Lantern} onClick={() => void start()}>Neu beginnen</Button>{found && <Button variant="haupt" icon={Group} onClick={() => void take()}>Eure Gruppe laden</Button>}</>}>
    <input ref={input} type="file" accept=".json,application/json" className="sr" tabIndex={-1} aria-label="Projektdatei wählen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void read(f); }} />
    {seen ? <div className="kampagnen-stand">
      <p className="leise">{seen.file}{seen.stand.savedAt ? `, gespeichert am ${new Date(seen.stand.savedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p>
      <h3>Eure Gruppe</h3><ul className="kampagnen-gruppe">{seen.stand.heroes.map((h) => <li key={h.key}><b>{h.name}</b><span>{h.name !== h.role && `${h.role}, `}{h.summary.split(' · ')[0]}{h.player && `, gespielt von ${h.player}`}</span></li>)}</ul>
      <h3>Kommt mit</h3><ul>{seen.yes.map((t) => <li key={t}>{t}</li>)}</ul>
      <h3>Bleibt im DM-Helfer</h3><ul>{seen.no.map((t) => <li key={t}>{t}</li>)}</ul>
    </div> : <div className="stapel"><p className="kampagnen-unter">Dein Abenteuer für fünf Heldinnen der Stufe 1: zehn Szenen, fünf gemalte Karten, alle Personen, Kämpfe und Handouts.</p>{found && <section className="kampagnen-fund"><h3>Eure Gruppe ist schon da</h3><p>Der DM-Helfer hat sie in diesem Browser gespeichert: {new Intl.ListFormat('de').format(found.heroes.map((h) => h.name))}.</p></section>}<p>{found ? 'Ihr habt auf einem anderen Gerät gespielt?' : 'Ihr spielt schon im DM-Helfer?'} Dort gibt es unter „Vorbereiten“ den Knopf zum Exportieren. Mit dieser Datei machst du hier an derselben Stelle weiter. Der DM-Helfer selbst bleibt, wie er ist.</p></div>}
    {error && <p className="kampagnen-fehler" role="alert">{error}</p>}
  </Modal>;
}
