import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { newId } from '@/core/db';
import { useCampaignId, useSetting } from '@/core/hooks';
import { moduleById } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { Button, ConfirmButton, EmptyState, IconButton } from '@/ui';
import BoardIcon from '~icons/game-icons/tabletop-players';
import Add from '~icons/lucide/plus';
import ArrowDown from '~icons/lucide/arrow-down';
import ArrowUp from '~icons/lucide/arrow-up';
import Check from '~icons/lucide/check';
import Close from '~icons/lucide/x';
import Grip from '~icons/lucide/grip-vertical';
import OpenIcon from '~icons/lucide/chevron-right';
import Reset from '~icons/lucide/rotate-ccw';
import Tidy from '~icons/lucide/layout-grid';
import { REPEATABLE } from './instance';
import { type Box, clampBox, COLS, compact, firstFree, GAP, pack, place, ROW, rowsOf, widen } from './layout';
import { widgetById, WidgetHost } from './WidgetHost';
import { WidgetPicker } from './WidgetPicker';
import './board.css';

export interface BoardDefault { widget: string; x?: number; y?: number; w?: number; h?: number }
export interface WidgetBoardProps {
  /** part of the storage key, e.g. 'start' */
  boardId: string;
  where?: 'zentrale' | 'schirm';
  /** widget ids or boxes. Widgets that are not installed are skipped. */
  defaults: (string | BoardDefault)[];
  /** edit mode: drag, resize, add, remove */
  editing?: boolean;
  /** shows "Fertig" in the edit bar */
  onEditingChange?: (editing: boolean) => void;
}
const NARROW = '(max-width: 760px)';
function useNarrow() {
  const [narrow, set] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => { const m = matchMedia(NARROW), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return narrow;
}
/** Boxes from ids: known positions stay, the rest is packed behind them. */
export function boxesFrom(defaults: (string | BoardDefault)[]): Box[] {
  const list = defaults.map((d) => (typeof d === 'string' ? { widget: d } : d) as BoardDefault).flatMap((d, i) => { const def = widgetById(d.widget); return def ? [{ key: `${d.widget}-${i}`, widget: d.widget, w: Math.min(COLS, d.w ?? def.w), h: d.h ?? def.h, x: d.x, y: d.y }] : []; });
  if (list.every((b) => b.x === undefined)) return widen(pack(list));
  const out: Box[] = [];
  for (const b of list) out.push(b.x !== undefined && b.y !== undefined ? (b as Box) : { ...b, ...firstFree(out, b.w, b.h) });
  return compact(out);
}

/** Reusable grid board: 12 columns, rows of 72 px. The layout is stored per board and campaign. */
export function WidgetBoard({ boardId, where = 'zentrale', defaults, editing = false, onEditingChange }: WidgetBoardProps) {
  const campaign = useCampaignId(), narrow = useNarrow();
  const [saved, save] = useSetting<Box[] | null>(`brett:${boardId}:${campaign}`, null);
  const fallback = useMemo(() => boxesFrom(defaults), [JSON.stringify(defaults)]);
  const all = saved ?? fallback;
  // boxes of modules that are missing stay stored but are not drawn
  const stored = useMemo(() => compact(all.filter((b) => widgetById(b.widget))), [all]);
  const hidden = useMemo(() => all.filter((b) => !widgetById(b.widget)), [all]);
  const [draft, setDraft] = useState<Box[] | null>(null), [active, setActive] = useState<string | null>(null), [ghost, setGhost] = useState<CSSProperties | null>(null), [adding, setAdding] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  // while dragging the DOM order stays: moving the node would end the pointer capture
  const list = draft ? stored.flatMap((b) => draft.find((d) => d.key === b.key) ?? []) : stored;
  const write = (next: Box[]) => save([...next, ...hidden]);

  const begin = (b: Box, mode: 'move' | 'size') => (e: ReactPointerEvent) => {
    if (!editing || narrow || e.button !== 0 || !board.current) return;
    e.preventDefault();
    const rect = board.current.getBoundingClientRect(), col = (rect.width - (COLS - 1) * GAP) / COLS + GAP, row = ROW + GAP;
    const el = e.currentTarget as HTMLElement, start = { x: e.clientX, y: e.clientY }, scroll = scrollY;
    const px = { left: b.x * col, top: b.y * row, width: b.w * col - GAP, height: b.h * row - GAP };
    let next = stored;
    el.setPointerCapture(e.pointerId);
    setActive(b.key); setGhost(px); setDraft(stored);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y + scrollY - scroll;
      setGhost(mode === 'move' ? { ...px, left: px.left + dx, top: px.top + dy } : { ...px, width: Math.max(2 * col - GAP, px.width + dx), height: Math.max(2 * row - GAP, px.height + dy) });
      next = place(stored, mode === 'move' ? { ...b, x: b.x + dx / col, y: b.y + dy / row } : { ...b, w: Math.min(COLS - b.x, b.w + dx / col), h: b.h + dy / row });
      setDraft(next);
    };
    const stop = (ev: PointerEvent) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
      setActive(null); setGhost(null);
      if (ev.type === 'pointerup') write(next);
      setTimeout(() => setDraft(null), 120);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  };
  const keys = (b: Box) => (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    write(place(stored, e.shiftKey ? { ...b, w: b.w + d[0], h: b.h + d[1] } : clampBox({ ...b, x: b.x + d[0], y: d[1] > 0 ? b.y + b.h : b.y + d[1] })));
  };
  const shift = (i: number, by: number) => { const order = [...stored], [b] = order.splice(i, 1); order.splice(i + by, 0, b); write(pack(order)); };
  const add = (id: string) => { const def = widgetById(id)!; const size = { w: Math.min(COLS, def.w), h: def.h }; write([...stored, { key: newId(), widget: id, ...size, ...firstFree(stored, size.w, size.h) }]); };
  const remove = (key: string) => write(compact(stored.filter((b) => b.key !== key)));

  if (!campaign) return null;
  return <div className={`brett${editing ? ' bearbeiten' : ''}`}>
    {editing && <div className="brett-leiste"><Button variant="haupt" icon={Add} onClick={() => setAdding(true)}>Hinzufügen</Button><Button icon={Tidy} onClick={() => write(pack(stored))}>Aufräumen</Button><ConfirmButton icon={Reset} ask="Alles auf Anfang?" onConfirm={() => save(null)}>Zurücksetzen</ConfirmButton><span className="leise">{narrow ? 'Mit den Pfeilen sortierst Du die Karten.' : 'Ziehen verschiebt, die Ecke ändert die Größe.'}</span>{onEditingChange && <Button className="rechts" icon={Check} onClick={() => onEditingChange(false)}>Fertig</Button>}</div>}
    {!list.length ? <EmptyState icon={BoardIcon} title="Hier ist noch Platz" action={<Button variant="haupt" icon={Add} onClick={() => setAdding(true)}>Karte hinzufügen</Button>}>Leg Dir die Karten hin, die Du am Tisch wirklich brauchst.</EmptyState>
      : <div ref={board} className="brett-raster" style={{ '--reihen': rowsOf(list) + (active ? 1 : 0) } as CSSProperties}>
        {list.map((b, i) => {
          const def = widgetById(b.widget)!, on = active === b.key;
          return <section key={b.key} data-bereich={moduleById(def.moduleId)?.area} className={`brett-karte${on ? ' zieht' : ''}`} aria-label={def.title} style={{ '--x': b.x + 1, '--y': b.y + 1, '--w': b.w, '--h': b.h, '--wm': b.w <= 6 ? 6 : 12, ...(on && ghost ? ghost : {}) } as CSSProperties}>
            <header className="brett-griff" onPointerDown={begin(b, 'move')}>
              {editing && !narrow && <button type="button" className="brett-anfasser" aria-label={`${def.title} verschieben: Pfeiltasten, mit Umschalt Größe ändern`} onKeyDown={keys(b)}><Grip aria-hidden /></button>}
              <def.icon aria-hidden /><h3>{def.title}</h3>
              {editing ? <>{narrow && <><IconButton size="klein" icon={ArrowUp} label={`${def.title} nach oben`} disabled={i === 0} onClick={() => shift(i, -1)} /><IconButton size="klein" icon={ArrowDown} label={`${def.title} nach unten`} disabled={i === list.length - 1} onClick={() => shift(i, 1)} /></>}<IconButton size="klein" icon={Close} label={`${def.title} entfernen`} onPointerDown={(e) => e.stopPropagation()} onClick={() => remove(b.key)} /></>
                : <a className="brett-weiter" href={moduleHref(def.moduleId)} aria-label={`${def.title}: Modul öffnen`} title="Modul öffnen"><OpenIcon aria-hidden /></a>}
            </header>
            <div className="brett-inhalt" inert={editing}><WidgetHost widgetId={b.widget} instanceKey={b.key} boardId={boardId} /></div>
            {editing && !narrow && <span className="brett-ecke" aria-hidden onPointerDown={begin(b, 'size')} />}
          </section>;
        })}
        {active && (() => { const b = list.find((x) => x.key === active); return b && <div className="brett-ziel" style={{ '--x': b.x + 1, '--y': b.y + 1, '--w': b.w, '--h': b.h } as CSSProperties} />; })()}
      </div>}
    {adding && <WidgetPicker where={where} used={stored.filter((b) => !REPEATABLE.has(b.widget)).map((b) => b.widget)} onPick={add} onClose={() => setAdding(false)} />}
  </div>;
}
export default WidgetBoard;
