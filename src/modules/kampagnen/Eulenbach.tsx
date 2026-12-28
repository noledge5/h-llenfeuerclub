import { useEffect, useRef, useState } from 'react';
import type { SavedHero, Stand } from '@/eulenbach/spielstand';
import { toast, useApp } from '@/core/store';
import { navigate } from '@/core/router';
import { Button, Field, Modal, Segmented, TextInput } from '@/ui';
import Lantern from '~icons/game-icons/old-lantern';
import Group from '~icons/lucide/users';
import Import from '~icons/lucide/file-up';

const load = () => Promise.all([import('@/eulenbach'), import('@/eulenbach/spielstand'), import('@/eulenbach/texte'), import('@/eulenbach/helfer')]);
type Helper = Awaited<ReturnType<typeof load>>[1];
type Preview = { stand: Stand; m: Helper; yes: string[]; no: string[]; file: string };

/** Lu's own adventure: start fresh, or go on where the old helper stopped. */
export function Eulenbach({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [seen, setSeen] = useState<Preview | null>(null), input = useRef<HTMLInputElement>(null);
  // the helper opened in the same browser: its group is offered without any file
  const [found, setFound] = useState<{ names: string[]; named: boolean } | null>(null);
  useEffect(() => { let on = true; void load().then(([, m, , h]) => { const s = h.findStand(); if (on && s) setFound({ names: s.heroes.map((x) => m.asPlayed(x).name), named: s.heroes.some((x) => x.given) }); }, () => {}); return () => { on = false; }; }, []);
  const take = async () => {
    setError(''); setBusy('Gruppe wird gelesen …');
    try { const [, m, t, h] = await load(), stand = await h.takeStand(); if (stand) setSeen({ stand, m, file: 'Aus dem DM-Helfer in diesem Browser', ...m.summary(stand, t.SCENES[stand.scene].name) }); else setFound(null); } catch { setError('Der DM-Helfer in diesem Browser lässt sich gerade nicht lesen. Nimm die exportierte Datei.'); }
    setBusy('');
  };
  const read = async (f?: File) => {
    if (!f) return; setError(''); setBusy('Datei wird gelesen …');
    try { const [, m, t] = await load(), stand = m.readStand(await f.text()); setSeen({ stand, m, file: f.name, ...m.summary(stand, t.SCENES[stand.scene].name) }); } catch (e) { setError(e instanceof Error ? e.message : 'Die Datei lässt sich nicht lesen.'); }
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
  const edit = (i: number, patch: Partial<SavedHero>) => setSeen((p) => p && { ...p, stand: { ...p.stand, heroes: p.stand.heroes.map((h, k) => (k === i ? { ...h, ...patch } : h)) } });
  /** a name from the list of the helper brings its player along */
  const name = (i: number, given: string) => { const l = seen!.stand.lost.find((x) => x.given === given && x.player); edit(i, { given, ...(l && !seen!.stand.heroes[i].player ? { player: l.player } : {}) }); };
  const nameless = seen?.stand.heroes.filter((h) => !h.given.trim()).length ?? 0;
  const lost = seen?.stand.lost.filter((l) => !seen.stand.heroes.some((h) => (l.given ? h.given.trim() === l.given : h.player === l.player))) ?? [];
  return <Modal title="Die Laterne von Eulenbach" width={680} onClose={() => { if (!busy) onClose(); }} footer={busy ? <span className="leise" role="status">{busy}</span> : seen ? <><Button onClick={() => setSeen(null)}>Zurück</Button><Button variant="haupt" icon={Import} onClick={() => void start(seen.stand)}>So übernehmen</Button></> : <><Button icon={Import} onClick={() => input.current?.click()}>{found ? 'Aus Datei' : 'Spielstand übernehmen'}</Button><Button variant={found ? undefined : 'haupt'} icon={Lantern} onClick={() => void start()}>Neu beginnen</Button>{found && <Button variant="haupt" icon={Group} onClick={() => void take()}>Eure Gruppe laden</Button>}</>}>
    <input ref={input} type="file" accept=".json,application/json" className="sr" tabIndex={-1} aria-label="Projektdatei wählen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void read(f); }} />
    {seen ? <div className="kampagnen-stand">
      <p className="leise">{seen.file}{seen.stand.savedAt ? `, gespeichert am ${new Date(seen.stand.savedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p>
      <h3>Eure Gruppe</h3>
      {!!nameless && <p>{nameless === seen.stand.heroes.length ? 'Im DM-Helfer stehen hier noch keine Namen.' : `${nameless === 1 ? 'Ein Name fehlt' : `${nameless} Namen fehlen`} noch.`} Trag {nameless === 1 ? 'ihn' : 'sie'} gleich hier ein. Später geht es unter Charakterbögen.</p>}
      {!!lost.length && <p className="kampagnen-verwaist">Diese Namen kennt der DM-Helfer noch, aber ihre Klasse ist nicht mehr in der Gruppe: {new Intl.ListFormat('de').format(lost.map((l) => `${l.given || l.player} (${l.role})`))}.</p>}
      <datalist id="eul-namen">{lost.filter((l) => l.given).map((l) => <option key={l.role + l.given} value={l.given}>{l.role}</option>)}</datalist>
      <ul className="kampagnen-namen">{seen.stand.heroes.map((h, i) => { const p = seen.m.asPlayed(h); return <li key={h.key}>
        <div><b>{p.role}</b><span>{p.summary.split(' · ')[0]}</span><Segmented label={`${p.role}: Heldin oder Held`} value={h.male ? 'm' : 'f'} onChange={(v) => edit(i, { male: v === 'm' })} options={[{ value: 'f', label: 'Heldin' }, { value: 'm', label: 'Held' }]} /></div>
        <Field label="Name"><TextInput value={h.given} onChange={(v) => name(i, v)} placeholder={p.role} maxLength={60} list="eul-namen" aria-label={`Name: ${p.role}`} /></Field><Field label="Gespielt von"><TextInput value={h.player} onChange={(player) => edit(i, { player })} maxLength={60} aria-label={`Gespielt von: ${p.role}`} /></Field>
      </li>; })}</ul>
      <h3>Kommt mit</h3><ul>{seen.yes.map((t) => <li key={t}>{t}</li>)}</ul>
      <h3>Bleibt im DM-Helfer</h3><ul>{seen.no.map((t) => <li key={t}>{t}</li>)}</ul>
    </div> : <div className="stapel"><p className="kampagnen-unter">Dein Abenteuer für fünf Heldinnen der Stufe 1: zehn Szenen, fünf gemalte Karten, alle Personen, Kämpfe und Handouts.</p>{found && <section className="kampagnen-fund"><h3>Eure Gruppe ist schon da</h3><p>Der DM-Helfer hat sie in diesem Browser gespeichert: {new Intl.ListFormat('de').format(found.names)}.{!found.named && ' Namen fehlen dort noch, die trägst du im nächsten Schritt ein.'}</p></section>}<p>{found ? 'Ihr habt auf einem anderen Gerät gespielt?' : 'Ihr spielt schon im DM-Helfer?'} Dort gibt es unter „Vorbereiten“ den Knopf zum Exportieren. Mit dieser Datei machst du hier an derselben Stelle weiter. Der DM-Helfer selbst bleibt, wie er ist.</p></div>}
    {error && <p className="kampagnen-fehler" role="alert">{error}</p>}
  </Modal>;
}
