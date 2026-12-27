import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createEntity, db } from '@/core/db';
import { useCampaign } from '@/core/hooks';
import { moduleById } from '@/core/registry';
import { entityHref, moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, kindInfo, Panel } from '@/ui';
import Plus from '~icons/lucide/plus';
import Quill from '~icons/game-icons/quill-ink';
import Thread from '~icons/game-icons/spider-web';
import Clock from '~icons/game-icons/sands-of-time';
import { createLore, createPlace, viewHref } from './actions';
import { drawWorld } from './art';
import { iconOf, LORE_ICON, PLACE_ICON } from './icons';
import { findGaps, LORE_TYPES, loreType, missingLinks, PLACE_TYPES, placeType, seedOf } from './model';

export const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : m < 2880 ? 'gestern' : `vor ${Math.round(m / 1440)} Tagen`; };

/** One half of the world, engraved, with the net of meridians. */
function Hemisphere({ seed, label }: { seed: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawWorld(ref.current, { w: 620, h: 620, seed, land: 0.47 }); }, [seed]);
  return <div className="welt-halbkugel"><canvas ref={ref} role="img" aria-label={label} />
    <svg viewBox="-100 -100 200 200" aria-hidden>{[22, 45, 67].map((r) => <ellipse key={r} rx={r} ry="99" />)}{[-66, -34, 0, 34, 66].map((y) => { const w = Math.sqrt(99 * 99 - y * y); return <path key={y} d={`M${-w} ${y}Q0 ${y * 1.28} ${w} ${y}`} />; })}<path d="M0-99V99" /><circle r="98" className="rand" />{Array.from({ length: 72 }, (_, i) => { const a = (i * Math.PI) / 36, l = i % 6 ? 93.5 : 90; return <path key={i} className="rand duenn" d={`M${98 * Math.cos(a)} ${98 * Math.sin(a)}L${l * Math.cos(a)} ${l * Math.sin(a)}`} />; })}</svg></div>;
}

/** Library names count as known, so [[Feuerball]] is no red link. */
export function useMissing(all: Entity<any>[]) {
  const own = useMemo(() => new Set(all.map((e) => e.name.toLowerCase())), [all]);
  const candidates = useMemo(() => missingLinks(all, own), [all, own]);
  const key = candidates.map((c) => c.name).join('|');
  return useLiveQuery(async () => { const out = []; for (const c of candidates.slice(0, 60)) { const hit = await db.entities.where('name').equalsIgnoreCase(c.name).filter((e) => !e.deletedAt && (e.campaignId === null || e.campaignId === all[0]?.campaignId)).first(); if (!hit) out.push(c); } return out; }, [key]) ?? [];
}

