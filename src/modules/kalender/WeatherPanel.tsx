import { useState } from 'react';
import { DAY, gameDate } from '@/core/clock';
import { createEntity, updateEntity } from '@/core/db';
import type { IconType } from '@/core/registry';
import { toast } from '@/core/store';
import type { CalendarData, Entity, Weather, WeatherKind } from '@/core/types';
import { Button, Field, NumberInput, Panel, Select, Slider, Toggle } from '@/ui';
import Clear from '~icons/game-icons/sun';
import Cloudy from '~icons/game-icons/sun-cloud';
import Rain from '~icons/game-icons/heavy-rain';
import Thunder from '~icons/game-icons/lightning-storm';
import Snow from '~icons/game-icons/snowing';
import Fog from '~icons/game-icons/fog';
import Storm from '~icons/game-icons/wind-slap';
import Ash from '~icons/game-icons/smoking-volcano';
import WeatherIcon from '~icons/game-icons/sun-cloud';
import Danger from '~icons/game-icons/hazard-sign';
import Pencil from '~icons/lucide/pencil';
import { applyWeather, setWeather, weatherSeed } from './state';
import { type ClimateId, climateById, CLIMATES, describe, disasterById, DISASTERS, forecast, WEATHER_KINDS, weatherEffects, weatherName } from './weather';

export const WEATHER_ICONS: Record<WeatherKind, IconType> = { klar: Clear, wolkig: Cloudy, regen: Rain, gewitter: Thunder, schnee: Snow, nebel: Fog, sturm: Storm, asche: Ash };
export const degrees = (t: number) => `${t < 0 ? '−' : ''}${Math.abs(t)} °C`;
const windName = (w: number) => (w < 6 ? 'windstill' : w < 20 ? 'leichter Wind' : w < 39 ? 'frischer Wind' : w < 62 ? 'starker Wind' : 'Sturm');

export function WeatherPanel({ campaign, cal, climate }: { campaign: Entity<'campaign'>; cal: CalendarData; climate: { climate: ClimateId; from: string; place?: string } }) {
  const [edit, setEdit] = useState(false);
  const w: Weather = campaign.data.weather ?? { kind: 'klar', temperature: 14 }, I = WEATHER_ICONS[w.kind] ?? Clear, fx = weatherEffects(w), disaster = disasterById(w.disaster);
  const next = forecast(campaign.data.time, cal, climate.climate, weatherSeed(campaign), 6).slice(1);
  const change = (p: Partial<Weather>) => { const n = { ...w, ...p, manual: true, day: Math.floor(campaign.data.time / DAY) }; void setWeather(campaign.id, { ...n, text: describe(n.kind, n.temperature, n.wind ?? 10, n.strength ?? .5, Math.random()) }); };
  const note = async (id: string, day: number) => { const d = disasterById(id)!; await createEntity('event', { name: d.name, body: d.text, secret: d.rule, campaignId: campaign.id, data: { time: day * DAY + 720, type: 'katastrophe', placeId: campaign.data.locationId ?? null } }); toast(`${d.name} steht jetzt im Kalender.`, { tone: 'gut' }); };
  return <Panel title="Wetter" icon={WeatherIcon} className="kal-wetter" actions={<Button size="klein" variant="geist" icon={Pencil} pressed={edit} onClick={() => setEdit(!edit)}>Ändern</Button>}>
    <div className="kal-jetzt"><I aria-hidden /><div><b>{weatherName(w)}, {degrees(w.temperature)}</b><span>{w.wind !== undefined && `${windName(w.wind)}, ${w.wind} km/h`}{w.manual && ' · von Hand gesetzt'}</span></div></div>
    <p className="kal-satz">{w.text ?? describe(w.kind, w.temperature, w.wind ?? 10, w.strength ?? .3)}</p>
    {disaster && <div className="geheim kal-unheil"><Danger aria-hidden /><div><b>{disaster.name}</b><p>{disaster.text}</p><p>{disaster.rule}</p><Button size="klein" onClick={() => void note(disaster.id, Math.floor(campaign.data.time / DAY))}>Als Ereignis eintragen</Button></div></div>}
    {edit && <div className="kal-hand"><Field label="Wetter"><Select label="Wetter" value={w.kind} onChange={(kind) => change({ kind, strength: w.strength ?? .6, ...(kind === 'sturm' && (w.wind ?? 0) < 62 ? { wind: 75 } : {}) })} options={WEATHER_KINDS.map((k) => ({ value: k.id, label: k.name }))} /></Field>
      <Field label="Temperatur"><NumberInput label="Temperatur" value={w.temperature} min={-60} max={60} onChange={(temperature) => change({ temperature })} /></Field><Field label="Wind km/h"><NumberInput label="Wind" value={w.wind ?? 10} min={0} max={200} step={5} onChange={(wind) => change({ wind })} /></Field>
      <Field label="Stärke"><Slider label="Stärke" min={0} max={1} step={.1} value={w.strength ?? .5} onChange={(strength) => change({ strength })} /></Field>
      <Field label="Naturkatastrophe"><Select label="Naturkatastrophe" value={w.disaster ?? ''} empty="keine" onChange={(d) => change({ disaster: d || null })} options={DISASTERS.map((d) => ({ value: d.id, label: d.name }))} /></Field>
      <Button onClick={() => void applyWeather(campaign.id, true)}>Wieder das Tageswetter</Button></div>}
    <div className="kal-folgen"><div><h4>Reise</h4><ul>{fx.travel.map((t) => <li key={t}>{t}</li>)}</ul></div><div><h4>Kampf</h4><ul>{fx.fight.map((t) => <li key={t}>{t}</li>)}</ul></div></div>
    <ol className="kal-vorschau" aria-label="Vorschau auf fünf Tage">{next.map((d) => { const K = WEATHER_ICONS[d.kind], g = gameDate(d.day * DAY, cal), un = disasterById(d.disaster); return <li key={d.day} className={un ? 'unheil' : undefined} title={un ? `${un.name}: ${un.text}` : d.text}><span>{g.weekday.slice(0, 2)} {g.day}.</span><K aria-hidden /><b>{degrees(d.temperature)}</b><small>{un ? un.name : weatherName(d)}</small></li>; })}</ol>
    <div className="kal-klima"><Field label="Klima"><Select label="Klima" value={(campaign.data.climate as ClimateId) ?? ''} empty={`Vom Ort${climate.from !== 'hand' ? `: ${climateById(climate.climate).name}${climate.place ? ` (${climate.place})` : ''}` : ''}`} onChange={(v) => void updateEntity<'campaign'>(campaign.id, { data: { climate: v || null } }).then(() => { if (!w.manual) void applyWeather(campaign.id, campaign.data.weatherAuto !== false); })} options={CLIMATES.map((x) => ({ value: x.id, label: x.name }))} /></Field>
      <Toggle checked={campaign.data.weatherAuto !== false} onChange={(v) => void updateEntity<'campaign'>(campaign.id, { data: { weatherAuto: v } })}>Jeden Tag neues Wetter</Toggle></div>
  </Panel>;
}
