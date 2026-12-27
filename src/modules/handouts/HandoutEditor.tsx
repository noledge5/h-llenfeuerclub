import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { saveAsset, useAssetUrl } from '@/core/assets';
import { db, duplicateEntity, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { navigate, openEntity } from '@/core/router';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, MapData } from '@/core/types';
import { Button, ConfirmButton, EntityPicker, Field, ImagePicker, Page, Panel, Segmented, Select, Slider, TagsInput, TextArea, TextInput, Toggle } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Print from '~icons/lucide/printer';
import Png from '~icons/lucide/image-down';
import Close from '~icons/lucide/x';
import Copy from '~icons/lucide/copy';
import Trash from '~icons/lucide/trash';
import { clearStage, dataOf, setReader, showToAll, trash } from './actions';
import { knows, SCRIPTS, type ScriptId } from './cipher';
import { download, handoutPng } from './exportPng';
import { Fit } from './Fit';
import { CipherKey, defaultFont, Handout, handoutSize } from './Handout';
import { SIGILS, WAX } from './Seal';
import type { FontId, HandoutFull, HandoutStyle } from './types';

const STYLES: { id: HandoutStyle; name: string }[] = [{ id: 'brief', name: 'Brief' }, { id: 'pergament', name: 'Pergament' }, { id: 'vertrag', name: 'Vertrag' }, { id: 'steckbrief', name: 'Steckbrief' }, { id: 'tagebuch', name: 'Tagebuch' }, { id: 'zeitung', name: 'Zeitung' }, { id: 'karte', name: 'Karte' }, { id: 'geheim', name: 'Geheim' }, { id: 'bild', name: 'Bild' }];
const FONTS: { value: FontId; label: string }[] = [{ value: 'hand', label: 'Handschrift' }, { value: 'schoen', label: 'Schönschrift' }, { value: 'druck', label: 'Buchdruck' }, { value: 'gotisch', label: 'Gebrochen' }];

