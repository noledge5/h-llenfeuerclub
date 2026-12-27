import { useMemo, useState } from 'react';
import Abacus from '~icons/game-icons/abacus';
import Candle from '~icons/game-icons/candle-light';
import Swords from '~icons/game-icons/crossed-swords';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Hero from '~icons/game-icons/visored-helm';
import Laurel from '~icons/game-icons/laurel-crown';
import Magic from '~icons/game-icons/magic-swirl';
import Road from '~icons/game-icons/trail';
import Choice from '~icons/game-icons/split-arrows';
import Show from '~icons/lucide/monitor-up';
import { useCampaign, useCampaignId } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import { Button, EmptyState, LinkButton, Page, PageHead, Panel, Segmented, Select, Stat, Tabs } from '@/ui';
import { type Bar, Columns, D20Chart, MiniFaces, Ranking } from './charts';
import { useChronicle } from './data';
import { ALWAYS, awards, type Evening, type Hero as HeroRef, hours, inSpan, numbers, type Numbers, type Person, publicLog, type Span, stageText } from './stats';
import './statistik.css';

type Period = 'alles' | '30' | '90' | 'eigen';
type Metric = 'minutes' | 'rolls' | 'dealt' | 'taken' | 'defeated';
const METRICS: { value: Metric; label: string }[] = [{ value: 'minutes', label: 'Spielzeit' }, { value: 'rolls', label: 'Würfe' }, { value: 'dealt', label: 'Ausgeteilt' }, { value: 'taken', label: 'Eingesteckt' }, { value: 'defeated', label: 'Besiegt' }];
const de = (n: number, digits = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });
const date = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const plural = (n: number, one: string, many: string) => `${de(n)} ${n === 1 ? one : many}`;

export default function StatistikView({ query }: ModuleViewProps) {
  const cid = useCampaignId(), campaign = useCampaign(), c = useChronicle();
  const [period, setPeriod] = useState<Period>('alles'), [evening, setEvening] = useState(''), [person, setPerson] = useState<Person>('alle'), [own, setOwn] = useState({ from: '', to: '' });
  const [now] = useState(Date.now);
  if (!cid) return <Page><EmptyState icon={Abacus} title="Erst eine Kampagne wählen" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton>}>Jede Kampagne hat ihre eigene Chronik.</EmptyState></Page>;
  if (!c) return null;
  const one = c.evenings.find((e) => e.id === evening);
  const span: Span = one ? { from: one.start, to: one.end } : period === 'eigen' ? { from: own.from ? new Date(`${own.from}T00:00`).getTime() : -Infinity, to: own.to ? new Date(`${own.to}T23:59:59`).getTime() : Infinity } : period === 'alles' ? ALWAYS : { from: now - Number(period) * 864e5, to: Infinity };
  const view = query.get('ansicht') === 'titel' ? 'titel' : 'zahlen';
  if (!c.evenings.length && !c.log.length) return <Page><PageHead icon={Abacus} title="Statistik" lead={campaign?.name} /><EmptyState icon={Dice} title="Noch ist nichts gespielt" action={<div className="reihe" style={{ justifyContent: 'center' }}><LinkButton href="#/m/sitzungen" variant="haupt">Sitzung starten</LinkButton><LinkButton href="#/m/wuerfel">Würfel öffnen</LinkButton></div>}>Diese Seite zählt von allein mit: Spielzeit, Würfe, Kämpfe, Zauber, Quests und Gold. Sie füllt sich mit dem ersten Abend.</EmptyState></Page>;
  return <Page>
    <PageHead icon={Abacus} title="Statistik" lead={campaign?.name} />
    <Tabs value={view} onChange={(v) => navigate(v === 'zahlen' ? 'm/statistik' : 'm/statistik?ansicht=titel')} tabs={[{ value: 'zahlen', label: 'Chronik in Zahlen', icon: Abacus }, { value: 'titel', label: 'Rekorde und Titel', icon: Laurel }]} />
    <div className="reihe stat-filter"><Segmented label="Zeitraum" value={one ? ('' as Period) : period} onChange={(p) => { setPeriod(p); setEvening(''); }} options={[{ value: 'alles', label: 'Alles' }, { value: '30', label: '30 Tage' }, { value: '90', label: '90 Tage' }, { value: 'eigen', label: 'Von bis' }]} />
      {period === 'eigen' && !one && <><input type="date" className="eingabe" aria-label="Von" value={own.from} onChange={(e) => setOwn({ ...own, from: e.target.value })} /><input type="date" className="eingabe" aria-label="Bis" value={own.to} onChange={(e) => setOwn({ ...own, to: e.target.value })} /></>}
      {!!c.evenings.length && <Select label="Sitzung" value={evening} onChange={setEvening} empty="Jede Sitzung" options={[...c.evenings].reverse().map((e) => ({ value: e.id, label: `${e.number}. ${e.name}` }))} />}
      {view === 'zahlen' && !!c.heroes.length && <Select label="Person" value={person === 'alle' ? '' : person} onChange={(p) => setPerson(p || 'alle')} empty="Alle am Tisch" options={[...c.heroes.map((h) => ({ value: h.id, label: h.name })), { value: 'leitung', label: 'Spielleitung und Gegner' }]} />}</div>
    {view === 'titel' ? <Titles key={`${evening}${period}`} log={c.log} heroes={c.heroes} span={span} evenings={inSpan(c.evenings, span)} one={one} /> : <Figures log={c.log} heroes={c.heroes} person={person} span={span} evenings={one ? [one] : inSpan(c.evenings, span)} km={span === ALWAYS ? c.km : 0} />}
  </Page>;
}

