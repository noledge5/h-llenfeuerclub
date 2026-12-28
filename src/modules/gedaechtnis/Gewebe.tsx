import { useEffect, useMemo, useRef, useState } from 'react';
import type { Id } from '@/core/types';
import { Button, EntityImage, Segmented } from '@/ui';
import type { File } from './akte';
import { weave } from './weben';

const HEAD = 62, FOOT = 26, LEFT = 34, TONES = ['--gold', '--arkan', '--glut', '--gruenspan', '--amethyst', '--blut', '--text-2'];
const HOW = { bericht: 'Bericht', szene: 'Szene', protokoll: 'Protokoll', geplant: 'Geplant' };
const day = (t?: number | null) => (t ? new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : '');
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The loom: every person is a thread, every evening ties a knot, and whoever stays away frays out. */
export function Gewebe({ file, picked, onPick }: { file: File; picked: Id | null; onPick: (id: Id | null) => void }) {
  const [kind, setKind] = useState<'npc' | 'place'>('npc'), box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(900), [hot, setHot] = useState<Id | null>(null);
  const cloth = useMemo(() => weave(file, kind), [file, kind]), n = cloth.cols.length;
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setWidth(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, []);
  const step = Math.max(172, (width - LEFT) / Math.max(1, n)), W = LEFT + step * n, H = HEAD + cloth.height + FOOT + 24, x = (c: number) => LEFT + step * c + 12, y = (v: number) => HEAD + 22 + v;
  // the latest evening matters most
  useEffect(() => { const el = box.current; if (el) el.scrollLeft = el.scrollWidth; }, [n, kind, step]);
  const focus = hot ?? picked, one = picked ? file.by.get(picked) : undefined, seen = picked ? file.seen.get(picked) ?? [] : [];
  return <section className="gd-gewebe" aria-label="Gewebe der Kampagne">
    <header><div><h2>Das Gewebe</h2><p>Jeder Faden ist {kind === 'npc' ? 'eine Person' : 'ein Ort'}, jeder Knoten ein Abend. Was lange fehlt, franst aus.</p></div><Segmented label="Fäden" value={kind} onChange={(k) => { setKind(k); onPick(null); }} options={[{ value: 'npc', label: 'Personen' }, { value: 'place', label: 'Orte' }]} /></header>
    <div className="gd-rahmen" ref={box}>{cloth.threads.length ? <svg width={W} height={H} role="group" aria-label={`${cloth.threads.length} Fäden über ${n} Sitzungen`} onClick={(e) => { if (e.target === e.currentTarget) onPick(null); }}>
      {cloth.cols.map((s, c) => { const plan = s === file.next; return <g key={s.id} className={plan ? 'gd-spalte gd-plan' : 'gd-spalte'}><line x1={x(c)} x2={x(c)} y1={HEAD - 8} y2={H - 6} /><a href={`#/m/sitzungen/${s.id}`}><text x={x(c) - 6} y={20} className="gd-nr">{plan ? 'Als Nächstes' : `Sitzung ${s.data.number}`}</text><text x={x(c) - 6} y={39}>{short(s.name, Math.floor(step / 8.2))}</text></a></g>; })}
      {cloth.threads.map((t) => {
        const color = `var(${TONES[t.tone]})`, p = t.points, dead = t.entity.data.status === 'tot', stop = Math.max(t.last, t.planned ? n - 1 : -1); let firm = '', loose = '';
        p.forEach((a, i) => { const b = p[i + 1]; if (!b) return; const m = step * 0.42, d = `M${x(a.col)} ${y(a.y)}C${x(a.col) + m} ${y(a.y)} ${x(b.col) - m} ${y(b.y)} ${x(b.col)} ${y(b.y)}`; if (a.col < stop) firm += d; else loose += d; });
        const last = p[p.length - 1], ex = x(last.col), ey = y(last.y), tail = Math.min(step * 0.46, 92), first = p[0], away = !t.planned;
        const state = focus ? (focus === t.entity.id ? 'an' : 'aus') : undefined, label = short(t.entity.name, Math.floor((step - 30) / 7.6));
        return <g key={t.entity.id} className="gd-faden" data-an={state} style={{ color }} role="button" tabIndex={0} aria-pressed={picked === t.entity.id} aria-label={`${t.entity.name}, ${t.planned ? 'kommt in der nächsten Sitzung' : t.last >= 0 ? `zuletzt in Sitzung ${cloth.cols[t.last].data.number}` : 'noch nie'}`}
          onMouseEnter={() => setHot(t.entity.id)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(t.entity.id)} onBlur={() => setHot(null)} onClick={() => onPick(picked === t.entity.id ? null : t.entity.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(picked === t.entity.id ? null : t.entity.id); } }}>
          <path className="gd-treffer" d={`${firm}${loose}M${ex} ${ey}h${tail}`} />
          <path className="gd-schatten" d={firm} /><path className="gd-fest" d={firm} /><path className="gd-lose" d={loose} />
          {dead ? <path className="gd-ende" d={`M${ex - 5} ${ey - 5}l10 10m0 -10l-10 10`} /> : away && [-1, 0, 1].map((k) => <path key={k} className="gd-franse" d={`M${ex} ${ey}q${tail * 0.5} ${k * 2} ${tail * (1 - Math.abs(k) * 0.16)} ${k * 8 + 2}`} />)}
          {p.filter((a) => a.in).map((a) => <circle key={a.col} cx={x(a.col)} cy={y(a.y)} r={a.col === stop ? 7 : 5.5} className={cloth.cols[a.col] === file.next ? 'gd-knoten gd-kommt' : 'gd-knoten'} />)}
          <text className="gd-name" x={x(first.col) + 13} y={y(first.y) - 8}>{label}</text>
          {last.col !== first.col && <text className="gd-name" x={ex + 13} y={ey - 8} data-lose={away && t.last < file.played.length - 1 || undefined}>{label}</text>}
        </g>;
      })}
      {cloth.knots.filter((k) => k.n > 1).map((k) => <rect key={k.col} className="gd-bund" x={x(k.col) - 12} width={24} y={y(k.top) - 12} height={k.bottom - k.top + 24} rx={12} />)}
    </svg> : <p className="leise">{file.played.length ? `In den Berichten kommt noch ${kind === 'npc' ? 'keine Person' : 'kein Ort'} vor. Schreib Namen in den Sitzungsbericht, am besten als [[Name]].` : 'Der erste Knoten entsteht mit der ersten gespielten Sitzung.'}</p>}</div>
    {one && <div className="gd-spur"><a href={`#/m/${one.kind === 'npc' ? 'personen' : 'welt'}/${one.id}`}><EntityImage entity={one} size={54} /><span><b>{one.name}</b><small>{one.summary}</small></span></a>
      <ol>{seen.map((a) => <li key={a.col} data-wie={a.how}><b>{a.how === 'geplant' ? 'Als Nächstes' : `Sitzung ${cloth.cols[a.col]?.data.number}`}</b><span>{a.quote ?? HOW[a.how]}</span><small>{day(cloth.cols[a.col]?.data.date)}</small></li>)}</ol><Button size="klein" onClick={() => onPick(null)}>Schließen</Button></div>}
  </section>;
}
