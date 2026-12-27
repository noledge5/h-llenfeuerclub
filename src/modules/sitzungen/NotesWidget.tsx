import Pause from '~icons/lucide/pause';
import Play from '~icons/lucide/play';
import { useCampaignId, useEntities } from '@/core/hooks';
import { Button, EmptyState } from '@/ui';
import { clock, createSession, played, resume, startSession, togglePause, upcoming } from './logic';
import { NoteField, Protocol, useNow, XCard } from './parts';
import './sitzungen.css';

export default function NotesWidget() {
  const cid = useCampaignId(), list = useEntities('session', { scope: 'kampagne' }), s = upcoming(list ?? []);
  const live = s?.data.status === 'laeuft', now = useNow(live);
  if (!list || !cid) return null;
  if (!s || !live) return <EmptyState title={s ? `${s.name} ist bereit` : 'Keine Sitzung läuft'} action={<Button variant="haupt" icon={Play} onClick={async () => startSession(s ?? (await createSession(cid, list)))}>Sitzung starten</Button>}>Danach laufen Uhr und Protokoll mit.</EmptyState>;
  return <div className="sitz-mini"><div className="reihe"><b className={s.data.pausedAt ? 'steht' : ''}>{clock(played(s.data, now))}</b><Button size="klein" icon={s.data.pausedAt ? Play : Pause} onClick={() => void (s.data.pausedAt ? resume(s.id) : togglePause(s.id))}>{s.data.pausedAt ? 'Weiter' : 'Pause'}</Button><span className="rechts"><XCard sessionId={s.id} size="klein" /></span></div><NoteField rows={1} /><Protocol session={s} compact /></div>;
}
