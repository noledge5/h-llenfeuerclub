import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useState } from 'react';
import { DAY, formatTime, formatYear, gameDate, moonsAt, toTime } from '@/core/clock';
import { createEntity, db } from '@/core/db';
import type { CalendarData, Entity, Id, WorldEventData } from '@/core/types';
import { Button, Chip, EntityChip, Field, IconButton, NumberInput, Panel, Segmented, Select, TextInput } from '@/ui';
import Left from '~icons/lucide/chevron-left';
import Right from '~icons/lucide/chevron-right';
import Plus from '~icons/lucide/plus';
import Feast from '~icons/game-icons/laurel-crown';
import DayIcon from '~icons/game-icons/sundial';
import { MoonFace } from './SkyDial';
import { passTime, weatherSeed } from './state';
import { type ClimateId, disasterById, weatherFor, weatherName } from './weather';
import { degrees, WEATHER_ICONS } from './WeatherPanel';

interface Item { id: Id; name: string; time: number; end?: number; what: string; color: string }
const COLORS = { event: 'var(--amethyst)', planned: 'var(--gruenspan)', disaster: 'var(--glut)', quest: 'var(--blut)', tracker: 'var(--gold)', session: 'var(--arkan)' };
export const EVENT_TYPES: { value: WorldEventData['type']; label: string }[] = [{ value: 'geplant', label: 'Geplant' }, { value: 'gruppe', label: 'Erlebt von der Gruppe' }, { value: 'feiertag', label: 'Fest' }, { value: 'krieg', label: 'Krieg' }, { value: 'katastrophe', label: 'Katastrophe' }, { value: 'geschichte', label: 'Geschichte' }];

async function itemsOf(campaign: Id): Promise<Item[]> {
  const rows = (await db.entities.where('campaignId').equals(campaign).filter((e) => !e.deletedAt && ['event', 'quest', 'tracker', 'session'].includes(e.kind)).toArray()) as Entity<any>[];
  return rows.flatMap((e): Item[] => {
    const base = { id: e.id, name: e.name };
    if (e.kind === 'event') return [{ ...base, time: e.data.time, end: e.data.endTime ?? undefined, what: EVENT_TYPES.find((t) => t.value === e.data.type)?.label ?? 'Ereignis', color: e.data.type === 'katastrophe' ? COLORS.disaster : e.data.type === 'geplant' ? COLORS.planned : COLORS.event }];
    if (e.kind === 'quest') return e.data.deadline != null && !['erledigt', 'gescheitert'].includes(e.data.status) ? [{ ...base, time: e.data.deadline, what: 'Frist der Quest', color: COLORS.quest }] : [];
    if (e.kind === 'tracker') return e.data.dueTime != null ? [{ ...base, time: e.data.dueTime, what: 'Tracker läuft ab', color: COLORS.tracker }] : [];
    return e.data.ingameStart != null ? [{ ...base, time: e.data.ingameStart, end: e.data.ingameEnd, what: 'Am Spieltisch', color: COLORS.session }] : [];
  }).sort((a, b) => a.time - b.time);
}

function Grid({ weekdays, offset, children }: { weekdays: string[]; offset: number; children: ReactNode }) {
  return <div className="kal-monatsblatt" style={{ '--n': weekdays.length } as any}>{weekdays.map((w, i) => <div key={w + i} className="kal-wt"><span>{w}</span></div>)}{Array.from({ length: offset }, (_, i) => <div key={`x${i}`} className="kal-leer" />)}{children}</div>;
}

export function MonthView({ campaign, cal, climate, start }: { campaign: Entity<'campaign'>; cal: CalendarData; climate: ClimateId; start: number }) {
  const [mode, setMode] = useState<'welt' | 'echt'>('welt');
  return <div className="stapel"><div><Segmented label="Ansicht" value={mode} onChange={setMode} options={[{ value: 'welt', label: 'Spielwelt' }, { value: 'echt', label: 'Echte Termine' }]} /></div>
    {mode === 'welt' ? <World campaign={campaign} cal={cal} climate={climate} start={start} /> : <Real campaign={campaign} />}</div>;
}

