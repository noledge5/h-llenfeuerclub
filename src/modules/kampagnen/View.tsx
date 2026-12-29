import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { createExample } from '@/beispiel';
import { campaignCalendar, DEFAULT_CALENDAR, formatDate, formatTime, toTime } from '@/core/clock';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast, useApp } from '@/core/store';
import type { Entity, Id, RuleProfile } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityImage, IconButton, LinkButton, Meter, Modal, NumberInput, Page, PageHead, Segmented } from '@/ui';
import Lantern from '~icons/game-icons/old-lantern';
import Castle from '~icons/game-icons/castle';
import Archive from '~icons/lucide/archive';
import Unarchive from '~icons/lucide/archive-restore';
import Check from '~icons/lucide/check';
import Copy from '~icons/lucide/copy';
import Plus from '~icons/lucide/plus';
import Shield from '~icons/lucide/shield-check';
import Sparkles from '~icons/lucide/sparkles';
import Trash from '~icons/lucide/trash-2';
import { CampaignCover } from './Cover';
import { Eulenbach } from './Eulenbach';
import { CampaignPage } from './CampaignPage';
import { copyCampaign, restoreCampaign, trashCampaign } from './kopie';
import { landscape, SCENERIES, type Scenery } from './landschaft';
import './kampagnen.css';

export const RULES: Record<RuleProfile, string> = { 2024: 'Regeln 2024', 2014: 'Regeln 2014', frei: 'Freie Regeln' };
export const realDate = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';