export function HandoutEditor({ entity: e }: { entity: Entity<'handout'> }) {
  const d = dataOf(e), stage = useStage(), live = stage.mode === 'handout' && stage.entityId === e.id, book = d.form === 'buch';
  const [w] = handoutSize(d), [look, setLook] = useState(book), [paperOut, setPaperOut] = useState(false);
  const campaign = useCampaign(), party = useEntities('character', { scope: 'kampagne' }) ?? [];
  const set = (patch: Partial<HandoutFull>) => void updateEntity<'handout'>(e.id, { data: patch });
  const heroes = party.filter((c) => !campaign?.data.party.length || campaign.data.party.includes(c.id));
  const text = !['karte', 'bild'].includes(d.style) || book;
  return <Page>
    <div className="reihe">
      <Button variant="geist" icon={Back} onClick={() => navigate('m/handouts')}>Schreibtisch</Button>
      <div style={{ flex: '1 1 240px', maxWidth: 460 }}><TextInput aria-label="Name des Handouts" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /></div>
      <span className="rechts reihe"><Button variant={live ? 'normal' : 'haupt'} icon={live ? EyeOff : Eye} onClick={() => void (live ? clearStage() : showToAll(e))}>{live ? 'Vom Bildschirm nehmen' : 'Allen zeigen'}</Button><Button icon={Print} onClick={() => setPaperOut(true)}>Drucken und PNG</Button></span>
    </div>
    <div className="hd-werkbank">
      <div className="hd-tisch hd-unterlage">
        {!book && <div style={{ marginBottom: 20 }}><Segmented label="Ansicht" value={look ? 'sehen' : 'schreiben'} onChange={(v) => setLook(v === 'sehen')} options={[{ value: 'schreiben', label: 'Schreiben' }, { value: 'sehen', label: 'Wie die Gruppe' }]} /></div>}
        <Fit width={w} max={book ? 1 : 1.15}>{(k) => <Handout entity={e} scale={k} onChange={look || book ? undefined : set} />}</Fit>
      </div>
      <div className="stapel">
        <Panel title="Machart">
          <div className="stapel">
            <div className="hd-wahl" role="group" aria-label="Art">{STYLES.map((s) => <button type="button" key={s.id} aria-pressed={!book && d.style === s.id} onClick={() => { set({ form: 'blatt', style: s.id, font: defaultFont(s.id) }); setLook(false); }}>{s.name}</button>)}</div>
            <Button size="klein" pressed={book} onClick={() => { set({ form: book ? 'blatt' : 'buch' }); setLook(!book); }}>Buch zum Blättern</Button>
            {book && <><Field label="Titel auf dem Einband"><TextInput value={d.title} onChange={(title) => set({ title })} /></Field><Field label="Text" hint="Eine Zeile nur mit --- beginnt eine neue Seite. Lange Texte teilen sich selbst."><TextArea rows={12} value={d.text} onChange={(v) => set({ text: v })} /></Field></>}
            {text && !book && d.language && <Field label="Klartext" hint="Auf dem Blatt stehen die Zeichen dazu."><TextArea rows={6} value={d.text} onChange={(v) => set({ text: v })} /></Field>}
            {text && <div className="reihe"><Select label="Schrift" className="hd-halb" value={(d.font as FontId) ?? defaultFont(d.style)} onChange={(font) => set({ font })} options={FONTS} />{!book && <Select label="Anfangsbuchstabe" className="hd-halb" value={d.initial ?? 'keine'} onChange={(initial) => set({ initial })} options={[{ value: 'keine', label: 'Ohne Initiale' }, { value: 'schlicht', label: 'Rote Initiale' }, { value: 'verziert', label: 'Verzierte Initiale' }]} />}</div>}
            <Dial label="Alter" value={d.age ?? 35} onChange={(age) => set({ age })} />
            {!book && <Dial label="Schaden" value={d.damage ?? 20} onChange={(damage) => set({ damage })} />}
            {(d.style === 'steckbrief' || d.style === 'zeitung' || d.style === 'bild') && !book && <Field label={d.style === 'steckbrief' ? 'Porträt' : 'Bild'}><ImagePicker value={d.picture ?? e.image} onChange={(picture) => { set({ picture: picture ?? null }); if (!picture) void updateEntity(e.id, { image: undefined }); }} height={130} /></Field>}
            {d.style === 'steckbrief' && !book && <Field label="Person übernehmen" hint="Name und Porträt kommen aus dem Eintrag."><EntityPicker kind={['npc', 'monster', 'character']} allowCreate={false} onChange={(_, x) => { if (x) set({ title: x.name, picture: x.image ?? null }); }} /></Field>}
            {d.style === 'vertrag' && !book && <Field label="Stempel"><TextInput value={d.stamp} placeholder="Gilde der Fernhändler" onChange={(stamp) => set({ stamp })} /></Field>}
            {d.style === 'karte' && !book && <MapCrop e={e} d={d} set={set} />}
            {d.style === 'geheim' && !book && <Toggle checked={d.revealed} onChange={(revealed) => set({ revealed })}>Schrift ist ganz sichtbar</Toggle>}
          </div>
        </Panel>
        {(book || ['brief', 'pergament', 'vertrag', 'steckbrief', 'geheim'].includes(d.style)) && <Panel title="Siegel"><div className="stapel">
          <div className="hd-siegel" role="group" aria-label="Siegelbild"><button type="button" aria-label="Kein Siegel" title="Kein Siegel" aria-pressed={!d.seal} onClick={() => set({ seal: '' })}><Close aria-hidden /></button>{SIGILS.map((s) => <button type="button" key={s.id} aria-label={s.name} title={s.name} aria-pressed={d.seal === s.id} onClick={() => set({ seal: s.id })}><s.icon aria-hidden /></button>)}</div>
          <div className="reihe"><div className="hd-farben" role="group" aria-label="Wachsfarbe">{WAX.map((x) => <button type="button" key={x.id} aria-label={x.name} title={x.name} style={{ '--w': x.color } as any} aria-pressed={(d.sealColor ?? 'rot') === x.id} onClick={() => set({ sealColor: x.id })} />)}</div>
            <div style={{ width: 118 }}><TextInput aria-label="Eigene Buchstaben, höchstens zwei" placeholder="Initialen" maxLength={2} value={d.seal && !SIGILS.some((s) => s.id === d.seal) ? d.seal : ''} onChange={(v) => set({ seal: v.trim() })} /></div></div>
        </div></Panel>}
        {text && d.style !== 'zeitung' && <Panel title="Sprache"><div className="stapel">
          <Select label="Schriftzeichen" value={d.language ?? ''} onChange={(v) => set({ language: v as ScriptId | '' })} options={[{ value: '', label: 'Gemeinsprache' }, ...SCRIPTS.map((s) => ({ value: s.id, label: `${s.name}: ${s.hint}` }))]} />
          {d.language && <><p className="leise">{(() => { const can = heroes.filter((c) => knows(c.data.languages, d.language || undefined)).map((c) => c.name); return can.length ? `Liest das: ${can.join(', ')}. Auf ihrem Gerät steht die Übersetzung darunter.` : 'Niemand aus der Gruppe beherrscht diese Schrift. Zum Entziffern hilft die Zeichentafel.'; })()}</p>
            <Toggle checked={d.translated} onChange={(translated) => set({ translated })}>Übersetzung für alle zeigen</Toggle><details><summary>Zeichentafel</summary><div style={{ marginTop: 10 }}><CipherKey script={d.language} /></div></details></>}
        </div></Panel>}
        <Panel title="Wer kennt es?"><div className="stapel" style={{ '--s': '4px' } as any}>
          <Toggle checked={e.visibility === 'players'} onChange={(v) => void updateEntity(e.id, { visibility: v ? 'players' : 'dm' }, { version: false })}>Die ganze Gruppe</Toggle>
          {e.visibility !== 'players' && heroes.map((c) => <Toggle key={c.id} checked={e.knownBy?.includes(c.id)} onChange={(v) => void setReader(e, c.id, v)}>Nur {c.name}</Toggle>)}
          {e.visibility !== 'players' && !heroes.length && <p className="leise">Sobald die Kampagne Charaktere hat, kannst du es auch einzelnen geben.</p>}
        </div></Panel>
        <Panel title="Ablage"><div className="stapel"><TagsInput value={e.tags} onChange={(tags) => void updateEntity(e.id, { tags })} />
          <Field label="Notiz nur für dich"><TextArea rows={3} value={e.secret} onChange={(secret) => void updateEntity(e.id, { secret })} /></Field>
          <div className="reihe"><Button size="klein" icon={Copy} onClick={async () => { const c = await duplicateEntity(e.id, { visibility: 'dm', knownBy: [] }); if (c) void openEntity(c.id); }}>Kopieren</Button><ConfirmButton size="klein" icon={Trash} onConfirm={() => { void trash(e); navigate('m/handouts'); }}>Löschen</ConfirmButton></div></div></Panel>
      </div>
    </div>
    {paperOut && <PrintSheet e={e} onClose={() => setPaperOut(false)} />}
  </Page>;
}
function Dial({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [v, setV] = useState(value), t = useRef<any>(0);
  useEffect(() => setV(value), [value]);
  return <div className="hd-regler"><span>{label}</span><Slider label={label} value={v} onChange={(n) => { setV(n); clearTimeout(t.current); t.current = setTimeout(() => onChange(n), 180); }} /><b>{v}</b></div>;
}

/** Cuts a piece out of a map and bakes it into a picture of its own, so the rest of the map never leaves the desk. */
function MapCrop({ e, d, set }: { e: Entity<'handout'>; d: HandoutFull; set: (p: Partial<HandoutFull>) => void }) {
  const map = useEntity<'map'>(d.mapId), m = map?.data as MapData | undefined, asset = m?.background?.assetId ?? map?.image, url = useAssetUrl(asset);
  const from = useRef<[number, number] | null>(null), [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null), [mode, setMode] = useState<'schnitt' | 'kreuz'>('schnitt');
  const at = (ev: PointerEvent<HTMLElement>): [number, number] => { const r = ev.currentTarget.getBoundingClientRect(); return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))]; };
  const bake = async (b: { x: number; y: number; w: number; h: number }) => {
    if (!url || !m || b.w < 0.03 || b.h < 0.03) return;
    const img = new Image(); img.src = url; await img.decode();
    const sw = b.w * img.naturalWidth, sh = b.h * img.naturalHeight, k = Math.min(1, 1500 / sw), c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext('2d')!.drawImage(img, b.x * img.naturalWidth, b.y * img.naturalHeight, sw, sh, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.88));
    if (!blob) return;
    const next = await saveAsset(blob, { name: `Ausschnitt ${map!.name}`, tags: ['Kartenausschnitt'], folder: 'Handouts' }), old = d.picture;
    set({ picture: next.id, crop: { x: b.x * m.w, y: b.y * m.h, w: b.w * m.w, h: b.h * m.h } });
    // the previous cut is only garbage when no other entry uses it
    if (old && old !== next.id && (await db.assets.get(old))?.tags.includes('Kartenausschnitt') && !(await db.entities.filter((x) => x.id !== e.id && JSON.stringify(x.data).includes(old)).count())) await db.assets.delete(old);
  };
  const c = box ?? (d.crop && m ? { x: d.crop.x / m.w, y: d.crop.y / m.h, w: d.crop.w / m.w, h: d.crop.h / m.h } : null);
  return <><Field label="Aus dieser Karte reißen"><EntityPicker kind="map" allowCreate={false} value={d.mapId} onChange={(mapId) => set({ mapId, crop: undefined, picture: null })} /></Field>
    {map && !asset && <p className="leise">Diese Karte hat noch kein Hintergrundbild. Öffne sie einmal im Karteneditor und speichere sie.</p>}
    {url && m && <><p className="leise">{d.crop ? 'Neuer Ausschnitt: einfach noch einmal ziehen.' : 'Ziehe ein Rechteck über das Stück, das die Gruppe finden soll.'}</p><div className="hd-ausschnitt" onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); from.current = at(ev); }} onPointerMove={(ev) => { if (!from.current) return; const [x, y] = at(ev), [a, b] = from.current; setBox({ x: Math.min(a, x), y: Math.min(b, y), w: Math.abs(x - a), h: Math.abs(y - b) }); }} onPointerUp={() => { from.current = null; if (box) void bake(box); setBox(null); }}><img src={url} alt="Karte" draggable={false} />{c && <i style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }} />}</div></>}
    {!d.mapId && <Field label="Oder ein eigenes Bild"><ImagePicker value={d.picture} onChange={(picture) => set({ picture: picture ?? null })} height={110} /></Field>}
    <Toggle checked={!!d.mark} onChange={(v) => { set({ mark: v ? { x: 0.6, y: 0.4 } : null }); setMode('kreuz'); }}>Rotes Kreuz</Toggle>
    {d.mark && mode && <><Dial label="Seitlich" value={Math.round(d.mark.x * 100)} onChange={(v) => set({ mark: { ...d.mark!, x: v / 100 } })} /><Dial label="Höhe" value={Math.round(d.mark.y * 100)} onChange={(v) => set({ mark: { ...d.mark!, y: v / 100 } })} /></>}
  </>;
}