export function Start({ all }: { all: Entity<any>[] }) {
  const campaign = useCampaign(), [open, setOpen] = useState<string | null>(null);
  const missing = useMissing(all), gaps = useMemo(() => findGaps(all), [all]);
  const places = all.filter((e) => e.kind === 'place'), lore = all.filter((e) => e.kind === 'lore'), n = (k: string) => all.filter((e) => e.kind === k).length;
  const seed = seedOf(campaign?.id ?? 'welt');
  const newest = [...all].filter((e) => ['place', 'lore', 'note', 'npc', 'faction', 'event'].includes(e.kind)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 7);
  const make = async (name: string, kind: 'place' | 'lore' | 'npc' | 'note') => { const e = await createEntity(kind as any, { name, campaignId: campaign?.id ?? null, data: kind === 'place' ? { type: 'dorf' } : {} }); toast(`${name} ist angelegt.`, { tone: 'gut', action: { label: 'Öffnen', run: () => { location.hash = entityHref(e); } } }); };
  const counts = [[places.length, places.length === 1 ? 'Ort' : 'Orte', viewHref('orte')], [n('npc'), n('npc') === 1 ? 'Person' : 'Personen', '#/m/personen'], [lore.length, 'Wissen', viewHref('wissen')], [n('faction'), n('faction') === 1 ? 'Fraktion' : 'Fraktionen', '#/m/fraktionen'], [n('event'), n('event') === 1 ? 'Ereignis' : 'Ereignisse', '#/m/zeitleiste']] as [number, string, string][];
  return <div className="stapel" style={{ '--s': '18px' } as any}>
    <section className="welt-titel"><i className="welt-rahmen" aria-hidden />
      <Hemisphere seed={seed} label="Gezeichnete Halbkugel" />
      <div className="welt-kartusche"><small>Atlas und Chronik</small><h1>{campaign?.name}</h1><p>{campaign?.data.subtitle || campaign?.summary || 'Aufgezeichnet von der Spielleitung'}</p>
        <div className="welt-zahlen">{counts.map(([c, l, href]) => <a key={l} href={href}><b>{c}</b><span>{l}</span></a>)}</div></div>
      <Hemisphere seed={seed + 7} label="Gezeichnete Halbkugel" />
      <nav className="welt-register" aria-label="Register">
        {PLACE_TYPES.filter((t) => places.some((p) => p.data.type === t.id)).map((t) => { const I = PLACE_ICON[t.id]; return <a key={t.id} href={viewHref('orte')}><I aria-hidden /><span>{t.many}</span><i /><b>{places.filter((p) => p.data.type === t.id).length}</b></a>; })}
        {LORE_TYPES.map((t) => { const I = LORE_ICON[t.id], c = lore.filter((p) => p.data.type === t.id).length; return <a key={t.id} href={viewHref('wissen', { typ: t.id })} className={c ? '' : 'leer'}><I aria-hidden /><span>{t.many}</span><i /><b>{c || '…'}</b></a>; })}
      </nav>
    </section>
    <div className="welt-drei">
      <Panel title="Zuletzt geschrieben" icon={Clock} actions={<><Button size="klein" icon={Plus} onClick={() => createPlace(places.length ? 'dorf' : 'kontinent')}>Ort</Button><Button size="klein" icon={Plus} onClick={() => createLore('legende')}>Wissen</Button></>}>
        {newest.map((e) => { const I = iconOf(e); return <a key={e.id} className="welt-zeile" href={entityHref(e)}><span className="welt-siegel"><I aria-hidden /></span><span><b>{e.name}</b><small>{e.kind === 'place' ? placeType(e.data.type).one : e.kind === 'lore' ? loreType(e.data.type).one : kindInfo(e.kind).one}, {ago(e.updatedAt)}</small></span></a>; })}
        {!newest.length && <p className="leise">Fang mit dem Ort an, an dem die erste Szene spielt. Den Rest der Welt baust Du darum herum.</p>}
      </Panel>
      <Panel title="Offene Stellen" icon={Quill}>
        {gaps.map((g) => <div key={g.id}><button type="button" className="welt-luecke-zeile" aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? null : g.id)}><b>{g.rows.length}</b>{g.rows.length === 1 ? g.one : g.many}</button>
          {open === g.id && <div className="welt-unter">{g.rows.slice(0, 30).map((e) => <a key={e.id} href={entityHref(e)}>{e.name}</a>)}</div>}</div>)}
        {!gaps.length && <p className="leise">{all.length > 1 ? 'Keine Lücken: Jeder Ort hat Text, Bild und Platz in der Welt.' : 'Sobald Du Orte und Personen anlegst, siehst Du hier, was noch fehlt.'}</p>}
      </Panel>
      <Panel title="Erwähnt, aber noch leer" icon={Thread}>
        {missing.slice(0, 8).map((m) => <div key={m.name} className="welt-rot"><div><b>{m.name}</b><small>in {m.from.slice(0, 2).map((e) => e.name).join(', ')}{m.from.length > 2 ? ` und ${m.from.length - 2} weiteren` : ''}</small></div><div className="reihe">{(['place', 'npc', 'lore', 'note'] as const).map((k) => { const I = kindInfo(k).icon; return <Button key={k} size="klein" icon={I} onClick={() => make(m.name, k)} title={`„${m.name}“ als ${kindInfo(k).one} anlegen`}>{kindInfo(k).one}</Button>; })}</div></div>)}
        {!missing.length && <p className="leise">Schreibe in einem Text <code>[[Name]]</code>. Gibt es den Eintrag noch nicht, wartet er hier auf Dich.</p>}
      </Panel>
    </div>
    {!moduleById('personen') && null}
  </div>;
}
void moduleHref;
