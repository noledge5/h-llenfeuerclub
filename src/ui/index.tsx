import { type ButtonHTMLAttributes, type ChangeEvent, type ComponentType, type CSSProperties, type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CloseIcon from '~icons/lucide/x';
import SearchIcon from '~icons/lucide/search';
import ImageIcon from '~icons/lucide/image-plus';
import { saveAsset, useAssetUrl } from '@/core/assets';
import { createEntity, newId } from '@/core/db';
import { faceOf, focusOf } from '@/core/portrait';
import { useCampaignId, useEntities, useEntity, useSetting } from '@/core/hooks';
import { peekEntity, useApp } from '@/core/store';
import type { Entity, Id, Kind } from '@/core/types';
import { kindInfo } from './kinds';

export { Markdown, MarkdownEditor } from './markdown';
export { kindInfo } from './kinds';
export { PictureCut, PortraitButton, PortraitField } from './Portraet';
const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ');
type Icon = ComponentType<any>;

// ---------------------------------------------------------------- buttons
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'normal' | 'haupt' | 'geist' | 'gefahr'; size?: 'klein' | 'gross'; icon?: Icon; pressed?: boolean }
export function Button({ variant = 'normal', size, icon: I, pressed, className, children, ...p }: ButtonProps) {
  return <button type="button" {...p} aria-pressed={pressed} className={cx('knopf', variant !== 'normal' && variant, size, !children && 'nur-icon', className)}>{I && <I aria-hidden />}{children}</button>;
}
/** Icon only: `label` is the accessible name and tooltip. */
export function IconButton({ label, ...p }: Omit<ButtonProps, 'children'> & { label: string; icon: Icon }) { return <Button variant="geist" {...p} aria-label={label} title={label} />; }
export function LinkButton({ href, variant, size, icon: I, children, className }: { href: string; variant?: ButtonProps['variant']; size?: ButtonProps['size']; icon?: Icon; children?: ReactNode; className?: string }) {
  return <a href={href} className={cx('knopf', variant !== 'normal' && variant, size, className)}>{I && <I aria-hidden />}{children}</a>;
}
/** Destructive: tap twice, no dialog. */
export function ConfirmButton({ onConfirm, children, ask = 'Wirklich?', ...p }: Omit<ButtonProps, 'onClick'> & { onConfirm: () => void; ask?: string }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3000); return () => clearTimeout(t); }, [sure]);
  return <Button variant="gefahr" {...p} className={cx(p.className, sure && 'sicher')} onClick={() => { if (sure) { setSure(false); onConfirm(); } else setSure(true); }}>{sure ? ask : children}</Button>;
}

