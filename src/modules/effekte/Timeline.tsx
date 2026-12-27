import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import GripIcon from '~icons/lucide/grip-vertical';
import { effectLength, type Step } from './engine';
import { stepDef } from './steps';

const secs = (ms: number) => `${(ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} s`;
const snap = (ms: number) => Math.max(0, Math.round(ms / 20) * 20);

/** One row per step. Drag the bar = later or earlier, its end = longer, the grip = new order. Writes on release only. */
export function Timeline({ steps, selected, onSelect, onChange, locked, head }: { steps: Step[]; selected: number; onSelect: (i: number) => void; onChange: (s: Step[]) => void; locked: boolean; head: React.RefObject<HTMLElement | null> }) {
  const [draft, setDraft] = useState(steps), box = useRef<HTMLDivElement>(null), drag = useRef<{ kind: 'zeit' | 'dauer' | 'platz'; i: number; x: number; w: number; from: Step; span: number } | null>(null), now = useRef(draft);
  useEffect(() => { if (!drag.current) { setDraft(steps); now.current = steps; } }, [steps]);
  const put = (s: Step[]) => { now.current = s; setDraft(s); };
  const span = Math.max(1000, drag.current?.span ?? Math.ceil(effectLength({ steps: draft }, 250) / 500) * 500);
  const down = (e: PointerEvent, i: number, kind: 'zeit' | 'dauer' | 'platz') => {
    onSelect(i); if (locked) return;
    e.stopPropagation(); e.preventDefault(); (e.currentTarget as HTMLElement).focus?.(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, i, x: e.clientX, w: box.current!.querySelector('.fx-spur')!.clientWidth, from: draft[i], span };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (d.kind === 'platz') {
      const rows = [...box.current!.querySelectorAll('.fx-zeile')], j = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY <= b.bottom; });
      if (j >= 0 && j !== d.i) { const s = [...now.current]; s.splice(j, 0, s.splice(d.i, 1)[0]); d.i = j; put(s); onSelect(j); }
      return;
    }
    const ms = ((e.clientX - d.x) / d.w) * d.span;
    put(now.current.map((s, i) => (i !== d.i ? s : d.kind === 'zeit' ? { ...s, delay: snap((d.from.delay ?? 0) + ms) } : { ...s, duration: Math.max(100, snap((d.from.duration ?? 600) + ms)) })));
  };
  const up = () => { if (!drag.current) return; drag.current = null; onChange(now.current); };
  const key = (e: KeyboardEvent, i: number, kind: 'zeit' | 'platz') => {
    if (locked) return;
    if (kind === 'zeit' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); const d = e.key === 'ArrowLeft' ? -40 : 40; onChange(draft.map((s, j) => (j !== i ? s : e.shiftKey ? { ...s, duration: Math.max(100, (s.duration ?? 600) + d) } : { ...s, delay: snap((s.delay ?? 0) + d) }))); }
    if (kind === 'platz' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= draft.length) return; const s = [...draft]; s.splice(j, 0, s.splice(i, 1)[0]); put(s); onChange(s); onSelect(j); box.current?.querySelectorAll<HTMLElement>('.fx-griff')[j]?.focus(); }
  };
  const marks = Array.from({ length: Math.floor(span / 500) + 1 }, (_, i) => i * 500);
  return <div ref={box} className="fx-zeit" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <div className="fx-lineal"><span /><div>{marks.map((m) => <i key={m} className={m % 1000 ? 'halb' : ''} style={{ left: `${(m / span) * 100}%` }}>{m % 1000 ? '' : `${m / 1000} s`}</i>)}</div></div>
    {draft.map((s, i) => <div key={i} className="fx-zeile" data-an={i === selected || undefined} onClick={() => onSelect(i)}>
      <div className="fx-name">{!locked && <button type="button" className="fx-griff" aria-label={`${stepDef(s.type)?.label} verschieben, Pfeil hoch oder runter`} onPointerDown={(e) => down(e, i, 'platz')} onKeyDown={(e) => key(e, i, 'platz')}><GripIcon aria-hidden /></button>}<button type="button" className="fx-wahl" aria-pressed={i === selected} onClick={() => onSelect(i)}>{stepDef(s.type)?.label ?? s.type}</button></div>
      <div className="fx-spur"><div role="slider" tabIndex={0} className="fx-balken" aria-label={`Beginn von ${stepDef(s.type)?.label}`} aria-valuenow={s.delay ?? 0} aria-valuemin={0} aria-valuemax={10000} aria-valuetext={`ab ${secs(s.delay ?? 0)}, Dauer ${secs(s.duration ?? 600)}`} aria-disabled={locked}
        title={`ab ${secs(s.delay ?? 0)}, Dauer ${secs(s.duration ?? 600)}`} style={{ left: `${((s.delay ?? 0) / span) * 100}%`, width: `${((s.duration ?? 600) / span) * 100}%`, '--c1': s.color ?? '#ff8a3c', '--c2': s.color2 ?? s.color ?? '#fff' } as React.CSSProperties} onPointerDown={(e) => down(e, i, 'zeit')} onKeyDown={(e) => key(e, i, 'zeit')}>{!locked && <span className="fx-ende" onPointerDown={(e) => down(e, i, 'dauer')} />}</div></div>
    </div>)}
    <div className="fx-kopfbahn" style={{ '--spanne': span } as React.CSSProperties} aria-hidden><b ref={head} data-spanne={span} /></div>
  </div>;
}