type Common = { log: any[]; heroes: HeroRef[]; span: Span; evenings: Evening[] };
function Figures({ log, heroes, person, span, evenings: list, km }: Common & { person: Person; km: number }) {
  const [metric, setMetric] = useState<Metric>('minutes');
  const n = useMemo(() => numbers(log, heroes, person, span), [log, heroes, person, span.from, span.to]);
  const per = useMemo(() => (person === 'alle' ? [...heroes, { id: 'leitung', name: 'Spielleitung und Gegner' }].map((h) => ({ h, n: numbers(log, heroes, h.id, span) })).filter((x) => x.n.rolls || x.n.dealt || x.n.taken || x.n.casts) : []), [log, heroes, person, span.from, span.to]);
  const byEvening = useMemo(() => list.map((e) => ({ e, n: numbers(log, heroes, person, { from: e.start, to: e.end }) })), [log, heroes, person, list.map((e) => e.id + e.minutes).join()]);
  const all = person === 'alle', minutes = list.reduce((s, e) => s + e.minutes, 0), who = heroes.find((h) => h.id === person)?.name ?? 'Spielleitung und Gegner';
  const value = (x: { e: Evening; n: Numbers }) => (metric === 'minutes' ? x.e.minutes : x.n[metric]);
  const bars: Bar[] = byEvening.map((x) => ({ id: x.e.id, label: `${x.e.number}.`, sub: `Sitzung ${x.e.number}, ${x.e.name}, ${date(x.e.start)}`, value: value(x) }));
  const metrics = METRICS.filter((m) => (all || !['minutes', 'defeated'].includes(m.value)) && (m.value === 'minutes' || byEvening.some((x) => x.n[m.value as 'rolls'] > 0)));
  const shown = metrics.some((m) => m.value === metric) ? metric : metrics[0]?.value;
  if (shown && shown !== metric) setMetric(shown);
  const label = METRICS.find((m) => m.value === metric)!.label;
  const fight = n.dealt + n.taken + n.healed + n.fights > 0, quiet = !n.rolls && !fight && !n.casts && !minutes && !n.places.length && !n.quests.length && !n.gained && !n.spent;
  if (quiet) return <EmptyState icon={Abacus} title={all ? 'In diesem Zeitraum ist nichts passiert' : `Von ${who} ist hier nichts verzeichnet`}>Wähle einen anderen Zeitraum oder eine andere Person.</EmptyState>;
  return <>
    <section className="stat-kopf">{all && minutes > 0 ? <div className="stat-held"><b>{hours(minutes)}</b><span>am Spieltisch, an {plural(list.length, 'Abend', 'Abenden')}</span></div> : <div className="stat-held"><b>{de(n.rolls)}</b><span>{n.rolls === 1 ? 'Wurf' : 'Würfe'}{all ? '' : ` von ${who}`}</span></div>}
      <div className="stat-werte">{all && minutes > 0 && n.rolls > 0 && <Stat value={de(n.rolls)} label={n.secretRolls ? `Würfe, davon ${de(n.secretRolls)} geheim` : 'Würfe'} />}{n.fights > 0 && <Stat value={de(n.fights)} label={n.won ? `Kämpfe, ${de(n.won)} gewonnen` : 'Kämpfe'} />}{n.defeated > 0 && <Stat value={de(n.defeated)} label="Gegner besiegt" />}{n.scenes > 0 && <Stat value={de(n.scenes)} label="Szenen gespielt" />}{n.quests.length > 0 && <Stat value={de(n.quests.length)} label="Quests geschafft" />}{n.places.length > 0 && <Stat value={de(n.places.length)} label="Orte besucht" />}{all && km > 0 && <Stat value={`${de(km, 1)} km`} label="gereist" />}{n.casts > 0 && <Stat value={de(n.casts)} label="Zauber gewirkt" />}{n.levelups > 0 && <Stat value={de(n.levelups)} label="Aufstiege" />}</div></section>
    {n.d20 > 0 ? <Panel title={`Der W20${all ? '' : `: ${who}`}`} icon={Dice}><div className="stat-w20"><D20Chart faces={n.faces} total={n.d20} /><div className="stat-neben"><Stat value={de(n.average, 1)} label="im Schnitt, erwartet 10,5" /><Stat value={plural(n.twenties, 'Mal', 'Mal')} label="die natürliche 20" /><Stat value={plural(n.ones, 'Mal', 'Mal')} label="die natürliche 1" />{n.highest && <Stat value={de(n.highest.total)} label={`höchstes Ergebnis${n.highest.by ? `, ${n.highest.by}` : ''}`} />}</div></div>
      <details className="stat-tabelle"><summary>Als Tabelle</summary><div className="rollt"><table className="liste"><tbody><tr><th>Zahl</th>{n.faces.slice(1).map((_, i) => <td key={i}>{i + 1}</td>)}</tr><tr><th>Anzahl</th>{n.faces.slice(1).map((x, i) => <td key={i}>{x}</td>)}</tr></tbody></table></div></details></Panel>
      : <p className="stat-hinweis">Noch kein W20 in dieser Auswahl. Jeder Wurf mit den Würfeln der App, im Kampf oder auf dem Bogen zählt hier mit.</p>}
    {per.length > 0 && <Panel title="Wer hat was getan?" icon={Hero}><div className="rollt"><table className="liste stat-helden"><thead><tr><th>Name</th><th>Würfe</th><th>W20 von 1 bis 20</th><th>Schnitt</th><th>20er</th><th>1er</th><th>Ausgeteilt</th><th>Eingesteckt</th><th>Geheilt</th><th>Zauber</th></tr></thead><tbody>{per.map(({ h, n: x }) => <tr key={h.id}><td><b>{h.name}</b></td><td>{de(x.rolls)}</td><td>{x.d20 > 0 && <MiniFaces faces={x.faces} label={`${h.name}: Verteilung von ${x.d20} Würfen`} />}</td><td>{x.d20 ? de(x.average, 1) : ''}</td><td>{x.twenties || ''}</td><td>{x.ones || ''}</td>{h.id === 'leitung' ? <td colSpan={3} /> : <><td>{x.dealt ? de(x.dealt) : ''}</td><td>{x.taken ? de(x.taken) : ''}</td><td>{x.healed ? de(x.healed) : ''}</td></>}<td>{x.casts || ''}</td></tr>)}</tbody></table></div></Panel>}
    <div className="stat-spalten">
      {bars.length > 1 && shown && <Panel title="Abend für Abend" icon={Candle} className="stat-breit"><div className="stapel">{metrics.length > 1 && <Segmented label="Was zählt" value={metric} onChange={setMetric} options={metrics} />}<Columns bars={bars} title={label} format={metric === 'minutes' ? hours : (x) => de(x)} />
        <details className="stat-tabelle"><summary>Als Tabelle</summary><div className="rollt"><table className="liste"><thead><tr><th>Sitzung</th><th>Datum</th>{metrics.map((m) => <th key={m.value}>{m.label}</th>)}</tr></thead><tbody>{byEvening.map((x) => <tr key={x.e.id}><td>{x.e.number}. {x.e.name}</td><td>{date(x.e.start)}</td>{metrics.map((m) => <td key={m.value}>{m.value === 'minutes' ? hours(x.e.minutes) : de(x.n[m.value])}</td>)}</tr>)}</tbody></table></div></details></div></Panel>}
      {fight && <Panel title="Im Kampf" icon={Swords}><div className="stapel"><Duel dealt={n.dealt} taken={n.taken} healed={n.healed} /><p>{[n.rounds > 0 && plural(n.rounds, 'Runde', 'Runden'), n.downs > 0 && `${plural(n.downs, 'Mal', 'Mal')} zu Boden gegangen`, n.biggestHit && `Härtester Treffer: ${n.biggestHit.amount} Schaden${all ? ` von ${n.biggestHit.by}` : ''}`].filter(Boolean).join(' · ')}</p>{n.foes.length > 0 && <><h4>Besiegte Gegner</h4><Ranking rows={n.foes} unit="besiegt" /></>}</div></Panel>}
      {n.spells.length > 0 && <Panel title="Lieblingszauber" icon={Magic}><Ranking rows={n.spells} unit="gewirkt" /></Panel>}
      {(n.places.length > 0 || n.gained > 0 || n.spent > 0 || n.quests.length > 0) && <Panel title="Unterwegs" icon={Road}><div className="stapel">{(n.gained > 0 || n.spent > 0) && <p>{n.gained > 0 && <><b>{de(n.gained)} GM</b> eingenommen</>}{n.gained > 0 && n.spent > 0 && ', '}{n.spent > 0 && <><b>{de(n.spent)} GM</b> ausgegeben</>}.</p>}{n.places.length > 0 && <><h4>Besuchte Orte</h4><Ranking rows={n.places} unit="Besuche" /></>}{n.quests.length > 0 && <><h4>Geschaffte Quests</h4><ul className="stat-liste">{n.quests.slice(-12).map((q, i) => <li key={i}>{q}</li>)}</ul></>}</div></Panel>}
      {n.decisions.length > 0 && <Panel title="Wichtige Entscheidungen" icon={Choice} className="stat-breit"><ol className="stat-entscheidungen">{[...n.decisions].reverse().slice(0, 20).map((d, i) => <li key={i}><time>{date(d.at)}</time><span>{d.text}</span></li>)}</ol></Panel>}
    </div></>;
}
/** Three magnitudes on one scale. Every bar is named and carries its number, colour only supports. */
function Duel({ dealt, taken, healed }: { dealt: number; taken: number; healed: number }) {
  const max = Math.max(1, dealt, taken, healed);
  return <ul className="stat-rang duell">{([['Ausgeteilt', dealt, 'aus'], ['Eingesteckt', taken, 'ein'], ['Geheilt', healed, 'heil']] as const).map(([t, v, k]) => <li key={k} className={k}><span>{t}</span><i aria-hidden><b style={{ width: `${(v / max) * 100}%` }} /></i><strong>{de(v)}</strong></li>)}</ul>;
}

