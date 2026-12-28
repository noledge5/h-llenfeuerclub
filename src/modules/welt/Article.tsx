import { setFavorite } from '@/core/library';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { campaignCalendar, formatDate } from '@/core/clock';
import { linkEntities, unlinkEntities, updateEntity } from '@/core/db';
import { useBacklinks, useCampaign } from '@/core/hooks';
import { moduleById } from '@/core/registry';
import { moduleHref, openEntity } from '@/core/router';
import { peekEntity } from '@/core/store';
import type { Entity, Id, Kind } from '@/core/types';
import { useAssetUrl } from '@/core/assets';
import { Button, Chip, ConfirmButton, EntityChip, EntityImage, EntityPicker, Field, IconButton, ImagePicker, LinkButton, Markdown, MarkdownEditor, NumberInput, Segmented, Select, TagsInput, TextArea, TextInput, kindInfo } from '@/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import Back from '~icons/lucide/arrow-left';
import Check from '~icons/lucide/check';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash';
import Close from '~icons/lucide/x';
import Net from '~icons/game-icons/spider-web';
import MapIcon from '~icons/game-icons/treasure-map';
import Marker from '~icons/game-icons/position-marker';
import FamilyIcon from '~icons/game-icons/family-tree';
import { OrtsHerrschaft } from './wandel/Lage';
import { createPlace, moveParty, removeEntry, setPlaceState, viewHref } from './actions';
import { iconOf } from './icons';
import { ancestors, canMove, descendants, type FieldDef, LORE_TYPES, loreType, PLACE_TYPES, placeType, STATES, stateInfo, type StateLog, thousands, wordList } from './model';

const patch = (id: Id, data: Record<string, any>) => updateEntity(id, { data });

function FieldEdit({ e, def }: { e: Entity<any>; def: FieldDef }) {
  const v = e.data[def.key];
  if (def.type === 'ref') return <div className="feld"><span>{def.label}</span><EntityPicker kind={def.kind!} value={v} exclude={[e.id]} onChange={(id) => patch(e.id, { [def.key]: id })} placeholder={`${def.label} wählen`} /></div>;
  if (def.type === 'zahl') return <Field label={def.label}><NumberInput plain className="welt-breit" label={def.label} min={0} value={v} onChange={(n) => patch(e.id, { [def.key]: n })} /></Field>;
  if (def.type === 'lang') return <Field label={def.label} hint={def.hint}><TextArea rows={4} value={v} onChange={(x) => patch(e.id, { [def.key]: x })} /></Field>;
  return <Field label={def.label}><TextInput value={v} placeholder={def.hint ? `z. B. ${def.hint}` : undefined} onChange={(x) => patch(e.id, { [def.key]: x })} /></Field>;
}
function FieldValue({ e, def }: { e: Entity<any>; def: FieldDef }) {
  const v = e.data[def.key];
  if (v == null || v === '') return null;
  const lines = def.type === 'lang' ? wordList(v) : [];
  return <><dt>{def.label}</dt><dd>{def.type === 'ref' ? <EntityChip id={v} fallback="gelöscht" /> : def.type === 'zahl' ? thousands(Number(v)) : def.type === 'lang'
    ? lines.some((l) => l[1]) ? <table className="welt-woerter"><tbody>{lines.map((l, i) => <tr key={i}><th>{l[0]}</th><td>{l[1]}</td></tr>)}</tbody></table> : def.key === 'commandments' ? <ol>{lines.map((l, i) => <li key={i}>{l[0]}</li>)}</ol> : <span className="welt-zeilen">{v}</span>
    : String(v)}</dd></>;
}

