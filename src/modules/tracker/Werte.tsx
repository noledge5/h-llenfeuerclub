import { useMemo, useState, type ReactNode } from 'react';
import { emit } from '@/core/bus';
import { db, updateEntity } from '@/core/db';
import { DAY } from '@/core/clock';
import { useCampaign, useEntities } from '@/core/hooks';
import type { Entity, Id, QuestData } from '@/core/types';
import { EmptyState, EntityChip, LinkButton, Meter, NumberInput, Select } from '@/ui';
import Banner from '~icons/game-icons/vertical-banner';
import Castle from '~icons/game-icons/castle';
import Flag from '~icons/game-icons/flag-objective';
import Helm from '~icons/game-icons/visored-helm';
import Pack from '~icons/game-icons/backpack';
import Sand from '~icons/game-icons/sands-of-time';
import { rest, stand } from './logic';
import { setTracker } from './service';

/** Party supplies in campaign.data.vorraete. Other keys found there are shown too. */
export const VORRAETE = [{ id: 'nahrung', name: 'Rationen' }, { id: 'wasser', name: 'Wasser in Litern' }, { id: 'fackeln', name: 'Fackeln' }];

/** Hit points: also inside a running fight, else the fight would write its old value back. */
async function setHp(id: Id, hp: number) {
  await updateEntity<'character'>(id, (e) => { e.data.hp = Math.max(0, Math.min(e.data.maxHp, hp)); if (e.data.hp > 0) e.data.deathSaves = { success: 0, fail: 0 }; });
  const e = (await db.entities.get(id)) as Entity<'character'>;
  const fights = (await db.entities.where('kind').equals('combat').filter((c) => !c.deletedAt && ['laeuft', 'pause', 'vorbereitung'].includes(c.data.status) && c.data.combatants.some((x: any) => x.entityId === id)).toArray()) as Entity<'combat'>[];
  for (const f of fights) await updateEntity<'combat'>(f.id, (c) => { for (const x of c.data.combatants) if (x.entityId === id) { x.hp = e.data.hp; if (x.hp > 0) x.dead = false; } });
}
interface Zeile { key: string; id?: Id; name: string; what: string; value: ReactNode; meter?: ReactNode }
interface Gruppe { id: string; name: string; icon: any; rows: Zeile[]; leer: string; href: string }

