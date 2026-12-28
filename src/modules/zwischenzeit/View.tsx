import { type CSSProperties, useMemo, useState } from 'react';
import { DAY, DEFAULT_CALENDAR, formatDate, gameDate } from '@/core/clock';
import { useCampaign, useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { SKILLS } from '@/core/rules';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, EntityImage, Field, IconButton, LinkButton, Meter, Modal, NumberInput, Page, PageHead, Panel, Segmented, Select, Tabs, TextInput, Toggle } from '@/ui';
import { LANGUAGES } from '@/modules/charaktere/daten/spezies';
import Book from '~icons/game-icons/bookshelf';
import Gavel from '~icons/game-icons/gavel';
import Icon from '~icons/game-icons/medieval-village-01';
import Hourglass from '~icons/game-icons/hourglass';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import X from '~icons/lucide/x';
import { addTraining, AUTO_TROUBLE, bestSkill, confirmResult, dropResult, passDays, patchResult, setDays, setPlan, setTraining, skillName, valueOf } from './aktionen';
import { Recht } from './Rechtseite';
import { crime, isOpen, type Warrant, warrantOf } from './recht';
import { Stadt } from './Stadt';
import { activity, debt, type Downtime, downtimeOf, fxWords, LIFE, lifeCost, open, type Plan, type Result, tierOf, TOOLS, totalFx, TRAIN_TYPES, type Training, troubleChance } from './zeit';
import './zwischenzeit.css';

