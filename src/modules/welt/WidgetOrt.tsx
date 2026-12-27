import { useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { peekEntity } from '@/core/store';
import { EntityImage, EntityPicker, IconButton } from '@/ui';
import Swap from '~icons/lucide/footprints';
import { moveParty } from './actions';
import { iconOf } from './icons';
import { ancestors, placeType, stateInfo } from './model';
import './welt.css';

/** Where the party is: picture, state and who is around. */
export default function WidgetOrt(_: WidgetProps) {
  const campaign = useCampaign(), place = useEntity<'place'>(campaign?.data.locationId), url = useAssetUrl(place?.image);
  const places = useEntities('place', { scope: 'kampagne' }) ?? [], npcs = useEntities('npc', { scope: 'kampagne', filter: (n) => n.data.placeId === place?.id && n.data.status === 'lebt', deps: [place?.id] }) ?? [];
  const [pick, setPick] = useState(false);
  if (!campaign) return null;
  if (!place || place.deletedAt || pick) return <div className="welt-w-wahl"><p>{place && !place.deletedAt ? 'Wohin geht die Gruppe?' : 'Wo ist die Gruppe gerade?'}</p><EntityPicker kind="place" value={null} placeholder="Ort suchen oder anlegen" onChange={(_id, e) => { if (e) void moveParty(campaign, e); setPick(false); }} />{pick && <button type="button" className="knopf geist klein" onClick={() => setPick(false)}>Abbrechen</button>}</div>;
  const I = iconOf(place), st = stateInfo(place.data.state), above = ancestors(places, place.id).slice(-2).reverse().map((p) => p.name).join(', ');
  return <div className="welt-w-ort">{url ? <img src={url} alt="" /> : <I aria-hidden className="welt-w-gross" />}
    <div className="welt-w-text"><a href={moduleHref('welt', place.id)}><small>{placeType(place.data.type).one}{above ? ` in ${above}` : ''}</small><b>{place.name}</b></a>
      {st && <span className="welt-w-stand" style={{ '--m': st.color } as any}>{st.name}</span>}
      <div className="welt-w-leute">{npcs.slice(0, 7).map((n) => <button type="button" key={n.id} title={n.name} aria-label={n.name} onClick={() => peekEntity(n.id)}><EntityImage entity={n} size={34} /></button>)}{npcs.length > 7 && <span>+{npcs.length - 7}</span>}{!npcs.length && <small>Niemand Bekanntes hier</small>}</div></div>
    <IconButton className="welt-w-wechsel" size="klein" icon={Swap} label="Gruppe weiterziehen" onClick={() => setPick(true)} /></div>;
}
