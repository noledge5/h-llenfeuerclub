import { lazy, Suspense, useEffect, useRef } from 'react';
import { useCampaign } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import type { Entity } from '@/core/types';
import { Button, EmptyState, ListDetail, LinkButton, Page } from '@/ui';
import Plus from '~icons/lucide/plus';
import Atlas from '~icons/game-icons/globe';
import Castle from '~icons/game-icons/castle';
import Tree from '~icons/game-icons/family-tree';
import MapIcon from '~icons/game-icons/treasure-map';
import Net from '~icons/game-icons/spider-web';
import Eye from '~icons/game-icons/third-eye';
import Lore from '~icons/game-icons/open-book';
import Note from '~icons/game-icons/notebook';
import { createLore, createNote, createPlace, useWorld, viewHref } from './actions';
import { Article } from './Article';
import { iconOf, LORE_ICON } from './icons';
import { LORE_TYPES, loreType } from './model';
import { Start } from './Start';
import { PlaceTree } from './Tree';
import './welt.css';

const Network = lazy(() => import('./Network')), World = lazy(() => import('./Atlas')), Codex = lazy(() => import('./Codex')), Family = lazy(() => import('./Family'));
const VIEWS = [['titel', 'Titelseite', Atlas], ['orte', 'Orte', Castle], ['wissen', 'Wissen', Lore], ['karte', 'Weltkarte', MapIcon], ['netz', 'Beziehungsnetz', Net], ['stamm', 'Stammbäume', Tree], ['kodex', 'Was die Gruppe weiß', Eye]] as const;

