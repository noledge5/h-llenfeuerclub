import Play from '~icons/lucide/play';
import Quill from '~icons/game-icons/quill-ink';
import { useCampaignId, useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { Button, EmptyState, LinkButton } from '@/ui';
import { clock, createSession, played, startSession, upcoming, whenText } from './logic';
import { Candle, useNow } from './parts';
import './sitzungen.css';

export default function NextWidget() {
  const cid = useCampaignId(), list = useEntities('session', { scope: 'kampagne' }), s = upcoming(list ?? []);
  const live = s?.data.status === 'laeuft', now = useNow(live);
  if (!list || !cid) return null;
  if (!s) return <EmptyState title="Noch kein Termin" action={<Button variant="haupt" onClick={async () => { const n = await createSession(cid, list); navigate(`m/sitzungen/${n.id}`); }}>Sitzung planen</Button>} />;
  const d = s.data, open = (d.checklist ?? []).filter((c) => !c.done).length;
  const go = `#/m/sitzungen/${s.id}`;
  return <div className="sitz-naechste"><Candle size={138} lit={live || (!!d.date && Math.abs(d.date - now) < 864e5)} rest={live ? 1 - played(d, now) / ((d.plannedMin ?? 180) * 60_000) : 1} />
    <div><b>{live ? clock(played(d, now)) : d.date ? whenText(d.date, now).replace(/^./, (c) => c.toUpperCase()) : 'Ohne Termin'}</b><span>{s.name}{!live && d.date ? `, ${new Date(d.date).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
      {!live && <span className="leise">{open ? `${open} ${open === 1 ? 'Punkt' : 'Punkte'} noch offen` : (d.checklist ?? []).length ? 'Alles vorbereitet' : 'Noch keine Checkliste'}</span>}
      <div className="reihe"><LinkButton size="klein" href={go} variant={live ? 'haupt' : undefined} icon={Quill}>{live ? 'Zur Sitzung' : 'Vorbereiten'}</LinkButton>{!live && <Button size="klein" variant="haupt" icon={Play} onClick={async () => { await startSession(s); navigate(`m/sitzungen/${s.id}`); }}>Starten</Button>}</div></div></div>;
}
