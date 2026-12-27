import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db, purgeEntity, restoreEntity, updateEntity } from '@/core/db';
import { useEntity } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityChip, kindInfo, LinkButton, Panel, SearchInput } from '@/ui';
import Bin from '~icons/game-icons/trash-can';
import Clock from '~icons/game-icons/backward-time';
import Restore from '~icons/lucide/rotate-ccw';
import Back from '~icons/lucide/arrow-left';
import { FieldChanges } from '../kampagnen/Changes';
import { purgeCampaign, restoreCampaign } from '../kampagnen/kopie';
import { diffEntity } from '../kampagnen/unterschied';
import { when } from './format';

export function Trash() {
  const [q, setQ] = useState('');
  const data = useLiveQuery(async () => {
    const all = await db.entities.where('deletedAt').above(0).toArray();
    const whole = new Map(all.filter((e) => e.kind === 'campaign').map((e) => [e.id, e.deletedAt]));
    // what went down together with its campaign is one row
    const inside = (e: Entity<any>) => e.kind !== 'campaign' && whole.has(e.campaignId ?? '') ;
    const count = new Map<Id, number>();
    all.filter(inside).forEach((e) => count.set(e.campaignId!, (count.get(e.campaignId!) ?? 0) + 1));
    const names = new Map((await db.entities.where('kind').equals('campaign').toArray()).map((c) => [c.id, c.name]));
    return { rows: all.filter((e) => !inside(e)).sort((a, b) => b.deletedAt! - a.deletedAt!), count, names };
  }, []);
  if (!data) return null;
  const hits = data.rows.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase())), shown = hits.slice(0, 150);
  const purge = (e: Entity<any>) => (e.kind === 'campaign' ? purgeCampaign(e.id) : purgeEntity(e.id));
  if (!data.rows.length) return <EmptyState icon={Bin} title="Der Papierkorb ist leer" action={<LinkButton href="#/">Zur Startseite</LinkButton>}>Was du löschst, wartet hier, bis du es zurückholst oder endgültig entfernst.</EmptyState>;
  return <Panel title="Papierkorb" icon={Bin} actions={<ConfirmButton size="klein" ask={`${data.rows.length} endgültig löschen?`} onConfirm={() => void (async () => { for (const e of data.rows) await purge(e); toast('Papierkorb geleert'); })()}>Leeren</ConfirmButton>}>
    <div className="stapel"><SearchInput value={q} onChange={setQ} placeholder="Im Papierkorb suchen" />
      <ul className="einstellungen-liste">{shown.map((e) => { const info = kindInfo(e.kind); return <li key={e.id}><info.icon className="art" aria-hidden /><div><b>{e.name}</b><small>{e.kind === 'campaign' ? `Kampagne mit ${data.count.get(e.id) ?? 0} Einträgen` : [info.one, data.names.get(e.campaignId ?? '')].filter(Boolean).join(' aus ')}, gelöscht am {when(e.deletedAt!)}</small></div>
        <Button size="klein" icon={Restore} onClick={() => void (e.kind === 'campaign' ? restoreCampaign(e.id) : restoreEntity(e.id)).then(() => toast(`„${e.name}“ ist zurück`, { tone: 'gut' }))}>Zurückholen</Button><ConfirmButton size="klein" variant="geist" ask="Für immer löschen?" onConfirm={() => void purge(e)}>Endgültig löschen</ConfirmButton></li>; })}</ul>
      {!hits.length && <p className="leise">Nichts gefunden.</p>}{hits.length > shown.length && <p className="leise">{hits.length - shown.length} weitere. Suche nach einem Namen.</p>}</div></Panel>;
}

export function Versions({ id }: { id?: Id }) { return id ? <History id={id} /> : <Pick />; }
function Pick() {
  const [q, setQ] = useState('');
  const rows = useLiveQuery(async () => {
    const last = new Map<Id, { at: number; n: number }>();
    await db.versions.each((v) => { const x = last.get(v.entityId); last.set(v.entityId, { at: Math.max(x?.at ?? 0, v.at), n: (x?.n ?? 0) + 1 }); });
    const list = await db.entities.bulkGet([...last.keys()]);
    return list.filter((e) => e && !e.deletedAt).map((e) => ({ e: e as Entity<any>, ...last.get(e!.id)! })).sort((a, b) => b.at - a.at);
  }, []);
  const hits = useMemo(() => (rows ?? []).filter((r) => r.e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 100), [rows, q]);
  if (rows && !rows.length) return <EmptyState icon={Clock} title="Noch keine früheren Fassungen" action={<LinkButton href="#/m/kampagnen">Zu den Kampagnen</LinkButton>}>Sobald du einen Eintrag änderst, merkt sich die App den Stand davor, bis zu 40 Fassungen je Eintrag.</EmptyState>;
  return <Panel title="Welcher Eintrag?" icon={Clock}><div className="stapel"><p>Jede Änderung hebt den Stand davor auf. Wähle einen Eintrag, vergleiche und hole eine Fassung zurück.</p><SearchInput value={q} onChange={setQ} placeholder="Eintrag suchen" />
    <ul className="einstellungen-liste">{hits.map(({ e, at, n }) => { const info = kindInfo(e.kind); return <li key={e.id}><info.icon className="art" aria-hidden /><div><b>{e.name}</b><small>{info.one}, zuletzt geändert am {when(at)}</small></div><LinkButton size="klein" href={`#/m/einstellungen/verlauf/${e.id}`}>{n === 1 ? '1 Fassung' : `${n} Fassungen`}</LinkButton></li>; })}</ul>{rows && !hits.length && <p className="leise">Nichts gefunden.</p>}</div></Panel>;
}
function History({ id }: { id: Id }) {
  const e = useEntity(id), versions = useLiveQuery(async () => (await db.versions.where('entityId').equals(id).sortBy('at')).reverse(), [id]);
  if (!versions) return null;
  const restore = (snapshot: Entity<any>) => void updateEntity(id, (x) => { const { id: _, createdAt, ...rest } = structuredClone(snapshot); for (const k of Object.keys(x)) if (!(k in snapshot)) delete (x as any)[k]; Object.assign(x, rest, { deletedAt: null }); }).then(() => toast('Fassung zurückgeholt', { tone: 'gut' }));
  return <Panel title={e ? `Verlauf von ${e.name}` : 'Verlauf'} icon={Clock} actions={<Button size="klein" variant="geist" icon={Back} onClick={() => navigate('m/einstellungen/verlauf')}>Alle Einträge</Button>}>
    {e && <p style={{ marginBottom: 12 }}><EntityChip id={e.id} /></p>}
    {!versions.length || !e ? <p className="leise">Zu diesem Eintrag gibt es keine früheren Fassungen.</p> : <div className="einstellungen-versionen">{versions.map((v, i) => { const next = versions[i - 1]?.snapshot ?? e, step = diffEntity(v.snapshot, next); return <details key={v.id} className="aenderung" open={i === 0}><summary><b>{when(v.at)}</b><small>{[...new Set(step.map((f) => f.label))].slice(0, 5).join(', ') || 'ohne sichtbare Änderung'}</small></summary><FieldChanges fields={diffEntity(v.snapshot, e)} /><div style={{ padding: '0 0 14px 28px' }}><ConfirmButton size="klein" icon={Restore} ask="Diese Fassung zurückholen?" onConfirm={() => restore(v.snapshot)}>Stand „Vorher“ zurückholen</ConfirmButton></div></details>; })}</div>}
  </Panel>;
}
