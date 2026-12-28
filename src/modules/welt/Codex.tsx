import { useMemo, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { campaignCalendar, formatDate } from '@/core/clock';
import { updateEntity } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import { setMonsterOpen } from '@/core/library';
import { toast } from '@/core/store';
import type { Entity, Id, Kind } from '@/core/types';
import { forPlayers } from '@/core/visibility';
import { Button, EmptyState, kindInfo, LinkButton, Markdown, SearchInput, Segmented } from '@/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import Eye from '~icons/game-icons/third-eye';
import { viewHref } from './actions';
import { iconOf } from './icons';
import { loreType, placeType, playerText, stateInfo } from './model';

const KINDS: Kind[] = ['place', 'npc', 'faction', 'quest', 'lore', 'event', 'handout', 'item', 'monster', 'note'];
function Picture({ id }: { id?: Id }) { const url = useAssetUrl(id); return url ? <img src={url} alt="" /> : null; }

/** `p` is what forPlayers() gave back. Nothing else is read here. */
function facts(p: Entity<any>, name: (id?: Id | null) => string | undefined, date: (t: number) => string): string[] {
  const d = p.data;
  if (p.kind === 'place') return [placeType(d.type).one, name(d.parentId) && `in ${name(d.parentId)}`, d.climate, d.state && stateInfo(d.state)?.name].filter(Boolean) as string[];
  if (p.kind === 'npc') return [d.nickname && `genannt ${d.nickname}`, d.species, d.job, d.age, d.status && d.status !== 'lebt' && (d.status === 'tot' ? 'gestorben' : d.status)].filter(Boolean) as string[];
  if (p.kind === 'faction') return [d.type, d.reputation != null && `Ruf ${d.reputation}`].filter(Boolean) as string[];
  if (p.kind === 'quest') return [{ geruecht: 'Gerücht', offen: 'Offen', aktiv: 'Läuft', erledigt: 'Erledigt', gescheitert: 'Gescheitert' }[d.status as string], ...(d.goals ?? []).map((g: any) => `${g.done ? '✓' : '○'} ${g.text}`)].filter(Boolean) as string[];
  if (p.kind === 'lore') { const t = loreType(d.type); return [t.one, ...t.fields.map((f) => { const v = f.type === 'ref' ? name(d[f.key]) : d[f.key]; return v && `${f.label}: ${String(v).split('\n').join('; ')}`; })].filter(Boolean) as string[]; }
  if (p.kind === 'event') return [date(d.time)];
  if (p.kind === 'monster') return (d.lore ?? []).map((l: any) => l.text);
  return p.kind === 'handout' && d.text ? [d.text] : [];
}
export default function Codex({ all }: { all: Entity<any>[] }) {
  const campaign = useCampaign(), more = useEntities(['item', 'monster'] as any, { filter: (e: Entity<any>) => e.campaignId !== null || (e.kind === 'monster' && e.visibility === 'players') }) as Entity<any>[] | undefined;
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]);
  const [who, setWho] = useState<string>('alle'), [q, setQ] = useState('');
  const chars = all.filter((e) => e.kind === 'character'), me = who === 'alle' ? null : who;
  const source = useMemo(() => [...all.filter((e) => KINDS.includes(e.kind)), ...(more ?? [])], [all, more]);
  const seen = useMemo(() => source.map((e) => forPlayers(e, me)).filter((e): e is Entity<any> => !!e), [source, me]);
  const names = useMemo(() => new Set(seen.map((e) => e.name.toLowerCase())), [seen]), byId = new Map(seen.map((e) => [e.id, e.name]));
  const s = q.trim().toLowerCase(), rows = seen.filter((e) => !s || `${e.name} ${e.summary ?? ''} ${e.body ?? ''}`.toLowerCase().includes(s));
  const hide = async (id: Id) => { const e = source.find((x) => x.id === id)!, before = { visibility: e.visibility, knownBy: e.knownBy ?? [] }; if (e.kind === 'monster' && e.campaignId === null) { await setMonsterOpen(e, false); toast(`„${e.name}“ ist wieder verborgen.`, { action: { label: 'Rückgängig', run: () => void setMonsterOpen(e, true) } }); return; } await updateEntity(id, e.visibility === 'players' ? { visibility: 'dm' } : { knownBy: before.knownBy.filter((k) => k !== me) }); toast(`„${e.name}“ ist wieder verborgen.`, { action: { label: 'Rückgängig', run: () => void updateEntity(id, before) } }); };
  return <div className="stapel" style={{ '--s': '16px' } as any}>
    <div className="reihe"><Segmented label="Aus wessen Sicht?" value={who} onChange={setWho} options={[{ value: 'alle', label: 'Alle gemeinsam' }, ...chars.slice(0, 10).map((c) => ({ value: c.id, label: c.name }))]} /><div style={{ flex: '1 1 200px', maxWidth: 320 }}><SearchInput value={q} onChange={setQ} placeholder="Im Kodex suchen" /></div></div>
    <p style={{ color: 'var(--text-2)' }}>Genau das sehen die Spielenden auf ihren Geräten. {source.length - seen.length} {source.length - seen.length === 1 ? 'Eintrag bleibt' : 'Einträge bleiben'} Dein Geheimnis.</p>
    {rows.length ? <div className="welt-kodex">{KINDS.filter((k) => rows.some((r) => r.kind === k)).map((k) => <section key={k}><h2>{kindInfo(k).many}</h2>{rows.filter((r) => r.kind === k).slice(0, 120).map((e) => { const I = iconOf(e), f = facts(e, (id) => (id ? byId.get(id) : undefined), (t) => formatDate(t, cal)); return <article key={e.id}><header><I aria-hidden /><h3>{e.name}</h3><Button size="klein" onClick={() => hide(e.id)}>Verbergen</Button></header><Picture id={e.image} />{!!f.length && <p className="fakten">{f.join(' · ')}</p>}{e.summary && <p><em>{e.summary}</em></p>}<Markdown text={playerText(e.body, names)} /></article>; })}</section>)}</div>
      : <EmptyState icon={Eye} title={s ? 'Davon weiß niemand etwas' : 'Der Kodex ist noch leer'} action={!s && <LinkButton variant="haupt" href={viewHref('orte')}>Orte öffnen</LinkButton>}>{s ? 'Kein bekannter Eintrag passt zur Suche.' : 'Öffne einen Eintrag und stelle bei „Wer kennt das?“ auf „Alle“ oder „Einzelne“. Er erscheint dann hier.'}</EmptyState>}
  </div>;
}
