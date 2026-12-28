import { useState } from 'react';
import Hourglass from '~icons/game-icons/hourglass';
import Lantern from '~icons/game-icons/lantern-flame';
import Eye from '~icons/lucide/eye';
import { moduleHref } from '@/core/router';
import type { Entity } from '@/core/types';
import { Button, Chip, EmptyState, Meter, SearchInput, Segmented, Select, Toggle } from '@/ui';
import { useEntity } from '@/core/hooks';
import Board from '~icons/game-icons/wooden-sign';
import Plus from '~icons/lucide/plus';
import { byImportance, countdown, isClosed, progress, type Quest, QUEST_STATUS, QUEST_TYPES, type QuestStatus, type QuestType, rewardText, statusInfo, typeInfo } from './logic';
import { Seal, tilt, tornEdge } from './meta';

/** One parchment note. `full` is the large version on the page of a single quest. */
export function Note({ quest: q, now, href, full }: { quest: Quest; now: number; href?: string; full?: boolean }) {
  const d = q.data, time = isClosed(d.status) ? null : countdown(d.deadline, now), reward = rewardText(d.reward);
  const goals = full ? d.goals : [...d.goals].sort((a, b) => Number(a.done) - Number(b.done)).slice(0, 3), more = d.goals.length - goals.length;
  const inner = <>
    <span className="nagel" aria-hidden />
    <span className="papier" style={{ clipPath: tornEdge(q.id) }}>
      {d.status === 'geruecht' && <span className="quests-geruecht">Man munkelt …</span>}
      <b className="titel">{q.name}</b>
      {q.summary && <span className="kurz">{q.summary}</span>}
      {!!goals.length && <ul className="ziele">{goals.map((g) => <li key={g.id} className={g.done ? 'fertig' : undefined}><i aria-hidden /><span>{g.text || 'Neues Ziel'}{g.hidden && <em> (verborgen)</em>}{g.done && <span className="sr"> (geschafft)</span>}</span></li>)}{more > 0 && <li><span>und {more} {more === 1 ? 'weiteres' : 'weitere'}</span></li>}</ul>}
      <span className="fuss"><span>{reward && <span>{reward}</span>}{time && <span className={`frist${time.overdue || time.soon ? ' eilt' : ''}`}><Hourglass aria-hidden />{time.text}</span>}</span></span>
    </span>
    {q.visibility === 'players' && <Eye className="auge" aria-label="Für Spielende sichtbar" />}
    {isClosed(d.status) && <span className="quests-stempel">{statusInfo(d.status).label}</span>}
    <Seal type={d.type} seed={q.id} size={full ? 72 : 56} />
  </>;
  const props = { className: `quests-zettel ${d.type} ${d.status}`, style: { '--dreh': `${tilt(q.id).toFixed(2)}deg` } as any };
  return href ? <a {...props} href={href}>{inner}</a> : <div {...props}>{inner}</div>;
}

export function BoardView({ quests, now, onNew }: { quests: Quest[]; now: number; onNew: () => void }) {
  const [type, setType] = useState<QuestType | null>(null), [closed, setClosed] = useState(false);
  const open = quests.filter((q) => closed || !isClosed(q.data.status));
  const shown = open.filter((q) => !type || q.data.type === type).sort(byImportance).slice(0, 120);
  const done = quests.filter((q) => isClosed(q.data.status)).length;
  return <>
    <div className="reihe" style={{ justifyContent: 'space-between' }}>
      <div className="quests-legende" role="group" aria-label="Nach Art filtern">{QUEST_TYPES.map((t) => { const n = open.filter((q) => q.data.type === t.id).length; return n > 0 || type === t.id ? <button type="button" key={t.id} aria-pressed={type === t.id} onClick={() => setType(type === t.id ? null : t.id)}><Seal type={t.id} size={32} />{t.label}<small>{n}</small></button> : null; })}</div>
      {done > 0 && <Toggle checked={closed} onChange={setClosed}>{done} abgeschlossene zeigen</Toggle>}
    </div>
    <div className="quests-brett" data-testid="brett"><Lantern className="quests-laterne" aria-hidden />
      {shown.length ? <div className="quests-zettelwand">{shown.map((q) => <Note key={q.id} quest={q} now={now} href={moduleHref('quests', q.id)} />)}</div>
        : <EmptyState icon={Board} title={quests.length ? 'Hier hängt gerade nichts' : 'Das Brett ist leer'} action={<Button variant="haupt" icon={Plus} onClick={onNew}>Quest aushängen</Button>}>{quests.length ? 'Alle Quests dieser Art sind abgeschlossen.' : 'Häng den ersten Auftrag aus: Titel, Ziele, Belohnung. Den Rest füllst du später.'}</EmptyState>}
    </div>
  </>;
}

