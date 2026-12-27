import { type ReactNode, useEffect, useRef } from 'react';
import { formatDate, formatTime, campaignCalendar } from '@/core/clock';
import { useCampaign } from '@/core/hooks';
import { AREAS, MODULES } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { useApp } from '@/core/store';
import { useLiveQuery } from 'dexie-react-hooks';
import SearchIcon from '~icons/lucide/search';
import { AREA_ICONS } from './areas';
import Flame from '~icons/game-icons/fluffy-flame';

/** Frame of every module: rail with the six areas, top bar with campaign, ingame time and search. */
export function Shell({ area, title, moduleId, fullscreen, children }: { area: string; title: string; moduleId?: string; fullscreen?: boolean; children: ReactNode }) {
  const campaign = useCampaign();
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const setSearch = useApp((s) => s.setSearch);
  const nav = useRef<HTMLElement>(null);
  // on a phone the row of modules scrolls: keep the open one in view
  useEffect(() => { const a = nav.current?.querySelector<HTMLElement>('[aria-current]'), n = nav.current; if (a && n) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [moduleId]);
  const siblings = MODULES.filter((m) => m.area === area);
  return <div className={`huelle${fullscreen ? ' voll' : ''}`} data-bereich={area}>
    <nav className="leiste" aria-label="Bereiche">
      <a className="leiste-start" href="#/" aria-label="Startseite"><Flame aria-hidden /></a>
      {AREAS.map((a) => { const I = AREA_ICONS[a.id]; return <a key={a.id} href={`#/bereich/${a.id}`} data-bereich={a.id} aria-current={a.id === area ? 'page' : undefined}><I aria-hidden /><span>{a.title}</span></a>; })}
    </nav>
    <header className="kopf">
      <div className="kopf-titel"><a href="#/m/kampagnen" className="kopf-kampagne">{campaign?.name ?? 'Keine Kampagne'}</a>
        <nav aria-label="Module" ref={nav}>{siblings.map((m) => <a key={m.id} href={moduleHref(m.id)} aria-current={m.id === moduleId ? 'page' : undefined}><m.icon aria-hidden />{m.title}</a>)}{!siblings.some((m) => m.id === moduleId) && moduleId && <b>{title}</b>}</nav></div>
      {campaign && <a className="kopf-zeit" href="#/m/kalender"><b>{formatTime(campaign.data.time, cal)}</b><span>{formatDate(campaign.data.time, cal)}</span></a>}
      <button type="button" className="kopf-suche" onClick={() => setSearch(true)}><SearchIcon aria-hidden /><span>Suchen</span><kbd>Strg K</kbd></button>
    </header>
    <main className="buehne">{children}</main>
  </div>;
}
