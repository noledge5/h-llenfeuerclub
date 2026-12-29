import { HILFE, istKern } from '@/core/hilfe';
import { AREAS, MODULES } from '@/core/registry';
import { moduleHref } from '@/core/router';
import type { AreaId } from '@/core/types';
import { Page, PageHead } from '@/ui';
import { AREA_ICONS } from './areas';

const Karten = ({ list }: { list: typeof MODULES }) => <div className="gitter bereich-gitter">{list.map((m) => <a key={m.id} className="modul-karte" href={moduleHref(m.id)}><m.icon aria-hidden /><b>{m.title}</b><span>{HILFE[m.id]?.wozu ?? m.tagline}</span></a>)}</div>;
/** An area in two steps: what one needs first, and what can wait. */
export function AreaPage({ area }: { area: AreaId }) {
  const a = AREAS.find((x) => x.id === area)!, mods = MODULES.filter((m) => m.area === area), kern = mods.filter((m) => istKern(m.id)), rest = mods.filter((m) => !istKern(m.id));
  return <Page className="bereich-seite"><PageHead icon={AREA_ICONS[area]} title={a.title} lead={a.motto} />
    <Karten list={kern} />
    {!!rest.length && <><h2>Wenn du mehr willst</h2><Karten list={rest} /></>}</Page>;
}
