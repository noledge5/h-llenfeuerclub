import { useState } from 'react';
import { db } from '@/core/db';
import { useEntity } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Combatant, Entity, Id } from '@/core/types';
import { useLiveQuery } from 'dexie-react-hooks';
import { Button, Field, Modal, NumberInput, Segmented, Select, Stat, Toggle } from '@/ui';
import { beendeKampf, verteile } from './aktionen';
import * as L from './logik';
import { Medaillon, nummer } from './Medaillon';

/** Summary and handing out of the rewards. Nothing is given before the game master confirms. */
export function Ende({ kampf, onClose }: { kampf: Entity<'combat'>; onClose: () => void }) {
  const fertig = kampf.data.status === 'fertig', [sieg, setSieg] = useState<'ja' | 'nein'>(L.bilanz(kampf.data).uebrig.length ? 'nein' : 'ja');
  return <Modal title={fertig ? 'Nach dem Kampf' : 'Kampf beenden'} onClose={onClose} width={720} footer={!fertig && <><Button onClick={onClose}>Weiterkämpfen</Button><Button variant="haupt" onClick={() => void beendeKampf(kampf.id, sieg === 'ja')}>Kampf beenden</Button></>}>
    <div className="stapel">{!fertig && <Segmented label="Ausgang" value={sieg} onChange={setSieg} options={[{ value: 'ja', label: 'Sieg der Gruppe' }, { value: 'nein', label: 'Anders ausgegangen' }]} />}<Bilanz kampf={kampf} /></div>
  </Modal>;
}
export function Bilanz({ kampf }: { kampf: Entity<'combat'> }) {
  const s = kampf.data, b = L.bilanz(s), min = Math.round(L.laufzeit(s) / 60000);
  return <div className="stapel kampf-bilanz">
    <div className="kampf-zahlen"><Stat value={b.runden} label={b.runden === 1 ? 'Runde' : 'Runden'} /><Stat value={min} label={min === 1 ? 'Minute' : 'Minuten'} /><Stat value={b.besiegt.length} label="besiegt" /><Stat value={b.jeHeld} label="EP je Held" /></div>
    {!!b.helden.length && <div><h4>Die Gruppe</h4><div className="kampf-ausgang">{b.helden.map((h) => <span key={h.id}><Medaillon entityId={h.entityId} name={h.name} kind="character" side="held" hp={h.hp} maxHp={h.maxHp} dead={h.dead} size={78} /><b>{h.name}</b><small>{h.dead ? 'gefallen' : `${h.hp} von ${h.maxHp} TP`}</small></span>)}</div></div>}
    {!!b.besiegt.length && <Kopf list={b.besiegt} title="Gefallen" />}{!!b.geflohen.length && <Kopf list={b.geflohen} title="Geflohen" />}
    {s.status === 'fertig' && (s.handedOut ? <p className="kampf-verteilt">Belohnungen sind verteilt.</p> : <Beute kampf={kampf} />)}
  </div>;
}
const Kopf = ({ list, title }: { list: Combatant[]; title: string }) => <div><h4>{title}</h4><div className="reihe">{list.slice(0, 24).map((c) => <span key={c.id} title={c.name}><Medaillon entityId={c.entityId} name={c.name} side={c.side} dead={c.dead} nr={nummer(c.name)} size={52} /></span>)}</div></div>;
function Beute({ kampf }: { kampf: Entity<'combat'> }) {
  const s = kampf.data, b = L.bilanz(s), enc = useEntity(s.encounterId), loot = s.loot ?? enc?.data.loot ?? {};
  const [xp, setXp] = useState(b.jeHeld), [wer, setWer] = useState<Id[]>(b.helden.map((h) => h.entityId!)), [gold, setGold] = useState<number>(loot.gold ?? 0), [an, setAn] = useState(''), [items, setItems] = useState<Record<Id, Id>>({});
  const dinge = useLiveQuery(async () => (await db.entities.bulkGet(loot.itemIds ?? [])).filter(Boolean) as Entity<any>[], [String(loot.itemIds)]) ?? [];
  const wahl = b.helden.map((h) => ({ value: h.entityId!, label: h.name }));
  if (!b.helden.length) return <p className="leise">Keine Charaktere im Kampf, also gibt es nichts zu verteilen. {loot.text}</p>;
  return <div className="stapel"><h4>Belohnung</h4><div className="reihe"><Field label="EP je Held"><NumberInput label="EP je Held" value={xp} min={0} step={10} onChange={setXp} /></Field><Field label="Gold"><NumberInput label="Gold" value={gold} min={0} step={5} onChange={setGold} /></Field><Field label="Gold geht an"><Select label="Gold geht an" empty="Gruppenkasse" value={an} onChange={setAn} options={wahl} /></Field></div>
    <div className="reihe">{b.helden.map((h) => <Toggle key={h.id} checked={wer.includes(h.entityId!)} onChange={(v) => setWer((w) => (v ? [...w, h.entityId!] : w.filter((x) => x !== h.entityId)))}>{h.name}</Toggle>)}</div>
    {dinge.map((d) => <Field key={d.id} label={d.name}><Select label={d.name} empty="Bleibt liegen" value={items[d.id]} onChange={(v) => setItems((x) => ({ ...x, [d.id]: v }))} options={wahl} /></Field>)}
    {loot.text && <p>{loot.text}</p>}
    <Button variant="haupt" onClick={async () => { await verteile(kampf.id, { xp, helden: wer, gold, goldAn: an || null, gegenstaende: Object.entries(items).filter(([, c]) => c).map(([itemId, characterId]) => ({ itemId, characterId })) }); toast('Belohnungen verteilt.', { tone: 'gut' }); }}>Verteilen</Button></div>;
}
