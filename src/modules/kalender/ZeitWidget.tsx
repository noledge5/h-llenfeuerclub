import { formatTime, gameDate } from '@/core/clock';
import type { WidgetProps } from '@/core/registry';
import { SkyBadge } from './SkyDial';
import { useSky } from './state';
import { TimeButtons } from './TimeButtons';
import { weatherName } from './weather';
import { degrees, WEATHER_ICONS } from './WeatherPanel';
import './kalender.css';

export default function ZeitWidget(_: WidgetProps) {
  const { campaign, cal, time } = useSky();
  if (!campaign) return null;
  const g = gameDate(time, cal), w = campaign.data.weather, I = WEATHER_ICONS[w?.kind ?? 'klar'];
  return <div className="kal-widget"><a href="#/m/kalender" aria-label="Kalender öffnen"><SkyBadge time={time} cal={cal} weather={w} /></a>
    <div><b className="kal-w-zeit">{formatTime(time, cal)}</b><span>{g.weekday}, {g.day}. {g.monthName}</span>{w && <span className="kal-w-wetter"><I aria-hidden />{weatherName(w)}, {degrees(w.temperature)}</span>}<TimeButtons campaign={campaign} cal={cal} compact /></div></div>;
}
