import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDate, formatTime, campaignCalendar } from '@/core/clock';
import { useCampaign } from '@/core/hooks';
import { AREAS, MODULES } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { useApp } from '@/core/store';
import { useLiveQuery } from 'dexie-react-hooks';
import MoreIcon from '~icons/lucide/chevron-down';
import SearchIcon from '~icons/lucide/search';
import { AREA_ICONS } from './areas';
import Flame from '~icons/game-icons/fluffy-flame';

const phone = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;
/** The modules of the area. What does not fit goes behind "Mehr", so nothing is cut off. On a phone the row scrolls. */
function ModuleNav({ modules, active, title }: { modules: typeof MODULES; active?: string; title: string }) {
  const nav = useRef<HTMLElement>(null), menu = useRef<HTMLDetailsElement>(null), widths = useRef<number[]>([]), [fit, setFit] = useState(modules.length);
  useLayoutEffect(() => {
    const n = nav.current; if (!n) return;
    const measure = () => {
      if (phone()) { setFit(modules.length); return; }
      const now = [...n.querySelectorAll<HTMLElement>('a[data-m]')]; if (!widths.current.length || now.length === modules.length) widths.current = now.map((a) => a.offsetWidth + 2);
      const w = widths.current, open = modules.findIndex((m) => m.id === active), room = n.clientWidth, all = w.reduce((s, x) => s + x, 0); let sum = 0, k = 0;
      if (all <= room) k = w.length; else while (k < w.length && sum + w[k] <= room - 104) sum += w[k++];
      // the open module stands on the button when it is behind it, and needs more room there
      while (k < w.length && open >= k && k > 0 && sum > room - 222) sum -= w[--k];
      setFit(k);
    };
    measure(); const o = new ResizeObserver(measure); o.observe(n);
    void document.fonts?.ready.then(() => { widths.current = []; setFit(modules.length); requestAnimationFrame(measure); });
    return () => o.disconnect();
  }, [modules.length, active]);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
    const a = nav.current?.querySelector<HTMLElement>('[aria-current]'), n = nav.current; if (a && n && phone()) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
  }, [active]);
  useEffect(() => {
    const away = (e: Event) => { const d = menu.current; if (d?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node))) { d.open = false; if (e instanceof KeyboardEvent) d.querySelector('summary')?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', away); return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away); };
  }, []);
  const at = modules.findIndex((m) => m.id === active), shown = modules.slice(0, fit), rest = modules.slice(fit), inRest = rest.find((m) => m.id === active);
  return <nav aria-label="Module" ref={nav}>
    {shown.map((m) => <a key={m.id} data-m href={moduleHref(m.id)} aria-current={m.id === active ? 'page' : undefined}><m.icon aria-hidden />{m.title}</a>)}
    {!!rest.length && <details className="kopf-mehr" ref={menu}><summary data-an={!!inRest || undefined} aria-label={inRest ? `${inRest.title}, mehr Module` : 'Mehr Module'}>{inRest ? <><inRest.icon aria-hidden /><span>{inRest.title}</span></> : 'Mehr'}<MoreIcon aria-hidden /></summary>
      <div>{rest.map((m) => <a key={m.id} href={moduleHref(m.id)} aria-current={m.id === active ? 'page' : undefined} onClick={() => { if (menu.current) menu.current.open = false; }}><m.icon aria-hidden /><span><b>{m.title}</b><small>{m.tagline}</small></span></a>)}</div></details>}
    {at < 0 && active && <b>{title}</b>}
  </nav>;
}
/** Frame of every module: rail with the six areas, top bar with campaign, ingame time and search. */
export function Shell({ area, title, moduleId, fullscreen, children }: { area: string; title: string; moduleId?: string; fullscreen?: boolean; children: ReactNode }) {
  const campaign = useCampaign();
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const setSearch = useApp((s) => s.setSearch);
  const siblings = MODULES.filter((m) => m.area === area);
  return <div className={`huelle${fullscreen ? ' voll' : ''}`} data-bereich={area}>
    <nav className="leiste" aria-label="Bereiche">
      <a className="leiste-start" href="#/" aria-label="Startseite"><Flame aria-hidden /></a>
      {AREAS.map((a) => { const I = AREA_ICONS[a.id]; return <a key={a.id} href={`#/bereich/${a.id}`} data-bereich={a.id} aria-current={a.id === area ? 'page' : undefined}><I aria-hidden /><span>{a.title}</span></a>; })}
    </nav>
    <header className="kopf">
      <div className="kopf-titel"><a href="#/m/kampagnen" className="kopf-kampagne">{campaign?.name ?? 'Keine Kampagne'}</a>
        <ModuleNav key={area} modules={siblings} active={moduleId} title={title} /></div>
      {campaign && <a className="kopf-zeit" href="#/m/kalender" title="Zum Kalender"><b>{formatTime(campaign.data.time, cal)}</b><span>{formatDate(campaign.data.time, cal)}</span></a>}
      <button type="button" className="kopf-suche" aria-label="Suchen" title="Suchen" onClick={() => setSearch(true)}><SearchIcon aria-hidden /><span>Suchen</span><kbd>Strg K</kbd></button>
    </header>
    <main className="buehne">{children}</main>
  </div>;
}