function PrintSheet({ e, onClose }: { e: Entity<'handout'>; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(false), d = dataOf(e);
  useEffect(() => { document.body.classList.add('hd-druckt'); const f = (x: KeyboardEvent) => { if (x.key === 'Escape') onClose(); }; addEventListener('keydown', f); return () => { document.body.classList.remove('hd-druckt'); removeEventListener('keydown', f); }; }, []);
  const png = async () => { setBusy(true); try { const el = ref.current?.querySelector<HTMLElement>('.ho'); if (el) download(await handoutPng(el), `${e.name.replace(/[^\p{L}\p{N} _-]/gu, '')}.png`); } catch (x) { toast(`Das PNG hat nicht geklappt: ${(x as Error).message}`, { tone: 'gefahr' }); } finally { setBusy(false); } };
  return createPortal(<div className="hd-druck" role="dialog" aria-modal="true" aria-label="Druckansicht"><div className="reihe keindruck"><Button variant="haupt" icon={Print} onClick={() => print()}>Drucken</Button><Button icon={Png} disabled={busy} onClick={() => void png()}>{busy ? 'Wird gezeichnet' : 'Als PNG sichern'}</Button><Button icon={Close} onClick={onClose}>Schließen</Button></div>
    <div ref={ref}>{d.form === 'buch' ? <BookPages e={e} /> : <Handout entity={e} still full />}</div></div>, document.body);
}
/** A book is printed as loose double pages. */
function BookPages({ e }: { e: Entity<'handout'> }) { const d = dataOf(e), n = Math.ceil(pagesOf(d).length / 2); return <>{Array.from({ length: n }, (_, i) => <Handout key={i} entity={e} page={i + 1} />)}</>; }
import { splitPages } from './pages';
const pagesOf = (d: HandoutFull) => splitPages(d.text, d.language ? { chars: 22, lines: 13 } : undefined);