/** Hidden, for everybody, or for single characters. Used by every article. */
export function Visibility({ e, characters }: { e: Entity<any>; characters: Entity<any>[] }) {
  const real = e.visibility === 'players' ? 'alle' : e.knownBy?.length ? 'einzelne' : 'verborgen';
  const [picked, setPicked] = useState<string | null>(null), mode = picked ?? real;
  useEffect(() => setPicked(null), [e.id]);
  const set = (m: string) => { setPicked(m === 'einzelne' ? m : null); if (m === 'alle') void updateEntity(e.id, { visibility: 'players' }); else if (m === 'verborgen') void updateEntity(e.id, { visibility: 'dm', knownBy: [] }); else void updateEntity(e.id, { visibility: 'dm' }); };
  return <div className="stapel" style={{ '--s': '8px' } as any}>
    <Segmented label="Wer kennt das?" value={mode} onChange={set} options={[{ value: 'verborgen', label: 'Niemand' }, { value: 'einzelne', label: 'Einzelne' }, { value: 'alle', label: 'Alle' }]} />
    {mode === 'einzelne' && (characters.length ? <div className="reihe">{characters.map((c) => { const on = !!e.knownBy?.includes(c.id); return <Button key={c.id} size="klein" pressed={on} icon={on ? Check : undefined} onClick={() => updateEntity(e.id, (x: Entity<any>) => { x.knownBy = on ? (x.knownBy ?? []).filter((i) => i !== c.id) : [...(x.knownBy ?? []), c.id]; })}>{c.name}</Button>; })}</div>
      : <p className="leise">Lege zuerst Charaktere an, dann kannst Du hier einzelne auswählen.</p>)}
  </div>;
}

function StateBox({ e, now, date }: { e: Entity<any>; now: number; date: (t: number) => string }) {
  const [open, setOpen] = useState(false), [state, setState] = useState(''), [text, setText] = useState('');
  const st = stateInfo(e.data.state), log: StateLog[] = [...(e.data.stateLog ?? [])].sort((a: StateLog, b: StateLog) => a.at - b.at).reverse();
  return <section className="welt-kasten"><h4>Zustand</h4>
    <div className="reihe">{st ? <Chip color={st.color}>{st.name}</Chip> : <span className="leise">Nicht festgelegt</span>}<Button size="klein" className="rechts" onClick={() => { setOpen(!open); setState(e.data.state ?? 'friedlich'); }}>{open ? 'Abbrechen' : 'Ändern'}</Button></div>
    {open && <div className="stapel" style={{ '--s': '8px' } as any}><div className="welt-zustaende">{STATES.map((s) => <button type="button" key={s.id} aria-pressed={state === s.id} style={{ '--m': s.color } as any} onClick={() => setState(s.id)}>{s.name}</button>)}</div>
      <input className="eingabe" aria-label="Was ist passiert?" placeholder="Was ist passiert?" value={text} onChange={(x) => setText(x.target.value)} />
      <Button variant="haupt" onClick={async () => { await setPlaceState(e.id, state || 'friedlich', now, text); setOpen(false); setText(''); }}>Eintragen</Button></div>}
    {!!log.length && <ol className="welt-verlauf">{log.map((l) => <li key={l.id} style={{ '--m': stateInfo(l.state)?.color } as any}><b>{stateInfo(l.state)?.name}</b> <small>{date(l.at)}</small>{l.text && <span>{l.text}</span>}</li>)}</ol>}
  </section>;
}

function Section({ title, icon: I, count, children, action }: { title: string; icon: any; count?: number; children?: ReactNode; action?: ReactNode }) {
  return <section className="welt-abschnitt"><header><I aria-hidden /><h3>{title}</h3>{count !== undefined && <span className="leise">{count}</span>}{action && <span className="rechts">{action}</span>}</header>{children}</section>;
}
const Row = ({ e, sub }: { e: Entity<any>; sub?: ReactNode }) => { const I = iconOf(e); return <button type="button" className="welt-zeile" onClick={() => peekEntity(e.id)}>{e.image ? <EntityImage entity={e} size={42} /> : <span className="welt-siegel"><I aria-hidden /></span>}<span><b>{e.name}</b><small>{sub ?? e.summary ?? kindInfo(e.kind).one}</small></span></button>; };

