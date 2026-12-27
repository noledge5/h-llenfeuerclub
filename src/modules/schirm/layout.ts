/** Pure layout maths: the grid board (WidgetBoard) and the free DM screen. No React, no database. */
export const COLS = 12;
export const ROW = 72;
export const GAP = 14;

export interface Box { key: string; widget: string; x: number; y: number; w: number; h: number }
type Rect = Pick<Box, 'x' | 'y' | 'w' | 'h'>;

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const hits = (list: Box[], b: Box) => list.some((o) => o.key !== b.key && overlaps(o, b));
const byPlace = (a: Rect, b: Rect) => a.y - b.y || a.x - b.x;

export function clampBox<T extends Rect>(b: T, cols = COLS, min = 2): T {
  const w = Math.max(min, Math.min(cols, Math.round(b.w))), h = Math.max(min, Math.min(24, Math.round(b.h)));
  return { ...b, w, h, x: Math.max(0, Math.min(cols - w, Math.round(b.x))), y: Math.max(0, Math.round(b.y)) };
}
/** First free spot, row by row from the top. */
export function firstFree(list: Box[], w: number, h: number, cols = COLS): { x: number; y: number } {
  const width = Math.min(w, cols), bottom = Math.max(0, ...list.map((b) => b.y + b.h));
  for (let y = 0; y <= bottom; y++) for (let x = 0; x + width <= cols; x++) if (!list.some((o) => overlaps(o, { x, y, w: width, h }))) return { x, y };
  return { x: 0, y: bottom };
}
/** Everything falls up as far as it can. Overlaps are resolved downwards. */
export function compact(list: Box[], first?: string): Box[] {
  const out: Box[] = [];
  for (const b of [...list].sort((a, c) => a.y - c.y || Number(c.key === first) - Number(a.key === first) || a.x - c.x)) {
    const box = { ...b };
    while (hits(out, box)) box.y++;
    while (box.y > 0 && !hits(out, { ...box, y: box.y - 1 })) box.y--;
    out.push(box);
  }
  return out.sort(byPlace);
}
/** Put one box where the user wants it. The others step aside: upwards if there is room, else down. */
export function place(list: Box[], moved: Box, cols = COLS): Box[] {
  const me = clampBox(moved, cols);
  const out: Box[] = [me], down = me.y > (list.find((x) => x.key === me.key)?.y ?? 0);
  for (const b of list.filter((x) => x.key !== me.key).sort(byPlace)) {
    const box = { ...b }, lead = me.y + me.h / 2 - (box.y + box.h / 2);
    if (overlaps(box, me) && (lead > 0 || (down && lead === 0))) {
      const up = { ...box, y: me.y - box.h };
      if (up.y >= 0 && !hits(out, up)) { out.push(up); continue; }
    }
    while (hits(out, box)) box.y++;
    out.push(box);
  }
  return compact(out, me.key);
}
/** Sizes only: puts them one after the other into the first gap. */
export function pack(list: Omit<Box, 'x' | 'y'>[], cols = COLS): Box[] {
  const out: Box[] = [];
  for (const b of list) { const w = Math.min(cols, b.w); out.push({ ...b, w, ...firstFree(out, w, b.h, cols) }); }
  return out;
}
/** Widens boxes into free columns on their right, so that a fresh board has no holes at the edge. */
export function widen(list: Box[], cols = COLS): Box[] {
  const out = list.map((b) => ({ ...b }));
  for (const b of out) while (b.x + b.w < cols && !hits(out, { ...b, w: b.w + 1 })) b.w++;
  return out;
}
export const rowsOf = (list: Rect[]) => Math.max(0, ...list.map((b) => b.y + b.h));

// ------------------------------------------------------------------ free screen, pixels

/** Nearest target within reach, otherwise the grid. */
function snapValue(v: number, targets: number[], grid: number, reach: number) {
  let best = v, dist = reach + 0.001;
  for (const t of targets) { const d = Math.abs(t - v); if (d < dist) { best = t; dist = d; } }
  return dist <= reach ? best : grid > 0 ? Math.round(v / grid) * grid : v;
}
export interface SnapOptions { W: number; H: number; grid: number; gap: number; reach: number }
/** Window dragged: sticks to the edges of the screen and of the other windows, else to the grid. */
export function snapMove(r: Rect, others: Rect[], o: SnapOptions): { x: number; y: number } {
  const near = others.filter((b) => b.y < r.y + r.h + o.reach * 4 && r.y < b.y + b.h + o.reach * 4), beside = others.filter((b) => b.x < r.x + r.w + o.reach * 4 && r.x < b.x + b.w + o.reach * 4);
  const x = snapValue(r.x, [0, o.W - r.w, ...near.flatMap((b) => [b.x + b.w + o.gap, b.x - r.w - o.gap]), ...beside.flatMap((b) => [b.x, b.x + b.w - r.w])], o.grid, o.reach);
  const y = snapValue(r.y, [0, o.H - r.h, ...beside.flatMap((b) => [b.y + b.h + o.gap, b.y - r.h - o.gap]), ...near.flatMap((b) => [b.y, b.y + b.h - r.h])], o.grid, o.reach);
  return { x: Math.max(0, Math.min(o.W - r.w, x)), y: Math.max(0, y) };
}
export function snapResize(r: Rect, others: Rect[], o: SnapOptions, min = { w: 180, h: 110 }): { w: number; h: number } {
  const right = snapValue(r.x + r.w, [o.W, ...others.flatMap((b) => [b.x - o.gap, b.x + b.w])], o.grid, o.reach);
  const bottom = snapValue(r.y + r.h, [o.H, ...others.flatMap((b) => [b.y - o.gap, b.y + b.h])], o.grid, o.reach);
  return { w: Math.max(min.w, Math.min(o.W - r.x, right - r.x)), h: Math.max(min.h, bottom - r.y) };
}
