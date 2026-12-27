import type { WidgetProps } from '@/core/registry';
import { useEntity } from '@/core/hooks';
import { EntityChip, Meter } from '@/ui';
import { CampaignCover } from './Cover';
import './kampagnen.css';

export default function CampaignWidget({ campaignId }: WidgetProps) {
  const c = useEntity<'campaign'>(campaignId);
  if (!c) return null;
  return <a className="kampagnen-widget" href={`#/m/kampagnen/${c.id}`}><CampaignCover campaign={c} />
    <div><b>{c.name}</b>{c.data.locationId && <span onClick={(e) => e.preventDefault()}><EntityChip id={c.data.locationId} /></span>}<Meter value={c.data.progress ?? 0} max={100} label="Fortschritt" /></div></a>;
}
