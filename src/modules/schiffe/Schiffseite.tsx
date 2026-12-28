import { type ComponentType, type CSSProperties, type ReactNode, useMemo, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { DAY, DEFAULT_CALENDAR, formatDate, gameDate } from '@/core/clock';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useEntity, useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityChip, EntityPicker, Field, IconButton, LinkButton, Meter, Modal, NumberInput, Page, Panel, Segmented, Select, Slider, Tabs, TextInput, Toggle } from '@/ui';
import Coins from '~icons/game-icons/two-coins';
import Crate from '~icons/game-icons/cardboard-box';
import Clash from '~icons/game-icons/cannon';
import Hull from '~icons/game-icons/ship-bow';
import Quill from '~icons/game-icons/quill-ink';
import SailI from '~icons/game-icons/sailboat';
import Shield from '~icons/game-icons/shield';
import Speed from '~icons/game-icons/wind-slap';
import Tools from '~icons/game-icons/hammer-nails';
import Troops from '~icons/game-icons/guards';
import Stairs from '~icons/game-icons/stairs';
import WheelI from '~icons/game-icons/ship-wheel';
import Back from '~icons/lucide/arrow-left';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Minus from '~icons/lucide/minus';
import Plus from '~icons/lucide/plus';
import Settings from '~icons/lucide/settings-2';
import Trash from '~icons/lucide/trash-2';
import { addCargo, AUTO_SAIL, AUTO_TRIP, buyGun, buyRefit, buyShip, change, dayOf, decide, depart, drill, dropCargo, dropTrip, endVoyage, fire, hideShip, hire, nextTrip, note, payCrew, repair, sailOn, sellCargo, sellGun, showShip } from './aktionen';
import { Seebild } from './Bild';
import { trip } from './fahrt';
import { Gefecht } from './Gefechtseite';
import { craft, CREW, daysFor, DRIVE, fxWords, GUNS, gun, kmPerDay, monthsDue, moodWord, refit, refitCost, REFITS, repairCost, type Ship, type ShipData, shipOf, SKILL, valuesOf, wages, yardPerDay } from './schiff';
import { Farben, STATE, viewOf } from './View';

const n0 = (n: number) => Math.round(n).toLocaleString('de-DE'), n1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('de-DE'), gm = (n: number) => `${n0(n)} GM`;
export const say = async (p: Promise<string | null>) => { const no = await p; if (no) toast(no); };
type Tab = 'fahrt' | 'schiff' | 'leute' | 'fracht' | 'gefecht' | 'logbuch';
const TABS: Tab[] = ['fahrt', 'schiff', 'leute', 'fracht', 'gefecht', 'logbuch'];
interface P { s: Ship; d: ShipData; day: number }

