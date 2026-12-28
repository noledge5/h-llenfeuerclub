import { useLiveQuery } from 'dexie-react-hooks';
import { useAssetUrl } from '@/core/assets';
import { db } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { openPlayerWindow, setStage, useStage } from '@/core/stage';
import type { Entity } from '@/core/types';
import { Button, Select } from '@/ui';
import Black from '~icons/lucide/monitor-off';
import MapIcon from '~icons/lucide/map';
import Open from '~icons/lucide/external-link';
import Pause from '~icons/lucide/pause';
import TitleIcon from '~icons/lucide/image';

const MODE: Record<string, string> = { titel: 'Titelbild', karte: 'Karte', bild: 'Bild', handout: 'Handout', dialog: 'Gespräch', raetsel: 'Rätsel', spiel: 'Kneipenspiel', welt: 'Weltkarte', laden: 'Laden', festung: 'Festung', schiff: 'Schiff', replay: 'Kampf-Replay', pause: 'Pause', schwarz: 'Schwarz' };
/** What the players see right now, and the four most used switches. */
export default function Spielerbildschirm({ campaignId }: WidgetProps) {
  const stage = useStage(), campaign = useCampaign(), entity = useEntity(stage.entityId), maps = useEntities('map', { scope: 'kampagne' }) ?? [];
  const fight = useLiveQuery(async () => (await db.entities.where('[campaignId+kind]').equals([campaignId, 'combat']).toArray()).find((c: Entity<any>) => c.data.status === 'laeuft' && !c.deletedAt)?.data.mapId as string | undefined, [campaignId]);
  const mapId = stage.mapId && maps.some((m) => m.id === stage.mapId) ? stage.mapId : fight ?? campaign?.data.mapId ?? maps[0]?.id, map = maps.find((m) => m.id === mapId);
  const picture = useAssetUrl(stage.mode === 'karte' ? map?.data.background?.assetId : stage.mode === 'bild' ? stage.assetId : stage.mode === 'titel' ? campaign?.image : entity?.image);
  const dark = stage.mode === 'schwarz';
  return <div className="buehnenbild">
    <div className={`buehnenbild-schirm ${stage.mode}`} role="img" aria-label={`Die Spielenden sehen: ${MODE[stage.mode]}`} style={picture && !dark && stage.mode !== 'pause' ? { backgroundImage: `url(${picture})` } : undefined}>
      <span>{dark ? 'Alles schwarz' : stage.mode === 'pause' ? 'Pause' : stage.mode === 'karte' ? map?.name ?? 'Karte' : stage.mode === 'titel' ? campaign?.name : stage.title ?? entity?.name ?? MODE[stage.mode]}</span></div>
    <div className="buehnenbild-knoepfe">
      <Button size="klein" icon={MapIcon} pressed={stage.mode === 'karte'} disabled={!mapId} title={mapId ? undefined : 'Lege zuerst eine Karte an'} onClick={() => void setStage({ mode: 'karte', mapId })}>Karte</Button>
      <Button size="klein" icon={TitleIcon} pressed={stage.mode === 'titel'} onClick={() => void setStage({ mode: 'titel' })}>Titel</Button>
      <Button size="klein" icon={Pause} pressed={stage.mode === 'pause'} onClick={() => void setStage({ mode: 'pause' })}>Pause</Button>
      <Button size="klein" icon={Black} pressed={dark} onClick={() => void setStage({ mode: 'schwarz' })}>Schwarz</Button>
    </div>
    <div className="reihe">{maps.length > 1 && <Select label="Karte für die Spielenden" className="buehnenbild-karte" value={mapId} onChange={(id) => void setStage({ mapId: id, camera: null, ...(stage.mode === 'karte' ? {} : { mode: 'karte' }) })} options={maps.map((m) => ({ value: m.id, label: m.name }))} />}<Button size="klein" variant="geist" icon={Open} onClick={() => { openPlayerWindow(); }}>Fenster für den Beamer</Button></div>
  </div>;
}
