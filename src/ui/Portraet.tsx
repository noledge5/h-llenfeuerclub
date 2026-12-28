import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import PhotoIcon from '~icons/lucide/image-up';
import DropIcon from '~icons/lucide/image-plus';
import { useAssetUrl } from '@/core/assets';
import { clearPortrait, cutSquare, type FaceCut, focusOf, guessCut, ownPicture, setPortrait } from '@/core/portrait';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, Field, Modal, Slider } from './index';

const isPicture = (f?: File | null): f is File => !!f?.type.startsWith('image/');

/** A round window over a picture: drag, wheel or arrow keys. `x` and `y` are the middle as share of the picture. */
export function PictureCut({ url, cut, onChange, ring }: { url?: string; cut: FaceCut; onChange: (c: Partial<FaceCut>, how: 'schieben' | 'zoom') => void; ring?: string }) {
  const [size, setSize] = useState<[number, number]>([1, 1]), start = useRef<[number, number, number, number] | null>(null), box = useRef<HTMLDivElement>(null);
  const q = cutSquare(size[0], size[1], cut), hx = q.side / size[0] / 2, hy = q.side / size[1] / 2, cx = q.x / size[0] + hx, cy = q.y / size[1] + hy, clamp = (v: number, h: number) => Math.max(h, Math.min(1 - h, v));
  const move = (dx: number, dy: number, from: [number, number]) => { const w = box.current?.clientWidth ?? 1; onChange({ x: clamp(from[0] - (dx / w) * hx * 2, hx), y: clamp(from[1] - (dy / w) * hy * 2, hy) }, 'schieben'); };
  const end = () => { start.current = null; };
  return <div className="zuschnitt" ref={box} style={ring ? { borderColor: ring } : undefined} tabIndex={0} role="group" aria-label="Bildausschnitt, mit Pfeiltasten verschieben" onWheel={(e) => onChange({ zoom: Math.max(1, Math.min(5, cut.zoom * (e.deltaY < 0 ? 1.08 : 0.93))) }, 'zoom')}
    onKeyDown={(e) => { const v = { ArrowLeft: [14, 0], ArrowRight: [-14, 0], ArrowUp: [0, 14], ArrowDown: [0, -14] }[e.key]; if (v) { e.preventDefault(); move(v[0], v[1], [cx, cy]); } }}
    onPointerDown={(e: PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = [e.clientX, e.clientY, cx, cy]; }} onPointerMove={(e) => { const s = start.current; if (s) move(e.clientX - s[0], e.clientY - s[1], [s[2], s[3]]); }} onPointerUp={end} onPointerCancel={end}>
    {url && <img src={url} alt="Dein Bild" draggable={false} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} style={{ width: `${50 / hx}%`, height: `${50 / hy}%`, left: `${50 - (cx * 50) / hx}%`, top: `${50 - (cy * 50) / hy}%` }} />}
  </div>;
}