export function Schiffseite({ ship, tab: q }: { ship: Ship; tab: string }) {
  const c = useCampaign(), stage = useStage(), g = gameDate(c?.data.time ?? 0), day = dayOf(c), d = useMemo(() => shipOf(ship), [ship]), s = useMemo(() => ({ ...ship, data: d }), [ship, d]), [setup, setSetup] = useState(false), t = craft(d.type), v = valuesOf(d), land = t.realm === 'land';
  const tab = (TABS.includes(q as Tab) ? q : d.battle ? 'gefecht' : 'fahrt') as Tab, view = useMemo(() => viewOf(ship), [ship]), due = monthsDue(d, day), shown = stage.mode === 'schiff' && stage.entityId === ship.id, p: P = { s, d, day }, go = (x: Tab) => navigate(`m/schiffe/${ship.id}?ansicht=${x}`, true);
  return <Page className="sw-seite"><LinkButton variant="geist" icon={Back} href="#/m/schiffe">Alle Schiffe und Wagen</LinkButton>
    <section className="sw-buehne"><Seebild view={view} night={g.night} weather={c?.data.weather} />
      <header><div><h1>{ship.name}</h1>{d.motto && <p>„{d.motto}“</p>}<small>{t.name}, {STATE[d.state]}{d.placeId && <>, <EntityChip id={d.placeId} /></>}</small></div><div className="reihe">{shown ? <Button icon={EyeOff} onClick={() => void hideShip()}>Von der Bühne nehmen</Button> : <Button variant="haupt" icon={Eye} onClick={() => void showShip(ship.id)}>Der Gruppe zeigen</Button>}<IconButton icon={Settings} label="Einrichten" onClick={() => setSetup(true)} /></div></header></section>
    <div className="sw-werte"><Wert icon={Hull} label={`von ${v.maxHull} Rumpf`} value={n0(d.hull)} meter={(d.hull / v.maxHull) * 100} /><Wert icon={SailI} label={DRIVE[t.realm]} value={`${Math.round(d.sail)} %`} meter={d.sail} /><Wert icon={Shield} label={v.threshold ? `Rüstung, Schwelle ${v.threshold}` : 'Rüstungsklasse'} value={String(v.ac)} /><Wert icon={Speed} label="km in der Stunde" value={n1(v.kmh)} /><Wert icon={Troops} label={`${CREW[t.realm]}, mind. ${t.crew[0]}`} value={n0(d.crew)} /><Wert icon={WheelI} label={moodWord(d.mood)} value={`${d.mood} %`} meter={d.mood} /></div>
    {d.state === 'angebot' && <div className="sw-ruf"><div><b>Zu verkaufen für {gm(d.price ?? 0)}</b><p>In der Gruppenkasse sind {gm(c?.data.gold ?? 0)}.</p></div><Button variant="haupt" disabled={(c?.data.gold ?? 0) < (d.price ?? 0)} onClick={() => void say(buyShip(s))}>Die Gruppe kauft</Button></div>}
    {d.battle && tab !== 'gefecht' && <div className="sw-ruf krieg"><div><b>{d.battle.over ? 'Das Gefecht ist entschieden' : `Gefecht mit: ${d.battle.theirs.name}`}</b></div><Button variant="haupt" icon={Clash} onClick={() => go('gefecht')}>Zum Gefecht</Button></div>}
    {!!due && <div className="sw-ruf"><div><b>{due === 1 ? 'Die Heuer ist fällig' : `${due} Monate Heuer sind fällig`}</b><p>{gm(wages(d))} im Monat für {d.crew} Leute. Wer nicht zahlt, hört nachts Geflüster.</p></div><div className="reihe"><Button onClick={() => void say(payCrew(s, false))}>Vertagen</Button><Button variant="haupt" icon={Coins} onClick={() => void say(payCrew(s, true))}>Einen Monat zahlen</Button></div></div>}
    <Ereignis {...p} />
    <Tabs<Tab> value={tab} onChange={go} tabs={[{ value: 'fahrt', label: 'Fahrt', icon: WheelI }, { value: 'schiff', label: land ? 'Wagen' : 'Schiff', icon: Tools }, { value: 'leute', label: CREW[t.realm], icon: Troops }, { value: 'fracht', label: 'Fracht', icon: Crate, count: d.cargo.length || undefined }, { value: 'gefecht', label: 'Gefecht', icon: Clash }, { value: 'logbuch', label: 'Logbuch', icon: Quill }]} />
    {tab === 'fahrt' ? <Fahrt {...p} /> : tab === 'schiff' ? <Ausbau {...p} /> : tab === 'leute' ? <Leute {...p} /> : tab === 'fracht' ? <Fracht {...p} /> : tab === 'gefecht' ? <Gefecht s={s} d={d} /> : <Logbuch {...p} />}
    {setup && <Setup {...p} onClose={() => setSetup(false)} />}</Page>;
}
const Wert = ({ icon: I, label, value, meter }: { icon: ComponentType<any>; label: string; value: string; meter?: number }) => <div><I aria-hidden /><b>{value}</b><span title={label}>{label}</span>{meter !== undefined && <i className={meter < 30 ? 'schlecht' : ''} style={{ width: `${meter}%` }} />}</div>;
function Ereignis({ s, d }: P) {
  const e = trip(d.voyage?.event?.id); if (!e) return null; const realm = craft(d.type).realm;
  return <article className="sw-ereignis"><h2>{e.title}</h2><p>{e.text}</p><div className="sw-wege">{e.ways.map((w) => <button key={w.label} type="button" onClick={() => void say(decide(s, e, w))}><b>{w.label}</b><span>{fxWords(w.fx, realm).map((t) => <Chip key={t}>{t}</Chip>)}</span></button>)}</div><footer className="reihe"><Button size="klein" variant="geist" onClick={() => void nextTrip(s)}>Etwas anderes geschieht</Button><Button size="klein" variant="geist" onClick={() => void dropTrip(s)}>Nichts geschieht</Button></footer></article>;
}

