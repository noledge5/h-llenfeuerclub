import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { ModuleViewProps } from '@/core/registry';
import { entityHref, moduleHref, navigate } from '@/core/router';
import type { Entity, Id } from '@/core/types';
import { Button, EmptyState, EntityChip, EntityImage, kindInfo, LinkButton, Modal, Page, PageHead, Segmented, Toggle } from '@/ui';
import Raven from '~icons/game-icons/raven';
import Broken from '~icons/game-icons/broken-tablet';
import Yarn from '~icons/game-icons/yarn';
import Hourglass from '~icons/game-icons/empty-hourglass';
import Settings from '~icons/lucide/sliders-horizontal';
import Search from '~icons/lucide/search';
import Lock from '~icons/lucide/lock';
import { putAway, remedy, useMemory } from './daten';
import { ask, buildIndex, type Hit, marked } from './fragen';
import { Gewebe } from './Gewebe';
import { type Finding, type FindingKind, patienceOf, returning, RULES } from './pruefen';
import { chain, type File, lastSeen, weightOf } from './akte';
import './gedaechtnis.css';

const KINDS: { id: FindingKind; title: string; lead: string; none: string; icon: any }[] = [
  { id: 'widerspruch', title: 'Widersprüche', lead: 'Hier passt etwas nicht zusammen.', none: 'Alles passt zusammen.', icon: Broken },
  { id: 'faden', title: 'Offene Fäden', lead: 'Angefangen, versprochen, liegen geblieben.', none: 'Kein Faden ist lose.', icon: Yarn },
  { id: 'vergessen', title: 'Aus dem Blick', lead: 'Wer lange fehlt und trotzdem etwas will.', none: 'Niemand ist vergessen.', icon: Hourglass },
];
const FEW = 6;

export default function View({ query }: ModuleViewProps) {
  const m = useMemory(), [picked, setPicked] = useState<Id | null>(null), [rules, setRules] = useState(false), [showHidden, setShowHidden] = useState(false);
  if (m.loading) return null;
  if (!m.file) return <Page><PageHead title="Gedächtnis" icon={Raven} /><EmptyState icon={Raven} title="Noch keine Kampagne" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton>}>Das Gedächtnis liest mit, sobald eine Kampagne offen ist.</EmptyState></Page>;
  const f = m.file, art = query.get('art');
  return <Page className="gd">
    <PageHead title="Gedächtnis" icon={Raven} lead="Liest alles mit, was du aufschreibst, und vergisst nichts. Nur du siehst das." actions={<Button icon={Settings} onClick={() => setRules(true)}>Prüfungen</Button>} />
    <Frage file={f} query={query} />
    {f.cols.length > 0 && <Gewebe file={f} picked={picked} onPick={setPicked} />}
    <Wiedersehen file={f} />
    <div className="gd-funde">{KINDS.map((k) => <Gruppe key={k.id} info={k} list={m.open.filter((x) => x.kind === k.id)} campaign={f.campaign.id} jump={art === k.id} />)}</div>
    {m.hidden.length > 0 && <section className="gd-weg"><Button variant="geist" aria-expanded={showHidden} onClick={() => setShowHidden(!showHidden)}>{showHidden ? 'Weggelegtes verbergen' : `${m.hidden.length} weggelegt`}</Button>
      {showHidden && <ul>{m.hidden.map((x) => <li key={x.id}><span>{x.title}</span><Button size="klein" onClick={() => void putAway(x, f.campaign.id, true)}>Zurückholen</Button></li>)}</ul>}</section>}
    {rules && <Modal title="Was das Gedächtnis prüft" onClose={() => setRules(false)} width={640}>
      <div className="gd-regeln"><p className="leise">Es schlägt nur vor. Geändert wird nichts, was du nicht selbst antippst.</p>
        <div className="reihe"><span>Als vergessen gilt, wer so viele Sitzungen fehlt</span><Segmented label="Sitzungen" value={String(m.prefs.patience ?? 0)} onChange={(v) => m.setPrefs({ ...m.prefs, patience: Number(v) || null })} options={[{ value: '0', label: `Passend (${patienceOf(f)})` }, { value: '2', label: '2' }, { value: '3', label: '3' }, { value: '5', label: '5' }]} /></div>
        <div className="gd-schalter">{Object.entries(RULES).map(([id, label]) => <Toggle key={id} checked={!m.prefs.off.includes(id)} onChange={(on) => m.setPrefs({ ...m.prefs, off: on ? m.prefs.off.filter((x) => x !== id) : [...m.prefs.off, id] })}>{label}</Toggle>)}</div></div></Modal>}
  </Page>;
}

/** Questions that this very campaign can answer: whoever has been away the longest is hardest to remember. */
function examples(f: File): string[] {
  const out: string[] = [], met = (f.all.filter((e) => e.kind === 'npc' && lastSeen(f, e.id) >= 0) as Entity<'npc'>[]).sort((a, b) => lastSeen(f, a.id) - lastSeen(f, b.id) || weightOf(f, b.id) - weightOf(f, a.id));
  const p = met.find((x) => x.data.job && x.data.placeId && x.data.job.length < 24), at = p && f.by.get(p.data.placeId!), town = chain(f, at?.id).map((i) => f.by.get(i)!).find((x) => ['dorf', 'stadt'].includes(x.data.type)) ?? at; if (p && town) out.push(`Wer war ${p.data.job} in ${town.name}?`);
  const thing = f.all.find((e) => e.kind === 'item' && (e.data.category === 'quest' || ['legendaer', 'artefakt'].includes(e.data.rarity))) ?? f.all.find((e) => e.kind === 'faction'); if (thing) out.push(`Was steht über „${thing.name}“?`);
  const place = f.all.filter((e) => e.kind === 'place' && lastSeen(f, e.id) >= 0).sort((a, b) => weightOf(f, b.id) - weightOf(f, a.id))[0]; if (place) out.push(`Wo liegt „${place.name}“?`);
  return out;
}

