import { useState } from 'react';
import Candle from '~icons/game-icons/candle-light';
import Shield from '~icons/game-icons/checked-shield';
import Todo from '~icons/game-icons/checklist';
import Quill from '~icons/game-icons/quill-ink';
import Book from '~icons/game-icons/open-book';
import Bag from '~icons/game-icons/swap-bag';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import { Button, Chip, ConfirmButton, EmptyState, LinkButton, ListDetail, Page, PageHead, Tabs, TextInput } from '@/ui';
import { After } from './After';
import { Before } from './Before';
import { During } from './During';
import { checks, createSession, minutesText, type Session, TEMPLATES, upcoming, whenText } from './logic';
import { SafetyView } from './Safety';
import { TodoList } from './Todos';
import './sitzungen.css';

type View = 'sitzungen' | 'aufgaben' | 'sicherheit';
type Phase = 'vorher' | 'jetzt' | 'nachher';
const STATUS = { geplant: ['Geplant', 'var(--gold)'], laeuft: ['Läuft', 'var(--glut)'], fertig: ['Gespielt', 'var(--gut)'] } as const;

function Detail({ session: s, sessions }: { session: Session; sessions: Session[] }) {
  const natural: Phase = s.data.status === 'laeuft' ? 'jetzt' : s.data.status === 'fertig' ? 'nachher' : 'vorher';
  const [picked, setPicked] = useState<{ phase: Phase; at: Phase } | null>(null);
  const phase = picked && picked.at === natural ? picked.phase : natural, set = (p: Phase) => setPicked({ phase: p, at: natural });
  return <div className="stapel" style={{ '--s': '16px' } as any}>
    <div className="reihe"><TextInput aria-label="Name der Sitzung" className="sitz-name" value={s.name} onChange={(name) => void updateEntity(s.id, { name: name || `Sitzung ${s.data.number}` })} /><Chip color={STATUS[s.data.status][1]}>{STATUS[s.data.status][0]}</Chip><ConfirmButton className="rechts" variant="geist" icon={Trash} onConfirm={async () => { await deleteEntity(s.id); navigate('m/sitzungen'); toast(`${s.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(s.id) } }); }}>Löschen</ConfirmButton></div>
    <Tabs value={phase} onChange={set} tabs={[{ value: 'vorher', label: 'Vorbereiten', icon: Bag }, ...(s.data.status === 'laeuft' ? [{ value: 'jetzt' as const, label: 'Am Tisch', icon: Quill }] : []), ...(s.data.status !== 'geplant' ? [{ value: 'nachher' as const, label: 'Nachbereiten', icon: Book }] : [])]} />
    {phase === 'vorher' ? <Before session={s} running={sessions.find((x) => x.data.status === 'laeuft')} /> : phase === 'jetzt' ? <During session={s} onEnded={() => setPicked(null)} /> : <After session={s} sessions={sessions} />}
  </div>;
}
/** A played evening counts from its real start, a planned one from its date. */
const whenOf = (s: Session) => (s.data.status === 'fertig' ? (s.data.startedAt ?? s.data.date) : s.data.date);
export default function SitzungenView({ id, query }: ModuleViewProps) {
  const cid = useCampaignId(), campaign = useCampaign(), hit = useEntity(id);
  const sessions = useEntities('session', { scope: 'kampagne', sort: (a, b) => b.data.number - a.data.number || b.createdAt - a.createdAt });
  if (!cid) return <Page><EmptyState icon={Candle} title="Erst eine Kampagne wählen" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton>}>Sitzungen gehören immer zu einer Kampagne.</EmptyState></Page>;
  if (!sessions) return null;
  const view: View = hit?.kind === 'todo' ? 'aufgaben' : id ? 'sitzungen' : (['aufgaben', 'sicherheit'].includes(query.get('ansicht') ?? '') ? (query.get('ansicht') as View) : 'sitzungen');
  const s = sessions.find((x) => x.id === id) ?? (id ? undefined : (upcoming(sessions) ?? sessions[0]));
  const plan = async () => { const n = await createSession(cid, sessions, { checklist: checks(TEMPLATES[sessions.length ? 0 : 2].items), participants: sessions[0]?.data.participants ?? [] }); navigate(`m/sitzungen/${n.id}`); };
  return <Page>
    <PageHead icon={Candle} title="Sitzungen" lead={campaign?.name} actions={<Button variant={sessions.length ? 'normal' : 'haupt'} icon={Plus} onClick={() => void plan()}>Sitzung planen</Button>} />
    <Tabs value={view} onChange={(v) => navigate(v === 'sitzungen' ? 'm/sitzungen' : `m/sitzungen?ansicht=${v}`)} tabs={[{ value: 'sitzungen', label: 'Abende', icon: Candle }, { value: 'aufgaben', label: 'Aufgaben', icon: Todo }, { value: 'sicherheit', label: 'Sitzung null', icon: Shield }]} />
    {view === 'aufgaben' && <TodoList focus={id} />}
    {view === 'sicherheit' && <SafetyView />}
    {view === 'sitzungen' && (sessions.length ? <><ListDetail open={!!id} width={264} list={<nav aria-label="Alle Sitzungen">{sessions.map((x) => <a key={x.id} className="eintrag sitz-abend" href={`#/m/sitzungen/${x.id}`} aria-current={x.id === s?.id}><b className={x.data.status}>{x.data.number}</b><div><b>{x.name}</b><small>{x.data.status === 'laeuft' ? 'Läuft gerade' : whenOf(x) ? `${whenText(whenOf(x)!)}${x.data.status === 'fertig' && x.data.durationMin ? `, ${minutesText(x.data.durationMin)}` : ''}` : x.data.status === 'fertig' ? 'Gespielt' : 'Ohne Termin'}</small></div></a>)}</nav>}>
      {s ? <>{id && <span className="sitz-zurueck"><LinkButton href="#/m/sitzungen" variant="geist">Alle Abende</LinkButton></span>}<Detail key={s.id} session={s} sessions={sessions} /></> : <EmptyState icon={Candle} title="Diese Sitzung gibt es nicht" action={<LinkButton href="#/m/sitzungen" variant="haupt">Alle Abende</LinkButton>} />}</ListDetail></>
      : <EmptyState icon={Candle} title="Der erste Abend" action={<Button variant="haupt" size="gross" icon={Plus} onClick={() => void plan()}>Erste Sitzung planen</Button>}>Termin, Checkliste, Szenen. Am Tisch läuft die Uhr mit, danach schreibt die App den ersten Entwurf der Zusammenfassung.</EmptyState>)}
  </Page>;
}
