import { type Entity } from '@/core/types';
import { kindInfo } from '@/ui';
import type { Comparison, FieldChange } from './unterschied';
import './kampagnen.css';

const cut = (s: string) => (s.length > 260 ? `${s.slice(0, 260)} …` : s);
/** Before and after, field by field. Also used by the version history. */
export function FieldChanges({ fields }: { fields: FieldChange[] }) {
  return <dl className="aenderung-felder">{fields.map((f) => <div key={f.path}><dt>{f.label}</dt><dd><del>{cut(f.before)}</del><ins>{cut(f.after)}</ins></dd></div>)}</dl>;
}
function Names({ title, rows, tone }: { title: string; rows: Entity<any>[]; tone: string }) {
  if (!rows.length) return null;
  return <section><h3 className={tone}>{title} ({rows.length})</h3><ul className="aenderung-namen">{rows.slice(0, 120).map((e) => { const I = kindInfo(e.kind); return <li key={e.id}><I.icon aria-hidden />{e.name}<small>{I.one}</small></li>; })}</ul></section>;
}
export function Changes({ diff }: { diff: Comparison }) {
  if (!diff.added.length && !diff.removed.length && !diff.changed.length) return <p>Seitdem hat sich nichts geändert.</p>;
  return <div className="stapel" style={{ '--s': '20px' } as any}>
    {!!diff.changed.length && <section><h3 className="geaendert">Geändert ({diff.changed.length})</h3>{diff.changed.slice(0, 80).map((c) => { const I = kindInfo(c.after.kind); return <details key={c.after.id} className="aenderung"><summary><I.icon aria-hidden /><b>{c.after.name}</b><small>{c.fields.map((f) => f.label).filter((l, i, a) => a.indexOf(l) === i).slice(0, 4).join(', ')}</small></summary><FieldChanges fields={c.fields} /></details>; })}</section>}
    <Names title="Dazugekommen" rows={diff.added} tone="neu" /><Names title="Verschwunden" rows={diff.removed} tone="weg" />
  </div>;
}
