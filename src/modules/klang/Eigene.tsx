import { type DragEvent, useRef, useState } from 'react';
import Upload from '~icons/lucide/upload'; import Folder from '~icons/lucide/folder-up'; import Play from '~icons/lucide/play'; import Stop from '~icons/lucide/square'; import Trash from '~icons/lucide/trash'; import Notes from '~icons/game-icons/musical-notes';
import { saveAsset } from '@/core/assets';
import { createEntity, deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, IconButton, Panel, SearchInput, Select, Slider, TextInput } from '@/ui';
import { AMBIENCE, EFFECTS, MOODS } from './catalog';
import { playFx, playMusic, setLayer, useKlang } from './engine';
import { type FileChannel, guessFile } from './names';

const AUDIO = /\.(mp3|ogg|oga|opus|wav|m4a|aac|flac|webm|weba)$/i;
export const isAudio = (f: File) => f.type.startsWith('audio/') || AUDIO.test(f.name);
const seconds = (f: File) => new Promise<number | undefined>((res) => { const a = new Audio(), u = URL.createObjectURL(f), end = (x?: number) => { clearTimeout(t); URL.revokeObjectURL(u); res(x); }; const t = setTimeout(() => end(), 4000); a.preload = 'metadata'; a.onloadedmetadata = () => end(Number.isFinite(a.duration) ? a.duration : undefined); a.onerror = () => end(); a.src = u; });
/** files and whole folders of a drop, with their paths */
async function dropped(e: DragEvent): Promise<{ file: File; path: string }[]> {
  const out: { file: File; path: string }[] = [], roots = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as FileSystemEntry[], plain = [...e.dataTransfer.files];
  const walk = async (x: FileSystemEntry): Promise<void> => {
    if (x.isFile) { const file = await new Promise<File>((ok, no) => (x as FileSystemFileEntry).file(ok, no)); out.push({ file, path: x.fullPath.replace(/^\//, '') }); return; }
    const reader = (x as FileSystemDirectoryEntry).createReader(); for (;;) { const part = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no)); if (!part.length) break; for (const p of part) await walk(p); }
  };
  if (!roots.length) return plain.map((file) => ({ file, path: file.name })); for (const r of roots) await walk(r); return out;
}
export async function addFiles(list: { file: File; path: string }[], campaign: string | null, progress?: (n: number, of: number) => void) {
  const good = list.filter((x) => isAudio(x.file)); let n = 0; const made: Entity<'sound'>[] = [];
  for (const { file, path } of good) { const sec = await seconds(file), g = guessFile(path, sec), asset = await saveAsset(file, { name: g.name, tags: ['klang', g.channel] }); made.push(await createEntity('sound', { name: g.name, campaignId: campaign, source: 'eigen', data: { type: 'datei', assetId: asset.id, channel: g.channel, slot: null, volume: 1, seconds: sec } })); progress?.(++n, good.length); }
  return { made, skipped: list.length - good.length };
}

const CHANNEL_OPTIONS: { value: FileChannel; label: string }[] = [{ value: 'musik', label: 'Musik' }, { value: 'umgebung', label: 'Umgebung' }, { value: 'effekt', label: 'Effekt' }, { value: 'stimme', label: 'Stimme' }];
const SLOTS: Record<FileChannel, { value: string; label: string }[]> = { musik: MOODS.map((m) => ({ value: m.id, label: m.name })), umgebung: AMBIENCE.map((m) => ({ value: m.id, label: m.name })), effekt: EFFECTS.map((m) => ({ value: m.id, label: m.name })), stimme: [] };

export function Eigene({ openId }: { openId?: string }) {
  const campaign = useCampaignId(), all = useEntities('sound', { filter: (e) => e.data.type === 'datei' }) as Entity<'sound'>[] | undefined, [q, setQ] = useState(''), [busy, setBusy] = useState(''), [over, setOver] = useState(false), files = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null), s = useKlang();
  const take = async (list: { file: File; path: string }[]) => {
    if (!list.length || busy) return; setBusy('Liest die Dateien'); try { const { made, skipped } = await addFiles(list, campaign, (n, of) => setBusy(`${n} von ${of} gespeichert`)); if (made.length) toast(`${made.length} ${made.length === 1 ? 'Klang' : 'Klänge'} hinzugefügt.${skipped ? ` ${skipped} andere Dateien übersprungen.` : ''}`, { tone: 'gut' }); else toast('Darin war keine Audiodatei. Es gehen MP3, OGG, WAV, M4A und FLAC.', { tone: 'warnung' }); } catch (e) { toast(`Speichern ging nicht: ${(e as Error).message}`, { tone: 'gefahr' }); } finally { setBusy(''); }
  };
  const input = (l: FileList | null) => void take([...(l ?? [])].map((file) => ({ file, path: file.webkitRelativePath || file.name })));
  const hits = (all ?? []).filter((e) => !q || e.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(b.id === openId) - Number(a.id === openId));
  const listen = (e: Entity<'sound'>) => (e.data.channel === 'musik' ? void playMusic(s.music?.id === e.id ? null : e.id) : e.data.channel === 'umgebung' ? setLayer(e.id, s.layers.some((l) => l.id === e.id) ? 0 : 0.65) : playFx(e.id));
  return <div className="stapel" style={{ gap: 16 }}>
    <div className={`kl-ablage${over ? ' drauf' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void dropped(e).then(take); }}>
      <Notes aria-hidden /><div><h2>{busy || 'Dateien oder ganze Ordner hierher ziehen'}</h2><p>Ordnername, Dateiname und Länge entscheiden, ob etwas Musik, Umgebung, Effekt oder Stimme wird. Du kannst es danach ändern.</p></div>
      <div className="reihe"><Button variant="haupt" icon={Upload} disabled={!!busy} onClick={() => files.current?.click()}>Dateien wählen</Button><Button icon={Folder} disabled={!!busy} onClick={() => folder.current?.click()}>Ordner wählen</Button></div>
      <input ref={files} type="file" accept="audio/*" multiple hidden onChange={(e) => { input(e.target.files); e.target.value = ''; }} /><input ref={folder} type="file" multiple hidden {...({ webkitdirectory: '' } as any)} onChange={(e) => { input(e.target.files); e.target.value = ''; }} />
    </div>
    {all && !all.length ? <EmptyState icon={Notes} title="Noch keine eigenen Klänge">Deine Dateien bleiben auf diesem Gerät.</EmptyState> : <Panel title={`Eigene Klänge (${all?.length ?? 0})`} actions={<div style={{ width: 220 }}><SearchInput value={q} onChange={setQ} /></div>}>
      <div className="kl-dateien">{hits.slice(0, 200).map((e) => { const c = e.data.channel ?? 'musik', put = (data: Partial<Entity<'sound'>['data']>) => void updateEntity<'sound'>(e.id, { data }); return <div key={e.id} className={`kl-datei${e.id === openId ? ' an' : ''}`}>
        <IconButton icon={s.music?.id === e.id || s.layers.some((l) => l.id === e.id) ? Stop : Play} label={s.music?.id === e.id || s.layers.some((l) => l.id === e.id) ? `${e.name} ausblenden` : `${e.name} anhören`} onClick={() => listen(e)} />
        <TextInput aria-label="Name" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} />
        <Select label="Art" value={c} options={CHANNEL_OPTIONS} onChange={(channel) => put({ channel, slot: null })} />
        {SLOTS[c].length ? <Select label="Ersetzt eingebauten Klang" value={e.data.slot ?? ''} empty="Ersetzt nichts" options={SLOTS[c].map((o) => ({ ...o, label: `Ersetzt ${o.label}` }))} onChange={(x) => put({ slot: x || null })} /> : <span className="leise">Senkt die Musik</span>}
        <Slider label={`Lautstärke von ${e.name}`} min={0} max={1.5} step={0.05} value={e.data.volume ?? 1} onChange={(volume) => put({ volume })} />
        <ConfirmButton size="klein" icon={Trash} aria-label={`${e.name} löschen`} onConfirm={() => { void deleteEntity(e.id); toast(`„${e.name}“ gelöscht.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div>; })}</div>
      {hits.length > 200 && <p className="leise">200 von {hits.length}. Suche nach dem Namen, um den Rest zu sehen.</p>}
    </Panel>}
  </div>;
}