/** Everything that is counted anywhere, every value changeable in place. */
export function Werte() {
  const campaign = useCampaign(), chars = useEntities('character', { scope: 'kampagne' }), factions = useEntities('faction', { scope: 'kampagne' }), quests = useEntities('quest', { scope: 'kampagne' }), trackers = useEntities('tracker', { scope: 'kampagne' }), places = useEntities('place', { scope: 'kampagne' }), forts = useEntities('stronghold', { scope: 'kampagne' }) as Entity<any>[] | undefined;
  const [only, setOnly] = useState('');
  const groups = useMemo<Gruppe[]>(() => {
    if (!campaign) return [];
    const now = campaign.data.time, party = campaign.data.party ?? [], store = campaign.data.vorraete ?? {};
    const heroes = [...(chars ?? [])].sort((a, b) => Number(party.includes(b.id)) - Number(party.includes(a.id)) || a.name.localeCompare(b.name, 'de'));
    const setStore = (k: string, v: number) => void updateEntity<'campaign'>(campaign.id, (e) => { e.data.vorraete = { ...(e.data.vorraete ?? {}), [k]: v }; });
    const names = [...VORRAETE, ...Object.keys(store).filter((k) => typeof store[k] === 'number' && k !== 'gold' && !VORRAETE.some((v) => v.id === k)).map((k) => ({ id: k, name: k[0].toUpperCase() + k.slice(1) }))];
    const data = (id: Id, patch: object) => void updateEntity(id, { data: patch } as any);
    return [
      { id: 'gruppe', name: 'Gruppe', icon: Helm, leer: 'Noch keine Charaktere', href: '#/m/charaktere', rows: heroes.flatMap((c) => [
        { key: `${c.id}-hp`, id: c.id, name: c.name, what: 'Trefferpunkte', meter: <Meter label={`Trefferpunkte ${c.name}`} value={c.data.hp} max={c.data.maxHp} color={c.data.hp <= c.data.maxHp / 4 ? 'var(--blut)' : c.data.hp <= c.data.maxHp / 2 ? 'var(--gold)' : 'var(--gut)'} />, value: <><NumberInput label={`Trefferpunkte ${c.name}`} value={c.data.hp} min={0} max={c.data.maxHp} onChange={(v) => void setHp(c.id, v)} /><i>von {c.data.maxHp}</i></> },
        ...(c.data.exhaustion ? [{ key: `${c.id}-ex`, id: c.id, name: c.name, what: 'Erschöpfung', value: <><NumberInput label={`Erschöpfung ${c.name}`} value={c.data.exhaustion} min={0} max={6} onChange={(v) => data(c.id, { exhaustion: v })} /><i>von 6</i></> }] : []),
        ...(c.data.resources ?? []).map((r) => ({ key: `${c.id}-${r.id}`, id: c.id, name: c.name, what: r.name, meter: <Meter label={`${r.name} ${c.name}`} value={r.max - r.used} max={r.max} color="var(--arkan)" />, value: <><NumberInput label={`${r.name} ${c.name}`} value={r.max - r.used} min={0} max={r.max} onChange={(v) => void updateEntity<'character'>(c.id, (e) => { const x = e.data.resources.find((y) => y.id === r.id); if (x) x.used = x.max - v; })} /><i>von {r.max}</i></> })),
      ]) },
      { id: 'vorraete', name: 'Vorräte', icon: Pack, leer: '', href: '#/m/reisen', rows: [...names.map((v) => ({ key: v.id, name: v.name, what: 'im Gepäck der Gruppe', value: <NumberInput label={v.name} value={store[v.id] ?? 0} min={0} onChange={(n) => setStore(v.id, n)} /> })), { key: 'gold', name: 'Gold', what: 'in der Gruppenkasse', value: <NumberInput label="Gold" value={campaign.data.gold ?? 0} min={0} step={10} onChange={(n) => { const old = campaign.data.gold ?? 0; void updateEntity<'campaign'>(campaign.id, { data: { gold: n } }); if (n !== old) emit('gold.changed', { amount: n - old, reason: 'Gruppenkasse' }, campaign.id); }} /> }] },
      { id: 'tracker', name: 'Tracker', icon: Sand, leer: 'Noch keine Tracker', href: '#/m/tracker', rows: (trackers ?? []).map((t) => ({ key: t.id, id: t.id, name: t.name, what: stand(t.data), meter: <Meter label={t.name} value={t.data.value} max={t.data.max} color={t.data.color} />, value: <><NumberInput label={t.name} value={t.data.style === 'countdown' ? rest(t.data) : t.data.value} min={0} max={t.data.max} onChange={(v) => void setTracker(t.id, t.data.style === 'countdown' ? t.data.max - v : v)} /><i>von {t.data.max}</i></> })) },
      { id: 'quests', name: 'Quests mit Frist', icon: Flag, leer: 'Keine Quest hat eine Frist', href: '#/m/quests', rows: (quests ?? []).filter((q) => q.data.deadline != null && !['erledigt', 'gescheitert'].includes(q.data.status)).sort((a, b) => a.data.deadline! - b.data.deadline!).map((q) => { const left = Math.ceil((q.data.deadline! - now) / DAY); return { key: q.id, id: q.id, name: q.name, what: left < 0 ? 'Frist verstrichen' : 'Tage bis zur Frist', value: <><NumberInput label={`Tage bis zur Frist von ${q.name}`} value={left} onChange={(v) => data(q.id, { deadline: now + v * DAY })} /><Select<QuestData['status']> label={`Status von ${q.name}`} value={q.data.status} options={[{ value: 'geruecht', label: 'Gerücht' }, { value: 'offen', label: 'Offen' }, { value: 'aktiv', label: 'Aktiv' }]} onChange={(status) => { data(q.id, { status }); emit('quest.updated', { questId: q.id, name: q.name, status }, campaign.id); }} /></> }; }) },
      { id: 'fraktionen', name: 'Ruf bei Fraktionen', icon: Banner, leer: 'Noch keine Fraktionen', href: '#/m/fraktionen', rows: (factions ?? []).map((f) => ({ key: f.id, id: f.id, name: f.name, what: f.data.reputation <= -60 ? 'verfeindet' : f.data.reputation < -15 ? 'misstrauisch' : f.data.reputation <= 15 ? 'neutral' : f.data.reputation < 60 ? 'wohlgesinnt' : 'verbündet', meter: <Meter label={`Ruf bei ${f.name}`} value={f.data.reputation + 100} max={200} color={f.data.reputation < -15 ? 'var(--blut)' : f.data.reputation > 15 ? 'var(--gut)' : 'var(--gold)'} />, value: <NumberInput label={`Ruf bei ${f.name}`} value={f.data.reputation} min={-100} max={100} step={5} onChange={(v) => { const delta = v - f.data.reputation; if (!delta) return; data(f.id, { reputation: v }); emit('faction.reputation', { factionId: f.id, name: f.name, reputation: v, delta }, campaign.id); }} /> })) },
      { id: 'gebaeude', name: 'Gebäude und Festungen', icon: Castle, leer: 'Noch keine Gebäude', href: '#/m/welt', rows: [
        ...(places ?? []).filter((p) => p.data.type === 'gebaeude').map((p) => ({ key: p.id, id: p.id, name: p.name, what: 'Zustand', value: <Select label={`Zustand von ${p.name}`} value={p.data.state} empty="Unbekannt" options={ZUSTAND} onChange={(state) => data(p.id, { state })} /> })),
        ...(forts ?? []).flatMap((f) => Object.entries(f.data).filter(([k, v]) => typeof v === 'number' && FESTUNG[k]).map(([k, v]) => ({ key: `${f.id}-${k}`, id: f.id, name: f.name, what: FESTUNG[k], value: <NumberInput label={`${FESTUNG[k]} ${f.name}`} value={v as number} min={0} onChange={(n) => data(f.id, { [k]: n })} /> })))] },
    ];
  }, [campaign, chars, factions, quests, trackers, places, forts]);
  if (!campaign) return null;
  const shown = groups.filter((g) => (only ? g.id === only : g.rows.length));
  return <div className="werte">
    <div className="tr-kategorien" role="group" aria-label="Bereich"><button type="button" aria-pressed={!only} onClick={() => setOnly('')}>Alles</button>{groups.map((g) => <button key={g.id} type="button" aria-pressed={only === g.id} onClick={() => setOnly(g.id)}><g.icon aria-hidden />{g.name}<small>{g.rows.length}</small></button>)}</div>
    <div className="werte-spalten">{shown.map((g) => <section key={g.id} className="werte-gruppe"><h2><g.icon aria-hidden />{g.name}</h2>
      {g.rows.length ? g.rows.slice(0, 200).map((r, i) => { const again = !!r.id && g.rows[i - 1]?.id === r.id; return <div key={r.key} className={`werte-zeile${again ? ' unter' : ''}`}><div>{!again && (r.id ? <EntityChip id={r.id} /> : <b>{r.name}</b>)}<small>{r.what}</small>{r.meter}</div><div className="werte-wert">{r.value}</div></div>; }) : <EmptyState icon={g.icon} title={g.leer} action={<LinkButton href={g.href}>Dort anlegen</LinkButton>} />}</section>)}</div>
  </div>;
}

const ZUSTAND = [['bluehend', 'Blühend'], ['stabil', 'Stabil'], ['bedroht', 'Bedroht'], ['besetzt', 'Besetzt'], ['verwuestet', 'Verwüstet'], ['zerstoert', 'Zerstört']].map(([value, label]) => ({ value, label }));
const FESTUNG: Record<string, string> = { level: 'Stufe', stufe: 'Stufe', hp: 'Zustand', moral: 'Moral', morale: 'Moral', gold: 'Kasse', garnison: 'Garnison', verteidigung: 'Verteidigung', vorraete: 'Vorräte', bevoelkerung: 'Bevölkerung' };
