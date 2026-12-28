import { type ComponentType, lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { campaignCalendar, formatDate, formatTime, gameDate } from '@/core/clock';
import { useCampaign, useEntities, useEntity, useSetting } from '@/core/hooks';
import { useAssetUrl } from '@/core/assets';
import { AREAS, MODULES } from '@/core/registry';
import { PLANNED } from '@/core/roadmap';
import { entityHref, moduleHref } from '@/core/router';
import { toast, useApp } from '@/core/store';
import type { Entity, WeatherKind } from '@/core/types';
import { Button, LinkButton } from '@/ui';
import Flame from '~icons/game-icons/fluffy-flame';
import Seal from '~icons/game-icons/wax-seal';
import Tent from '~icons/game-icons/campfire';
import Play from '~icons/game-icons/dice-twenty-faces-twenty';
import Quill from '~icons/game-icons/quill-ink';
import Plus from '~icons/lucide/plus';
import Down from '~icons/lucide/chevron-down';
import Search from '~icons/lucide/search';
import Landscape from '~icons/lucide/image';
import Arrange from '~icons/lucide/layout-grid';
import { AREA_ICONS } from '../areas';
import { Kulisse, STARTBILDER, type Startbild, useStartbild } from './Kulisse';
import { Panorama } from './Panorama';
import { Portals, useCounts } from './Portals';
import './home.css';

type Board = ComponentType<{ boardId: string; where?: 'zentrale' | 'schirm'; defaults: any[]; editing?: boolean; onEditingChange?: (v: boolean) => void }>;
const boards = import.meta.glob<{ WidgetBoard: Board }>('../../modules/schirm/WidgetBoard.tsx');
const WidgetBoard = lazy(async () => ({ default: (await Object.values(boards)[0]?.())?.WidgetBoard ?? ((() => null) as Board) }));
const examples = import.meta.glob<{ createExample: () => Promise<string> }>('../../beispiel/index.ts');

const WEATHER: Record<WeatherKind, string> = { klar: 'klarer Himmel', wolkig: 'Wolken', regen: 'Regen', gewitter: 'Gewitter', schnee: 'Schneefall', nebel: 'dichter Nebel', sturm: 'Sturm', asche: 'Ascheregen' };
const START = ['naechste-sitzung', 'weiter', 'gruppe', 'quests', 'zeit', 'ort', 'aufgaben', 'tracker', 'ruf', 'zuletzt'];

function whenText(ms: number) {
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0), days = Math.round((day(ms) - day(Date.now())) / 86400000);
  const date = new Date(ms).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return `${date} Uhr${days === 0 ? ', heute' : days === 1 ? ', morgen' : days > 1 ? `, in ${days} Tagen` : ''}`;
}

