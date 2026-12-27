import { useMemo, useState } from 'react';
import { createEntity, newId } from '@/core/db';
import { useCampaign, useCampaignId } from '@/core/hooks';
import { navigate } from '@/core/router';
import { Button, Modal, Select } from '@/ui';
import Dice from '~icons/game-icons/rolling-dices';
import Check from '~icons/lucide/check';
import { GROUPS, randomPerson } from './generator';
import { NAME_STYLES } from './names';
import { Portrait } from './Portrait';

export function RandomPerson({ onClose }: { onClose: () => void }) {
  const cid = useCampaignId(), campaign = useCampaign();
  const [id, setId] = useState(newId), [culture, setCulture] = useState(''), [gender, setGender] = useState(''), [group, setGroup] = useState('');
  const p = useMemo(() => randomPerson({ seed: id, culture: culture || undefined, gender: gender as any, group: (group || undefined) as any }), [id, culture, gender, group]);
  const d = p.data;
  const keep = async () => { await createEntity('npc', { id, name: p.name, summary: p.summary, secret: p.secret, tags: p.tags, campaignId: cid, data: { ...d, placeId: campaign?.data.locationId ?? null } }); navigate(`m/personen/${id}`); };
  return <Modal title="Zufällige Person" width={860} onClose={onClose} footer={<><Button icon={Dice} onClick={() => setId(newId())}>Neu würfeln</Button><Button variant="haupt" icon={Check} onClick={() => void keep()}>In die Kampagne aufnehmen</Button></>}>
    <div className="personen-wahl"><Select label="Kultur" value={culture} onChange={setCulture} empty="Jede Kultur" options={NAME_STYLES.map((s) => ({ value: s.id, label: s.title }))} /><Select label="Geschlecht" value={gender} onChange={setGender} empty="Jedes Geschlecht" options={[{ value: 'weiblich', label: 'Weiblich' }, { value: 'männlich', label: 'Männlich' }, { value: 'divers', label: 'Divers' }]} /><Select label="Milieu" value={group} onChange={setGroup} empty="Jedes Milieu" options={GROUPS} /></div>
    <div className="personen-wurf"><span className="personen-bogen"><Portrait entity={{ id, name: p.name, data: d }} size="100%" tall /></span><div>
      <h2>{p.name}</h2><p>{[d.nickname && `genannt „${d.nickname}“`, d.species, d.age].filter(Boolean).join(', ')}</p><p><b>{d.job}</b> aus {d.origin}</p>
      <p className="vorlesen">„{d.sample}“</p>
      <dl><dt>Stimme</dt><dd>{d.voice}</dd><dt>Wesen</dt><dd>{d.personality}</dd><dt>Wunsch</dt><dd>{d.motivation}</dd><dt>Vorhaben</dt><dd>{d.goals}</dd><dt>Angst</dt><dd>{d.fears}</dd><dt className="rot">Geheimnis</dt><dd>{p.secret}</dd></dl></div></div>
  </Modal>;
}
