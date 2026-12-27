import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCampaignId } from '@/core/hooks';
import { useRoute } from '@/core/router';
import { IconButton } from '@/ui';
import Close from '~icons/lucide/x';
import { useZettel } from './aktionen';
import { BriefFenster } from './Brief';
import { useBriefe } from './teile';

/** Sealed letter at the top right while decisions wait, with the slips for the game master below. Never opens by itself. */
export default function Siegel() {
  const cid = useCampaignId(), offen = useBriefe() ?? [], { zettel, weg } = useZettel(), [auf, setAuf] = useState(false);
  const { path } = useRoute(), [kopf, setKopf] = useState<Element | null>(null);
  // inside the top bar it covers no button of any page; the front page has no bar, there it floats
  useEffect(() => { setKopf(document.querySelector('.kopf')); }, [path.join('/'), !!offen.length]);
  if (!cid || (!offen.length && !zettel.length && !auf)) return null;
  const siegel = !!offen.length && <button key={offen[0].id} type="button" className={offen[0].data.gross ? 'au-siegel gross' : 'au-siegel'} aria-label={`${offen.length} ${offen.length === 1 ? 'Vorschlag wartet' : 'Vorschläge warten'} auf Dich: ${offen[0].name}`} onClick={() => setAuf(true)}>
      <span className="au-band">{offen[0].name}</span>
      <svg viewBox="0 0 72 52" aria-hidden><path d="M3 5h66v42H3z" fill="#ecdcb9" stroke="#8a6a3a" strokeWidth="1.5" /><path d="M3 47l26-22M69 47L43 25" stroke="#b49762" strokeWidth="1.4" fill="none" /><path d="M3 5l33 27L69 5" fill="#f5e9cd" stroke="#8a6a3a" strokeWidth="1.5" /><path d="M36 17c4-3 8 0 9 3 4 1 5 6 3 9 1 4-3 8-7 7-3 3-8 2-10-1-4 0-7-4-6-8-2-3 0-8 4-8 1-3 5-4 7-2z" fill="#a51f29" stroke="#6d1017" strokeWidth="1.2" /></svg><b aria-hidden>{offen.length}</b></button>;
  return <>{siegel && kopf?.isConnected && createPortal(siegel, kopf)}<div className="au-post">
    {!kopf?.isConnected && siegel}
    <div role="status" className="au-zettel">{zettel.map((z) => <div key={z.id}><b>{z.titel}</b><p>{z.text}</p><IconButton size="klein" icon={Close} label="Zettel weglegen" onClick={() => weg(z.id)} /></div>)}</div>
  </div>{auf && <BriefFenster start={offen[0]?.id} onClose={() => setAuf(false)} />}</>;
}
