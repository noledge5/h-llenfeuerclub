import { useLiveQuery } from 'dexie-react-hooks';
import { type PointerEvent as RPointer, useEffect, useMemo, useRef, useState } from 'react';
import { campaignCalendar, DAY, DEFAULT_CALENDAR, formatDate, formatDuration, formatTime } from '@/core/clock';
import { createEntity, db, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { peekEntity } from '@/core/store';
import type { Entity, WorldEventData } from '@/core/types';
import { Button, EmptyState, EntityChip, IconButton, LinkButton, Page, PageHead, Panel, SearchInput, Toggle } from '@/ui';
import Check from '~icons/lucide/check';
import Fit from '~icons/lucide/maximize';
import Locate from '~icons/lucide/locate-fixed';
import Plus from '~icons/lucide/plus';
import ZoomIn from '~icons/lucide/zoom-in';
import ZoomOut from '~icons/lucide/zoom-out';
import Glass from '~icons/game-icons/hourglass';
import Icon from '~icons/game-icons/sands-of-time';
import Camp from '~icons/game-icons/campfire';
import Book from '~icons/game-icons/open-book';
import { EventEditor, markHappened } from './Editor';
import { fitView, HISTORY_TYPES, packLanes, partyHistory, ticks, tOf, type View, xOf, zoomAt } from './scale';
import { typeInfo } from './types';
import './zeitleiste.css';

type Ev = Entity<'event'>;
interface Mark { key: string; time: number; end?: number | null; name: string; sub: string; color: string; icon: any; planned?: boolean; due?: boolean; party: boolean; open: () => void; on?: boolean }
const AXIS = 336, UP = 4, DOWN = 3, ROW = 58;
const open = (id: string) => navigate(`m/zeitleiste/${id}`);
const YEAR = 360 * DAY;

export default function Zeitleiste({ id }: ModuleViewProps) {
  const campaign = useCampaign(), all = useEntities('event', { scope: 'kampagne', sort: (a, b) => a.data.time - b.data.time }) as Ev[] | undefined;
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]) ?? DEFAULT_CALENDAR;
  const cid = campaign?.id ?? '';
  const log = useLiveQuery(() => db.log.where('[campaignId+type]').anyOf([...HISTORY_TYPES, 'time.advanced'].map((t) => [cid, t])).toArray(), [cid]);
  if (!campaign) return <Page><EmptyState icon={Icon} title="Wessen Geschichte?" action={<LinkButton variant="haupt" href="#/m/kampagnen">Zu den Kampagnen</LinkButton>}>Die Zeitleiste gehört zu einer Kampagne. Wähle oder lege eine an.</EmptyState></Page>;
  if (!all || !log) return null;
  return <Stage key={cid} campaign={campaign} all={all} log={log} cal={cal} id={id} />;
}