/** less motion: the switch of the app or the wish of the device */
const RUHIG = '(prefers-reduced-motion: reduce)', horche = (f: () => void) => { const q = matchMedia(RUHIG); q.addEventListener('change', f); return () => q.removeEventListener('change', f); };
function useCalm() { const [m] = useSetting('bewegung', 'system'), sys = useSyncExternalStore(horche, () => matchMedia(RUHIG).matches); return m === 'ruhig' || sys; }
/** a menu that closes with a click elsewhere or Escape */
function useMenu() {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => { const f = (e: Event) => { if (!box.current?.contains(e.target as Node) || (e as KeyboardEvent).key === 'Escape') box.current?.removeAttribute('open'); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, []);
  return box;
}
function Hintergrund({ art, setArt }: { art: Startbild; setArt: (v: Startbild) => void }) {
  const box = useMenu();
  return <details className="wechsel bildwahl" ref={box}><summary aria-label="Hintergrund wählen" title="Hintergrund wählen"><Landscape aria-hidden /></summary><div>{STARTBILDER.map((s) => <button type="button" key={s.value} aria-current={s.value === art} onClick={() => { setArt(s.value); box.current?.removeAttribute('open'); }}>{s.label}<small>{s.hint}</small></button>)}</div></details>;
}
function CampaignSwitch({ active }: { active?: Entity<'campaign'> }) {
  const all = useEntities('campaign', { scope: 'ueberall', filter: (c) => !c.data.archived }), box = useMenu();
  if (!all?.length) return null;
  return <details className="wechsel" ref={box}><summary>{active?.name ?? 'Kampagne wählen'}<Down aria-hidden /></summary>
    <div>{all.map((c) => <button type="button" key={c.id} aria-current={c.id === active?.id} onClick={() => { useApp.getState().setCampaign(c.id); box.current?.removeAttribute('open'); }}>{c.name}</button>)}
      <a href="#/m/kampagnen">Alle Kampagnen verwalten</a></div></details>;
}

function Atlas({ counts }: { counts: Record<string, number> }) {
  return <section className="atlas" aria-labelledby="atlas-t"><h2 id="atlas-t">Alle Werkzeuge</h2>
    <div>{AREAS.map((a) => { const I = AREA_ICONS[a.id], mods = MODULES.filter((m) => m.area === a.id), sealed = PLANNED.filter((p) => p.area === a.id && !MODULES.some((m) => m.id === p.id));
      return <section key={a.id} data-bereich={a.id}><h3><a href={`#/bereich/${a.id}`}><I aria-hidden />{a.title}</a></h3>
        <ul>{mods.map((m) => { const n = (m.counts ?? []).reduce((s, k) => s + (counts[k] ?? 0), 0); return <li key={m.id}><a href={moduleHref(m.id)}><m.icon aria-hidden /><b>{m.title}</b><span>{m.tagline}</span>{n > 0 && <em aria-label={`${n} Einträge`}>{n}</em>}</a></li>; })}
          {sealed.map((p) => <li key={p.id} className="versiegelt"><div><Seal aria-hidden /><b>{p.title}</b><span>{p.tagline}</span><em>Phase {p.phase}</em></div></li>)}</ul></section>; })}</div></section>;
}

export function Home() {
  const campaign = useCampaign(), setSearch = useApp((s) => s.setSearch), counts = useCounts(campaign?.id ?? null);
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const place = useEntity(campaign?.data.locationId), cover = useAssetUrl(campaign?.image);
  const sessions = useEntities('session', { scope: 'kampagne', sort: (a, b) => (a.data.date ?? Infinity) - (b.data.date ?? Infinity) });
  const [quality] = useSetting('leistung', 'hoch'), [bild, setBild] = useStartbild(), calm = useCalm(), [editing, setEditing] = useState(false), [busy, setBusy] = useState(false);
  const c = campaign?.data, now = useMemo(() => gameDate(c?.time ?? 1440 * 200 + 22 * 60, cal), [c?.time, cal]);
  const live = sessions?.find((s) => s.data.status === 'laeuft'), next = live ?? sessions?.find((s) => s.data.status === 'geplant' && (s.data.date ?? Infinity) > Date.now() - 864e5);
  const fight = useEntities('combat', { scope: 'kampagne', filter: (e) => e.data.status === 'laeuft' || e.data.status === 'pause' })?.[0], scene = useEntity<'scene'>(c?.currentSceneId);
  const play = fight ? moduleHref('kampf', fight.id) : scene && !scene.deletedAt ? `#/m/abenteuer/${scene.id}/spielen` : '#/m/spieltisch';
  const has = (id: string) => MODULES.some((m) => m.id === id);
  const example = async () => {
    setBusy(true);
    try { const id = await (await Object.values(examples)[0]()).createExample(); useApp.getState().setCampaign(id); toast('Beispielkampagne geladen', { tone: 'gut' }); }
    catch (e) { console.error(e); toast('Die Beispielkampagne ließ sich nicht laden', { tone: 'gefahr' }); }
    setBusy(false);
  };

  return <div className="start">
    <header className="held-buehne">
      {bild !== 'gemalt' ? <Kulisse art={bild} still={quality === 'niedrig' || calm} /> : <Panorama daylight={campaign ? now.daylight : 0} moon={campaign ? now.moon : 0.44} weather={c?.weather?.kind ?? 'klar'} scenery={c?.scenery ?? 'glut'} quality={quality} />}
      <div className="held-kopf"><a className="wortmarke" href="#/"><Flame aria-hidden />Höllenfeuerclub</a><span className="fuell" />{STARTBILDER.length > 1 && <Hintergrund art={bild} setArt={setBild} />}<CampaignSwitch active={campaign} />
        <button type="button" className="kopf-suche" onClick={() => setSearch(true)}><Search aria-hidden /><span>Suchen</span><kbd>Strg K</kbd></button></div>
      {campaign && c ? <div className="held-text">
        {cover && <img className="held-bild" src={cover} alt="" />}
        <h1 className={campaign.name.length > 22 ? 'lang' : undefined}>{campaign.name}</h1>
        {(c.subtitle || campaign.summary) && <p className="held-unter">{c.subtitle || campaign.summary}</p>}
        <p className="held-lage"><b>{formatTime(c.time, cal)} Uhr</b>, {formatDate(c.time, cal)}{place && <>, <a href={entityHref(place)}>{place.name}</a></>}, {WEATHER[c.weather?.kind ?? 'klar']}{c.weather?.temperature != null && ` bei ${c.weather.temperature} Grad`}</p>
        <div className="held-taten">
          {has('spieltisch') && <LinkButton variant="haupt" size="gross" icon={Play} href={play}>{fight ? 'Zum Kampf' : live ? 'Weiterspielen' : 'Spielen'}</LinkButton>}
          {next && has('sitzungen') ? <LinkButton size="gross" icon={Quill} href={entityHref(next)}>{live ? 'Laufende Sitzung' : 'Sitzung vorbereiten'}</LinkButton> : has('abenteuer') && <LinkButton size="gross" icon={Quill} href="#/m/abenteuer">Abenteuer planen</LinkButton>}
        </div>
        {next?.data.date && !live && <p className="held-termin">Nächste Sitzung: {whenText(next.data.date)}</p>}
      </div> : <div className="held-text">
        <h1>Entfache dein Abenteuer</h1><p className="held-unter">Planen, gestalten, spielen: alles an einem Ort und alles miteinander verknüpft.</p>
        <div className="held-taten">{has('kampagnen') && <LinkButton variant="haupt" size="gross" icon={Plus} href="#/m/kampagnen/neu">Neue Kampagne</LinkButton>}
          {Object.keys(examples).length > 0 && <Button size="gross" icon={Tent} disabled={busy} onClick={example}>{busy ? 'Wird geladen' : 'Beispiel ansehen'}</Button>}</div>
      </div>}
      <Portals />
    </header>
    {campaign && <section className="brett-start" aria-labelledby="brett-t"><div className="brett-kopf"><h2 id="brett-t">Deine Kampagne</h2>{!editing && <Button variant="geist" icon={Arrange} onClick={() => setEditing(true)}>Anordnen</Button>}</div>
      <Suspense fallback={null}><WidgetBoard boardId="start" where="zentrale" defaults={START} editing={editing} onEditingChange={setEditing} /></Suspense></section>}
    <Atlas counts={counts} />
  </div>;
}