// ------------------------------------------------------------------ voyage
function Fahrt({ s, d }: P) {
  const c = useCampaign(), [place, setPlace] = useState<{ id: Id; name: string } | null>(null), [to, setTo] = useState(''), [km, setKm] = useState(200), [aboard, setAboard] = useState(true), [autoSail, setAutoSail] = useSetting(AUTO_SAIL, true), [autoTrip, setAutoTrip] = useSetting(AUTO_TRIP, true);
  const day = kmPerDay(d, c?.data.weather?.kind), v = d.voyage, left = v ? v.km - v.done : km, days = daysFor(left, day), goal = place?.name ?? to.trim(), t = craft(d.type), weather = c?.data.weather;
  const why = !day ? 'So kommt ihr nicht vom Fleck: Der Antrieb ist hin.' : d.crew < 1 ? 'Ohne Leute fährt niemand.' : '';
  return <div className="sw-spalten"><Panel title={v ? `Nach ${v.to}` : 'Wohin?'} icon={WheelI}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}>
    {v ? <><div className="sw-weg" role="meter" aria-label="Zurückgelegt" aria-valuemin={0} aria-valuemax={v.km} aria-valuenow={Math.round(v.done)}><i style={{ width: `${(v.done / v.km) * 100}%` }} /><SailI aria-hidden style={{ left: `${(v.done / v.km) * 100}%` }} /></div><p><b className="sw-zahl">{n0(left)} km</b> noch, das sind {days === Infinity ? 'viele' : days} {days === 1 ? 'Tag' : 'Tage'}.</p>
      <div className="reihe"><Button variant="haupt" size="gross" disabled={!!why || !!d.voyage?.event} onClick={() => void sailOn(s, 1)}>Einen Tag fahren</Button><Button disabled={!!why || !!d.voyage?.event || days < 2} onClick={() => void sailOn(s, Math.min(days, 7))}>{days <= 7 ? 'Bis zum Ziel' : 'Eine Woche fahren'}</Button><ConfirmButton onConfirm={() => void endVoyage(s)}>Fahrt abbrechen</ConfirmButton></div>{!!v.event && <p className="leise">Erst entscheiden, dann weiterfahren.</p>}</>
    : <><div className="sw-zwei"><Field label="Ort der Kampagne"><EntityPicker kind="place" value={place?.id} exclude={d.placeId ? [d.placeId] : []} onChange={(id, e) => setPlace(id && e ? { id, name: e.name } : null)} /></Field>{!place && <Field label="Oder frei"><TextInput wait={0} value={to} placeholder="Dahin, wo der Pfeffer wächst" onChange={setTo} /></Field>}<Field label="Entfernung in km"><NumberInput label="Entfernung in km" min={1} step={10} value={km} onChange={setKm} /></Field></div>
      <Toggle checked={aboard} onChange={setAboard}>Die Gruppe ist an Bord</Toggle><Button variant="haupt" size="gross" icon={WheelI} disabled={!!why || !goal || km <= 0} onClick={() => void depart(s, { to: goal, placeId: place?.id, km, aboard })}>{t.realm === 'land' ? 'Losfahren' : t.realm === 'luft' ? 'Abheben' : 'Ablegen'}</Button>{!why && <p className="leise">Etwa {days} {days === 1 ? 'Tag' : 'Tage'}.</p>}</>}
    {why && <p className="sw-warnung">{why}</p>}</div></Panel>
    <Panel title="Bedingungen" icon={Speed}><div className="stapel" style={{ '--s': '12px' } as CSSProperties}><p><b className="sw-zahl">{n0(day)} km</b> am Tag, {t.realm === 'land' ? 'acht Stunden auf der Straße' : 'Tag und Nacht'}{weather ? ` bei ${{ klar: 'klarem Himmel', wolkig: 'Wolken', regen: 'Regen', gewitter: 'Gewitter', sturm: 'Sturm', nebel: 'Nebel', schnee: 'Schnee', asche: 'Aschefall' }[weather.kind as string] ?? 'jedem Wetter'}` : ''}.</p>{valuesOf(d).short && <p className="sw-warnung">Zu wenige Leute, ihr seid langsamer.</p>}{valuesOf(d).tons > t.cargo && <p className="sw-warnung">Überladen, ihr seid langsamer.</p>}<Toggle checked={autoSail} onChange={setAutoSail}>Fährt weiter, wenn Tage vergehen</Toggle><Toggle checked={autoTrip} onChange={setAutoTrip}>Unterwegs passiert etwas</Toggle>{v && !v.event && <Button size="klein" onClick={() => void nextTrip(s)}>Jetzt etwas geschehen lassen</Button>}</div></Panel></div>;
}