const Giver = ({ id }: { id?: string | null }) => { const e = useEntity(id) as Entity | undefined; return <>{e?.name ?? ''}</>; };
export function ListView({ quests, now }: { quests: Quest[]; now: number }) {
  const [q, setQ] = useState(''), [status, setStatus] = useState<QuestStatus | 'alle'>('alle'), [type, setType] = useState<QuestType | ''>('');
  const s = q.trim().toLowerCase();
  const rows = quests.filter((x) => (status === 'alle' || x.data.status === status) && (!type || x.data.type === type) && (!s || `${x.name} ${x.summary ?? ''} ${x.data.goals.map((g) => g.text).join(' ')}`.toLowerCase().includes(s))).sort(byImportance);
  return <>
    <div className="reihe"><div style={{ flex: '1 1 220px' }}><SearchInput value={q} onChange={setQ} placeholder="Quest suchen" /></div>
      <Segmented label="Status" value={status} onChange={setStatus} options={[{ value: 'alle', label: 'Alle' }, ...QUEST_STATUS.map((x) => ({ value: x.id, label: x.label }))]} />
      <Select className="quests-artwahl" label="Art" value={type} onChange={(v) => setType(v as any)} empty="Jede Art" options={QUEST_TYPES.map((t) => ({ value: t.id, label: t.label }))} /></div>
    {rows.length ? <div className="tafel rollt"><table className="liste"><thead><tr><th>Quest</th><th>Status</th><th style={{ minWidth: 150 }}>Fortschritt</th><th>Auftraggeber</th><th>Frist</th><th>Belohnung</th></tr></thead><tbody>
      {rows.slice(0, 200).map((x) => { const p = progress(x.data), t = isClosed(x.data.status) ? null : countdown(x.data.deadline, now), st = statusInfo(x.data.status); return <tr key={x.id}>
        <td><a href={moduleHref('quests', x.id)} style={{ display: 'flex', gap: 11, alignItems: 'center', color: 'var(--text)', fontWeight: 700, textDecoration: 'none', minWidth: 200 }}><Seal type={x.data.type} seed={x.id} size={34} /><span>{x.name}<br /><small className="leise" style={{ fontWeight: 400, fontSize: 15 }}>{typeInfo(x.data.type).label}</small></span></a></td>
        <td><Chip color={st.color}>{st.label}</Chip></td>
        <td>{p.total ? <><Meter value={p.ratio * 100} max={100} label="Fortschritt" /><span className="leise">{p.done} von {p.total}</span></> : <span className="leise">ohne Ziele</span>}</td>
        <td><Giver id={x.data.giverId} /></td>
        <td style={t?.overdue || t?.soon ? { color: 'var(--blut)', fontWeight: 700 } : undefined}>{t?.text}</td><td>{rewardText(x.data.reward)}</td></tr>; })}
    </tbody></table></div> : <EmptyState icon={Board} title="Keine Quest passt">Andere Suchwörter oder einen anderen Status probieren.</EmptyState>}
    {rows.length > 200 && <p className="leise">Die ersten 200 von {rows.length}. Grenz die Suche ein, um den Rest zu sehen.</p>}
  </>;
}