export function Article({ e, all, fresh }: { e: Entity<any>; all: Entity<any>[]; fresh: boolean }) {
  const campaign = useCampaign(), back = useBacklinks(e.id), url = useAssetUrl(e.image);
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const [edit, setEdit] = useState(fresh), [rel, setRel] = useState('');
  useEffect(() => { setEdit(fresh); scrollTo({ top: 0 }); }, [e.id, fresh]);
  const isPlace = e.kind === 'place', isLore = e.kind === 'lore', I = iconOf(e);
  const pt = placeType(e.data.type), lt = loreType(e.data.type), fields = isPlace ? pt.fields : isLore ? lt.fields : [];
  const places = useMemo(() => all.filter((x) => x.kind === 'place'), [all]), chars = all.filter((x) => x.kind === 'character');
  const here = useMemo(() => (isPlace ? new Set([e.id, ...descendants(places, e.id)]) : new Set<Id>()), [places, e.id, isPlace]);
  const inside = (kind: Kind, key: string) => all.filter((x) => x.kind === kind && here.has(x.data[key]));
  const where = (x: Entity<any>, key: string) => (x.data[key] === e.id ? undefined : `${places.find((p) => p.id === x.data[key])?.name}`);
  const kids = places.filter((p) => p.data.parentId === e.id), crumbs = ancestors(places, e.id);
  const npcs = inside('npc', 'placeId'), factions = inside('faction', 'seatId'), quests = inside('quest', 'placeId'), scenes = inside('scene', 'placeId'), events = inside('event', 'placeId');
  const shown = new Set([...kids, ...npcs, ...factions, ...quests, ...scenes, ...events].map((x) => x.id)), other = (back ?? []).filter((b) => !shown.has(b.id) && b.kind !== 'campaign' && b.kind !== 'layout');
  const now = campaign?.data.time ?? 0, date = (t: number) => formatDate(t, cal), partyHere = campaign?.data.locationId === e.id;
  const hasFacts = fields.some((d) => e.data[d.key] != null && e.data[d.key] !== ''), table = !!moduleById('spieltisch');
  const listHref = isPlace ? viewHref('orte') : isLore ? viewHref('wissen', { typ: e.data.type }) : viewHref('wissen', { typ: 'notiz' });
  const allowed = useMemo(() => (x: Entity<any>) => canMove(places, e.id, x.id), [places, e.id]);

  return <article className="welt-artikel">
    <header className={`welt-bild${url ? '' : ' ohne'}`}>
      {url ? <img src={url} alt="" /> : <I aria-hidden className="welt-gross" />}
      <div className="welt-bildtext">
        <nav className="welt-krumen" aria-label="Lage"><a href={listHref}><Back aria-hidden />{isPlace ? 'Orte' : isLore ? lt.many : 'Notizen'}</a>{crumbs.map((c) => <a key={c.id} href={moduleHref('welt', c.id)}>{c.name}</a>)}</nav>
        <h1>{e.name}</h1>
        <div className="reihe"><Chip icon={I}>{isPlace ? pt.one : isLore ? lt.one : 'Notiz'}</Chip>{isPlace && stateInfo(e.data.state) && <Chip color={stateInfo(e.data.state)!.color}>{stateInfo(e.data.state)!.name}</Chip>}{partyHere && <Chip color="#ff8a3c" icon={Marker}>Die Gruppe ist hier</Chip>}{e.tags.map((t) => <Chip key={t}>{t}</Chip>)}</div>
      </div>
      <div className="welt-knoepfe">
        <Button variant={edit ? 'haupt' : 'normal'} icon={edit ? Check : Pencil} onClick={() => setEdit(!edit)}>{edit ? 'Fertig' : 'Bearbeiten'}</Button>
        {isPlace && campaign && !partyHere && <Button icon={Marker} onClick={() => moveParty(campaign, e)}>Gruppe hierher</Button>}
        {e.data.mapId && table && <LinkButton icon={MapIcon} href={moduleHref('spieltisch', e.data.mapId)}>Karte</LinkButton>}
        {isLore && e.data.type === 'haus' && <LinkButton icon={FamilyIcon} href={viewHref('stamm', { fokus: e.id })}>Stammbaum</LinkButton>}
        <LinkButton icon={Net} href={viewHref('netz', { fokus: e.id })}>Netz</LinkButton>
        <IconButton icon={Star} label={e.favorite ? 'Kein Lesezeichen mehr' : 'Lesezeichen setzen'} pressed={!!e.favorite} onClick={() => void setFavorite(e)} />
      </div>
    </header>

    <div className="welt-spalten"><div className="welt-text">
      {edit ? <section className="welt-form">
        <Field label="Name"><TextInput value={e.name} autoFocus={fresh} onChange={(v) => v.trim() && updateEntity(e.id, { name: v.trim() })} /></Field>
        <Field label="In einem Satz"><TextInput value={e.summary} placeholder="Erscheint in Suche und Vorschau" onChange={(v) => updateEntity(e.id, { summary: v })} /></Field>
        <div className="welt-zwei">
          {(isPlace || isLore) && <Field label="Art"><Select value={e.data.type} onChange={(v) => patch(e.id, { type: v })} options={(isPlace ? PLACE_TYPES : LORE_TYPES).map((t) => ({ value: t.id, label: t.one }))} /></Field>}
          {isPlace && <div className="feld"><span>Liegt in</span><EntityPicker kind="place" value={e.data.parentId} filter={allowed} onChange={(id) => patch(e.id, { parentId: id })} placeholder="Übergeordneter Ort" /></div>}
          {isPlace && <div className="feld"><span>Karte für den Spieltisch</span><EntityPicker kind="map" value={e.data.mapId} allowCreate={false} onChange={(id) => patch(e.id, { mapId: id })} placeholder="Karte wählen" /></div>}
        </div>
        <div className="feld"><span>Beschreibung</span><MarkdownEditor key={e.id} value={e.body} rows={10} label="Beschreibung" onChange={(v) => updateEntity(e.id, { body: v })} /></div>
        <div className="feld welt-geheimfeld"><span>Nur für Dich</span><MarkdownEditor key={`${e.id}s`} value={e.secret} rows={5} label="Geheimes" placeholder="Was die Gruppe nicht wissen darf." onChange={(v) => updateEntity(e.id, { secret: v })} /></div>
        <div className="feld"><span>Schlagwörter</span><TagsInput value={e.tags} onChange={(tags) => updateEntity(e.id, { tags })} /></div>
        {e.kind === 'note' && <div className="feld"><span>Notiz umwandeln in</span><div className="reihe">{([['place', 'Ort', { type: 'dorf' }], ['lore', 'Wissen', { type: 'legende' }], ['npc', 'Person', { attitude: 0, status: 'lebt', relations: [], memories: [], schedule: [] }]] as const).map(([kind, label, data]) => <Button key={kind} size="klein" icon={kindInfo(kind).icon} onClick={async () => { await updateEntity(e.id, { kind, data: data as any }); void openEntity(e.id); }}>{label}</Button>)}</div></div>}
        <div className="reihe"><ConfirmButton icon={Trash} onConfirm={() => removeEntry(e, isPlace ? 'm/welt?ansicht=orte' : 'm/welt?ansicht=wissen')}>Löschen</ConfirmButton></div>
      </section> : <>
        {e.summary && <p className="welt-vorspann">{e.summary}</p>}
        {e.body?.trim() ? <Markdown className="welt-lesen" text={e.body} /> : <div className="welt-luecke"><p>Hier steht noch nichts. Zwei Sätze genügen: Was sieht man zuerst, was stimmt hier nicht?</p><Button icon={Pencil} onClick={() => setEdit(true)}>Beschreiben</Button></div>}
        {e.secret?.trim() && <div className="geheim"><h4>Nur für Dich</h4><Markdown text={e.secret} /></div>}
      </>}

      {isPlace && <Section title="Untergeordnete Orte" icon={iconOf({ kind: 'place', data: { type: pt.child } } as any)} count={kids.length || undefined} action={<Button size="klein" icon={Plus} onClick={() => createPlace(pt.child, e.id)}>{placeType(pt.child).one}</Button>}>
        {kids.length ? <div className="welt-reihen">{kids.map((k) => { const K = iconOf(k); return <a key={k.id} className="welt-zeile" href={moduleHref('welt', k.id)}>{k.image ? <EntityImage entity={k} size={42} /> : <span className="welt-siegel"><K aria-hidden /></span>}<span><b>{k.name}</b><small>{k.summary || placeType(k.data.type).one}</small></span></a>; })}</div> : <p className="leise">Noch nichts darin.</p>}
      </Section>}
      {!!npcs.length && <Section title="Personen hier" icon={kindInfo('npc').icon} count={npcs.length}><div className="welt-reihen">{npcs.slice(0, 40).map((n) => <Row key={n.id} e={n} sub={[n.data.job, where(n, 'placeId'), n.data.status !== 'lebt' && n.data.status].filter(Boolean).join(', ') || n.summary} />)}</div></Section>}
      {!!factions.length && <Section title="Fraktionen" icon={kindInfo('faction').icon} count={factions.length}><div className="welt-reihen">{factions.map((n) => <Row key={n.id} e={n} sub={[n.data.type, where(n, 'seatId')].filter(Boolean).join(', ')} />)}</div></Section>}
      {!!quests.length && <Section title="Quests" icon={kindInfo('quest').icon} count={quests.length}><div className="welt-reihen">{quests.map((n) => <Row key={n.id} e={n} sub={{ geruecht: 'Gerücht', offen: 'Offen', aktiv: 'Läuft', erledigt: 'Erledigt', gescheitert: 'Gescheitert' }[n.data.status as string]} />)}</div></Section>}
      {!!scenes.length && <Section title="Szenen" icon={kindInfo('scene').icon} count={scenes.length}><div className="welt-reihen">{scenes.slice(0, 30).map((n) => <Row key={n.id} e={n} sub={n.data.done ? 'Gespielt' : n.summary ?? 'Noch nicht gespielt'} />)}</div></Section>}
      {!!events.length && <Section title="Ereignisse" icon={kindInfo('event').icon} count={events.length}><div className="welt-reihen">{events.sort((a, b) => a.data.time - b.data.time).slice(0, 30).map((n) => <Row key={n.id} e={n} sub={date(n.data.time)} />)}</div></Section>}
      {!!other.length && <Section title={isLore && e.data.type === 'haus' ? 'Mitglieder und Erwähnungen' : 'Wird erwähnt in'} icon={kindInfo('note').icon} count={other.length}><div className="welt-reihen">{other.slice(0, 40).map((n) => <Row key={n.id} e={n} sub={`${kindInfo(n.kind).one}${n.summary ? `: ${n.summary}` : ''}`} />)}</div></Section>}
    </div>

    <aside className="welt-rand">
      {(edit || hasFacts) && !!fields.length && <section className="welt-steckbrief"><h4>{isPlace ? pt.one : lt.one}</h4>
        {edit ? <div className="stapel">{fields.map((d) => <FieldEdit key={e.id + d.key} e={e} def={d} />)}{isLore && <small>Diese Angaben sehen Spielende, sobald sie den Eintrag kennen. Geheimes gehört in das Feld „Nur für Dich“.</small>}</div>
          : <dl>{fields.map((d) => <FieldValue key={d.key} e={e} def={d} />)}</dl>}</section>}
      {!edit && !hasFacts && !!fields.length && <button type="button" className="welt-luecke" onClick={() => setEdit(true)}>Steckbrief ausfüllen: {fields.slice(0, 3).map((d) => d.label).join(', ')} …</button>}
      {edit && <section className="welt-kasten"><h4>Titelbild</h4><ImagePicker value={e.image} onChange={(image) => updateEntity(e.id, { image })} height={150} /></section>}
      <section className="welt-kasten"><h4>Wer kennt das?</h4><Visibility e={e} characters={chars} /></section>
      {isPlace && <StateBox e={e} now={now} date={date} />}
      {isPlace && <OrtsHerrschaft place={e} />}
      {(edit || !!e.links.length) && <section className="welt-kasten"><h4>Verknüpft mit</h4>
        {e.links.map((l) => <div key={l.to + l.rel} className="reihe"><EntityChip id={l.to} fallback="gelöscht" /><span className="leise">{l.rel}</span>{edit && <IconButton className="rechts" size="klein" icon={Close} label="Verknüpfung lösen" onClick={() => unlinkEntities(e.id, l.to, l.rel)} />}</div>)}
        {edit && <><input className="eingabe" aria-label="Art der Verbindung" placeholder="Art, z. B. verbündet, beliefert" value={rel} onChange={(x) => setRel(x.target.value)} /><EntityPicker kind={['place', 'lore', 'npc', 'faction', 'quest', 'event', 'item', 'monster']} exclude={[e.id]} value={null} placeholder="Eintrag suchen und verknüpfen" onChange={(id) => { if (id) { void linkEntities(e.id, id, rel.trim() || 'verbunden'); setRel(''); } }} /></>}
      </section>}
    </aside></div>
  </article>;
}