function LoreList({ all, type, active }: { all: Entity<any>[]; type: string; active?: string }) {
  const lore = all.filter((e) => e.kind === 'lore'), notes = all.filter((e) => e.kind === 'note');
  return <nav className="welt-faecher" aria-label="Wissensgebiete">{LORE_TYPES.map((t) => { const I = LORE_ICON[t.id], rows = lore.filter((e) => e.data.type === t.id), on = type === t.id; return <div key={t.id}><a className="eintrag" href={viewHref('wissen', { typ: t.id })} aria-current={on}><I aria-hidden /><b>{t.many}</b><span className="leise">{rows.length || ''}</span></a>
    {on && active && <div className="welt-unter">{rows.map((e) => <a key={e.id} href={moduleHref('welt', e.id)} aria-current={e.id === active || undefined}>{e.name}</a>)}</div>}</div>; })}
    <a className="eintrag" href={viewHref('wissen', { typ: 'notiz' })} aria-current={type === 'notiz'}><Note aria-hidden /><b>Notizen</b><span className="leise">{notes.length || ''}</span></a></nav>;
}
function LoreShelf({ all, type }: { all: Entity<any>[]; type: string }) {
  const notes = type === 'notiz', t = loreType(type), I = notes ? Note : LORE_ICON[t.id];
  const rows = all.filter((e) => (notes ? e.kind === 'note' : e.kind === 'lore' && loreType(e.data.type).id === t.id));
  const make = () => (notes ? createNote() : createLore(t.id));
  return <section className="welt-regal"><header><I aria-hidden /><div><h2>{notes ? 'Notizen' : t.many}</h2><p>{notes ? 'Lose Blätter, die noch keinen festen Platz haben.' : t.hint}</p></div><Button variant="haupt" icon={Plus} onClick={make}>{notes ? 'Notiz' : t.one}</Button></header>
    {rows.length ? <div className="welt-karten">{rows.slice(0, 200).map((e) => { const facts = t.fields.filter((d) => d.type !== 'ref' && d.type !== 'lang' && e.data[d.key]).slice(0, 2); const E = iconOf(e); return <a key={e.id} href={moduleHref('welt', e.id)}><E aria-hidden /><h3>{e.name}</h3><p>{e.summary || e.body?.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]|[#*_>]/g, '$1').slice(0, 150) || 'Noch ohne Text'}</p>{!notes && facts.map((d) => <small key={d.key}><b>{d.label}:</b> {String(e.data[d.key])}</small>)}</a>; })}</div>
      : <EmptyState icon={I} title={notes ? 'Keine losen Notizen' : `Noch nichts über ${t.many}`} action={<Button variant="haupt" icon={Plus} onClick={make}>{notes ? 'Notiz schreiben' : `${t.one} anlegen`}</Button>}>{notes ? 'Halte hier fest, was später seinen Platz findet.' : t.hint}</EmptyState>}
  </section>;
}

export default function WeltView({ id, query }: ModuleViewProps) {
  const campaign = useCampaign(), all = useWorld(), bar = useRef<HTMLElement>(null);
  // on a phone the open tab must be in sight
  useEffect(() => { const b = bar.current, a = b?.querySelector<HTMLElement>('[aria-current]'); if (b && a) b.scrollLeft = a.offsetLeft - b.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; });
  if (!campaign) return <Page><EmptyState icon={Atlas} title="Welche Welt?" action={<LinkButton variant="haupt" href="#/m/kampagnen">Zu den Kampagnen</LinkButton>}>Das Weltenbuch gehört zu einer Kampagne. Wähle oder lege eine an.</EmptyState></Page>;
  if (!all) return null;
  const e = id ? all.find((x) => x.id === id) : undefined, places = all.filter((x) => x.kind === 'place');
  const view = e ? (e.kind === 'place' ? 'orte' : 'wissen') : query.get('ansicht') ?? 'titel', focus = query.get('fokus') ?? undefined;
  const type = e ? (e.kind === 'note' ? 'notiz' : loreType(e.data.type).id) : query.get('typ') ?? 'gott';
  const lost = !!id && !e;
  return <Page className="welt">
    <nav ref={bar} className="welt-reiter" aria-label="Weltenbuch">{VIEWS.map(([v, label, I]) => <a key={v} href={v === 'titel' ? '#/m/welt' : viewHref(v)} aria-current={!lost && view === v ? 'page' : undefined}><I aria-hidden />{label}</a>)}</nav>
    <Suspense fallback={<div className="laden" />}>
      {lost ? <EmptyState icon={Atlas} title="Diese Seite fehlt im Buch" action={<LinkButton href="#/m/welt" variant="haupt">Zur Titelseite</LinkButton>}>Der Eintrag wurde gelöscht oder gehört zu einer anderen Kampagne.</EmptyState>
        : view === 'orte' ? <ListDetail open={!!e} width={320} list={<PlaceTree places={places} active={e?.id} />}>{e ? <Article key={e.id} e={e} all={all} fresh={query.get('neu') === '1'} />
          : places.length ? <EmptyState icon={Castle} title="Wohin soll es gehen?" action={campaign.data.locationId && places.some((p) => p.id === campaign.data.locationId) ? <LinkButton variant="haupt" href={moduleHref('welt', campaign.data.locationId)}>Zum Aufenthaltsort der Gruppe</LinkButton> : undefined}>Tippe links einen Ort an. Am Griff rechts ziehst du ihn in einen anderen Ort hinein.</EmptyState>
            : <EmptyState icon={Castle} title="Noch kein Ort auf der Karte" action={<div className="reihe" style={{ justifyContent: 'center' }}><Button variant="haupt" icon={Plus} onClick={() => createPlace('dorf')}>Dorf der ersten Szene</Button><Button icon={Plus} onClick={() => createPlace('kontinent')}>Kontinent</Button></div>}>Baue von innen nach außen: erst das Dorf, in dem alles beginnt, dann die Region darum.</EmptyState>}</ListDetail>
        : view === 'wissen' ? <ListDetail open={!!e || query.has('typ')} width={270} list={<LoreList all={all} type={type} active={e?.id} />}>{e ? <Article key={e.id} e={e} all={all} fresh={query.get('neu') === '1'} /> : <LoreShelf all={all} type={type} />}</ListDetail>
        : view === 'karte' ? <World all={all} campaign={campaign} focus={focus} stand={query.get('stand') ?? undefined} />
        : view === 'netz' ? <Network all={all} focus={focus} />
        : view === 'stamm' ? <Family all={all} focus={focus} />
        : view === 'kodex' ? <Codex all={all} />
        : <Start all={all} />}
    </Suspense>
  </Page>;
}
