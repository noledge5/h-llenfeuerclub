import { useEffect, useState } from 'react';
import { DAY, formatDuration, gameDate, moonsAt } from '@/core/clock';
import { updateEntity } from '@/core/db';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { EmptyState, Field, LinkButton, NumberInput, Page, PageHead, Panel, Tabs, Toggle } from '@/ui';
import Icon from '~icons/game-icons/aztec-calendar-sun';
import Sky from '~icons/game-icons/sundial';
import Month from '~icons/lucide/calendar-days';
import Build from '~icons/lucide/pencil-ruler';
import Clock from '~icons/game-icons/hourglass';
import Moons from '~icons/game-icons/moon-orbit';
import { CalendarEditor } from './Editor';
import { MonthView } from './MonthView';
import { MoonFace, SkyDial } from './SkyDial';
import { applyWeather, type AutoClock, passTime, useSky } from './state';
import { TimeButtons, TimeJump } from './TimeButtons';
import { WeatherPanel } from './WeatherPanel';
import './kalender.css';

type Tab = 'himmel' | 'monat' | 'bauen';
export default function KalenderView({ id, query }: ModuleViewProps) {
  const { campaign, cal, climate } = useSky();
  const [tab, setTab] = useState<Tab>(id ? 'bauen' : ((query.get('tab') as Tab) ?? 'himmel'));
  useEffect(() => { if (id) setTab('bauen'); }, [id]);
  // the first look at a fresh campaign: give the day its weather
  useEffect(() => { if (campaign && campaign.data.weather?.day === undefined && campaign.data.weatherAuto !== false) void applyWeather(campaign.id); }, [campaign?.id]);
  const auto: AutoClock = campaign?.data.autoClock ?? { on: false, factor: 1 };
  if (!campaign) return <Page><PageHead icon={Icon} title="Kalender & Wetter" /><EmptyState icon={Icon} title="Zeit braucht eine Welt" action={<LinkButton variant="haupt" href="#/m/kampagnen">Kampagne wählen</LinkButton>}>Der Kalender gehört zu einer Kampagne. Lege eine an oder wähle eine aus, dann laufen Sonne, Monde und Wetter für sie.</EmptyState></Page>;
  const time = campaign.data.time;
  const setAuto = (p: Partial<AutoClock>) => void updateEntity<'campaign'>(campaign.id, { data: { autoClock: { ...auto, ...p } } });
  return <Page className="kal">
    <PageHead icon={Icon} title="Kalender & Wetter" lead="Dreh am Stundenring oder am Jahresring, und die Welt dreht sich mit." />
    <Tabs value={tab} onChange={(t) => { setTab(t); if (id && t !== 'bauen') navigate('m/kalender', true); }} tabs={[{ value: 'himmel', label: 'Himmel', icon: Sky }, { value: 'monat', label: 'Monat', icon: Month }, { value: 'bauen', label: 'Kalender bauen', icon: Build }]} />
    {tab === 'himmel' && <div className="kal-himmel">
      <div className="kal-mitte"><SkyDial time={time} cal={cal} weather={campaign.data.weather} onTurn={(m) => void passTime(campaign.id, m, cal)} /><TimeButtons campaign={campaign} cal={cal} /></div>
      <div className="stapel" style={{ '--s': '16px' } as any}>
        <WeatherPanel campaign={campaign} cal={cal} climate={climate} />
        <Panel title="Monde" icon={Moons}><div className="kal-monde">{moonsAt(time, cal).map((m, i) => { const cycle = cal.moons[i].cycle || 28, full = Math.round(((.5 - m.phase + 1) % 1) * cycle); return <div key={m.name + i}><svg viewBox="-22 -22 44 44" width="58" height="58" aria-hidden><MoonFace phase={m.phase} r={19} color={m.color} /></svg><div><b>{m.name}</b><span>{m.label}</span><small>{full === 0 ? 'Heute ist Vollmond' : `Vollmond in ${full} ${full === 1 ? 'Tag' : 'Tagen'}`}</small></div></div>; })}{!cal.moons.length && <p className="leise">Dieser Kalender hat keinen Mond.</p>}</div></Panel>
        <Panel title="Zeit stellen" icon={Clock}><TimeJump campaign={campaign} cal={cal} /><hr />
          <Toggle checked={auto.on} onChange={(on) => setAuto({ on })}>Uhr läuft mit, solange eine Sitzung läuft</Toggle>
          {auto.on && <Field label="Spielminuten je echter Minute" hint={`Eine Stunde am Tisch sind ${formatDuration(60 * auto.factor)} in der Spielwelt.`}><NumberInput label="Spielminuten je echter Minute" min={1} max={60} value={auto.factor} onChange={(factor) => setAuto({ factor })} /></Field>}</Panel>
      </div>
    </div>}
    {tab === 'monat' && <MonthView campaign={campaign} cal={cal} climate={climate.climate} start={gameDate(time, cal).dayIndex * DAY} />}
    {tab === 'bauen' && <CalendarEditor campaign={campaign} id={id} />}
  </Page>;
}