// ---------------------------------------------------------------- layout
export function Panel({ title, icon: I, actions, children, className, tone, scroll, flush, style }: { title?: ReactNode; icon?: Icon; actions?: ReactNode; children?: ReactNode; className?: string; tone?: 'pergament'; scroll?: boolean; flush?: boolean; style?: CSSProperties }) {
  return <section className={cx('tafel', tone, scroll && 'scroll', flush && 'dicht', className)} style={style}>{(title || actions) && <header>{I && <I aria-hidden />}{title && <h3>{title}</h3>}{actions}</header>}<div className="inhalt">{children}</div></section>;
}
export function Page({ children, className }: { children: ReactNode; className?: string }) { return <div className={cx('seite', className)}>{children}</div>; }
export function PageHead({ title, icon: I, lead, actions }: { title: ReactNode; icon?: Icon; lead?: ReactNode; actions?: ReactNode }) {
  return <div className="seitenkopf">{I && <I aria-hidden />}<div><h1>{title}</h1>{lead && <p>{lead}</p>}</div>{actions && <div className="aktionen">{actions}</div>}</div>;
}
/** List left, detail right. On a phone only one of them. */
export function ListDetail({ list, children, open, width }: { list: ReactNode; children: ReactNode; open: boolean; width?: number }) {
  return <div className={cx('zweispaltig', open && 'offen')} style={width ? ({ '--liste': `${width}px` } as CSSProperties) : undefined}><div className="liste">{list}</div><div>{children}</div></div>;
}
export function EmptyState({ icon: I, title, children, action }: { icon?: Icon; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="leer">{I && <I aria-hidden />}<h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}

// ---------------------------------------------------------------- fields
/** Keeps what is typed locally and hands it on after a short pause, so live queries never fight the cursor. */
export function useDraft<T>(value: T, commit?: (v: T) => void, wait = 350): [T, (v: T) => void, () => void] {
  const [draft, setDraft] = useState(value);
  const dirty = useRef(false), timer = useRef<any>(0), last = useRef(value), cb = useRef(commit);
  cb.current = commit;
  useEffect(() => { if (!dirty.current) setDraft(value); }, [value]);
  const flush = useCallback(() => { clearTimeout(timer.current); if (dirty.current) { dirty.current = false; cb.current?.(last.current); } }, []);
  useEffect(() => flush, [flush]);
  return [draft, (v) => { last.current = v; dirty.current = true; setDraft(v); clearTimeout(timer.current); timer.current = setTimeout(flush, wait); }, flush];
}
export function Field({ label, hint, children, className, style }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; style?: CSSProperties }) {
  return <label className={cx('feld', className)} style={style}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
type Text = { value: string | undefined; onChange: (v: string) => void; placeholder?: string; className?: string; style?: CSSProperties; id?: string; disabled?: boolean; autoFocus?: boolean; 'aria-label'?: string; onKeyDown?: (e: React.KeyboardEvent<any>) => void; maxLength?: number };
export function TextInput({ value, onChange, className, type = 'text', wait, ...p }: Text & { type?: string; wait?: number; list?: string }) {
  const [v, set, flush] = useDraft(value ?? '', onChange, wait);
  return <input {...p} type={type} className={cx('eingabe', className)} value={v} onChange={(e) => set(e.target.value)} onBlur={flush} onKeyDown={(e) => { if (e.key === 'Enter') flush(); p.onKeyDown?.(e); }} />;
}
export function TextArea({ value, onChange, className, rows = 4, ...p }: Text & { rows?: number }) {
  const [v, set, flush] = useDraft(value ?? '', onChange);
  return <textarea {...p} rows={rows} className={cx('eingabe', className)} value={v} onChange={(e) => set(e.target.value)} onBlur={flush} />;
}
export function NumberInput({ value, onChange, min, max, step = 1, label, plain, className }: { value: number | undefined | null; onChange: (v: number) => void; min?: number; max?: number; step?: number; label?: string; plain?: boolean; className?: string }) {
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  const [v, set, flush] = useDraft<string>(value == null ? '' : String(value).replace('.', ','), (s) => { const n = Number(s.replace(',', '.')); if (s !== '' && Number.isFinite(n)) onChange(clamp(n)); });
  const bump = (d: number) => onChange(clamp(Math.round(((Number(v.replace(',', '.')) || 0) + d) * 1000) / 1000));
  const input = <input className={cx('eingabe', plain && 'schmal', className)} inputMode="decimal" aria-label={label} value={v} onChange={(e) => set(e.target.value)} onBlur={flush} onKeyDown={(e) => { if (e.key === 'Enter') flush(); if (e.key === 'ArrowUp') { e.preventDefault(); bump(step); } if (e.key === 'ArrowDown') { e.preventDefault(); bump(-step); } }} />;
  if (plain) return input;
  return <span className="zahl"><button type="button" aria-label={`${label ?? 'Wert'} verringern`} onClick={() => bump(-step)}>−</button>{input}<button type="button" aria-label={`${label ?? 'Wert'} erhöhen`} onClick={() => bump(step)}>+</button></span>;
}
export interface Option<T extends string = string> { value: T; label: string; icon?: Icon }
export function Select<T extends string>({ value, onChange, options, empty, className, label, disabled }: { value: T | undefined | null; onChange: (v: T) => void; options: Option<T>[]; /** text of an empty choice */ empty?: string; className?: string; label?: string; disabled?: boolean }) {
  return <select className={cx('eingabe', className)} aria-label={label} disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value as T)}>{empty !== undefined && <option value="">{empty}</option>}{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}
