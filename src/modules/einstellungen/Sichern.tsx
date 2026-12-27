import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '@/core/db';
import { useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast, useApp } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, Field, kindInfo, Panel, Select } from '@/ui';
import Chest from '~icons/game-icons/locked-chest';
import Download from '~icons/lucide/download';
import Upload from '~icons/lucide/upload';
import Folder from '~icons/lucide/folder-open';
import { size, when } from './format';
import { backupToFolder, chooseFolder, folderState, folderSupported, FOLDER, FOLDER_LAST } from './ordner';
import { type Backup as File_, backupName, collect, download, importBackup, type ImportMode, LAST, markBackup, preview, type Preview, readBackup, toJsonFile, toZip } from './sicherung';

export function Backup() {
  const [last] = useSetting(LAST, 0), campaigns = useLiveQuery(async () => (await db.entities.where('kind').equals('campaign').filter((e) => !e.deletedAt).toArray()) as Entity<'campaign'>[], []);
  const active = useApp((s) => s.campaignId), [choice, setChoice] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const scope = choice ?? 'alles', old = Date.now() - last > 7 * 86_400_000;
  const save = async (id: Id | null, format: 'zip' | 'json') => {
    setBusy(true);
    try {
      const b = await collect(id), name = id ? b.data.campaigns.find((c) => c.id === id)?.name ?? 'Kampagne' : 'Höllenfeuerclub';
      if (format === 'zip') download(toZip(b), backupName(name, 'zip'), 'application/zip'); else download(toJsonFile(b), backupName(name, 'json'), 'application/json');
      if (!id && format === 'zip') await markBackup();
      toast('Sicherung liegt in deinen Downloads', { tone: 'gut' });
    } catch (e) { console.error(e); toast('Die Sicherung hat nicht geklappt', { tone: 'gefahr' }); } finally { setBusy(false); }
  };
  return <>
    <section className={`einstellungen-tresor${old ? ' alt' : ''}`}><Chest aria-hidden /><div className="stapel"><h2>{last ? `Zuletzt gesichert: ${when(last)}` : 'Noch nie gesichert'}</h2><p>{old ? 'Alle Kampagnen liegen nur in diesem Browser. Speichere sie als Datei, am besten auf einem Stick oder in deiner Cloud.' : 'Gut so. Einmal pro Woche oder nach jeder Sitzung reicht.'}</p><div className="reihe"><Button variant="haupt" size="gross" icon={Download} disabled={busy} onClick={() => void save(null, 'zip')}>Alles sichern</Button></div></div></section>
    <div className="einstellungen-zwei">
      <Panel title="Weitergeben oder umziehen" icon={Download}><div className="stapel">
        <Field label="Was soll in die Datei?"><Select value={scope} onChange={setChoice} options={[{ value: 'alles', label: 'Alle Kampagnen und Einstellungen' }, ...(campaigns ?? []).map((c) => ({ value: c.id, label: c.id === active ? `${c.name} (aktiv)` : c.name }))]} /></Field>
        <div className="reihe"><Button icon={Download} disabled={busy} onClick={() => void save(scope === 'alles' ? null : scope, 'zip')}>ZIP mit Bildern</Button><Button variant="geist" disabled={busy} onClick={() => void save(scope === 'alles' ? null : scope, 'json')}>JSON ohne Bilder</Button></div>
        <p className="leise">Auf dem anderen Gerät öffnest du diese Seite und spielst die Datei ein. Achtung beim Weitergeben: Geheimnisse sind mit drin. Zeitpunkte bleiben auf diesem Gerät.</p></div></Panel>
      <FolderPanel />
    </div>
    <Import />
  </>;
}

function FolderPanel() {
  const row = useLiveQuery(() => db.kv.get(FOLDER), []), [last] = useSetting(FOLDER_LAST, 0), [busy, setBusy] = useState(false), handle = row?.value as FileSystemDirectoryHandle | undefined;
  const state = useLiveQuery(async () => (handle ? folderState(handle as any) : undefined), [handle, last]);
  const run = async (f: () => Promise<boolean>) => { setBusy(true); try { if (await f()) toast('In den Ordner gesichert', { tone: 'gut' }); } catch (e: any) { if (e?.name !== 'AbortError') { console.warn(e); toast('Der Ordner ist nicht erreichbar', { tone: 'gefahr' }); } } finally { setBusy(false); } };
  return <Panel title="Von selbst in einen Ordner" icon={Folder}><div className="stapel">
    {!folderSupported() ? <p>Dein Browser kann nicht selbst in Ordner schreiben. Mit Chrome oder Edge am Computer geht das, hier nimmst du „Alles sichern“.</p>
      : !handle ? <><p>Wähle einen Ordner, zum Beispiel in deiner Cloud. Danach landet dort jeden Tag und nach jeder Sitzung eine Sicherung.</p><Button icon={Folder} disabled={busy} style={{ alignSelf: 'flex-start' }} onClick={() => void run(async () => { await chooseFolder(); return backupToFolder(true); })}>Ordner wählen</Button></>
        : <><p>Ordner: <b>{handle.name}</b><br />{last ? `Zuletzt: ${when(last)}` : 'Noch nichts geschrieben.'}</p>{state && state !== 'granted' && <p className="geheim">Der Browser möchte neu gefragt werden. Tippe einmal auf „Jetzt sichern“.</p>}<div className="reihe"><Button icon={Download} disabled={busy} onClick={() => void run(() => backupToFolder(true))}>Jetzt sichern</Button><ConfirmButton variant="geist" ask="Nicht mehr sichern?" onConfirm={() => void db.kv.bulkDelete([FOLDER, FOLDER_LAST])}>Ordner trennen</ConfirmButton></div></>}
  </div></Panel>;
}

