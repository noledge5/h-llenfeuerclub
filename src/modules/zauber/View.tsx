import { type CSSProperties, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Feat from '~icons/game-icons/laurel-crown';
import Tome from '~icons/game-icons/spell-book';
import Swirl from '~icons/game-icons/magic-swirl';
import Back from '~icons/lucide/arrow-left';
import Copy from '~icons/lucide/copy-plus';
import Focus from '~icons/lucide/brain';
import Pen from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Ritual from '~icons/lucide/flame-kindling';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash-2';
import Wand from '~icons/lucide/wand-sparkles';
import { createEntity, db, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { ABILITIES, DAMAGE_TYPES } from '@/core/rules';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, IconButton, LinkButton, SearchInput, Segmented, Select } from '@/ui';
import { Blatt } from './Blatt';
import Faehigkeit from './Faehigkeit';
import { CLASSES, forEdition, german, levelText, PER, type School, schoolOf, SCHOOLS, spellIdea, summaryOf } from './logic';
import { Sigil } from './Sigil';
import Werkstatt from './Werkstatt';
import Wirken from './Wirken';
import './zauber.css';

type Spell = Entity<'spell'>;
const START = { q: '', from: 'alle' as 'alle' | 'eigene' | 'merk' | 'faehigkeiten', level: '' as string, school: '' as School | '', cls: '', damage: '', save: '', focus: false, ritual: false };
// stays while you leave the module and come back
let kept = START;
const ROW = 58, isSrd = (e: Entity<any>) => !!e.source?.startsWith('srd');

/** Only the rows in sight are in the page. */
function Rows({ list, id }: { list: Spell[]; id?: string }) {
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [h, setH] = useState(800);
  useLayoutEffect(() => { const el = box.current!, r = new ResizeObserver(() => setH(el.clientHeight)); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { const i = list.findIndex((m) => m.id === id), el = box.current; if (el && i >= 0 && (i * ROW < el.scrollTop || (i + 1) * ROW > el.scrollTop + el.clientHeight)) el.scrollTop = i * ROW - el.clientHeight / 3; }, [id, !!list.length]);
  const a = Math.max(0, Math.floor(top / ROW) - 5), b = Math.min(list.length, Math.ceil((top + h) / ROW) + 5);
  return <nav ref={box} className="zb-rollen" aria-label="Zauber" onScroll={(e) => setTop(e.currentTarget.scrollTop)}><div style={{ height: list.length * ROW + 12 }}>{list.slice(a, b).map((e, i) => <a key={e.id} className="zb-zeile" href={moduleHref('zauber', e.id)} aria-current={e.id === id || undefined} style={{ top: (a + i) * ROW, '--schein': schoolOf(e.data.school).light } as CSSProperties}>
    <Sigil school={e.data.school} size={42} /><div><b>{e.name}</b><small>{levelText(e.data.level)}{e.data.damage?.length ? `, ${german(e.data.damage[0].dice)}` : e.data.heal ? `, heilt ${german(e.data.heal)}` : ''}, {e.data.range.replace(/ \(.*/, '')}</small></div>{e.data.concentration && <Focus aria-label="Konzentration" />}{e.data.ritual && <Ritual aria-label="Ritual" />}</a>)}</div></nav>;
}

export default function View({ id, query }: ModuleViewProps) {
  const all = useEntities('spell'), features = useEntities('feature'), campaign = useCampaignId(), wish = query.get('liste');
  const [f, setF] = useState(kept), q = useDeferredValue(f.q.trim().toLowerCase()), set = (p: Partial<typeof START>) => setF((o) => (kept = { ...o, ...p }));
  useEffect(() => { if (wish === 'faehigkeiten') set({ from: 'faehigkeiten', q: '' }); }, [wish]);
  const skills = f.from === 'faehigkeiten';
  const list = useMemo(() => (all ?? []).filter((e) => { const d = e.data; return (f.from === 'alle' || (f.from === 'merk' ? e.favorite : !isSrd(e))) && (f.level === '' || d.level === Number(f.level)) && (!f.school || d.school === f.school) && (!f.cls || d.classes.includes(f.cls)) && (!f.damage || (f.damage === 'heilung' ? !!d.heal : d.damage?.some((x) => x.type === f.damage))) && (!f.save || d.save === f.save) && (!f.focus || d.concentration) && (!f.ritual || d.ritual) && (!q || `${e.name} ${d.en ?? ''} ${e.tags.join(' ')}`.toLowerCase().includes(q)); })
    .sort((a, b) => a.data.level - b.data.level || a.name.localeCompare(b.name, 'de')), [all, f, q]);
  const powers = (features ?? []).filter((e) => !q || e.name.toLowerCase().includes(q)), filtered = JSON.stringify({ ...f, from: '' }) !== JSON.stringify({ ...START, from: '' });
  const fresh = async (idea = false) => { const x = idea ? spellIdea() : { name: 'Neuer Zauber', body: '', data: { level: 1, effect: 'magisches-geschoss', sound: 'magie' } }; const e = await createEntity('spell', { ...x, data: x.data as any, summary: x.body, campaignId: campaign, source: 'eigen' }); navigate(moduleHref('zauber', e.id, { bearbeiten: '1' })); };
  const power = async () => { const e = await createEntity('feature', { name: 'Neue Fähigkeit', campaignId: campaign, source: 'eigen', data: { uses: { max: 1, per: 'lang', used: 0 } } }); navigate(moduleHref('zauber', e.id)); };
  return <div className={`zb${id ? ' offen' : ''}`}>
    <div className="zb-liste"><header>
      <div className="zb-kopfzeile"><h1><Tome aria-hidden />Grimoire</h1><div className="reihe" style={{ flexWrap: 'nowrap', gap: 2 }}>{!skills && <IconButton icon={Wand} label="Zauber erfinden lassen" onClick={() => void fresh(true)} />}<Button variant="haupt" size="klein" icon={Plus} onClick={() => void (skills ? power() : fresh())}>{skills ? 'Fähigkeit' : 'Zauber'}</Button></div></div>
      <SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder={skills ? 'Fähigkeit suchen' : 'Name, deutsch oder englisch'} />
      <Segmented label="Herkunft" value={f.from} onChange={(from) => set({ from, ...((from === 'faehigkeiten') !== skills ? { q: '' } : {}) })} options={[{ value: 'alle', label: 'Alle' }, { value: 'eigene', label: 'Eigene' }, { value: 'merk', label: 'Gemerkt' }, { value: 'faehigkeiten', label: 'Fähigkeiten' }]} />
      {!skills && <><div className="zb-grade" role="group" aria-label="Grad">{Array.from({ length: 10 }, (_, i) => <button key={i} type="button" aria-pressed={f.level === String(i)} title={levelText(i)} aria-label={levelText(i)} onClick={() => set({ level: f.level === String(i) ? '' : String(i) })}>{i || 'T'}</button>)}</div>
        <div className="zb-filter"><Select label="Schule" value={f.school} empty="Jede Schule" options={SCHOOLS.map((s) => ({ value: s.id, label: s.name }))} onChange={(school) => set({ school })} /><Select label="Klasse" value={f.cls} empty="Jede Klasse" options={CLASSES.slice(0, 8).map(([value, label]) => ({ value, label }))} onChange={(cls) => set({ cls })} />
          <Select label="Schaden" value={f.damage} empty="Jede Wirkung" options={[{ value: 'heilung', label: 'Heilung' }, ...DAMAGE_TYPES.map((t) => ({ value: t.id, label: t.name }))]} onChange={(damage) => set({ damage })} /><Select label="Rettungswurf" value={f.save} empty="Jeder Rettungswurf" options={ABILITIES.map((a) => ({ value: a.id, label: a.name }))} onChange={(save) => set({ save })} />
          <Button size="klein" icon={Focus} pressed={f.focus} onClick={() => set({ focus: !f.focus })}>Konzentration</Button><Button size="klein" icon={Ritual} pressed={f.ritual} onClick={() => set({ ritual: !f.ritual })}>Ritual</Button></div>
        <div className="zb-kopfzeile"><span role="status">{all?.length ? `${list.length} Zauber` : 'Lädt …'}</span>{filtered && <Button variant="geist" size="klein" onClick={() => set({ ...START, from: f.from })}>Filter löschen</Button>}</div></>}
    </header>
      {skills ? <nav className="zb-rollen" aria-label="Fähigkeiten">{powers.map((e) => <a key={e.id} className="zb-zeile frei" href={moduleHref('zauber', e.id)} aria-current={e.id === id || undefined}><Feat aria-hidden /><div><b>{e.name}</b><small>{e.data.uses ? `${e.data.uses.max - (e.data.uses.used ?? 0)} von ${e.data.uses.max} ${PER.find((p) => p[0] === e.data.uses!.per)?.[1]}` : 'Beliebig oft'}</small></div></a>)}{features && !powers.length && (q ? <EmptyState icon={Feat} title="Nichts gefunden" action={<Button onClick={() => set({ q: '' })}>Alle zeigen</Button>}>Keine Fähigkeit heißt so.</EmptyState> : <EmptyState icon={Feat} title="Noch keine Fähigkeit" action={<Button icon={Plus} onClick={() => void power()}>Fähigkeit anlegen</Button>}>Segen eines Gottes, Drachenodem, Trick eines Bösewichts: Leg hier eigene Kräfte mit Einsätzen an.</EmptyState>)}</nav>
        : all?.length && !list.length ? <EmptyState icon={Tome} title="Nichts gefunden" action={f.from === 'eigene' && !filtered ? <Button icon={Plus} onClick={() => void fresh()}>Eigenen Zauber schreiben</Button> : <Button onClick={() => set(START)}>Alle Zauber zeigen</Button>}>{f.from === 'eigene' && !filtered ? 'Du hast noch keinen eigenen Zauber.' : f.from === 'merk' && !filtered ? 'Merke Dir Zauber mit dem Stern, dann stehen sie hier.' : 'Kein Zauber passt zu allen Filtern.'}</EmptyState> : <Rows list={list} id={id} />}
    </div>
    {id ? <Detail key={id} id={id} edit={query.get('bearbeiten') === '1'} /> : <Wheel spells={all ?? []} school={f.school} onSchool={(school) => set({ ...START, school: f.school === school ? '' : school })} onNew={() => void fresh()} onIdea={() => void fresh(true)} />}
  </div>;
}

/** The start page: the eight schools as a wheel, each leads into its part of the book. */
function Wheel({ spells, school, onSchool, onNew, onIdea }: { spells: Spell[]; school: School | ''; onSchool: (s: School) => void; onNew: () => void; onIdea: () => void }) {
  const [hover, setHover] = useState<School | ''>(''), s = schoolOf((hover || school || 'hervorrufung') as School), named = !!(hover || school);
  return <div className="zb-detail zb-start"><div className="zb-rad" style={{ '--schein': s.light } as CSSProperties}>
    {SCHOOLS.map((x, i) => <button key={x.id} type="button" aria-pressed={school === x.id} style={{ '--i': i, '--eigen': x.light } as CSSProperties} onPointerEnter={() => setHover(x.id)} onPointerLeave={() => setHover('')} onFocus={() => setHover(x.id)} onBlur={() => setHover('')} onClick={() => onSchool(x.id)}><Sigil school={x.id} size="100%" /><span>{x.name}</span></button>)}
    <div className="zb-nabe">{named ? <><h2>{s.name}</h2><p>{s.motto}</p><p className="leise">{spells.filter((e) => e.data.school === s.id).length} Zauber</p></> : <><h2>{spells.length || '…'} Zauber</h2><p>Wähle eine Schule der Magie</p></>}</div></div>
    <div className="reihe" style={{ justifyContent: 'center' }}><Button variant="haupt" icon={Plus} onClick={onNew}>Eigener Zauber</Button><Button icon={Wand} onClick={onIdea}>Idee würfeln</Button></div></div>;
}

function Detail({ id, edit }: { id: string; edit: boolean }) {
  const e = useEntity(id), campaign = useCampaignId(), rules = useCampaign()?.data.rules, [cast, setCast] = useState(false);
  const missing = useLiveQuery(async () => { const x = await db.entities.get(id); return !x || !!x.deletedAt || !['spell', 'feature'].includes(x.kind); }, [id]);
  if (missing) return <div className="zb-detail"><EmptyState icon={Tome} title="Diese Seite fehlt im Buch" action={<LinkButton href={moduleHref('zauber')}>Zum Grimoire</LinkButton>}>Vielleicht liegt der Eintrag im Papierkorb.</EmptyState></div>;
  if (!e) return <div className="zb-detail" />;
  if (e.kind === 'feature') return <Faehigkeit f={e} />;
  const s = e as Spell, own = !isSrd(s);
  const copy = async () => { const c = await duplicateEntity<'spell'>(s.id, { name: `${s.name} (Variante)`, campaignId: campaign, source: 'eigen', favorite: false, summary: s.summary || summaryOf(s.data), links: [{ to: s.id, rel: 'Variante von' }] }); if (c) navigate(moduleHref('zauber', c.id, { bearbeiten: '1' })); };
  const drop = async () => { await deleteEntity(s.id); navigate(moduleHref('zauber')); toast(`${s.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(s.id) } }); };
  return <div className={`zb-detail${edit && own ? ' breit' : ''}`}>
    <div className="zb-leiste"><LinkButton className="zb-zurueck" icon={Back} href={moduleHref('zauber')}>Liste</LinkButton><Button variant="haupt" icon={Swirl} onClick={() => setCast(true)}>Wirken</Button>
      {own && <LinkButton icon={Pen} href={moduleHref('zauber', s.id, edit ? undefined : { bearbeiten: '1' })}>{edit ? 'Fertig' : 'Bearbeiten'}</LinkButton>}<Button icon={Copy} onClick={() => void copy()}>Variante</Button><IconButton icon={Star} label={s.favorite ? 'Nicht mehr merken' : 'Merken'} pressed={!!s.favorite} onClick={() => void updateEntity(s.id, { favorite: !s.favorite }, { version: false })} />{own && <span className="rechts"><ConfirmButton icon={Trash} onConfirm={() => void drop()}>Löschen</ConfirmButton></span>}</div>
    {edit && own ? <div className="zb-zwei"><Werkstatt spell={s} /><div className="zb-vorschau"><Blatt spell={s} rules={rules} /></div></div> : <Blatt spell={s} rules={rules} />}
    {cast && <Wirken spell={s} data={forEdition(s, rules).data} onClose={() => setCast(false)} />}
  </div>;
}