export function Toggle({ checked, onChange, children }: { checked: boolean | undefined; onChange: (v: boolean) => void; children?: ReactNode }) {
  return <label className="schalter"><input type="checkbox" role="switch" checked={!!checked} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden />{children && <span>{children}</span>}</label>;
}
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string }) {
  // the stored value comes back a moment later; without the draft quick key presses would start from the old one
  const [v, set] = useDraft(value, onChange, 0);
  return <input type="range" aria-label={label} min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} />;
}
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Option<T>[]; label?: string }) {
  return <div className="segment" role="group" aria-label={label}>{options.map((o) => <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.icon && <o.icon aria-hidden />}{o.label}</button>)}</div>;
}
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: (Option<T> & { count?: number })[] }) {
  return <div className="reiter" role="tablist">{tabs.map((t) => <button type="button" role="tab" key={t.value} aria-selected={t.value === value} onClick={() => onChange(t.value)}>{t.icon && <t.icon aria-hidden />}{t.label}{t.count !== undefined && <span className="anzahl">{t.count}</span>}</button>)}</div>;
}
export function SearchInput({ value, onChange, placeholder = 'Suchen' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div style={{ position: 'relative' }}><SearchIcon aria-hidden style={{ position: 'absolute', left: 12, top: 12, width: 18, height: 18, opacity: .6 }} /><input type="search" className="eingabe" style={{ paddingLeft: 38 }} aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}
export function TagsInput({ value, onChange, placeholder = 'Schlagwort, Enter' }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [t, setT] = useState('');
  const add = () => { const x = t.trim(); if (x && !value.includes(x)) onChange([...value, x]); setT(''); };
  return <div className="reihe">{value.map((x) => <Chip key={x} onRemove={() => onChange(value.filter((y) => y !== x))}>{x}</Chip>)}<input className="eingabe" style={{ width: 170 }} aria-label={placeholder} placeholder={placeholder} value={t} onChange={(e) => setT(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} /></div>;
}

// ---------------------------------------------------------------- display
export function Chip({ children, color, icon: I, onRemove, title }: { children: ReactNode; color?: string; icon?: Icon; onRemove?: () => void; title?: string }) {
  return <span className="marke" title={title} style={color ? ({ '--m': color } as CSSProperties) : undefined}>{I && <I aria-hidden />}{children}{onRemove && <button type="button" aria-label="Entfernen" onClick={onRemove}>✕</button>}</span>;
}
export function Meter({ value, max, color, label }: { value: number; max: number; color?: string; label?: string }) {
  const p = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return <div className="balken" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} style={color ? ({ '--b': color } as CSSProperties) : undefined}><i style={{ width: `${p}%` }} /></div>;
}
export function Stat({ value, label }: { value: ReactNode; label: ReactNode }) { return <div className="wert"><b>{value}</b><span>{label}</span></div>; }
/** Progress clock with segments. onChange makes it clickable. */
export function Dial({ value, max, size = 64, color = 'var(--bereich)', onChange, label }: { value: number; max: number; size?: number; color?: string; onChange?: (v: number) => void; label?: string }) {
  const n = Math.min(24, Math.max(1, max)), shown = max > 24 ? (value / max) * n : value;
  const seg = (i: number) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2, b = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2; return n === 1 ? 'M50 4a46 46 0 1 1-.1 0z' : `M50 50L${50 + 46 * Math.cos(a)} ${50 + 46 * Math.sin(a)}A46 46 0 0 1 ${50 + 46 * Math.cos(b)} ${50 + 46 * Math.sin(b)}Z`; };
  return <svg viewBox="0 0 100 100" width={size} height={size} role={onChange ? 'group' : 'img'} aria-label={label ?? `${value} von ${max}`} style={{ flex: 'none' }}>{Array.from({ length: n }, (_, i) => <path key={i} d={seg(i)} fill={i < shown ? color : 'rgba(0,0,0,.35)'} stroke="var(--linie-stark)" strokeWidth="2" style={onChange ? { cursor: 'pointer' } : undefined} onClick={onChange ? () => onChange(value === i + 1 ? i : i + 1) : undefined} />)}<circle cx="50" cy="50" r="46" fill="none" stroke="var(--gold)" strokeWidth="3" /></svg>;
}
export function EntityImage({ entity, size = 40, style }: { entity?: Pick<Entity, 'image' | 'kind' | 'name'> & { data?: any }; size?: number | string; style?: CSSProperties }) {
  const alive = entity && ['character', 'npc', 'monster'].includes(entity.kind), url = useAssetUrl(alive && typeof size === 'number' ? faceOf(entity) : entity?.image);
  const I = entity ? kindInfo(entity.kind).icon : ImageIcon;
  return <span className="bild" style={{ width: size, height: size, ...style }}>{url ? <img src={url} alt="" style={alive ? focusOf(entity) : undefined} /> : <I aria-hidden />}</span>;
}
/** Reference to an entity. Click opens the quick look. */
export function EntityChip({ id, fallback }: { id?: Id | null; fallback?: string }) {
  const e = useEntity(id);
  if (!e) return fallback ? <span className="leise">{fallback}</span> : null;
  const I = kindInfo(e.kind).icon;
  return <button type="button" className="verweis" onClick={() => peekEntity(e.id)}><I aria-hidden />{e.name}</button>;
}
/** One row of a list. */
export function EntityRow({ entity, active, onClick, href, sub, right }: { entity: Entity<any>; active?: boolean; onClick?: () => void; href?: string; sub?: ReactNode; right?: ReactNode }) {
  const body = <><EntityImage entity={entity} /><div><b>{entity.name}</b><small>{sub ?? entity.summary}</small></div>{right}</>;
  return href ? <a className="eintrag" href={href} aria-current={active}>{body}</a> : <button type="button" className="eintrag" aria-current={active} onClick={onClick}>{body}</button>;
}

