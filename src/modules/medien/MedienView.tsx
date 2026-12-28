import { useLiveQuery } from 'dexie-react-hooks';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { saveAsset, useAssets, useAssetUrl } from '@/core/assets';
import { createEntity, db } from '@/core/db';
import { useCampaignId } from '@/core/hooks';
import { setPortrait } from '@/core/portrait';
import type { ModuleViewProps } from '@/core/registry';
import { navigate, openEntity } from '@/core/router';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Asset, Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, Drawer, EmptyState, EntityChip, EntityPicker, Field, IconButton, LinkButton, Meter, NumberInput, Page, PageHead, SearchInput, Segmented, Select, TagsInput, TextInput } from '@/ui';
import Camera from '~icons/game-icons/photo-camera';
import Note from '~icons/game-icons/musical-notes';
import Papers from '~icons/game-icons/papers';
import Upload from '~icons/lucide/upload';
import FolderUp from '~icons/lucide/folder-up';
import Folder from '~icons/lucide/folder';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash';
import Copyright from '~icons/lucide/copyright';
import Twins from '~icons/lucide/copy-check';
import Faces from '~icons/lucide/scan-face';
import Shrink from '~icons/lucide/shrink';
import Swap from '~icons/lucide/replace';
import Save from '~icons/lucide/download';
import MapIcon from '~icons/lucide/map';
import Screen from '~icons/lucide/monitor-up';
import Doc from '~icons/lucide/file-text';
import { Credits } from './Credits';
import { Portraits } from './Portraits';
import { type Found, fromDrop, fromInput, importFiles, lookOf, removeAsset, shrinkAsset, swapAsset } from './files';
import { duplicateGroups, formatSize, guessCols, mapGrid, type MediaKind, mediaKind, usageOf } from './usage';
import './medien.css';