const MODES: { id: ImportMode; title: string; text: string }[] = [
  { id: 'merge', title: 'Zusammenführen', text: 'Neues kommt dazu. Gibt es einen Eintrag zweimal, gewinnt der neuere.' },
  { id: 'replace', title: 'Ersetzen', text: 'Die Kampagnen werden genau wie in der Datei. Vorher wird ein Zeitpunkt festgehalten, andere Kampagnen bleiben.' },
  { id: 'copy', title: 'Als Kopie daneben', text: 'Nichts wird überschrieben. Die Kampagnen aus der Datei bekommen eigene Einträge.' },
];
function Import() {
  const [file, setFile] = useState<{ name: string; backup: File_; info: Preview } | null>(null), [mode, setMode] = useState<ImportMode>('merge'), [error, setError] = useState(''), [busy, setBusy] = useState(false), [over, setOver] = useState(false);
  const take = async (f?: File | null) => {
    if (!f) return;
    setError(''); setFile(null); setBusy(true);
    try { const backup = readBackup(new Uint8Array(await f.arrayBuffer())); setFile({ name: f.name, backup, info: await preview(backup) }); setMode('merge'); } catch (e: any) { setError(e?.message ?? 'Die Datei lässt sich nicht lesen.'); } finally { setBusy(false); }
  };
  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await importBackup(file.backup, mode), c = r.campaigns[0];
      const app = useApp.getState(); if (c && !(app.campaignId && (await db.entities.get(app.campaignId)))) app.setCampaign(c);
      setFile(null);
      toast(`${r.written} Einträge eingespielt`, { tone: 'gut', action: c ? { label: 'Kampagne ansehen', run: () => navigate(`m/kampagnen/${c}`) } : undefined });
    } catch (e) { console.error(e); setError('Beim Einspielen ging etwas schief, es wurde nichts verändert. Ist noch Speicher frei?'); } finally { setBusy(false); }
  };
  const i = file?.info, here = i?.conflicts.filter((c) => c.newer === 'hier').length ?? 0;
  return <Panel title="Sicherung einspielen" icon={Upload}><div className="stapel" style={{ '--s': '16px' } as any}>
    <label className={`einstellungen-ablage${over ? ' drueber' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}><Upload aria-hidden /><b>{busy ? 'Einen Moment …' : 'ZIP oder JSON hierher ziehen oder antippen'}</b><span>Du siehst zuerst, was drinsteckt. Erst dann wird etwas geändert.</span><input type="file" className="sr" accept=".zip,.json,application/zip,application/json" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {error && <p className="geheim" role="alert">{error}</p>}
    {file && i && <>
      <div><h3>{file.name}</h3><p>Gesichert am {when(file.backup.data.at)}. {i.total} Einträge, {i.assets} Dateien{i.bytes ? ` (${size(i.bytes)})` : ''}.</p></div>
      {!!i.campaigns.length && <ul className="einstellungen-liste">{i.campaigns.map((c) => { const I = kindInfo('campaign').icon; return <li key={c.id}><I className="art" aria-hidden /><div><b>{c.name}</b><small>{c.entries} Einträge</small></div><Chip color={c.exists ? 'var(--gold)' : 'var(--gut)'}>{c.exists ? 'Gibt es hier schon' : 'Neu auf diesem Gerät'}</Chip></li>; })}</ul>}
      <div className="reihe">{i.kinds.slice(0, 14).map((k) => <Chip key={k.kind}>{k.count} {k.count === 1 ? kindInfo(k.kind).one : kindInfo(k.kind).many}</Chip>)}</div>
      {!!i.conflicts.length && <details><summary><b>{i.conflicts.length === 1 ? '1 Eintrag unterscheidet sich' : `${i.conflicts.length} Einträge unterscheiden sich`}</b> (davon {here} hier neuer)</summary><ul className="einstellungen-liste">{i.conflicts.slice(0, 60).map((c) => <li key={c.id}><div><b>{c.name}</b><small>{kindInfo(c.kind).one}</small></div><span>{c.newer === 'hier' ? 'hier neuer' : 'in der Datei neuer'}</span></li>)}</ul></details>}
      <fieldset className="einstellungen-art"><legend>Wie einspielen?</legend>{MODES.map((m) => <label key={m.id}><input type="radio" name="art" checked={mode === m.id} onChange={() => setMode(m.id)} /><span><b>{m.title}</b><small>{m.text}</small></span></label>)}</fieldset>
      <div className="reihe">{mode === 'replace' && i.campaigns.some((c) => c.exists) ? <ConfirmButton disabled={busy} ask="Wirklich ersetzen?" onConfirm={() => void run()}>Ersetzen</ConfirmButton> : <Button variant="haupt" disabled={busy} onClick={() => void run()}>Einspielen</Button>}<Button variant="geist" onClick={() => setFile(null)}>Abbrechen</Button></div>
    </>}
  </div></Panel>;
}
