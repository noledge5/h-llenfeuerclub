import { useState } from 'react';
import { DAY, gameDate, minutesUntil, sunTimes, toTime } from '@/core/clock';
import type { CalendarData, Entity } from '@/core/types';
import { Button, Field, NumberInput, Select } from '@/ui';
import Minute from '~icons/lucide/timer';
import Hour from '~icons/lucide/clock';
import Short from '~icons/game-icons/camp-cooking-pot';
import Long from '~icons/game-icons/camping-tent';
import Rise from '~icons/game-icons/sunrise';
import Eve from '~icons/game-icons/sunset';
import Day from '~icons/lucide/calendar-plus';
import { passTime, rest } from './state';

export function TimeButtons({ campaign, cal, compact }: { campaign: Entity<'campaign'>; cal: CalendarData; compact?: boolean }) {
  const t = campaign.data.time, go = (m: number, what?: string) => void passTime(campaign.id, m, cal, what);
  const all = [
    { label: '10 Min.', icon: Minute, run: () => go(10) }, { label: '1 Std.', icon: Hour, run: () => go(60) },
    { label: 'Kurze Rast', icon: Short, run: () => void rest(campaign, 'kurz', cal) }, { label: 'Lange Rast', icon: Long, run: () => void rest(campaign, 'lang', cal) },
    { label: 'Sonnenaufgang', icon: Rise, run: () => go(minutesUntil(t, sunTimes(t + 720, cal).rise), 'Bis Sonnenaufgang') }, { label: 'Abend', icon: Eve, run: () => go(minutesUntil(t, sunTimes(t, cal).set - 30), 'Bis zum Abend') },
    { label: '1 Tag', icon: Day, run: () => go(DAY) },
  ];
  return <div className={`kal-knoepfe${compact ? ' eng' : ''}`}>{(compact ? all.slice(0, 6) : all).map((b) => <Button key={b.label} size={compact ? 'klein' : undefined} icon={b.icon} onClick={b.run}>{b.label}</Button>)}</div>;
}

/** Any span, forwards or back, and a jump to a date. */
export function TimeJump({ campaign, cal }: { campaign: Entity<'campaign'>; cal: CalendarData }) {
  const g = gameDate(campaign.data.time, cal);
  const [n, setN] = useState(3), [unit, setUnit] = useState<'1' | '60' | '1440' | '10080'>('60');
  const [to, setTo] = useState<{ year: number; month: number; day: number; hour: number } | null>(null);
  const d = to ?? { year: g.year, month: g.month, day: g.day, hour: g.hour };
  return <div className="stapel">
    <div className="kal-zeile"><NumberInput label="Zeitspanne" value={n} min={1} onChange={setN} /><Select label="Einheit" value={unit} onChange={setUnit} options={[{ value: '1', label: 'Minuten' }, { value: '60', label: 'Stunden' }, { value: '1440', label: 'Tage' }, { value: '10080', label: 'Wochen' }]} />
      <Button onClick={() => void passTime(campaign.id, n * Number(unit), cal)}>Vor</Button><Button variant="geist" onClick={() => void passTime(campaign.id, -n * Number(unit), cal)}>Zurück</Button></div>
    <div className="kal-datum"><Field label="Tag"><NumberInput plain label="Tag" min={1} max={cal.months[d.month]?.days ?? 30} value={d.day} onChange={(day) => setTo({ ...d, day })} /></Field>
      <Field label="Monat"><Select label="Monat" value={String(d.month)} onChange={(m) => setTo({ ...d, month: Number(m), day: Math.min(d.day, cal.months[Number(m)]?.days ?? 30) })} options={cal.months.map((m, i) => ({ value: String(i), label: m.name }))} /></Field>
      <Field label="Jahr"><NumberInput plain label="Jahr" value={d.year} onChange={(year) => setTo({ ...d, year })} /></Field>
      <Field label="Stunde"><NumberInput plain label="Stunde" min={0} max={23} value={d.hour} onChange={(hour) => setTo({ ...d, hour })} /></Field>
      <Button disabled={!to} onClick={() => { void passTime(campaign.id, toTime(cal, d.year, d.month, d.day, d.hour) - campaign.data.time, cal, 'Sprung'); setTo(null); }}>Dorthin</Button></div>
  </div>;
}