const LICENSES = ['Selbst gemacht', 'Gemeinfrei (CC0)', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-NC 4.0', 'Gekauft', 'Nur für unsere Runde'];
type Filter = 'alle' | MediaKind | 'favorit' | 'ohne-lizenz' | 'unbenutzt';

export default function MedienView({ id }: ModuleViewProps) { return id === 'quellen' ? <Credits /> : id === 'portraits' ? <Portraits /> : <Library openId={id} />; }

function Library({ openId }: { openId?: Id }) {
  const all = useAssets(), entities = useLiveQuery(() => db.entities.toArray()), usage = useMemo(() => usageOf((all ?? []).map((a) => a.id), entities ?? []), [all, entities]);
  const [q, setQ] = useState(''), [filter, setFilter] = useState<Filter>('alle'), [folder, setFolder] = useState<string | null>(null), [tag, setTag] = useState(''), [limit, setLimit] = useState(120);
  const [over, setOver] = useState(false), [busy, setBusy] = useState<[number, number] | null>(null), [twins, setTwins] = useState<Id[][] | null>(null), [quota, setQuota] = useState<StorageEstimate>();
  const files = useRef<HTMLInputElement>(null), dir = useRef<HTMLInputElement>(null);
  useEffect(() => { void navigator.storage?.estimate?.().then(setQuota); }, [all?.length]);
  const take = async (list: Found[]) => {
    if (!list.length) return;
    setBusy([0, list.length]);
    try { const r = await importFiles(list, folder || undefined, (n) => setBusy([n, list.length])); toast(`${r.fresh === 1 ? 'Eine Datei' : `${r.fresh} Dateien`} aufgenommen${r.known ? `, ${r.known} schon vorhanden` : ''}`, { tone: 'gut' }); }
    catch (x) { toast(`Import abgebrochen: ${(x as Error).message}`, { tone: 'gefahr' }); } finally { setBusy(null); }
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => { if (e.target.files) void take(fromInput(e.target.files)); e.target.value = ''; };
  const folders = useMemo(() => { const m = new Map<string, number>(); for (const a of all ?? []) if (a.folder) m.set(a.folder, (m.get(a.folder) ?? 0) + 1); return [...m].sort((a, b) => a[0].localeCompare(b[0], 'de')); }, [all]);
  const tags = useMemo(() => [...new Set((all ?? []).flatMap((a) => a.tags))].sort((a, b) => a.localeCompare(b, 'de')), [all]);
  const s = q.trim().toLowerCase();
  const list = (all ?? []).filter((a) => (folder === null || (a.folder ?? '') === folder) && (!tag || a.tags.includes(tag)) && (!s || `${a.name} ${a.tags.join(' ')} ${a.folder ?? ''} ${a.source ?? ''}`.toLowerCase().includes(s)) && (filter === 'alle' || (filter === 'favorit' ? a.favorite : filter === 'ohne-lizenz' ? !a.license : filter === 'unbenutzt' ? !usage.has(a.id) : mediaKind(a) === filter)));
  const shown = list.slice(0, limit), pics = shown.filter((a) => mediaKind(a) === 'bild'), rest = shown.filter((a) => mediaKind(a) !== 'bild');
  const chosen = all?.find((a) => a.id === openId), size = (all ?? []).reduce((n, a) => n + a.size, 0);
  const search = async () => {
    const rows = [];
    for (const a of all ?? []) rows.push({ id: a.id, hash: a.hash, look: mediaKind(a) === 'bild' ? await lookOf(a) : undefined, ratio: a.w && a.h ? a.w / a.h : 1 });
    const g = duplicateGroups(rows); setTwins(g); if (!g.length) toast('Keine doppelten Dateien gefunden', { tone: 'gut' });
  };
  const merge = async (g: Id[]) => {
    const l = g.map((x) => all!.find((y) => y.id === x)!).filter(Boolean).sort((a, b) => (b.w ?? 0) - (a.w ?? 0) || a.createdAt - b.createdAt);
    for (const old of l.slice(1)) await swapAsset(old, l[0], true);
    setTwins((t) => t?.filter((y) => y !== g) ?? null); toast(`Zusammengelegt zu „${l[0].name}“`, { tone: 'gut' });
  };
  return <div className={`md-flaeche${over ? ' offen' : ''}`} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); void fromDrop(e.dataTransfer).then(take); }}><Page>
    <PageHead icon={Camera} title="Medien" lead="Bilder, Klänge und Dokumente für alle Kampagnen" actions={<><LinkButton href="#/m/medien/quellen" icon={Copyright}>Quellen und Lizenzen</LinkButton><LinkButton href="#/m/medien/portraits" icon={Faces}>Porträts zuordnen</LinkButton><Button icon={FolderUp} onClick={() => dir.current?.click()}>Ordner</Button><Button variant="haupt" icon={Upload} onClick={() => files.current?.click()}>Dateien aufnehmen</Button></>} />
    <input ref={files} type="file" multiple className="sr" tabIndex={-1} aria-label="Dateien wählen" onChange={pick} /><input ref={dir} type="file" multiple className="sr" tabIndex={-1} aria-label="Ordner wählen" onChange={pick} {...({ webkitdirectory: '' } as any)} />
    {busy && <div role="status"><p>{busy[0]} von {busy[1]} Dateien</p><Meter value={busy[0]} max={busy[1]} label="Import" /></div>}
    {all && !all.length ? <EmptyState icon={Camera} title="Noch keine Dateien" action={<Button variant="haupt" icon={Upload} onClick={() => files.current?.click()}>Dateien aufnehmen</Button>}>Zieh Bilder, Musik oder ganze Ordner hierher. Alles bleibt auf diesem Gerät.</EmptyState> : <div className="md-regal">
      <aside className="stapel">
        <div className="md-ordner"><button type="button" aria-pressed={folder === null} onClick={() => setFolder(null)}><Camera aria-hidden />Alles<span>{all?.length ?? 0}</span></button>{folders.map(([f, n]) => <button type="button" key={f} aria-pressed={folder === f} onClick={() => setFolder(f)}><Folder aria-hidden /><b>{f}</b><span>{n}</span></button>)}</div>
        {folder && <Field label="Ordner umbenennen"><TextInput value={folder} wait={900} onChange={async (v) => { const to = v.trim(); if (!to || to === folder) return; await db.assets.filter((a) => a.folder === folder).modify({ folder: to }); setFolder(to); }} /></Field>}
        <div className="md-platz"><span>{formatSize(size)} in Dateien</span>{quota?.quota ? <><Meter value={quota.usage ?? 0} max={quota.quota} label="Belegter Speicher" /><span className="leise">{formatSize(quota.usage ?? 0)} von {formatSize(quota.quota)} auf diesem Gerät belegt</span></> : null}<Button size="klein" icon={Twins} onClick={() => void search()}>Doppelte suchen</Button></div>
      </aside>
      <div className="stapel" style={{ '--s': '16px' } as any}>
        <div className="reihe"><div style={{ flex: '1 1 220px' }}><SearchInput value={q} onChange={setQ} placeholder="Datei suchen" /></div>{!!tags.length && <Select label="Schlagwort" className="md-wahl" value={tag} empty="Alle Schlagwörter" onChange={setTag} options={tags.map((t) => ({ value: t, label: t }))} />}</div>
        <div><Segmented label="Art" value={filter} onChange={setFilter} options={[{ value: 'alle', label: 'Alle' }, { value: 'bild', label: 'Bilder' }, { value: 'ton', label: 'Klänge' }, { value: 'dokument', label: 'Dokumente' }, { value: 'favorit', label: 'Favoriten' }, { value: 'ohne-lizenz', label: 'Ohne Lizenz' }, { value: 'unbenutzt', label: 'Unbenutzt' }]} /></div>
        {!!twins?.length && <section className="md-doppelt"><div className="reihe"><h2>{twins.length === 1 ? 'Ein doppelter Fund' : `${twins.length} doppelte Funde`}</h2><Button size="klein" className="rechts" onClick={() => setTwins(null)}>Schließen</Button></div>{twins.map((g) => <div className="reihe" key={g[0]}>{g.map((x) => { const a = all?.find((y) => y.id === x); return a && <button type="button" key={x} className="md-zwilling" onClick={() => navigate(`m/medien/${x}`)}><Preview a={a} /><span>{a.name}<small>{formatSize(a.size)}</small></span></button>; })}<Button size="klein" onClick={() => void merge(g)}>Größte behalten</Button></div>)}</section>}
        {!!pics.length && <div className="md-wand">{pics.map((a) => { const r = Math.max(0.55, Math.min(2.6, a.w && a.h ? a.w / a.h : 1)); return <button type="button" key={a.id} className="md-bild" style={{ flexGrow: r, flexBasis: r * 172 }} aria-pressed={a.id === openId} onClick={() => navigate(`m/medien/${a.id}`)}><Preview a={a} />{a.favorite && <Star className="md-stern" aria-label="Favorit" />}<span>{a.name}</span></button>; })}<i className="md-rest" /></div>}
        {rest.map((a) => <div className="md-zeile" key={a.id}><span className="md-zeichen">{mediaKind(a) === 'ton' ? <Note aria-hidden /> : <Papers aria-hidden />}</span><button type="button" onClick={() => navigate(`m/medien/${a.id}`)}><b>{a.name}</b><small>{formatSize(a.size)}{a.license ? `, ${a.license}` : ''}</small></button>{mediaKind(a) === 'ton' && <Player a={a} />}</div>)}
        {all && !list.length && <p className="leise">Nichts passt zu dieser Auswahl.</p>}
        {list.length > limit && <Button onClick={() => setLimit(limit + 120)}>Weitere {Math.min(120, list.length - limit)} zeigen</Button>}
      </div>
    </div>}
    <datalist id="md-lizenzen">{LICENSES.map((l) => <option key={l} value={l} />)}</datalist><datalist id="md-ordner">{folders.map(([f]) => <option key={f} value={f} />)}</datalist>
  </Page>{chosen && <Details key={chosen.id} a={chosen} used={usage.get(chosen.id) ?? []} />}</div>;
}
function Preview({ a }: { a: Asset }) { const url = useAssetUrl(a.id); return mediaKind(a) === 'bild' ? (url ? <img src={url} alt="" loading="lazy" /> : null) : mediaKind(a) === 'ton' ? <Note aria-hidden /> : <Doc aria-hidden />; }
function Player({ a }: { a: Asset }) { const url = useAssetUrl(a.id); return url ? <audio controls preload="none" src={url} aria-label={a.name} /> : null; }
function SuggestInput({ label, list, value, onChange, placeholder }: { label: string; list: string; value?: string; onChange: (v: string) => void; placeholder?: string }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  return <Field label={label}><input className="eingabe" list={list} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== (value ?? '')) onChange(v.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></Field>;
}

