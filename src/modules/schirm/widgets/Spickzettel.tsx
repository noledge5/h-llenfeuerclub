import { type CSSProperties, useMemo, useState } from 'react';
import { useCampaign, useSetting } from '@/core/hooks';
import { cheatSheet, searchSheet } from '../spickzettel';
import { useInstance } from '../instance';

export default function Spickzettel() {
  const rules = useCampaign()?.data.rules ?? '2024', { key } = useInstance();
  const [tab, setTab] = useSetting(`spickzettel:${key}`, 'zustaende'), [q, setQ] = useState('');
  const sheet = useMemo(() => cheatSheet(rules), [rules]);
  const shown = q.trim() ? searchSheet(sheet, q) : sheet.filter((s) => s.id === tab);
  return <div className="spick">
    <input type="search" className="eingabe" placeholder="Regel suchen, zum Beispiel liegend" aria-label="Regel suchen" value={q} onChange={(e) => setQ(e.target.value)} />
    {!q.trim() && <div className="spick-reiter" role="tablist">{sheet.map((s) => <button key={s.id} type="button" role="tab" aria-selected={s.id === tab} onClick={() => setTab(s.id)}>{s.title}</button>)}</div>}
    <div className="spick-liste" tabIndex={0} role="region" aria-label="Spickzettel">{shown.map((s) => <section key={s.id}>{q.trim() && <h4>{s.title}</h4>}<dl>{s.rows.map((r) => <div key={r.name} style={r.color ? ({ '--m': r.color } as CSSProperties) : undefined}><dt>{r.name}{r.value && <b>{r.value}</b>}</dt><dd>{r.text}</dd></div>)}</dl></section>)}
      {!shown.length && <p className="leise">Dazu steht nichts auf dem Spickzettel.</p>}</div>
  </div>;
}