function Frage({ file, query }: { file: File; query: URLSearchParams }) {
  const [q, setQ] = useState(query.get('frage') ?? ''), late = useDeferredValue(q), input = useRef<HTMLInputElement>(null), given = query.get('frage');
  useEffect(() => { if (given !== null) { setQ(given); input.current?.focus(); } }, [given]);
  const index = useMemo(() => buildIndex(file), [file]), hits = useMemo(() => (late.trim().length > 1 ? ask(index, late) : []), [index, late]), samples = useMemo(() => examples(file), [file]), [best, ...more] = hits;
  return <section className="gd-frage" data-offen={hits.length > 0}>
    <label><Search aria-hidden /><input ref={input} type="search" value={q} placeholder="Frag nach Namen oder Orten …" aria-label="Frage an das Gedächtnis" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { navigate(moduleHref('gedaechtnis', undefined, q.trim() ? { frage: q.trim() } : undefined), true); if (best) document.querySelector<HTMLElement>('.gd-beste')?.focus(); } }} /></label>
    {!q.trim() && samples.length > 0 && <div className="gd-beispiele"><span>Zum Beispiel</span>{samples.map((s) => <button key={s} type="button" onClick={() => setQ(s)}>{s}</button>)}</div>}
    <div aria-live="polite">{best && <div className="gd-antwort"><Beste hit={best} question={late} /><ul>{more.map((h) => <li key={h.entity.id}><a href={entityHref(h.entity)}><EntityImage entity={h.entity} size={38} /><span><b>{h.entity.name}</b><small>{h.quote ? <Mark text={h.quote} q={late} /> : h.facts.join(', ') || kindInfo(h.entity.kind).one}</small></span></a></li>)}</ul></div>}
      {late.trim().length > 2 && !best && <p className="gd-nichts">Dazu steht nirgends etwas. Vielleicht noch nie aufgeschrieben?</p>}</div>
  </section>;
}
const Mark = ({ text, q }: { text: string; q: string }) => <>{marked(text, q).map((x, i) => (x.hit ? <mark key={i}>{x.t}</mark> : x.t))}</>;
function Beste({ hit, question }: { hit: Hit; question: string }) {
  const e = hit.entity;
  return <a className="gd-beste" href={entityHref(e)}><EntityImage entity={e} size={112} /><span><small>{kindInfo(e.kind).one}{hit.facts.length ? `, ${hit.facts.join(', ')}` : ''}</small><b>{e.name}</b>{hit.quote && <q><Mark text={hit.quote} q={question} /></q>}{hit.from && <em>{hit.secret && <Lock aria-hidden />}{hit.from}</em>}</span></a>;
}

function Wiedersehen({ file }: { file: File }) {
  const list = useMemo(() => returning(file), [file]); if (!list.length) return null;
  return <section className="gd-wieder"><h2>Beim nächsten Mal dabei</h2><div>{list.map(({ npc, at, quote, memory }) => <a key={npc.id} href={entityHref(npc)}><EntityImage entity={npc} size={64} /><span><b>{npc.name}</b><small>{at >= 0 ? `Zuletzt in Sitzung ${file.played[at].data.number}` : 'Erster Auftritt'}</small><p>{quote ?? memory ?? npc.data.appearance ?? npc.summary}</p></span></a>)}</div></section>;
}

function Gruppe({ info, list, campaign, jump }: { info: (typeof KINDS)[number]; list: Finding[]; campaign: Id; jump: boolean }) {
  const [all, setAll] = useState(false), ref = useRef<HTMLElement>(null); useEffect(() => { if (jump) ref.current?.scrollIntoView({ block: 'start' }); }, [jump]);
  return <section ref={ref} className="gd-gruppe" data-art={info.id}><header><info.icon aria-hidden /><h2>{info.title}</h2><b>{list.length}</b><p>{list.length ? info.lead : info.none}</p></header>
    <div>{(all ? list : list.slice(0, FEW)).map((x) => <Fund key={x.id} x={x} campaign={campaign} />)}</div>
    {list.length > FEW && <Button variant="geist" onClick={() => setAll(!all)}>{all ? 'Weniger zeigen' : `Alle ${list.length} zeigen`}</Button>}</section>;
}
function Fund({ x, campaign }: { x: Finding; campaign: Id }) {
  return <article className="gd-fund" data-gewicht={x.weight}><small>{RULES[x.rule]}</small><h3>{x.title}</h3><p>{x.text}</p>
    {x.quote && <blockquote>{x.quote.text}<cite>{x.quote.from}</cite></blockquote>}
    <footer>{x.ids.slice(0, 3).map((id) => <EntityChip key={id} id={id} />)}{x.rule === 'warten' && <LinkButton size="klein" href="#/m/automatik">Ansehen</LinkButton>}<span className="gd-knoepfe">{x.remedy && <Button size="klein" onClick={() => void remedy(x.remedy!)}>{x.remedy.label}</Button>}<Button size="klein" variant="geist" aria-label={`Weglegen: ${x.title}`} onClick={() => void putAway(x, campaign)}>Weglegen</Button></span></footer></article>;
}