export async function removeCampaign(c: Entity<'campaign'>) {
  await trashCampaign(c.id);
  const app = useApp.getState(), active = app.campaignId === c.id;
  if (active) app.setCampaign((await db.entities.where('kind').equals('campaign').filter((e) => !e.deletedAt && !e.data.archived).first())?.id ?? null);
  navigate('m/kampagnen');
  toast(`„${c.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreCampaign(c.id).then(() => active && useApp.getState().setCampaign(c.id)) } });
}
export async function duplicate(c: Entity<'campaign'>) {
  const id = await copyCampaign(c.id, { name: `${c.name} (Kopie)` });
  toast('Kampagne kopiert', { tone: 'gut', action: { label: 'Öffnen', run: () => navigate(`m/kampagnen/${id}`) } });
}
async function loadExample() {
  const id = await createExample();
  useApp.getState().setCampaign(id);
  navigate(`m/kampagnen/${id}`);
  toast('„Die Mine von Rabengrund“ ist bereit', { tone: 'gut' });
}
export function useNextSession(id: Id) {
  return useLiveQuery(async () => ((await db.entities.where('[campaignId+kind]').equals([id, 'session']).toArray()) as Entity<'session'>[]).filter((s) => !s.deletedAt && s.data.status !== 'fertig').sort((a, b) => (a.data.date ?? 9e15) - (b.data.date ?? 9e15))[0], [id]);
}
function Party({ c, max = 6 }: { c: Entity<'campaign'>; max?: number }) {
  const rows = useLiveQuery(async () => (await db.entities.bulkGet(c.data.party ?? [])).filter((e) => e && !e.deletedAt) as Entity[], [String(c.data.party)]);
  if (!rows?.length) return null;
  return <div className="kampagnen-gruppe" aria-label={`Gruppe: ${rows.map((r) => r.name).join(', ')}`}>{rows.slice(0, max).map((r) => <span key={r.id} title={r.name}>{r.image ? <EntityImage entity={r} size={40} /> : <i>{r.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</i>}</span>)}{rows.length > max && <em>+{rows.length - max}</em>}</div>;
}

function Actions({ c }: { c: Entity<'campaign'> }) {
  const archived = !!c.data.archived;
  return <div className="kampagnen-knoepfe">
    <IconButton icon={Copy} label="Kopieren" onClick={() => void duplicate(c)} />
    <IconButton icon={archived ? Unarchive : Archive} label={archived ? 'Aus dem Archiv holen' : 'Archivieren'} onClick={() => void updateEntity<'campaign'>(c.id, { data: { archived: !archived } })} />
    <ConfirmButton variant="geist" icon={Trash} aria-label="Löschen" title="Löschen" ask="Löschen?" onConfirm={() => void removeCampaign(c)} />
  </div>;
}
function Hero({ c }: { c: Entity<'campaign'> }) {
  const next = useNextSession(c.id), cal = useLiveQuery(() => campaignCalendar(c), [c.data.calendarId]);
  return <section className="kampagnen-held"><CampaignCover campaign={c} />
    <div className="kampagnen-held-text">
      <div className="reihe"><Chip icon={Check} color="var(--gut)">Aktive Kampagne</Chip><Chip>{RULES[c.data.rules]}</Chip></div>
      <h2><a href={`#/m/kampagnen/${c.id}`}>{c.name}</a></h2>
      {c.data.subtitle && <p className="kampagnen-unter">{c.data.subtitle}</p>}
      <p>{next?.data.date ? <><b>Nächste Sitzung:</b> {realDate(next.data.date)}</> : <><b>Im Spiel:</b> {formatDate(c.data.time, cal)}, {formatTime(c.data.time, cal)} Uhr</>}</p>
      <Party c={c} />
      {!!c.data.progress && <div className="kampagnen-fortschritt"><Meter value={c.data.progress} max={100} label="Fortschritt" /><span>{c.data.progress} %</span></div>}
      <div className="reihe"><LinkButton href={`#/m/kampagnen/${c.id}`} variant="haupt" size="gross">Kampagne öffnen</LinkButton><Actions c={c} /></div>
    </div></section>;
}
function Card({ c }: { c: Entity<'campaign'> }) {
  const setCampaign = useApp((s) => s.setCampaign);
  return <article className="kampagnen-karte"><a href={`#/m/kampagnen/${c.id}`} aria-label={c.name}><CampaignCover campaign={c}><div className="kampagnen-karte-text"><h3>{c.name}</h3>{c.data.subtitle && <p>{c.data.subtitle}</p>}<Party c={c} max={5} />{!!c.data.progress && <Meter value={c.data.progress} max={100} label="Fortschritt" />}</div></CampaignCover></a>
    <footer>{c.data.archived ? <span className="leise">Archiviert</span> : <Button size="klein" onClick={() => { setCampaign(c.id); scrollTo({ top: 0 }); toast(`Du spielst jetzt „${c.name}“`); }}>Hierher wechseln</Button>}<span className="rechts"><Actions c={c} /></span></footer></article>;
}

function NewCampaign({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState(''), [scenery, setScenery] = useState<Scenery>('glut'), [rules, setRules] = useState<RuleProfile>('2024'), [size, setSize] = useState(4), [busy, setBusy] = useState(false);
  const seed = useMemo(newId, []);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const temperature = { glut: 22, frost: -8, wald: 12, wueste: 34, meer: 16, schatten: 7 }[scenery];
    const c = await createEntity('campaign', { id: seed, campaignId: seed, name: name.trim(), data: { rules, scenery, partySize: size, progress: 0, time: toTime(DEFAULT_CALENDAR, 1, 2, 1, 10), weather: { kind: scenery === 'frost' ? 'schnee' : scenery === 'schatten' ? 'nebel' : 'klar', temperature } } });
    useApp.getState().setCampaign(c.id);
    navigate(`m/kampagnen/${c.id}`, true);
    toast(`„${c.name}“ beginnt`, { tone: 'gut' });
  };
  return <Modal title="Neue Kampagne" width={760} onClose={onClose} footer={<><Button variant="geist" onClick={onClose}>Abbrechen</Button><Button variant="haupt" disabled={!name.trim() || busy} onClick={() => void save()}>Kampagne beginnen</Button></>}>
    <form className="stapel" style={{ '--s': '18px' } as any} onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <label className="feld"><span>Wie heißt deine Geschichte?</span><input className="eingabe kampagnen-name" autoFocus maxLength={80} placeholder="Zum Beispiel: Das Lied der sieben Brücken" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <fieldset className="kampagnen-wahl"><legend>Landschaft</legend>{SCENERIES.map((s) => <label key={s.id}><input type="radio" name="landschaft" checked={scenery === s.id} onChange={() => setScenery(s.id)} /><img src={landscape(s.id, seed)} alt="" /><b>{s.name}</b><small>{s.hint}</small></label>)}</fieldset>
      <div className="kampagnen-zeile"><div className="feld"><span>Regeln (im Zweifel D&D 2024)</span><Segmented label="Regeln" value={rules} onChange={setRules} options={[{ value: '2024', label: 'D&D 2024' }, { value: '2014', label: 'D&D 2014' }, { value: 'frei', label: 'Frei' }]} /></div>
        <div className="feld"><span>Spielende</span><NumberInput label="Anzahl der Spielenden" min={1} max={12} value={size} onChange={setSize} /></div></div>
    </form></Modal>;
}

function BackupHint() {
  const [last] = useSetting('sicherung:zuletzt', -1), [asleep, setAsleep] = useSetting('sicherung:ruhe', 0);
  const old = useLiveQuery(async () => { const row = await db.kv.get('sicherung:zuletzt'); const first = await db.entities.where('kind').equals('campaign').filter((e) => !e.deletedAt).first(); return !!first && Date.now() - ((row?.value as number) ?? first.createdAt) > 7 * 86_400_000; }, []);
  if (!old || Date.now() < asleep) return null;
  return <div className="kampagnen-hinweis"><Shield aria-hidden /><p>{last < 0 ? 'Du hast noch keine Sicherung.' : `Deine letzte Sicherung ist ${Math.floor((Date.now() - last) / 86_400_000)} Tage alt.`} Alles liegt nur auf diesem Gerät.</p><LinkButton size="klein" href="#/m/einstellungen/sichern">Jetzt sichern</LinkButton><Button size="klein" variant="geist" onClick={() => setAsleep(Date.now() + 3 * 86_400_000)}>Später</Button></div>;
}

export default function CampaignsView({ id, sub }: ModuleViewProps) {
  const active = useApp((s) => s.campaignId), [archive, setArchive] = useState(false), [loading, setLoading] = useState(false), [lantern, setLantern] = useState(false);
  const all = useEntities('campaign', { scope: 'ueberall', sort: (a, b) => b.updatedAt - a.updatedAt });
  if (id && id !== 'neu') return <CampaignPage id={id} tab={sub[0]} />;
  if (!all) return null;
  const main = all.find((c) => c.id === active), rest = all.filter((c) => c !== main && !c.data.archived), old = all.filter((c) => c !== main && c.data.archived);
  const example = <Button icon={Sparkles} disabled={loading} onClick={() => { setLoading(true); void loadExample().finally(() => setLoading(false)); }}>Beispielkampagne laden</Button>, own = <Button icon={Lantern} onClick={() => setLantern(true)}>Die Laterne von Eulenbach</Button>;
  return <Page className="kampagnen">
    <PageHead icon={Castle} title="Halle der Kampagnen" lead={all.length ? 'Jede Welt hat hier ihr Tor. Tritt ein, wo ihr zuletzt gespielt habt.' : undefined} actions={!!all.length && <>{own}{example}<LinkButton variant="haupt" icon={Plus} href="#/m/kampagnen/neu">Neue Kampagne</LinkButton></>} />
    {!all.length && <section className="kampagnen-held leerer"><div className="kampagnen-bild"><img src={landscape('schatten', 'halle')} alt="" /></div><div className="kampagnen-held-text"><h2>Die Halle ist noch leer</h2><p className="kampagnen-unter">Beginne deine eigene Geschichte, oder schau dir erst eine fertige an: „Die Mine von Rabengrund“ zeigt mit zwölf Szenen, zehn Personen und einem Drachen, wie alles zusammenhängt.</p><div className="reihe"><LinkButton size="gross" variant="haupt" icon={Plus} href="#/m/kampagnen/neu">Neue Kampagne</LinkButton>{own}{example}</div></div></section>}
    <BackupHint />
    {lantern && <Eulenbach onClose={() => setLantern(false)} />}
    {main && <Hero c={main} />}
    {!!rest.length && <div className="gitter kampagnen-regal">{rest.map((c) => <Card key={c.id} c={c} />)}</div>}
    {!!old.length && <><Button variant="geist" icon={Archive} style={{ alignSelf: 'flex-start' }} aria-expanded={archive} onClick={() => setArchive(!archive)}>{archive ? 'Archiv schließen' : `Archiv öffnen (${old.length})`}</Button>{archive && <div className="gitter kampagnen-regal alt">{old.map((c) => <Card key={c.id} c={c} />)}</div>}</>}
    {id === 'neu' && <NewCampaign onClose={() => navigate('m/kampagnen', true)} />}
  </Page>;
}
