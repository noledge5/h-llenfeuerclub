import { type ReactNode, useMemo } from 'react';
import { useAssetUrl } from '@/core/assets';
import type { Entity } from '@/core/types';
import { landscape } from './landschaft';

/** Own picture or the generated landscape. Usable everywhere a campaign needs a face. */
export function CampaignCover({ campaign, className, children }: { campaign: Pick<Entity<'campaign'>, 'id' | 'image' | 'data'>; className?: string; children?: ReactNode }) {
  const own = useAssetUrl(campaign.image), scenery = campaign.data.scenery ?? 'glut';
  const drawn = useMemo(() => landscape(scenery, campaign.data.coverSeed ?? campaign.id), [scenery, campaign.id, campaign.data.coverSeed]);
  return <div className={`kampagnen-bild ${className ?? ''}`}><img src={own ?? drawn} alt="" draggable={false} />{children}</div>;
}