function World({ campaign, cal, climate, start }: { campaign: Entity<'campaign'>; cal: CalendarData; climate: ClimateId; start: number }) {
  const now = gameDate(campaign.data.time, cal);
  const [ym, setYm] = useState({ year: now.year, month: now.month }), [day, setDay] = useState(start / DAY);
  const items = useLiveQuery(() => itemsOf(campaign.id), [campaign.id]) ?? [];
  const month = Math.min(ym.month, cal.months.length - 1), first = Math.floor(toTime(cal, ym.year, month, 1) / DAY), n = cal.weekdays.length || 7;
  const move = (d: number) => { const m = month + d, k = cal.months.length; setYm({ year: ym.year + Math.floor(m / k), month: ((m % k) + k) % k }); };
  const on = (d: number) => items.filter((i) => Math.floor(i.time / DAY) <= d && Math.floor((i.end ?? i.time) / DAY) >= d);
  return <div className="kal-monatsseite">
    <section className="tafel kal-blatt"><header className="kal-monatskopf"><IconButton icon={Left} label="Voriger Monat" onClick={() => move(-1)} /><h2>{cal.months[month].name} <span>{formatYear(ym.year, cal)}</span></h2><IconButton icon={Right} label="Nächster Monat" onClick={() => move(1)} />
      <Button size="klein" className="rechts" onClick={() => { setYm({ year: now.year, month: now.month }); setDay(now.dayIndex); }}>Heute</Button></header>
      <Grid weekdays={cal.weekdays} offset={((first % n) + n) % n}>{Array.from({ length: cal.months[month].days }, (_, i) => {
        const d = first + i, list = on(d), feast = cal.holidays.filter((h) => h.month === month && h.day === i + 1);
        const moons = moonsAt(d * DAY, cal).filter((m, k) => { const step = .5 / (cal.moons[k].cycle || 28); return [0, .25, .5, .75, 1].some((p) => (k === 0 || p % .5 === 0) && m.phase - p >= -step && m.phase - p < step); });
        return <button type="button" key={d} className="kal-tagfeld" data-jahr={cal.months[month].season} aria-current={d === now.dayIndex ? 'date' : undefined} aria-pressed={d === day} onClick={() => setDay(d)} aria-label={`${i + 1}. ${cal.months[month].name}${feast.length ? `, ${feast[0].name}` : ''}${list.length ? `, ${list.length} Einträge` : ''}`}>
          <span className="kal-nr">{i + 1}{moons.map((m) => <svg key={m.name} viewBox="-10 -10 20 20" width="17" height="17"><title>{`${m.name}: ${m.label}`}</title><MoonFace phase={m.phase} r={8.5} color={m.color} /></svg>)}</span>
          {feast.map((h) => <span key={h.name} className="kal-fest"><Feast aria-hidden />{h.name}</span>)}
          {list.slice(0, 3).map((x) => <span key={x.id} className="kal-punkt" style={{ '--m': x.color } as any}>{x.name}</span>)}{list.length > 3 && <span className="leise">und {list.length - 3} mehr</span>}
        </button>; })}</Grid></section>
    <DayPanel key={day} day={day} campaign={campaign} cal={cal} climate={climate} items={on(day)} />
  </div>;
}