// ------------------------------------------------------------------ vessel
function Ausbau({ s, d }: P) {
  const t = craft(d.type), v = valuesOf(d), cost = repairCost(d), left = t.hull - d.hull - (d.yard ?? 0), mine = d.state === 'besitz';
  return <div className="sw-spalten"><Panel title="Werft" icon={Tools}><div className="stapel" style={{ '--s': '12px' } as CSSProperties}><Balken label="Rumpf" value={d.hull} max={t.hull} text={`${n0(d.hull)} von ${t.hull}`} /><Balken label={DRIVE[t.realm]} value={d.sail} max={100} text={`${Math.round(d.sail)} %`} />
      {!!d.yard && <p>In Arbeit: {n0(d.yard)} Punkte, noch {daysFor(d.yard, yardPerDay(d))} Tage.</p>}{cost > 0 && (left > 0 || d.sail < 100) ? <Button variant="haupt" icon={Tools} disabled={!mine} onClick={() => void say(repair(s))}>In die Werft für {gm(cost)}</Button> : !d.yard && <p className="leise">Kein Kratzer. Fast schon unheimlich.</p>}
      <details><summary>Werte von Hand ändern</summary><div className="sw-regler"><span>Rumpf</span><Slider label="Rumpf" min={0} max={t.hull} value={d.hull} onChange={(n) => void change(s.id, (x) => ({ ...x, hull: n }))} /><b>{n0(d.hull)}</b><span>{DRIVE[t.realm]}</span><Slider label={DRIVE[t.realm]} value={Math.round(d.sail)} onChange={(n) => void change(s.id, (x) => ({ ...x, sail: n }))} /><b>{Math.round(d.sail)}</b></div></details></div></Panel>
    <Panel title={`Geschütze, ${v.guns} von ${t.guns}`} icon={Clash}>{t.guns ? <><ul className="sw-zeilen">{GUNS.map((g) => { const n = d.guns.find((x) => x.id === g.id)?.count ?? 0; return <li key={g.id}><span><b>{g.name}</b><small>{g.text}. {g.hands} {g.hands === 1 ? 'Person' : 'Leute'}, {gm(g.price)}</small></span><span className="reihe"><IconButton size="klein" icon={Minus} label={`${g.name} verkaufen`} disabled={!n} onClick={() => void say(sellGun(s, g.id))} /><b>{n}</b><IconButton size="klein" icon={Plus} label={`${g.name} kaufen`} disabled={v.guns >= t.guns} onClick={() => void say(buyGun(s, g.id))} /></span></li>; })}</ul>{v.hands > d.crew && <p className="sw-warnung">Für alle Geschütze braucht ihr {v.hands} Leute.</p>}</> : <p className="leise">Hier ist kein Platz für Geschütze. Man kann aber mit dem Ruder drohen.</p>}</Panel>
    <Deckplan s={s} d={d} />
    <Panel title="Umbauten" icon={Hull} className="sw-breit"><div className="sw-arten">{REFITS.filter((r) => !r.realms || r.realms.includes(t.realm)).map((r) => { const have = d.refits.includes(r.id); return <button key={r.id} type="button" className={have ? 'da' : ''} disabled={have} onClick={() => void say(buyRefit(s, r.id))}><b>{r.name}</b><small>{r.text}</small><small>{have ? 'Eingebaut' : gm(refitCost(d, r.id))}</small></button>; })}</div></Panel></div>;
}
const Deckbild = ({ id }: { id?: Id | null }) => { const url = useAssetUrl(id); return url ? <img src={url} alt="" loading="lazy" /> : <i />; };
function Deckplan({ s, d }: { s: Ship; d: ShipData }) {
  const t = craft(d.type), land = t.realm === 'land', all = useEntities('map', { scope: 'kampagne' }), maps = (d.decks ?? []).flatMap((id) => all?.find((m) => m.id === id) ?? []), plan = d.mapId && !d.decks?.includes(d.mapId) ? all?.find((m) => m.id === d.mapId) : undefined, [danger, setDanger] = useState(d.state === 'fremd'), [busy, setBusy] = useState(false), complete = maps.length > 0 && maps.length === d.decks?.length;
  const draw = async () => { setBusy(true); try { const r = await (await import('./deckkarten')).drawDecks(s, danger); toast(r.fresh ? (r.maps.length > 1 ? `${r.maps.length} Decks gezeichnet, die Treppen sind verbunden.` : 'Gezeichnet und bereit für den Spieltisch.') : 'Neu gezeichnet. Alle Figuren stehen noch.', { tone: 'gut' }); } catch (e) { console.error(e); toast('Das Zeichnen hat nicht geklappt.', { tone: 'gefahr' }); } setBusy(false); };
  const label = busy ? 'Wird gezeichnet' : land ? 'Wagen zeichnen' : 'Decks zeichnen';
  return <Panel title={land ? 'Auf dem Spieltisch' : 'Decks'} icon={Stairs} className="sw-breit"><div className="stapel" style={{ '--s': '14px' } as CSSProperties}>
    {(!!maps.length || plan) && <div className="sw-decks">{[...maps, ...(plan ? [plan] : [])].map((m) => <a key={m.id} href={`#/m/spieltisch/${m.id}`}><Deckbild id={m.image} /><b>{m === plan ? m.name : m.data.levels?.find((l) => l.mapId === m.id)?.name ?? t.name}</b></a>)}</div>}
    {!complete && <p className="leise">Als Karten für den Spieltisch, mit euren Geschützen, Umbauten, der Fracht und jedem Loch im {land ? 'Boden' : 'Deck'}.</p>}
    <div className="reihe">{complete ? <ConfirmButton icon={Quill} variant="normal" ask="Alles neu zeichnen?" onConfirm={() => void draw()}>{busy ? 'Wird gezeichnet' : 'Neu zeichnen'}</ConfirmButton> : <Button variant="haupt" icon={Quill} disabled={busy} onClick={() => void draw()}>{label}</Button>}{!complete && <Toggle checked={danger} onChange={setDanger}>Gegner und Beute verstecken</Toggle>}</div>{complete && <p className="leise">Nach Gefechten, Käufen und neuer Fracht lohnt sich ein neuer Anstrich. Eigene Änderungen aus dem Karteneditor gehen dabei verloren, Figuren bleiben stehen.</p>}</div></Panel>;
}
const Balken = ({ label, value, max, text }: { label: string; value: number; max: number; text: string }) => <div className="sw-balken"><span>{label}</span><Meter label={label} value={value} max={max} color={value / max < 0.3 ? 'var(--blut)' : 'var(--gut)'} /><b>{text}</b></div>;