// ---------------------------------------------------------------- pickers
/** Search and choose an entity of given kinds. Typing a new name can create one. */
export function EntityPicker({ kind, value, onChange, placeholder, allowCreate = true, filter, exclude }: { kind: Kind | Kind[]; value?: Id | null; onChange: (id: Id | null, e?: Entity<any>) => void; placeholder?: string; allowCreate?: boolean; filter?: (e: Entity<any>) => boolean; exclude?: Id[] }) {
  const all = useEntities(kind as Kind, { filter: filter as any, deps: [filter] }) ?? [];
  const chosen = useEntity(value);
  const campaign = useCampaignId();
  const [open, setOpen] = useState(false), [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, [open]);
  const hits = useMemo(() => { const s = q.trim().toLowerCase(); return all.filter((e) => !exclude?.includes(e.id) && (!s || e.name.toLowerCase().includes(s))).slice(0, 40); }, [all, q, exclude]);
  const first = Array.isArray(kind) ? kind[0] : kind;
  const pick = (e: Entity<any> | null) => { onChange(e?.id ?? null, e ?? undefined); setOpen(false); setQ(''); };
  const exact = hits.some((e) => e.name.toLowerCase() === q.trim().toLowerCase());
  return <div ref={box} style={{ position: 'relative' }} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
    {chosen && !open ? <div className="eingabe" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px 4px 10px' }}><span style={{ flex: 1 }}><EntityChip id={chosen.id} /></span><IconButton size="klein" icon={SearchIcon} label="Ändern" onClick={() => setOpen(true)} /><IconButton size="klein" icon={CloseIcon} label="Entfernen" onClick={() => pick(null)} /></div>
      : <input className="eingabe" autoFocus={open} placeholder={placeholder ?? `${kindInfo(first).one} suchen`} aria-label={placeholder ?? `${kindInfo(first).one} suchen`} value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); pick(hits[0]); } }} />}
    {open && <div className="tafel" style={{ position: 'absolute', zIndex: 30, top: 'calc(100% + 4px)', left: 0, right: 0, maxHeight: 300, overflow: 'auto', padding: 6, boxShadow: 'var(--schatten)' }}>
      {hits.map((e) => <EntityRow key={e.id} entity={e} onClick={() => pick(e)} />)}
      {allowCreate && q.trim() && !exact && <button type="button" className="eintrag" onClick={async () => pick(await createEntity(first, { name: q.trim(), campaignId: campaign }))}>+ „{q.trim()}“ neu anlegen</button>}
      {!hits.length && !q && <p className="leise" style={{ padding: 10 }}>Noch nichts da. Tippe einen Namen, um etwas anzulegen.</p>}
    </div>}
  </div>;
}
export function ImagePicker({ value, onChange, height = 170, label = 'Bild wählen oder hierher ziehen' }: { value?: Id | null; onChange: (id: Id | undefined) => void; height?: number; label?: string }) {
  const url = useAssetUrl(value), id = useId();
  const take = async (f?: File | null) => { if (f?.type.startsWith('image/')) onChange((await saveAsset(f)).id); };
  return <div style={{ position: 'relative' }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void take(e.dataTransfer.files[0]); }}>
    <label htmlFor={id} className="bild" style={{ height, width: '100%', cursor: 'pointer', border: '1px dashed var(--linie-stark)' }}>{url ? <img src={url} alt="" /> : <span className="leer" style={{ padding: 8 }}><ImageIcon style={{ width: 30, height: 30 }} />{label}</span>}</label>
    <input id={id} type="file" accept="image/*" className="sr" onChange={(e: ChangeEvent<HTMLInputElement>) => void take(e.target.files?.[0])} />
    {value && <IconButton size="klein" icon={CloseIcon} label="Bild entfernen" style={{ position: 'absolute', top: 6, right: 6, background: 'var(--nacht-2)' }} onClick={() => onChange(undefined)} />}
  </div>;
}

