import { type CSSProperties, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { campaignCalendar, DEFAULT_CALENDAR, formatDate } from '@/core/clock';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import type { Entity, Id } from '@/core/types';
import { EntityChip, LinkButton } from '@/ui';
import MapIcon from '~icons/game-icons/treasure-map';
import { viewHref } from '../actions';
import { ancestors, placeType } from '../model';
import { byTime, currentStand, ownerAt, placeAt, realmInfo, shares, unpack } from './grenzen';
import { machtOf, toRaster } from './taten';
import './wandel.css';

const NONE: Entity<any>[] = [];
function useWeltlage() {
  const campaign = useCampaign(), map = useEntity(campaign?.data.atlasMapId) as Entity<any> | undefined, all = (useEntities(['place', 'faction'] as any, { scope: 'kampagne' }) as Entity<any>[] | undefined) ?? NONE, cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]) ?? DEFAULT_CALENDAR;
  return { map: map?.deletedAt ? undefined : map, m: map?.deletedAt ? undefined : machtOf(map), all, now: campaign?.data.time ?? 0, cal };
}
/** Who rules here, and who did before. Read from the map of the world. */
export function OrtsHerrschaft({ place }: { place: Entity<any> }) {
  const { map, m, all, now, cal } = useWeltlage(), places = all.filter((e) => e.kind === 'place'), spot = map ? [place, ...ancestors(places, place.id).reverse()].find((p) => p.data.pin?.mapId === map.id) : undefined;
  const list = useMemo(() => {
    if (!m || !map || !spot) return []; const at = toRaster(m, map, spot.data.pin), out: { id: Id; at: number; k: number; name: string }[] = [];
    for (const s of byTime(m.staende)) { if (s.geplant || s.at > now || !placeAt(place.data, s.at, now).da) continue; const k = ownerAt(unpack(s.cells, m), m.gw, m.gh, ...at); if (out[out.length - 1]?.k !== k) out.push({ id: s.id, at: s.at, k, name: s.name }); }
    return out.reverse();
  }, [m, spot?.data.pin, now, place.data.seit]);
  if (!list.length || !m) return null;
  const who = (k: number) => { const r = m.realms.find((x) => x.k === k); return r ? { name: realmInfo(r, (id) => all.find((e) => e.id === id)).name, color: r.color } : { name: 'Niemand', color: undefined }; };
  return <section className="welt-kasten"><h4>Wem gehört {place.name}?</h4><ol className="welt-verlauf">{list.map((x, i) => { const w = who(x.k); return <li key={x.id} style={{ '--m': w.color } as CSSProperties}><b>{w.name}</b> <small>{i ? 'ab' : 'seit'} {formatDate(x.at, cal)}</small><span><a href={viewHref('karte', { stand: x.id })}>{x.name}</a></span></li>; })}</ol>
    <LinkButton size="klein" icon={MapIcon} href={viewHref('karte', { fokus: spot!.id })}>Auf der Weltkarte</LinkButton></section>;
}
/** Land and places of a faction today, for its own page. */
export function Herrschaft({ id }: { id: Id }) {
  const { map, m, all, now } = useWeltlage(), s = currentStand(m, now), r = m?.realms.find((x) => x.factionId === id);
  const l = useMemo(() => { if (!m || !map || !s || !r) return null; const c = unpack(s.cells, m); return { part: Math.round((shares(c).get(r.k) ?? 0) * 100), places: all.filter((p) => p.kind === 'place' && p.data.pin?.mapId === map.id && placeType(p.data.type).rank >= 4 && placeAt(p.data, now, now).da && ownerAt(c, m.gw, m.gh, ...toRaster(m, map, p.data.pin)) === r.k) }; }, [m, s?.cells, r?.k, all, now]);
  if (!l || !r) return null;
  return <section className="personen-block"><h3><MapIcon aria-hidden />Gebiet</h3><p>{l.places.length ? `${l.places.length === 1 ? 'Ein Ort' : `${l.places.length} Orte`} auf der Weltkarte ${l.places.length === 1 ? 'steht' : 'stehen'} unter dieser Herrschaft.` : l.part ? 'Land auf der Weltkarte, aber kein Ort mit Nadel.' : 'Zurzeit ohne eigenes Land.'}</p><div className="reihe">{l.places.slice(0, 12).map((p) => <EntityChip key={p.id} id={p.id} />)}</div><div><LinkButton size="klein" icon={MapIcon} href={viewHref('karte')}>Weltkarte öffnen</LinkButton></div></section>;
}