// ------------------------------------------------------------------ people
function Leute({ s, d }: P) {
  const t = craft(d.type), [n, setN] = useState(5), room = t.crew[1] - d.crew;
  return <div className="sw-spalten"><Panel title="An Bord" icon={Troops}><div className="stapel" style={{ '--s': '12px' } as CSSProperties}><p><b className="sw-zahl">{d.crew}</b> {d.crew === 1 ? 'Mensch' : 'Leute'}. Es braucht mindestens {t.crew[0]}, Platz ist für {t.crew[1]}.</p><Balken label={SKILL[d.skill]} value={d.skill + 1} max={5} text={`Können ${d.skill + 1} von 5`} /><Balken label={moodWord(d.mood)} value={d.mood} max={100} text={`${d.mood} %`} />
      <div className="reihe"><NumberInput label="Wie viele?" min={1} max={500} value={n} onChange={(v) => setN(Math.round(v))} /><Button variant="haupt" icon={Plus} disabled={n > room} onClick={() => void say(hire(s, n))}>Anheuern für {gm(n * 2)}</Button><Button disabled={n > d.crew} onClick={() => void fire(s, n)}>Entlassen</Button></div>{n > room && <p className="leise">Noch Platz für {Math.max(0, room)}.</p>}
      <Button disabled={d.skill >= 4 || !d.crew} onClick={() => void say(drill(s))}>{d.skill >= 4 ? 'Besser geht es nicht' : `Üben lassen für ${gm(d.crew * 2 * (d.skill + 1))}`}</Button></div></Panel>
    <Panel title="Führung" icon={WheelI}><div className="stapel" style={{ '--s': '12px' } as CSSProperties}><Field label="Das Kommando hat"><EntityPicker kind={['npc', 'character']} value={d.captainId} onChange={(id) => void change(s.id, (x) => ({ ...x, captainId: id }))} /></Field><p className="leise">Die Heuer kostet {gm(wages(d))} im Monat.</p><div className="sw-regler"><span>Stimmung</span><Slider label="Stimmung" value={d.mood} onChange={(m) => void change(s.id, (x) => ({ ...x, mood: m }))} /><b>{d.mood}</b></div></div></Panel></div>;
}

