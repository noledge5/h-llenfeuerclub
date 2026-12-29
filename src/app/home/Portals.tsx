import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import { istKern } from '@/core/hilfe';
import { AREAS, MODULES } from '@/core/registry';
import { moduleHref } from '@/core/router';
import type { AreaId, Id } from '@/core/types';
import { AREA_ICONS } from '../areas';

/** Lancet arch with parallel inner lines: both circle centres stay, only the radius shrinks. */
const arch = (d: number, foot = 330) => `M${30 + d} ${foot}V150A${160 - d} ${160 - d} 0 0 1 110 ${(150 - Math.sqrt((160 - d) ** 2 - 6400)).toFixed(1)}A${160 - d} ${160 - d} 0 0 1 ${190 - d} 150V${foot}Z`;

function Gate({ id }: { id: AreaId }) {
  return <svg className="tor-stein" viewBox="10 -12 200 356" aria-hidden>
    <defs>
      <linearGradient id={`st-${id}`} x1="0" x2="1"><stop offset="0" stopColor="#3b3150" /><stop offset=".5" stopColor="#1f182e" /><stop offset="1" stopColor="#120d1d" /></linearGradient>
      <radialGradient id={`li-${id}`} cx=".5" cy=".95" r=".95"><stop offset="0" className="tor-l1" /><stop offset=".45" className="tor-l2" /><stop offset="1" stopColor="#08050f" /></radialGradient>
      <linearGradient id={`bo-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="tor-boden" /><stop offset="1" className="tor-boden" stopOpacity="0" /></linearGradient>
    </defs>
    <path className="tor-schein" d="M52 330H168L214 344H6Z" fill={`url(#bo-${id})`} />
    <path d={arch(-12)} fill={`url(#st-${id})`} stroke="#0a0711" strokeWidth="2" />
    <path d={arch(-12)} fill="none" className="tor-kante" strokeWidth="1.4" />
    <path d={arch(-3)} fill="none" stroke="#0a0711" strokeWidth="5" />
    <path d={arch(-3)} fill="none" className="tor-perlen" strokeWidth="3.4" strokeDasharray="0 9" strokeLinecap="round" />
    <path d={arch(8)} fill="none" stroke="#0a0711" strokeWidth="6" /><path d={arch(6)} fill="none" className="tor-kante" strokeWidth="1" />
    <path d={arch(14)} fill={`url(#li-${id})`} />
    <path d={arch(14)} fill="none" className="tor-licht" strokeWidth="1.6" />
    {[17, 173].map((x) => <g key={x} fill={`url(#st-${id})`} stroke="#0a0711"><path d={`M${x - 3} 142h36l-5 14h-26z`} /><path d={`M${x + 4} 156h22v158h-22z`} /><path d={`M${x + 4} 314h22l7 16h-36z`} /><path className="tor-kante" fill="none" d={`M${x - 1} 143h32M${x + 10} 160v150M${x + 1} 328h28`} /></g>)}
    <path className="tor-stein-gemme" d="M110 -8l11 14-11 16-11-16z" />
  </svg>;
}

/** The six areas as gates. The gate leads to the area; with a mouse or the keyboard its main pages appear inside. */
export function Portals() {
  return <nav className="tore" aria-label="Bereiche">{AREAS.map((a, i) => {
    const I = AREA_ICONS[a.id], mods = MODULES.filter((m) => m.area === a.id && istKern(m.id));
    return <div key={a.id} className="tor" data-bereich={a.id} style={{ '--i': i } as any}>
      <Gate id={a.id} />
      <a className="tor-haupt" href={`#/bereich/${a.id}`}><I aria-hidden /><b>{a.title}</b><span>{a.motto}</span></a>
      <ul>{mods.map((m) => <li key={m.id}><a href={moduleHref(m.id)}>{m.title}</a></li>)}</ul>
    </div>;
  })}</nav>;
}

/** How many things of each kind the campaign holds. */
export function useCounts(campaignId: Id | null) {
  return useLiveQuery(async () => {
    const n: Record<string, number> = {};
    if (campaignId) await db.entities.where('campaignId').equals(campaignId).each((e) => { if (!e.deletedAt) n[e.kind] = (n[e.kind] ?? 0) + 1; });
    return n;
  }, [campaignId]) ?? {};
}