const FIGURES = ['npc', 'monster', 'character'] as const;
function Details({ a, used }: { a: Asset; used: Entity<any>[] }) {
  const cid = useCampaignId(), url = useAssetUrl(a.id), kind = mediaKind(a), [cols, setCols] = useState(guessCols(a.w ?? 2100)), [asMap, setAsMap] = useState(false), swap = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Asset>) => void db.assets.update(a.id, p), g = a.w && a.h ? mapGrid(a.w, a.h, cols) : null;
  const close = () => navigate('m/medien'), many = used.length === 1 ? 'einem Eintrag' : `${used.length} Einträgen`;
  const remove = async () => { const copy = { ...a }; close(); await removeAsset(a.id); toast(`„${a.name}“ gelöscht`, { action: { label: 'Rückgängig', run: () => void db.assets.put(copy) } }); };
  const shrink = async () => { try { const n = await shrinkAsset(a, 2048); if (n) { toast(`${formatSize(a.size - n.size)} gespart`, { tone: 'gut' }); navigate(`m/medien/${n.id}`, true); } else toast('Das Bild ist schon so klein wie möglich'); } catch (x) { toast(`Umwandeln geht nicht: ${(x as Error).message}`, { tone: 'gefahr' }); } };
  return <Drawer title={a.name} onClose={close} width={520}><div className="stapel" style={{ '--s': '16px' } as any}>
    {kind === 'bild' ? <div className="md-gross">{url && <img src={url} alt={a.name} />}{asMap && g && <svg viewBox={`0 0 ${g.w} ${g.h}`} preserveAspectRatio="none" aria-hidden><path d={`${Array.from({ length: Math.floor(g.w) + 1 }, (_, i) => `M${i} 0V${g.h}`).join('')}${Array.from({ length: Math.floor(g.h) + 1 }, (_, i) => `M0 ${i}H${g.w}`).join('')}`} /></svg>}</div> : kind === 'ton' ? <Player a={a} /> : url && <a className="knopf" href={url} target="_blank" rel="noreferrer"><Doc aria-hidden />Dokument ansehen</a>}
    <div className="reihe"><Chip>{formatSize(a.size)}</Chip>{a.w && <Chip>{a.w} × {a.h} Pixel</Chip>}<Chip>{a.type.split('/')[1] || 'Datei'}</Chip><IconButton icon={Star} label={a.favorite ? 'Kein Favorit mehr' : 'Favorit'} pressed={!!a.favorite} onClick={() => set({ favorite: !a.favorite })} /></div>
    {kind === 'bild' && <div className="stapel"><div className="reihe"><Button icon={Screen} onClick={() => { void setStage({ mode: 'bild', assetId: a.id, entityId: null, title: undefined, text: undefined, camera: null }); toast('Die Gruppe sieht das Bild', { tone: 'gut' }); }}>Zeigen</Button>{g && <Button icon={MapIcon} pressed={asMap} onClick={() => setAsMap(!asMap)}>Als Karte</Button>}<Button icon={Papers} onClick={async () => { const e = await createEntity('handout', { name: a.name, campaignId: cid, data: { style: 'bild', form: 'blatt', text: '', picture: a.id } }); void openEntity(e.id); }}>Als Handout</Button></div>
      {asMap && g && <div className="md-kasten"><p>Zähl die Felder von links nach rechts. Das Gitter im Bild zeigt, ob es passt.</p><div className="reihe"><NumberInput label="Felder in der Breite" value={cols} min={1} max={200} onChange={setCols} /><span>{g.w} × {Math.round(g.h)} Felder, {Math.round(g.w * 1.5)} m breit</span></div><Button variant="haupt" onClick={async () => { const e = await createEntity('map', { name: a.name, campaignId: cid, image: a.id, data: { ...g, background: { assetId: a.id } } }); void openEntity(e.id); }}>Karte anlegen</Button></div>}
      <Field label="Als Porträt und Figur geben an"><EntityPicker kind={FIGURES as any} placeholder="Person, Monster oder Charakter suchen" allowCreate={false} onChange={async (id, e) => { if (!id) return; try { const undo = await setPortrait(id, a.blob); toast(`${e?.name} trägt jetzt dieses Bild`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void undo() } }); } catch { toast('Das Bild ließ sich nicht übernehmen', { tone: 'gefahr' }); } }} /></Field></div>}
    <Field label="Name"><TextInput value={a.name} onChange={(name) => { if (name.trim()) set({ name: name.trim() }); }} /></Field>
    <SuggestInput label="Ordner" list="md-ordner" value={a.folder} placeholder="Karten/Dungeons" onChange={(v) => set({ folder: v || undefined })} />
    <div className="feld"><span>Schlagwörter</span><TagsInput value={a.tags} onChange={(tags) => set({ tags })} /></div>
    <SuggestInput label="Lizenz" list="md-lizenzen" value={a.license} placeholder="Selbst gemacht, CC BY 4.0 …" onChange={(license) => set({ license: license || undefined })} />
    <Field label="Quelle" hint="Wer hat es gemacht, wo hast du es her?"><TextInput value={a.source} onChange={(source) => set({ source: source || undefined })} /></Field>
    <div><h3>Wird benutzt in</h3>{used.length ? used.slice(0, 30).map((e) => <div key={e.id}><EntityChip id={e.id} /></div>) : <p className="leise">Noch nirgends.</p>}</div>
    <div className="reihe"><Button size="klein" icon={Swap} onClick={() => swap.current?.click()}>Ersetzen</Button><input ref={swap} type="file" className="sr" tabIndex={-1} aria-label="Neue Datei wählen" accept={kind === 'bild' ? 'image/*' : kind === 'ton' ? 'audio/*' : undefined} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const n = await saveAsset(f, { name: a.name }); await swapAsset(a, n); toast(`Ersetzt${used.length ? `, auch in ${many}` : ''}`, { tone: 'gut' }); navigate(`m/medien/${n.id}`, true); }} />
      {kind === 'bild' && a.type !== 'image/svg+xml' && (a.size > 400_000 || Math.max(a.w ?? 0, a.h ?? 0) > 2048) && <Button size="klein" icon={Shrink} onClick={() => void shrink()}>Verkleinern</Button>}
      {url && <a className="knopf klein" href={url} download={a.name}><Save aria-hidden />Sichern</a>}<ConfirmButton size="klein" icon={Trash} ask={used.length ? `Fehlt dann in ${many}. Löschen?` : 'Wirklich?'} onConfirm={() => void remove()}>Löschen</ConfirmButton></div>
  </div></Drawer>;
}