function Titles({ log, heroes, span, evenings: list, one }: Common & { one?: Evening }) {
  const all = useMemo(() => awards(log, heroes, span), [log, heroes, span.from, span.to]), [off, setOff] = useState<string[]>([]);
  const chosen = all.filter((a) => !off.includes(a.id));
  const show = async () => { await setStage({ mode: 'titel', title: one ? `Die Titel des Abends: ${one.name}` : 'Unsere Rekorde', text: stageText(chosen, list.reduce((s, e) => s + e.minutes, 0), numbers(publicLog(log), heroes, 'alle', span)), entityId: null, assetId: null }); toast('Die Titel stehen auf dem Spielerbildschirm.', { tone: 'gut' }); };
  if (!all.length) return <EmptyState icon={Laurel} title="Noch keine Titel zu vergeben" action={<LinkButton href="#/m/wuerfel" variant="haupt">Würfel öffnen</LinkButton>}>{heroes.length ? 'Titel entstehen aus offenen Würfen und Treffern der Charaktere. Wähle einen anderen Zeitraum oder spielt erst eine Runde.' : 'Leg zuerst Charaktere an. Titel entstehen aus ihren offenen Würfen und Treffern.'}</EmptyState>;
  return <><div className="reihe"><p style={{ flex: '1 1 300px' }}>Tippe einen Titel an, um ihn wegzulassen. Geheime Würfe und Notizen zählen hier nie mit.</p><Button variant="haupt" icon={Show} disabled={!chosen.length} onClick={() => void show()}>Am Spielerbildschirm zeigen</Button></div>
    <div className="stat-titelwand">{all.map((a) => <button type="button" key={a.id} aria-pressed={!off.includes(a.id)} className="stat-titel" onClick={() => setOff(off.includes(a.id) ? off.filter((x) => x !== a.id) : [...off, a.id])}><Laurel aria-hidden /><span>{a.title}</span><b>{a.hero}</b><small>{a.why}</small></button>)}</div></>;
}
