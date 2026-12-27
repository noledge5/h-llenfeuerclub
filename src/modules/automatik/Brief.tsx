import { useEffect, useState } from 'react';
import { useEntity } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, ConfirmButton, EntityImage, IconButton, Modal } from '@/ui';
import Check from '~icons/lucide/check';
import Left from '~icons/lucide/chevron-left';
import Right from '~icons/lucide/chevron-right';
import Undo from '~icons/lucide/undo-2';
import Skull from '~icons/game-icons/death-skull';
import { lehneAb, macheRueckgaengig, nimmAn, type Vorschlag } from './engine';
import { useBriefe, Zeilen } from './teile';

export const annehmen = async (v: Vorschlag) => { const n = await nimmAn(v.id); if (n) toast(`${v.name}: ${n} ${n === 1 ? 'Folge' : 'Folgen'} übernommen.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void macheRueckgaengig(v.id) } }); };
export const verwerfen = async (v: Vorschlag) => { await lehneAb(v.id); toast(`„${v.name}“ verworfen, nichts wurde geändert.`); };

/** The confirmation window: one letter after the other, every line with a tick box and its value. */
export function BriefFenster({ start, onClose }: { start?: Id; onClose: () => void }) {
  const offen = useBriefe(), [id, setId] = useState(start), [arbeitet, setArbeitet] = useState(false);
  const i = Math.max(0, offen?.findIndex((x) => x.id === id) ?? 0), v = offen?.[i], wesen = useEntity(v?.data.subjectId);
  useEffect(() => { if (offen && !offen.length && !arbeitet) onClose(); }, [offen?.length, arbeitet]);
  if (!offen || !v) return null;
  const an = v.data.actions.filter((a) => a.on).length, alle = v.data.actions.length;
  const los = async (f: (v: Vorschlag) => Promise<void>) => { setArbeitet(true); const next = offen[i + 1] ?? offen[i - 1]; try { await f(v); } finally { setArbeitet(false); } if (next) setId(next.id); else onClose(); };
  return <Modal width={v.data.gross ? 820 : 640} title={offen.length > 1 ? `Vorschlag ${i + 1} von ${offen.length}` : 'Vorschlag'} onClose={onClose} footer={<>
    {offen.length > 1 && <span className="au-blaettern"><IconButton icon={Left} label="Vorheriger Vorschlag" disabled={!i} onClick={() => setId(offen[i - 1].id)} /><IconButton icon={Right} label="Nächster Vorschlag" disabled={i === offen.length - 1} onClick={() => setId(offen[i + 1].id)} /></span>}
    <ConfirmButton variant="geist" disabled={arbeitet} onConfirm={() => void los(verwerfen)} ask="Alles verwerfen?">Verwerfen</ConfirmButton><Button onClick={onClose}>Später</Button>
    <Button variant="haupt" icon={Check} disabled={!an || arbeitet} onClick={() => void los(annehmen)}>{an === alle ? (alle === 1 ? 'Übernehmen' : 'Alles übernehmen') : `${an} von ${alle} übernehmen`}</Button></>}>
    <div className={v.data.gross ? 'au-brief gross' : 'au-brief'}>
      <div className="au-kopf">{v.data.gross && (wesen?.image ? <EntityImage entity={wesen} size={112} /> : <Skull aria-hidden />)}<div><h2>{v.name}</h2>{v.data.reason && <p>{v.data.reason}</p>}</div></div>
      <Zeilen v={v} />
    </div>
  </Modal>;
}
export function RueckKnopf({ id }: { id: Id }) {
  return <Button size="klein" icon={Undo} onClick={() => void macheRueckgaengig(id).then((ok) => toast(ok ? 'Zurückgenommen. Der Brief liegt wieder offen.' : 'Dafür ist kein Rückweg mehr gespeichert.'))}>Zurücknehmen</Button>;
}