function Stage({ campaign, all, log, cal, id }: { campaign: Entity<'campaign'>; all: Ev[]; log: any[]; cal: typeof DEFAULT_CALENDAR; id?: string }) {
  const now = campaign.data.time, box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0), [view, setView] = useState<View | null>(null), [q, setQ] = useState('');
  const [showParty, setShowParty] = useSetting('zeit:gruppe', true);
  const chosen = all.find((e) => e.id === id), history = useMemo(() => partyHistory(log, now), [log, now]);
  const eras = all.filter((e) => e.data.era), events = all.filter((e) => !e.data.era);
  const everything = () => fitView([now, ...all.flatMap((e) => [e.data.time, e.data.endTime ?? e.data.time]), ...(showParty ? history.map((h) => h.time) : [])], width || 900);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  useEffect(() => { if (width && !view) setView(everything()); }, [width]);
  // an event opened from elsewhere comes into sight
  useEffect(() => { if (chosen && width) setView((o) => { const v = o ?? everything(), x = xOf(v, chosen.data.time), free = width > 900 ? width - 380 : width; return x > 40 && x < free - 80 ? v : { ...v, t0: chosen.data.time - (free / 2) * v.mpp }; }); }, [id, width, chosen?.data.time]);
  const v = view ?? { t0: now - 100 * DAY, mpp: DAY / 5 };
  const around = (span: number) => setView({ mpp: span / Math.max(300, width), t0: now - span / 2 });

  const fingers = useRef(new Map<number, number>()), moved = useRef(0);
  const down = (e: RPointer) => { if (!fingers.current.size) moved.current = 0; fingers.current.set(e.pointerId, e.clientX); };
  const move = (e: RPointer) => {
    const old = fingers.current.get(e.pointerId); if (old === undefined) return;
    const dx = e.clientX - old, before = [...fingers.current.values()]; moved.current += Math.abs(dx); fingers.current.set(e.pointerId, e.clientX);
    if (moved.current > 6 && !box.current!.hasPointerCapture(e.pointerId)) box.current!.setPointerCapture(e.pointerId);
    if (fingers.current.size === 2) { const n = [...fingers.current.values()], r = box.current!.getBoundingClientRect(); setView((o) => zoomAt(o ?? v, (n[0] + n[1]) / 2 - r.left, Math.max(8, Math.abs(n[0] - n[1])) / Math.max(8, Math.abs(before[0] - before[1])))); }
    else if (moved.current > 6) setView((o) => ({ ...(o ?? v), t0: (o ?? v).t0 - dx * (o ?? v).mpp }));
  };
  const up = (e: RPointer) => { fingers.current.delete(e.pointerId); };
  useEffect(() => { const b = box.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); setView((o) => o && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey ? { ...o, t0: o.t0 + (e.deltaX || e.deltaY) * o.mpp } : zoomAt(o, e.clientX - r.left, Math.exp(-e.deltaY * 0.0016)))); }; b.addEventListener('wheel', wheel, { passive: false }); return () => b.removeEventListener('wheel', wheel); }, []);

  const make = async (type: WorldEventData['type'], time: number, era = false) => { const e = await createEntity('event', { name: era ? 'Neue Epoche' : type === 'geplant' ? 'Geplantes Ereignis' : 'Neues Ereignis', campaignId: campaign.id, data: { type, time: Math.round(time), ...(era ? { era: true, endTime: Math.round(time) + 100 * YEAR } : {}) } }); open(e.id); };

  const marks: Mark[] = [
    ...events.map((e): Mark => { const t = typeInfo(e), planned = e.data.type === 'geplant'; return { key: e.id, time: e.data.time, end: e.data.endTime, name: e.name, sub: formatDate(e.data.time, cal), color: t.color, icon: t.icon, planned, due: planned && e.data.time <= now, party: e.data.type === 'gruppe', open: () => open(e.id), on: e.id === id }; }),
    ...(showParty ? history.map((h): Mark => ({ key: h.key, time: h.time, name: h.name, sub: h.what, color: 'var(--gruenspan)', icon: Camp, party: true, open: () => { if (h.entityId) peekEntity(h.entityId); } })) : []),
  ].filter((m) => { const x = xOf(v, m.time); return x > -260 && x < width + 60 || (m.end != null && xOf(v, m.end) > 0 && x < width); });
  const wide = (m: Mark) => Math.min(236, Math.max(156, 58 + m.name.length * 8.3));
  const place = (list: Mark[], lanes: number) => { const l = packLanes(list.map((m) => ({ x: xOf(v, m.time) - 14, w: wide(m) })), lanes); return list.map((m, i) => ({ m, lane: l[i] })); };
  const upper = place(marks.filter((m) => !m.party), UP), lower = place(marks.filter((m) => m.party), DOWN);
  const eraBox = eras.map((e) => { const a = xOf(v, e.data.time), b = xOf(v, e.data.endTime ?? e.data.time); return { e, a: Math.max(-20, a), b: Math.min(width + 20, b) }; }).filter((x) => x.b > 0 && x.a < width && x.b - x.a > 1), eraLane = packLanes(eraBox.map((x) => ({ x: x.a, w: x.b - x.a })), 2, 0);
  const nowX = xOf(v, now), due = events.filter((e) => e.data.type === 'geplant' && e.data.time <= now), coming = events.filter((e) => e.data.type === 'geplant' && e.data.time > now);
  const s = q.trim().toLowerCase(), chronicle = all.filter((e) => !(e.data.type === 'geplant' && !e.data.era) && (!s || `${e.name} ${e.summary ?? ''}`.toLowerCase().includes(s))).reverse();

  return <Page className="zeit-seite">
    <PageHead icon={Icon} title="Zeitleiste" lead={`Heute ist der ${formatDate(now, cal)}, ${formatTime(now, cal)} Uhr.`} actions={<><Button variant="haupt" icon={Plus} onClick={() => make('geschichte', view ? Math.min(now, tOf(v, width / 2)) : now)}>Ereignis</Button><Button icon={Glass} onClick={() => make('geplant', now + 7 * DAY)}>Planen</Button><Button icon={Icon} onClick={() => make('geschichte', now - 100 * YEAR, true)}>Epoche</Button></>} />
    <div className="reihe zeit-werkzeug"><div className="reihe"><Button size="klein" icon={Fit} onClick={() => setView(everything())}>Alles</Button><Button size="klein" onClick={() => around(10 * YEAR)}>Jahrzehnt</Button><Button size="klein" onClick={() => around(YEAR)}>Jahr</Button><Button size="klein" onClick={() => around(40 * DAY)}>Monat</Button><Button size="klein" onClick={() => around(3 * DAY)}>Tage</Button></div><Toggle checked={showParty} onChange={setShowParty}>Weg der Gruppe</Toggle></div>
    <div ref={box} className="zeit-buehne" tabIndex={0} role="group" aria-label="Zeitleiste, Pfeiltasten verschieben, Plus und Minus zoomen" style={{ height: AXIS + DOWN * ROW + 58 }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (moved.current > 6) { e.stopPropagation(); e.preventDefault(); } }}
      onDoubleClick={(e) => { if (e.target instanceof HTMLButtonElement || (e.target as Element).closest('button')) return; const t = tOf(v, e.clientX - box.current!.getBoundingClientRect().left); void make(t > now ? 'geplant' : 'geschichte', t); }}
      onKeyDown={(e) => { if (e.target !== e.currentTarget) return; const k = e.key; if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); setView({ ...v, t0: v.t0 + (k === 'ArrowRight' ? 90 : -90) * v.mpp }); } if (k === '+' || k === '-') setView(zoomAt(v, width / 2, k === '+' ? 1.5 : 1 / 1.5)); }}>
      {eraBox.map(({ e, a, b }, i) => { const c = typeInfo(e).color, lane = eraLane[i] ?? 1; return <div key={e.id} className="zeit-epoche" style={{ left: a, width: b - a, '--m': c, '--l': lane } as any}><button type="button" aria-pressed={e.id === id} onClick={() => open(e.id)} title={`${e.name}, ${formatDate(e.data.time, cal)} bis ${formatDate(e.data.endTime ?? e.data.time, cal)}`}>{b - a > 60 ? e.name : ''}</button></div>; })}
      <div className="zeit-zukunft" style={{ left: Math.max(0, Math.min(width, nowX)) }} />
      <div className="zeit-strom" style={{ top: AXIS, '--jetzt': `${Math.max(-2000, Math.min(width + 2000, nowX))}px` } as any} />
      {ticks(v, width, cal, width < 600 ? 78 : 104).map((t) => <span key={t.t} className={`zeit-strich${t.major ? ' gross' : ''}`} style={{ left: xOf(v, t.t), top: AXIS }}>{t.label}</span>)}
      {[...upper.map((x) => ({ ...x, below: false })), ...lower.map((x) => ({ ...x, below: true }))].map(({ m, lane, below }) => {
        const x = xOf(v, m.time), I = m.icon, y = below ? AXIS + 48 + (lane ?? 0) * ROW : AXIS - 72 - (lane ?? 0) * ROW, span = m.end != null ? Math.max(4, (m.end - m.time) / v.mpp) : 0;
        return <div key={m.key} style={{ '--m': m.color } as any}>
          {span > 0 && <i className="zeit-dauer" style={{ left: x, width: Math.min(span, 6000), top: AXIS - 4 }} />}
          {lane !== null && <><i className="zeit-faden" style={{ left: x, top: below ? AXIS + 10 : y + 24, height: below ? y - AXIS + 4 : AXIS - y - 24 }} />
            <button type="button" className={`zeit-marke${m.planned ? ' plan' : ''}${m.due ? ' faellig' : ''}`} aria-pressed={!!m.on} style={{ left: x - 21, top: y, width: wide(m) }} title={`${m.name}, ${m.sub}`} onClick={m.open}><span className="zeit-siegel"><I aria-hidden /></span><span><b>{m.name}</b><small>{m.due ? 'fällig' : m.sub}</small></span></button></>}
          <button type="button" tabIndex={lane === null ? 0 : -1} aria-hidden={lane !== null} className="zeit-punkt" style={{ left: x, top: AXIS }} title={`${m.name}, ${m.sub}`} aria-label={`${m.name}, ${m.sub}`} onClick={m.open} /></div>;
      })}
      {nowX > -40 && nowX < width + 40 && <div className="zeit-jetzt" style={{ left: nowX }}><span>Jetzt</span></div>}
      {!all.length && !history.length && <p className="zeit-leer">Doppelklick auf eine leere Stelle setzt ein Ereignis. Links liegt die Vergangenheit, rechts von „Jetzt“ planst du, was kommt.</p>}
      <div className="zeit-zoom" onPointerDown={(e) => e.stopPropagation()}><IconButton icon={ZoomIn} label="Näher heran" onClick={() => setView(zoomAt(v, width / 2, 1.8))} /><IconButton icon={ZoomOut} label="Weiter weg" onClick={() => setView(zoomAt(v, width / 2, 1 / 1.8))} /><IconButton icon={Locate} label="Zu Jetzt" onClick={() => setView({ ...v, t0: now - (width / 2) * v.mpp })} /></div>
    </div>
    <div className="zeit-unten">
      <Panel title="Was kommt" icon={Glass}>{[...due, ...coming].slice(0, 40).map((e) => { const late = e.data.time <= now; return <div key={e.id} className={`zeit-plan${late ? ' faellig' : ''}`}><button type="button" onClick={() => open(e.id)}><b>{e.name}</b><small>{late ? `Fällig seit ${formatDate(e.data.time, cal)}` : `${formatDate(e.data.time, cal)}, in ${formatDuration(e.data.time - now)}`}</small></button>
        {late ? <><Button size="klein" icon={Check} onClick={() => markHappened(e)}>Eingetreten</Button><Button size="klein" variant="geist" onClick={() => updateEntity<'event'>(e.id, { data: { time: now + DAY } })}>Auf morgen</Button></> : e.data.placeId && <EntityChip id={e.data.placeId} />}</div>; })}
        {!due.length && !coming.length && <div className="leer"><p>Was geschieht, wenn die Gruppe nichts tut? Plane es. Sobald die Spielzeit es erreicht, bekommst du eine Meldung.</p><Button icon={Glass} onClick={() => make('geplant', now + 7 * DAY)}>Erstes Ereignis planen</Button></div>}</Panel>
      <Panel title="Chronik" icon={Book}>{all.length > 6 && <SearchInput value={q} onChange={setQ} placeholder="In der Chronik suchen" />}<ol className="zeit-chronik">{chronicle.slice(0, 200).map((e) => { const t = typeInfo(e); return <li key={e.id} style={{ '--m': t.color } as any}><button type="button" onClick={() => open(e.id)}><t.icon aria-hidden /><span><b>{e.name}</b><small>{formatDate(e.data.time, cal)}{e.data.endTime != null ? ` bis ${formatDate(e.data.endTime, cal)}` : ''}</small>{e.summary && <em>{e.summary}</em>}</span></button></li>; })}</ol>
        {!chronicle.length && <p className="leise">{s ? 'Nichts gefunden.' : 'Noch keine Vergangenheit. Ein alter Krieg und ein vergessenes Unglück genügen für den Anfang.'}</p>}</Panel>
    </div>
    {chosen && <EventEditor key={chosen.id} e={chosen} cal={cal} now={now} onClose={() => navigate('m/zeitleiste')} />}
  </Page>;
}
