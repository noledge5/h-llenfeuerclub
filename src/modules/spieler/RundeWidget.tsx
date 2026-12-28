import { useSetting } from '@/core/hooks';
import { EmptyState, LinkButton } from '@/ui';
import Table from '~icons/game-icons/round-table';
import Hand from '~icons/lucide/hand';
import { RUNDE } from './boot';
import type { Runde } from './typen';
import './spieler.css';

export default function RundeWidget() {
  const [r] = useSetting<Runde | null>(RUNDE, null), all = Object.values(r?.teilnehmer ?? {}).filter((t) => !t.fern);
  if (!r?.aktiv) return <EmptyState icon={Table} title="Keine Runde offen" action={<LinkButton size="klein" href="#/m/spieler">Runde öffnen</LinkButton>} />;
  return <div className="rd-widget"><strong>{r.code || '…'}</strong>
    {all.length ? <><span>{all.filter((t) => t.bereit && t.online).length} von {all.filter((t) => t.online).length} bereit</span><ul>{all.map((t) => <li key={t.id}><i className={`rd-punkt ${t.online ? (t.bereit ? 'bereit' : 'da') : ''}`} />{t.name}{t.hand && <Hand aria-label="meldet sich" width={18} height={18} />}</li>)}</ul></>
      : <span className="leise">Noch niemand da. Sag den Code an.</span>}
  </div>;
}