type Hero = Entity<'character'>; type Tab = 'stadt' | 'recht';
const gm = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('de-DE')} GM`, dayWord = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
export default function View({ id, query }: ModuleViewProps) {
  const c = useCampaign(), chars = useEntities('character', { scope: 'kampagne' }) as Hero[] | undefined, warrants = useEntities('warrant', { scope: 'kampagne' }) as Warrant[] | undefined, tab: Tab = id || query.get('ansicht') === 'recht' ? 'recht' : 'stadt';
  if (!c || !chars || !warrants) return <Page>{null}</Page>; const party = chars.filter((h) => c.data.party?.includes(h.id)), heroes = party.length ? party : chars, d = downtimeOf(c.data), wanted = warrants.filter((w) => isOpen(warrantOf(w))).length;
  return <Page className="zz-seite"><PageHead icon={Icon} title="Zwischenzeit" lead="Was die Gruppe tut, wenn gerade nichts explodiert" />
    <Tabs<Tab> value={tab} onChange={(t) => navigate(`m/zwischenzeit${t === 'stadt' ? '' : '?ansicht=recht'}`, true)} tabs={[{ value: 'stadt', label: 'In der Stadt', icon: Hourglass, count: d.results.length || undefined }, { value: 'recht', label: 'Recht und Kopfgeld', icon: Gavel, count: wanted || undefined }]} />
    {tab === 'recht' ? <Recht c={c} warrants={warrants} heroes={heroes} focus={id} /> : heroes.length ? <InDerStadt c={c} d={d} heroes={heroes} /> : <EmptyState icon={Icon} title="Die Stadt wartet auf Helden" action={<LinkButton variant="haupt" href="#/m/charaktere">Charakter anlegen</LinkButton>}>Sobald es Charaktere gibt, können sie hier arbeiten, lernen, feiern und Unfug treiben.</EmptyState>}</Page>;
}
function InDerStadt({ c, d, heroes }: { c: Entity<'campaign'>; d: Downtime; heroes: Hero[] }) {
  const things = useEntities('item'), map = useMemo(() => new Map((things ?? []).map((e) => [e.id, e])), [things]), [pick, setPick] = useState<Id>(''), [busy, setBusy] = useState(false), [trouble, setTrouble] = useSetting(AUTO_TROUBLE, true), g = gameDate(c.data.time);
  const hero = heroes.find((h) => h.id === pick) ?? heroes.find((h) => !d.plans.some((p) => p.heroId === h.id)) ?? heroes[0], plan = d.plans.find((p) => p.heroId === hero.id), here = useMemo(() => d.plans.map((p) => ({ hero: heroes.find((h) => h.id === p.heroId)!, activity: p.activity })).filter((x) => x.hero), [d.plans, heroes]);
  const choose = (a: string) => { void setPlan(c.id, hero.id, { activity: a }); setPick(hero.id); }, ready = here.length, go = async () => { setBusy(true); await passDays(c.id, heroes); setBusy(false); setPick(''); };
  return <>
    {!!d.results.length && <section className="zz-ergebnisse"><h2>Was inzwischen geschah</h2><div>{d.results.map((r) => <Ergebnis key={r.id} r={r} hero={heroes.find((h) => h.id === r.heroId)} campaignId={c.id} />)}</div></section>}
    <div className="zz-helden" role="group" aria-label="Wer?">{heroes.map((h) => { const p = d.plans.find((x) => x.heroId === h.id); return <button key={h.id} type="button" aria-pressed={h.id === hero.id} onClick={() => setPick(h.id)}><EntityImage entity={h} size={48} /><span><b>{h.name}</b><small>{p ? activity(p.activity)?.name : 'Hat noch nichts vor'}</small></span></button>; })}</div>
    <div className="zz-bild"><div><Stadt night={g.night} weather={c.data.weather} picked={plan?.activity} onPick={choose} heroes={here} /></div></div>
    <div className="zz-spalten">{plan ? <Vorhaben c={c} d={d} hero={hero} plan={plan} map={map} /> : <Panel title={`Wohin geht ${hero.name}?`} icon={Icon}><p>Tippe auf ein Haus in der Stadt.</p></Panel>}
      <Panel title="Zeit vergehen lassen" icon={Hourglass}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><div className="reihe"><NumberInput label="Tage" min={1} max={365} value={d.days} onChange={(n) => void setDays(c.id, n)} />{[[3, 'Drei Tage'], [7, 'Eine Woche'], [30, 'Ein Monat']].map(([n, l]) => <Button key={n} size="klein" pressed={d.days === n} onClick={() => void setDays(c.id, n as number)}>{l}</Button>)}</div>
        <Toggle checked={trouble} onChange={setTrouble}>Zwischenfälle{trouble && ` (${Math.round(troubleChance(d.days) * 100)} % je Held)`}</Toggle><Button variant="haupt" size="gross" icon={Hourglass} disabled={!ready || busy} onClick={() => void go()}>{dayWord(d.days)} vergehen lassen</Button><p className="leise">{ready ? `${ready === heroes.length ? 'Alle haben' : `${ready} von ${heroes.length} haben`} etwas vor. Bis zum ${formatDate(c.data.time + d.days * DAY, DEFAULT_CALENDAR)}.` : 'Noch hat niemand etwas vor.'}</p></div></Panel>
      <Fortschritt heroes={heroes} /></div></>;
}
function Vorhaben({ c, d, hero, plan, map }: { c: Entity<'campaign'>; d: Downtime; hero: Hero; plan: Plan; map: Map<Id, any> }) {
  const a = activity(plan.activity)!, skill = plan.skill ?? bestSkill(hero, plan.activity, map), v = valueOf(hero, skill, map) - (d.days < a.min ? 5 : 0), set = (p: Partial<Plan>) => void setPlan(c.id, hero.id, p), cost = (a.cost + lifeCost(plan.life)) * d.days, purse = hero.data.coins?.gm ?? 0, [neu, setNeu] = useState(false), list = (hero.data.training ?? []) as Training[];
  const odds = [0, 0, 0, 0]; for (let i = 1; i <= 20; i++) odds[tierOf(i + v)]++;
  return <Panel title={`${hero.name}: ${a.name}`} icon={Icon} actions={<IconButton size="klein" icon={X} label="Doch nicht" onClick={() => void setPlan(c.id, hero.id, null)} />}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><p className="zz-zitat">{a.text}.</p>
    <div className="zz-zwei"><Field label="Worauf kommt es an?"><Select label="Worauf kommt es an?" value={skill} onChange={(s) => set({ skill: s })} options={a.skills.map((s) => ({ value: s, label: `${skillName(s)} ${valueOf(hero, s, map) >= 0 ? '+' : ''}${valueOf(hero, s, map)}` }))} /></Field><Field label="So lebt man dabei"><Select label="So lebt man dabei" value={plan.life ?? 'bescheiden'} onChange={(l) => set({ life: l })} options={LIFE.map((l) => ({ value: l.value, label: `${l.label}, ${gm(l.cost)} am Tag` }))} /></Field></div>
    {plan.activity === 'ausbildung' && <div className="feld"><span>Was wird gelernt?</span><div className="reihe" role="group" aria-label="Was wird gelernt?">{list.map((t) => <Button key={t.id} size="klein" pressed={plan.trainingId === t.id} onClick={() => set({ trainingId: t.id })}>{t.type === 'fertigkeit' ? skillName(t.name) || t.name : t.name}</Button>)}<Button size="klein" icon={Plus} onClick={() => setNeu(true)}>Etwas Neues</Button></div></div>}
    {plan.activity === 'forschung' && <Field label="Die Frage"><TextInput value={plan.question ?? ''} placeholder="Wem gehörte die Mine, bevor sie verflucht war?" onChange={(q) => set({ question: q || undefined })} /></Field>}
    <div className="zz-aussicht" role="img" aria-label={`Aussichten: ${odds.map((n, i) => `${['schlecht', 'ordentlich', 'gut', 'großartig'][i]} ${n * 5} Prozent`).join(', ')}`}>{odds.map((n, i) => !!n && <span key={i} style={{ flex: n }}>{n > 2 && ['Schlecht', 'Ordentlich', 'Gut', 'Großartig'][i]}</span>)}</div>
    <p>Kostet {gm(cost)} für {dayWord(d.days)}, im Beutel sind {gm(purse)}.</p>{d.days < a.min && <p className="zz-warnung">Unter {a.min} Tagen wird daraus selten etwas: −5 auf den Wurf.</p>}{plan.activity === 'ausbildung' && !plan.trainingId && <p className="zz-warnung">Wähle noch, was gelernt wird.</p>}</div>{neu && <Lehre hero={hero} onClose={() => setNeu(false)} onDone={(t) => set({ trainingId: t })} />}</Panel>;
}
function Lehre({ hero, onClose, onDone }: { hero: Hero; onClose: () => void; onDone: (id: Id) => void }) {
  const [type, setType] = useState<Training['type']>('sprache'), [name, setName] = useState(''), [need, setNeed] = useState(250), know = type === 'sprache' ? hero.data.languages : hero.data.proficiencies, ideas = type === 'sprache' ? LANGUAGES.filter((l) => !know?.includes(l)) : type === 'werkzeug' ? TOOLS.filter((t) => !know?.includes(t)) : type === 'fertigkeit' ? SKILLS.filter((s) => !hero.data.skills?.[s.id]).map((s) => s.name) : [];
  const add = async () => { const n = name.trim(), t = type === 'fertigkeit' ? SKILLS.find((s) => s.name === n)?.id : n; if (!t) return; const id = await addTraining(hero, { type, name: t, need }); onDone(id); onClose(); }, fits = !!name.trim() && (type !== 'fertigkeit' || SKILLS.some((s) => s.name === name.trim()));
  return <Modal title={`Was lernt ${hero.name}?`} width={640} onClose={onClose} footer={<Button variant="haupt" disabled={!fits} onClick={() => void add()}>Anfangen</Button>}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><Segmented label="Was für eine Lehre?" value={type} onChange={(t) => { setType(t); setName(''); }} options={TRAIN_TYPES} />{!!ideas.length && <div className="reihe">{ideas.map((i) => <Button key={i} size="klein" pressed={name === i} onClick={() => setName(i)}>{i}</Button>)}</div>}
    <div className="zz-zwei">{type !== 'fertigkeit' && <Field label="Name"><TextInput wait={0} value={name} placeholder={type === 'talent' ? 'Wachsam' : 'Etwas Eigenes'} onChange={setName} /></Field>}<Field label="Lerntage" hint="Nach den Regeln 250 Tage zu je 1 GM für Sprachen und Werkzeuge."><NumberInput label="Lerntage" min={5} step={10} value={need} onChange={(n) => setNeed(Math.round(n))} /></Field></div></div></Modal>;
}
function Fortschritt({ heroes }: { heroes: Hero[] }) {
  const all = heroes.flatMap((h) => ((h.data.training ?? []) as Training[]).map((t) => ({ h, t }))); if (!all.length) return null;
  return <Panel title="In Ausbildung" icon={Book} className="zz-breit"><ul className="zz-lehren">{all.map(({ h, t }) => <li key={t.id}><EntityImage entity={h} size={38} /><span><b>{t.type === 'fertigkeit' ? skillName(t.name) || t.name : t.name}</b><small>{h.name}, {t.done} von {t.need} Lerntagen</small></span><Meter label={`${t.name}: ${h.name}`} value={t.done} max={t.need} color="var(--bereich)" /><NumberInput plain label={`Lerntage ${t.name}`} min={0} max={t.need} value={t.done} onChange={(n) => void setTraining(h, t.id, { done: Math.round(n) })} /><ConfirmButton size="klein" icon={Trash} onConfirm={() => void setTraining(h, t.id, null)}>Abbrechen</ConfirmButton></li>)}</ul></Panel>;
}
function Ergebnis({ r, hero, campaignId }: { r: Result; hero?: Hero; campaignId: Id }) {
  const a = activity(r.activity), fx = totalFx(r), words = fxWords({ ...fx, learn: r.trainingId ? fx.learn : 0 }, (x) => crime(x).name), missing = hero ? debt(hero.data, r) : 0, facts = fx.facts ?? 0;
  return <article className={`zz-ergebnis s${r.tier}`}><header><EntityImage entity={hero} size={54} /><div><h3>{hero?.name ?? 'Jemand'}</h3><small>{a?.name}, {dayWord(r.days)}</small></div><b title={`Wurf ${r.roll}`}>{r.total}</b></header><p>{r.text}</p>
    {r.trouble && <div className="zz-zwischen"><p>{r.trouble.text}</p>{r.trouble.ways && (r.way === undefined ? <div className="reihe">{r.trouble.ways.map((w, i) => <Button key={w.label} size="klein" onClick={() => void patchResult(campaignId, r.id, { way: i })}>{w.label}</Button>)}</div> : <p><b>{r.trouble.ways[r.way].label}.</b> {r.trouble.ways[r.way].then} <button type="button" className="zz-link" onClick={() => void patchResult(campaignId, r.id, { way: undefined })}>Anders entscheiden</button></p>)}</div>}
    {!!facts && <div className="zz-hinweise">{r.question && <small>Frage: {r.question}</small>}{Array.from({ length: Math.min(3, facts) }, (_, i) => <TextInput key={i} aria-label={`Hinweis ${i + 1} für ${hero?.name}`} value={r.notes?.[i] ?? ''} placeholder={['Was kommt dabei heraus?', 'Und noch etwas', 'Und das Wichtigste'][i]} onChange={(v) => { const n = [...(r.notes ?? [])]; n[i] = v; void patchResult(campaignId, r.id, { notes: Array.from(n, (x) => x ?? '') }); }} />)}</div>}
    <div className="zz-folgen">{words.map((w) => <Chip key={w}>{w}</Chip>)}<Chip>Lebenshaltung −{gm(r.cost)}</Chip></div>{!!missing && <p className="zz-warnung">Der Beutel reicht nicht, es fehlen {gm(missing)}.</p>}
    <footer className="reihe"><Button variant="haupt" disabled={open(r)} onClick={() => void confirmResult(campaignId, r)}>So war es</Button><Button variant="geist" onClick={() => void dropResult(campaignId, r)}>Ist nie passiert</Button>{hero && <LinkButton size="klein" variant="geist" href={moduleHref('charaktere', hero.id)}>Zum Bogen</LinkButton>}</footer></article>;
}