function DayPanel({ day, campaign, cal, climate, items }: { day: number; campaign: Entity<'campaign'>; cal: CalendarData; climate: ClimateId; items: Item[] }) {
  const [name, setName] = useState(''), [type, setType] = useState<WorldEventData['type']>(day * DAY + 720 > campaign.data.time ? 'geplant' : 'gruppe'), [hour, setHour] = useState(12);
  const g = gameDate(day * DAY, cal), today = Math.floor(campaign.data.time / DAY), w = day === today ? campaign.data.weather : weatherFor(day, g.season, climate, weatherSeed(campaign)), I = WEATHER_ICONS[w.kind];
  const feasts = cal.holidays.filter((h) => h.month === g.month && h.day === g.day), disaster = disasterById(w.disaster);
  const add = async () => { if (!name.trim()) return; await createEntity('event', { name: name.trim(), campaignId: campaign.id, data: { time: day * DAY + hour * 60, type, placeId: campaign.data.locationId ?? null } }); setName(''); };
  return <Panel icon={DayIcon} title={`${g.weekday}, ${g.day}. ${g.monthName}`} className="kal-tagtafel"><div className="stapel">
    <div className="reihe"><Chip icon={I}>{weatherName(w)}, {degrees(w.temperature)}</Chip>{moonsAt(day * DAY, cal).map((m) => <Chip key={m.name} color={m.color}>{m.name}: {m.label}</Chip>)}</div>
    {disaster && <div className="geheim"><b>{disaster.name}</b><p>{disaster.text}</p></div>}
    {feasts.map((h) => <div key={h.name} className="kal-festtext"><b>{h.name}</b>{h.text && <p>{h.text}</p>}</div>)}
    {items.map((i) => <div key={i.id} className="kal-eintrag" style={{ '--m': i.color } as any}><EntityChip id={i.id} /><small>{i.what}, {formatTime(i.time, cal)} Uhr</small></div>)}
    {!items.length && !feasts.length && <p className="leise">Für diesen Tag ist nichts geplant.</p>}
    <form className="kal-neu" onSubmit={(e) => { e.preventDefault(); void add(); }}><Field label="Was geschieht an diesem Tag?"><input className="eingabe" value={name} placeholder="Zum Beispiel: Markt in der Oberstadt" onChange={(e) => setName(e.target.value)} /></Field>
      <div className="kal-zeile"><Select label="Art" value={type} onChange={setType} options={EVENT_TYPES} /><NumberInput plain label="Stunde" min={0} max={23} value={hour} onChange={setHour} /><span>Uhr</span></div>
      <Button type="submit" variant="haupt" icon={Plus} disabled={!name.trim()}>Eintragen</Button></form>
    {day !== today && <Button onClick={() => void passTime(campaign.id, day * DAY + 480 - campaign.data.time, cal, 'Sprung')}>Zeit auf diesen Morgen stellen</Button>}
  </div></Panel>;
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function Real({ campaign }: { campaign: Entity<'campaign'> }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() }), [day, setDay] = useState(today.getTime()), [at, setAt] = useState('18:00');
  const rows = useLiveQuery(async () => (await db.entities.where('campaignId').equals(campaign.id).filter((e) => !e.deletedAt && (e.kind === 'session' || e.kind === 'todo')).toArray()) as Entity<any>[], [campaign.id]) ?? [];
  const key = (ms: number) => new Date(ms).toDateString(), when = (e: Entity<any>) => (e.kind === 'session' ? e.data.date : e.data.due) as number | undefined;
  const on = (ms: number) => rows.filter((e) => when(e) && key(when(e)!) === key(ms));
  const first = new Date(ym.y, ym.m, 1), days = new Date(ym.y, ym.m + 1, 0).getDate(), move = (d: number) => { const x = new Date(ym.y, ym.m + d, 1); setYm({ y: x.getFullYear(), m: x.getMonth() }); };
  const plan = async () => { const [h, min] = at.split(':').map(Number), n = Math.max(0, ...rows.filter((r) => r.kind === 'session').map((r) => r.data.number ?? 0)) + 1; await createEntity('session', { name: `Sitzung ${n}`, campaignId: campaign.id, data: { number: n, status: 'geplant', date: day + (h * 60 + (min || 0)) * 60_000 } }); };
  return <div className="kal-monatsseite"><section className="tafel kal-blatt"><header className="kal-monatskopf"><IconButton icon={Left} label="Voriger Monat" onClick={() => move(-1)} /><h2>{MONTHS[ym.m]} <span>{ym.y}</span></h2><IconButton icon={Right} label="Nächster Monat" onClick={() => move(1)} /></header>
    <Grid weekdays={['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']} offset={(first.getDay() + 6) % 7}>{Array.from({ length: days }, (_, i) => { const ms = new Date(ym.y, ym.m, i + 1).getTime(); return <button type="button" key={i} className="kal-tagfeld" aria-current={ms === today.getTime() ? 'date' : undefined} aria-pressed={ms === day} onClick={() => setDay(ms)}><span className="kal-nr">{i + 1}</span>{on(ms).slice(0, 3).map((e) => <span key={e.id} className="kal-punkt" style={{ '--m': e.kind === 'session' ? COLORS.session : COLORS.tracker } as any}>{e.name}</span>)}</button>; })}</Grid></section>
    <Panel icon={DayIcon} title={new Date(day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}><div className="stapel">{on(day).map((e) => <div key={e.id} className="kal-eintrag"><EntityChip id={e.id} /><small>{new Date(when(e)!).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</small></div>)}{!on(day).length && <p className="leise">Kein Termin an diesem Tag.</p>}
      <div className="kal-zeile"><TextInput type="time" aria-label="Beginn" value={at} onChange={setAt} /><Button variant="haupt" icon={Plus} onClick={() => void plan()}>Sitzung planen</Button></div></div></Panel></div>;
}
