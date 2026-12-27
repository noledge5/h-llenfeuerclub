import { useState } from 'react';
import { useEntities } from '@/core/hooks';
import { EmptyState, Panel, Segmented, Stat } from '@/ui';
import Chart from '~icons/game-icons/histogram';
import { d20Stats } from './logic';
import { type Span, useRolls } from './session';

const de = (n: number, d = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export function Stats() {
  const [span, setSpan] = useState<Span>('alle'), rolls = useRolls(span, 5000), people = useEntities('character'), s = d20Stats(rolls ?? []);
  const named = s.people.map((p) => ({ ...p, name: p.id.startsWith('name:') ? p.id.slice(5) : people?.find((c) => c.id === p.id)?.name ?? 'Unbekannt' }));
  return <Panel title="Wie die W20 fallen" icon={Chart} actions={<Segmented label="Zeitraum" value={span} onChange={setSpan} options={[{ value: 'sitzung', label: 'Heute' }, { value: 'alle', label: 'Alle' }]} />}>
    {!s.n ? <EmptyState icon={Chart} title="Noch kein W20 gefallen">Wirf oben einen W20. Ab dann siehst du hier, wie das Glück verteilt ist.</EmptyState> : <div className="stapel" style={{ ['--s' as any]: '22px' }}>
      <div className="wu-zahlen"><Stat value={s.n} label={s.n === 1 ? 'W20 gewertet' : 'W20 gewertet'} /><Stat value={de(s.mean)} label="im Schnitt (erwartet 10,5)" /><Stat value={s.crits} label={`natürliche 20 (erwartet ${de(s.n / 20)})`} /><Stat value={s.fumbles} label={`natürliche 1 (erwartet ${de(s.n / 20)})`} /></div>
      <Distribution counts={s.counts} n={s.n} />
      {!!named.length && <section className="stapel"><h3>Glück</h3><p className="leise">Abstand zum Schnitt von 10,5. Rechts der Linie meint es der Würfel gut. Bei Vorteil zählen beide Würfel.</p>
        <div className="wu-glueck">{named.slice(0, 16).map((p) => { const w = Math.min(50, Math.abs(p.luck) / 9.5 * 50); return [<b key={`${p.id}n`}>{p.name}</b>, <div key={`${p.id}b`} className="bahn" role="img" aria-label={`${p.name}: Schnitt ${de(p.mean)}`} title={`Schnitt ${de(p.mean)}, ${p.crits} × 20, ${p.fumbles} × 1`}><i style={{ left: p.luck >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, background: p.luck >= 0 ? 'var(--gruenspan)' : 'var(--blut)', borderRadius: p.luck >= 0 ? '0 4px 4px 0' : '4px 0 0 4px' }} /></div>, <small key={`${p.id}z`}>{p.luck >= 0 ? '+' : '−'}{de(Math.abs(p.luck))} bei {p.n} {p.n === 1 ? 'Wurf' : 'Würfen'}</small>]; })}</div></section>}
    </div>}
  </Panel>;
}
function Distribution({ counts, n }: { counts: number[]; n: number }) {
  const [at, setAt] = useState<number | null>(null), want = n / 20, top = Math.max(...counts, want * 1.2, 1), W = 800, H = 230, bw = W / 20, y = (v: number) => H - (v / top) * (H - 24);
  return <figure className="wu-diagramm" style={{ margin: 0 }}>
    <svg viewBox={`0 0 ${W} ${H + 28}`} role="img" aria-label={`Verteilung: ${counts.map((c, i) => `${i + 1}: ${c}`).join(', ')}`} onPointerLeave={() => setAt(null)}>
      <line x1={0} x2={W} y1={H} y2={H} stroke="var(--linie-stark)" />
      {counts.map((c, i) => { const h = H - y(c), x = i * bw + 5, w = bw - 10, r = Math.min(4, h); return <g key={i} onPointerEnter={() => setAt(i)}><rect className="hit" x={i * bw} y={0} width={bw} height={H + 28} />{c > 0 && <path className="mark" fill="var(--glut)" d={`M${x} ${H}V${y(c) + r}q0 ${-r} ${r} ${-r}H${x + w - r}q${r} 0 ${r} ${r}V${H}Z`} />}<text x={i * bw + bw / 2} y={H + 20} textAnchor="middle" style={i === 0 || i === 19 ? { fontWeight: 800, fill: 'var(--text)' } : undefined}>{i + 1}</text>{c > 0 && (i === 0 || i === 19 || c === top) && <text x={i * bw + bw / 2} y={y(c) - 6} textAnchor="middle">{c}</text>}</g>; })}
      <line x1={0} x2={W} y1={y(want)} y2={y(want)} stroke="var(--text)" strokeWidth={2} strokeDasharray="6 5" pointerEvents="none" />
    </svg>
    <figcaption className="wu-hinweis">{at === null ? `Gestrichelt: der erwartete Wert, ${de(want)} je Zahl.` : `Die ${at + 1} fiel ${counts[at]} Mal, das sind ${de(counts[at] / n * 100)} %. Erwartet sind 5 %.`}</figcaption>
  </figure>;
}