// ------------------------------------------------------------------ cargo, log
function Fracht({ s, d }: P) {
  const [name, setName] = useState(''), [tons, setTons] = useState(1), [value, setValue] = useState(50), [paid, setPaid] = useState(true), v = valuesOf(d), [ask, setAsk] = useState<Record<string, number>>({});
  return <Panel title={`Laderaum, ${n1(v.tons)} von ${n1(v.maxTons)} t`} icon={Crate}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><Meter label="Beladung" value={v.tons} max={v.maxTons} color={v.tons > v.maxTons ? 'var(--blut)' : 'var(--gold)'} />
    {d.cargo.length ? <ul className="sw-zeilen">{d.cargo.map((x) => <li key={x.id}><span><b>{x.name}</b><small>{n1(x.tons)} t, gekauft für {gm(x.value)}</small></span><span className="reihe"><NumberInput plain label={`Erlös für ${x.name}`} min={0} value={ask[x.id] ?? Math.round(x.value * 1.3)} onChange={(n) => setAsk({ ...ask, [x.id]: n })} /><Button size="klein" onClick={() => void say(sellCargo(s, x.id, ask[x.id] ?? Math.round(x.value * 1.3)))}>Verkaufen</Button><IconButton size="klein" icon={Trash} label={`${x.name} über Bord werfen`} onClick={() => void dropCargo(s, x.id)} /></span></li>)}</ul> : <p className="leise">Leer bis auf eine Ratte, die euch vorwurfsvoll ansieht.</p>}
    <form className="sw-neu" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void say(addCargo(s, { name: name.trim(), tons, value }, paid).then((no) => { if (!no) setName(''); return no; })); }}><Field label="Was wird verladen?"><TextInput wait={0} value={name} placeholder="Fässer mit Salzhering" onChange={setName} /></Field><Field label="Tonnen"><NumberInput label="Tonnen" min={0.1} step={1} value={tons} onChange={setTons} /></Field><Field label="Wert in GM"><NumberInput label="Wert in GM" min={0} step={10} value={value} onChange={setValue} /></Field><Toggle checked={paid} onChange={setPaid}>Aus der Gruppenkasse</Toggle><Button type="submit" variant="haupt" icon={Plus} disabled={!name.trim()}>Verladen</Button></form></div></Panel>;
}
function Logbuch({ s, d }: P) {
  const [t, setT] = useState('');
  return <div className="sw-log"><form className="reihe" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; void note(s, t.trim()); setT(''); }}><TextInput wait={0} aria-label="Neuer Eintrag" value={t} placeholder="Tag vierzehn. Der Koch singt wieder." onChange={setT} /><Button type="submit" variant="haupt" icon={Quill} disabled={!t.trim()}>Eintragen</Button></form>
    <ol>{d.log.map((l) => <li key={l.id}><time>{formatDate(l.day * DAY, DEFAULT_CALENDAR)}</time><p>{l.text}</p><IconButton size="klein" icon={Trash} label="Eintrag entfernen" onClick={() => void change(s.id, (x) => ({ ...x, log: x.log.filter((y) => y.id !== l.id) }), 'Eintrag entfernt.')} /></li>)}</ol></div>;
}
function Setup({ s, d, onClose }: P & { onClose: () => void }) {
  const live = useEntity(s.id), set = (p: Partial<ShipData>) => void change(s.id, (x) => ({ ...x, ...p })), part = (l: string, x: ReactNode) => <Field label={l}>{x}</Field>;
  return <Modal title="Einrichten" onClose={onClose} width={680} footer={<><ConfirmButton icon={Trash} onConfirm={() => { void deleteEntity(s.id); onClose(); navigate('m/schiffe'); toast(`${s.name} gelöscht.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(s.id) } }); }}>Löschen</ConfirmButton><Button variant="haupt" onClick={onClose}>Fertig</Button></>}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><div className="sw-zwei">{part('Name', <TextInput value={live?.name ?? s.name} onChange={(v) => v.trim() && void updateEntity(s.id, { name: v.trim() })} />)}{part('Wahlspruch', <TextInput value={d.motto ?? ''} onChange={(v) => set({ motto: v || undefined })} />)}{part('Liegt in', <EntityPicker kind="place" value={d.placeId} onChange={(id) => set({ placeId: id })} />)}{part('Deckplan', <EntityPicker kind="map" value={d.mapId} allowCreate={false} onChange={(id) => set({ mapId: id })} />)}</div>
    <div className="feld"><span>Flagge</span><Farben value={d.color} onChange={(c) => set({ color: c })} /></div><div className="reihe"><Segmented label="Wem gehört es?" value={d.state} onChange={(v) => set({ state: v })} options={[{ value: 'besitz', label: 'Der Gruppe' }, { value: 'angebot', label: 'Zu verkaufen' }, { value: 'fremd', label: 'Jemand anderem' }]} />{d.state === 'angebot' && <label className="reihe">Preis in GM<NumberInput label="Preis in GM" min={0} step={100} value={d.price ?? 0} onChange={(v) => set({ price: v })} /></label>}</div>{d.mapId && <LinkButton size="klein" href={`#/m/spieltisch/${d.mapId}`}>Deckplan auf den Spieltisch</LinkButton>}</div></Modal>;
}
