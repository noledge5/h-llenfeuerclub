import { DAY, DEFAULT_CALENDAR, gameDate, toTime } from '@/core/clock';
import type { CalendarData, Id, LogEntry } from '@/core/types';

/** Window on time: ingame minute at the left edge and minutes per pixel. */
export interface View { t0: number; mpp: number }
export const MIN_MPP = 0.5, MAX_MPP = 360 * DAY * 60;
export const xOf = (v: View, t: number) => (t - v.t0) / v.mpp;
export const tOf = (v: View, x: number) => v.t0 + x * v.mpp;
/** Zoom so that the moment under the pointer stays under the pointer. */
export function zoomAt(v: View, x: number, factor: number): View { const mpp = Math.max(MIN_MPP, Math.min(MAX_MPP, v.mpp / factor)); return { mpp, t0: tOf(v, x) - x * mpp }; }
export function fitView(times: number[], width: number, pad = 60, padRight = Math.min(230, width * 0.24)): View {
  if (!times.length) return { t0: -15 * DAY, mpp: (30 * DAY) / width };
  const a = Math.min(...times), b = Math.max(...times), span = Math.max(b - a, 4 * DAY), room = Math.max(60, width - pad - padRight), mpp = Math.max(MIN_MPP, Math.min(MAX_MPP, span / room));
  return { mpp, t0: (a + b) / 2 - (pad + room / 2) * mpp };
}

export interface Tick { t: number; label: string; major: boolean }
const yearDays = (cal: CalendarData) => cal.months.reduce((s, m) => s + m.days, 0) || 360;
/** Marks at round dates of the campaign calendar, never closer than `gap` px. */
export function ticks(v: View, width: number, cal: CalendarData = DEFAULT_CALENDAR, gap = 96): Tick[] {
  const need = gap * v.mpp, a = v.t0 - need, b = tOf(v, width) + need, Y = yearDays(cal) * DAY, out: Tick[] = [];
  const hours = [1, 3, 6, 12].find((h) => h * 60 >= need), days = [1, 2, 5, 10].find((d) => d * DAY >= need);
  if (hours) {
    const s = hours * 60;
    for (let t = Math.ceil(a / s) * s; t <= b; t += s) { const g = gameDate(t, cal), day = g.hour === 0; out.push({ t, label: day ? `${g.day}. ${g.monthName}` : `${g.hour} Uhr`, major: day }); }
  } else if (days || need <= 30 * DAY) {
    const step = days ?? 15;
    for (let t = Math.ceil(a / DAY) * DAY; t <= b; t += DAY) { const g = gameDate(t, cal), len = cal.months[g.month].days; if (g.day === 1) out.push({ t, label: g.month === 0 ? `${g.monthName} ${g.year}` : g.monthName, major: true }); else if ((g.day - 1) % step === 0 && len - g.day + 1 >= step * 0.7) out.push({ t, label: `${g.day}.`, major: false }); }
  } else if (need <= Y / 2) {
    const n = cal.months.length, mStep = [1, 2, 3, 4, 6].find((m) => (m / n) * Y >= need) ?? 6, y0 = Math.floor(a / Y), y1 = Math.ceil(b / Y);
    for (let y = y0; y <= y1; y++) for (let m = 0; m < n; m += mStep) { const t = toTime(cal, y, m, 1); if (t >= a && t <= b && (n - m >= mStep * 0.7)) out.push({ t, label: m === 0 ? `Jahr ${y}` : cal.months[m].name, major: m === 0 }); }
  } else {
    let step = 1; for (const s of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) { step = s; if (s * Y >= need) break; }
    for (let y = Math.ceil(a / Y / step) * step; y * Y <= b; y += step) out.push({ t: y * Y, label: `Jahr ${y}`, major: y % (step * 5) === 0 });
  }
  return out;
}
/** Rows for labels so that none covers another. Returns the lane per item, in the order given. */
export function packLanes(items: { x: number; w: number }[], lanes: number, gap = 10): (number | null)[] {
  const ends = Array<number>(lanes).fill(-Infinity), out: (number | null)[] = Array(items.length).fill(null);
  items.map((it, i) => ({ ...it, i })).sort((a, b) => a.x - b.x || a.i - b.i).forEach((it) => { const l = ends.findIndex((e) => it.x >= e + gap); if (l < 0) return; ends[l] = it.x + it.w; out[it.i] = l; });
  return out;
}
/** Planned events which the clock passed between two moments. */
export const passed = <T extends { data: { type: string; time: number; done?: boolean } }>(events: T[], oldTime: number, time: number) => events.filter((e) => e.data.type === 'geplant' && !e.data.done && e.data.time > oldTime && e.data.time <= time);

/** Ingame time of a log entry: the last clock change before it. Without any, the present. */
export function timeOfLog(marks: Pick<LogEntry, 'at' | 'payload'>[], at: number, now: number): number {
  let best: number | undefined;
  for (const m of marks) { if (m.at <= at) best = m.payload.time; else return best ?? m.payload.oldTime; }
  return best ?? now;
}
export interface Moment { key: string; time: number; name: string; what: string; entityId?: Id }
const WHAT: Record<string, [string, string]> = { 'scene.completed': ['Szene gespielt', 'sceneId'], 'combat.ended': ['Kampf', 'combatId'], 'quest.completed': ['Quest erledigt', 'questId'], 'party.moved': ['Angekommen', 'placeId'] };
export const HISTORY_TYPES = Object.keys(WHAT);
/** The way of the party, taken from the permanent log. */
export function partyHistory(log: LogEntry[], now: number): Moment[] {
  const rows = [...log].sort((a, b) => a.at - b.at), marks = rows.filter((r) => r.type === 'time.advanced');
  return rows.filter((r) => WHAT[r.type]).map((r) => { const [what, key] = WHAT[r.type]; const p = r.payload ?? {}; return { key: `log${r.id}`, time: p.gameTime ?? timeOfLog(marks, r.at, now), name: p.name ?? (r.type === 'combat.ended' ? (p.victory === false ? 'Kampf verloren' : `Kampf überstanden${p.rounds ? ` (${p.rounds} Runden)` : ''}`) : what), what, entityId: p[key] }; });
}