function PortraitDialog({ entity, first, onClose }: { entity: Entity<any>; first?: File; onClose: () => void }) {
  const [file, setFile] = useState<Blob | null>(null), [url, setUrl] = useState<string>(), [cut, setCut] = useState<FaceCut>({ x: 0.5, y: 0.5, zoom: 1 }), [busy, setBusy] = useState(false), [error, setError] = useState(''), input = useRef<HTMLInputElement>(null);
  const own = useLiveQuery(() => ownPicture(entity), [entity.id, entity.image]);
  const take = async (f: Blob, known?: FaceCut) => {
    try { const b = await createImageBitmap(f); setCut(known ?? guessCut(b.width, b.height)); b.close(); setFile(f); setError(''); } catch { setError('Dieses Bild lässt sich nicht lesen. PNG, JPG und WebP gehen immer.'); }
  };
  useEffect(() => { if (first) void take(first); else void ownPicture(entity).then((b) => { if (b) void take(b, entity.data.faceCut ?? undefined); }); }, [entity.id]);
  useEffect(() => { if (!file) { setUrl(undefined); return; } const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  useEffect(() => { const f = (e: ClipboardEvent) => { const p = [...(e.clipboardData?.files ?? [])].find(isPicture); if (p) { e.preventDefault(); void take(p); } }; addEventListener('paste', f); return () => removeEventListener('paste', f); }, []);
  const run = async (what: () => Promise<() => Promise<void>>, text: string) => {
    setBusy(true);
    try { const undo = await what(); toast(text, { tone: 'gut', action: { label: 'Rückgängig', run: () => void undo() } }); onClose(); } catch { setError('Das Bild ließ sich nicht speichern. Vielleicht ist der Speicher des Browsers voll.'); setBusy(false); }
  };
  return <Modal title={`Bild für ${entity.name}`} width={620} onClose={onClose} footer={<>
    {own && <Button disabled={busy} onClick={() => void run(() => clearPortrait(entity.id), 'Das eigene Bild ist weg')}>Eigenes Bild entfernen</Button>}
    {file && <Button disabled={busy} onClick={() => input.current?.click()}>Anderes Bild</Button>}
    <Button variant="haupt" disabled={!file || busy} onClick={() => void run(() => setPortrait(entity.id, file!, cut), `${entity.name} hat ein neues Bild`)}>Bild übernehmen</Button></>}>
    <div className="stapel portraet-dialog" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find(isPicture); if (f) void take(f); }}>
      <input ref={input} type="file" accept="image/*" className="sr" tabIndex={-1} aria-label="Bild wählen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void take(f); }} />
      {file ? <><PictureCut url={url} cut={cut} onChange={(c) => setCut((o) => ({ ...o, ...c }))} /><Field label="Näher heran"><Slider label="Näher heran" min={1} max={5} step={0.05} value={cut.zoom} onChange={(zoom) => setCut((o) => ({ ...o, zoom }))} /></Field>
        <p className="leise">Der Kreis zeigt das Gesicht auf Spielmarken, in Listen und im Kampf. Zieh das Bild zurecht. Auf Bogen, Karteikarte und Spielerbildschirm ist das ganze Bild zu sehen.</p></>
        : <button type="button" className="portraet-ablage" onClick={() => input.current?.click()}><DropIcon aria-hidden /><b>Bild wählen</b><span>oder hierher ziehen oder mit Strg+V einfügen</span></button>}
      {error && <p role="alert" className="portraet-fehler">{error}</p>}
    </div>
  </Modal>;
}

/** Sits in the corner of a portrait. A picture dropped anywhere on the frame around it works as well. */
export function PortraitButton({ entity, className }: { entity: Entity<any>; className?: string }) {
  const [open, setOpen] = useState<{ file?: File } | null>(null), spot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = spot.current?.parentElement; if (!el) return;
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); el.dataset.ablage = 'an'; } }, leave = () => { delete el.dataset.ablage; }, drop = (e: DragEvent) => { leave(); const f = [...(e.dataTransfer?.files ?? [])].find(isPicture); if (f) { e.preventDefault(); setOpen({ file: f }); } };
    el.addEventListener('dragover', over); el.addEventListener('dragleave', leave); el.addEventListener('drop', drop);
    return () => { leave(); el.removeEventListener('dragover', over); el.removeEventListener('dragleave', leave); el.removeEventListener('drop', drop); };
  }, []);
  return <span ref={spot} className={`portraet-knopf ${className ?? ''}`}><Button size="klein" icon={PhotoIcon} aria-label={`Eigenes Bild für ${entity.name}`} title="Eigenes Bild" onClick={() => setOpen({})} />{open && <PortraitDialog entity={entity} first={open.file} onClose={() => setOpen(null)} />}</span>;
}
/** Picture with the button, for forms. */
export function PortraitField({ entity, height = 190 }: { entity: Entity<any>; height?: number }) {
  const url = useAssetUrl(entity.image);
  return <div className="bild portraet-feld" style={{ height }}>{url ? <img src={url} alt="" style={focusOf(entity)} /> : <DropIcon aria-hidden />}<PortraitButton entity={entity} /></div>;
}
