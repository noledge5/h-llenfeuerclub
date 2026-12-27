import { type KeyboardEvent, useEffect, useId, useState } from 'react';

const de = (n: number, digits = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });
const nice = (max: number) => { if (max > 10 && max <= 16) return max <= 12 ? 12 : 16; const p = 10 ** Math.floor(Math.log10(Math.max(1, max))); return Math.max(1, [1, 2, 4, 6, 8, 10].map((k) => k * p).find((v) => v >= max) ?? max); };
/** Square at the baseline, 4 px rounded at the data end. */
const column = (x: number, y: number, w: number, h: number) => { const r = Math.min(4, h, w / 2); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };

const QUERY = '(max-width: 760px)';
function useNarrow() { const [n, set] = useState(() => matchMedia(QUERY).matches); useEffect(() => { const m = matchMedia(QUERY), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return n; }
/** How the d20 fell. 1 and 20 carry their own shape and label, the dashed line is what a fair die would do. */
export function D20Chart({ faces, total }: { faces: number[]; total: number }) {
  const [at, setAt] = useState<number | null>(null), id = useId(), narrow = useNarrow();
  const W = narrow ? 390 : 800, H = 270, L = narrow ? 26 : 38, cw = narrow ? 13 : 24, B = 34, T = 34, fair = total / 20, max = nice(Math.max(...faces, fair)), bw = (W - L - 8) / 20, y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = max >= 4 ? [0, max / 2, max] : [0, max];
  const key = (e: KeyboardEvent) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by) { e.preventDefault(); setAt((a) => Math.min(20, Math.max(1, (a ?? (by > 0 ? 0 : 21)) + by))); } };
  return <figure className="stat-bild"><svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-labelledby={id} onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
    {ticks.map((t) => <g key={t}><line x1={L} x2={W} y1={y(t)} y2={y(t)} className="stat-gitter" /><text x={L - 8} y={y(t) + 5} textAnchor="end">{de(t, 1)}</text></g>)}
    {faces.slice(1).map((n, i) => { const v = i + 1, x = L + 4 + i * bw + (bw - cw) / 2, h = (H - T - B) * (n / max), kind = v === 20 ? ' zwanzig' : v === 1 ? ' eins' : ''; return <g key={v} onPointerEnter={() => setAt(v)} onPointerDown={() => setAt(v)}>
      <rect x={L + 4 + i * bw} y={T} width={bw} height={H - T} fill="transparent" />{n > 0 && <path d={column(x, y(n), cw, h)} className={`stat-saeule${kind}${at === v ? ' an' : ''}`} />}
      <text x={x + cw / 2} y={H - 10} textAnchor="middle" className={v === 1 || v === 20 || at === v ? 'stat-wert' : undefined}>{v}</text></g>; })}
    <line x1={L} x2={W} y1={y(fair)} y2={y(fair)} className="stat-soll" />
    {[1, 20].map((v) => faces[v] > 0 && <text key={v} x={L + 4 + (v - 1) * bw + bw / 2} y={y(faces[v]) - 8} textAnchor="middle" className="stat-wert">{de(faces[v])}</text>)}
  </svg><figcaption id={id} role="status">{at ? <><b>{de(faces[at])}-mal die {at}</b>, erwartet wären {de(fair, 1)}</> : <>Gestrichelt: So oft fiele jede Zahl bei einem perfekten Würfel ({de(fair, 1)}).</>}</figcaption></figure>;
}

export interface Bar { id: string; label: string; sub?: string; value: number }
/** One series over the evenings. Values stand on the caps while there is room for them. */
export function Columns({ bars, format, title }: { bars: Bar[]; format: (n: number) => string; title: string }) {
  const [at, setAt] = useState<string | null>(null), id = useId();
  const W = Math.max(420, bars.length * 58 + 20), H = 230, B = 34, T = 28, max = Math.max(1, ...bars.map((b) => b.value)), bw = (W - 20) / bars.length, hit = bars.find((b) => b.id === at), best = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  const key = (e: KeyboardEvent) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by) { e.preventDefault(); const i = bars.findIndex((b) => b.id === at); setAt(bars[Math.min(bars.length - 1, Math.max(0, i < 0 ? 0 : i + by))].id); } };
  return <figure className="stat-bild"><div className="rollt"><svg viewBox={`0 0 ${W} ${H}`} style={{ minWidth: Math.min(W, bars.length * 44) }} role="img" tabIndex={0} aria-labelledby={id} onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
    <line x1="4" x2={W - 4} y1={H - B} y2={H - B} className="stat-gitter" />
    {bars.map((b, i) => { const h = (H - T - B) * (b.value / max), x = 10 + i * bw + (bw - 24) / 2; return <g key={b.id} onPointerEnter={() => setAt(b.id)} onPointerDown={() => setAt(b.id)}><rect x={10 + i * bw} y="0" width={bw} height={H} fill="transparent" />{b.value > 0 && <path d={column(x, H - B - h, 24, h)} className={`stat-saeule${at === b.id ? ' an' : ''}`} />}{(bars.length <= 8 || b === best) && b.value > 0 && <text x={x + 12} y={H - B - h - 8} textAnchor="middle" className="stat-wert">{format(b.value)}</text>}<text x={x + 12} y={H - 10} textAnchor="middle">{b.label}</text></g>; })}
  </svg></div><figcaption id={id} role="status">{hit ? <><b>{format(hit.value)}</b>, {hit.sub}</> : <>{title}, nach Nummer der Sitzung</>}</figcaption></figure>;
}

export function Ranking({ rows, unit, limit = 8 }: { rows: { name: string; n: number }[]; unit: string; limit?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.n)), rest = rows.slice(limit).reduce((s, r) => s + r.n, 0);
  return <ul className="stat-rang">{rows.slice(0, limit).map((r) => <li key={r.name}><span>{r.name}</span><i aria-hidden><b style={{ width: `${(r.n / max) * 100}%` }} /></i><strong>{de(r.n)}<span className="sr"> {unit}</span></strong></li>)}{rest > 0 && <li><span className="leise">{rows.length - limit} weitere</span><i aria-hidden /><strong>{de(rest)}</strong></li>}</ul>;
}
/** Small version of the d20 chart for one row of a table. */
export function MiniFaces({ faces, label }: { faces: number[]; label: string }) {
  const max = Math.max(1, ...faces);
  return <svg className="stat-mini" viewBox="0 0 122 34" role="img" aria-label={label}>{faces.slice(1).map((n, i) => <rect key={i} x={1 + i * 6} y={33 - 31 * (n / max)} width="4" height={Math.max(n ? 2 : 0, 31 * (n / max))} className={i === 19 ? 'zwanzig' : i === 0 ? 'eins' : undefined} />)}<line x1="0" x2="122" y1="33.5" y2="33.5" className="stat-gitter" /></svg>;
}
