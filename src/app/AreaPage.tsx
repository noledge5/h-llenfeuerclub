import { AREAS, MODULES } from '@/core/registry';
import { PLANNED } from '@/core/roadmap';
import { moduleHref } from '@/core/router';
import type { AreaId } from '@/core/types';
import { Page, PageHead } from '@/ui';
import Seal from '~icons/game-icons/wax-seal';
import { AREA_ICONS } from './areas';

export function AreaPage({ area }: { area: AreaId }) {
  const a = AREAS.find((x) => x.id === area)!;
  const mods = MODULES.filter((m) => m.area === area), sealed = PLANNED.filter((p) => p.area === area && !MODULES.some((m) => m.id === p.id));
  return <Page><PageHead icon={AREA_ICONS[area]} title={a.title} lead={a.motto} />
    <div className="gitter bereich-gitter">{mods.map((m) => <a key={m.id} className="modul-karte" href={moduleHref(m.id)}><m.icon aria-hidden /><b>{m.title}</b><span>{m.tagline}</span></a>)}
      {sealed.map((p) => <div key={p.id} className="modul-karte versiegelt"><Seal aria-hidden /><b>{p.title}</b><span>{p.tagline}</span><small>Phase {p.phase}</small></div>)}</div></Page>;
}