// ---------------------------------------------------------------- overlays
function useEscape(run: () => void) { const r = useRef(run); r.current = run; useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); r.current(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []); }
export function Modal({ title, onClose, children, footer, width }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number }) {
  useEscape(onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const before = document.activeElement as HTMLElement | null; if (!box.current?.contains(document.activeElement)) box.current?.focus(); return () => before?.focus?.(); }, []);
  return createPortal(<div className="schleier" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div ref={box} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} style={width ? ({ '--breite': `${width}px` } as CSSProperties) : undefined}><header><h2>{title}</h2><IconButton icon={CloseIcon} label="Schließen" onClick={onClose} /></header><div className="inhalt">{children}</div>{footer && <footer>{footer}</footer>}</div></div>, document.body);
}
export function Drawer({ title, onClose, children, width }: { title: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  useEscape(onClose);
  return createPortal(<aside className="schublade" role="dialog" aria-label={typeof title === 'string' ? title : 'Details'} style={width ? ({ '--breite': `${width}px` } as CSSProperties) : undefined}><header><h2>{title}</h2><IconButton icon={CloseIcon} label="Schließen" onClick={onClose} /></header><div className="inhalt">{children}</div></aside>, document.body);
}
/** The few steps of a page, shown until somebody has understood them. The help of the page says the same at any time. */
export function Einstieg({ id, schritte }: { id: string; schritte: string[] }) {
  const [on, setOn] = useSetting(`einstieg:${id}`, true);
  return on ? <section className="einstieg" aria-label="So geht es"><ol>{schritte.map((s) => <li key={s}>{s}</li>)}</ol><Button size="klein" onClick={() => setOn(false)}>Verstanden</Button></section> : null;
}
export function Toasts() {
  const { toasts, dismiss } = useApp();
  return <div className="meldungen" role="status">{toasts.map((t) => <div key={t.id} className={cx('meldung', t.tone)}>{t.text}{t.action && <Button size="klein" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</Button>}</div>)}</div>;
}
export const listId = newId;
