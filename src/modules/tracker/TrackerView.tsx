import { useEffect, useMemo, useState } from 'react';
import { formatDate, formatTime } from '@/core/clock';
import { createEntity, deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, TrackerData } from '@/core/types';
import { Button, Chip, ConfirmButton, Drawer, EmptyState, Field, IconButton, LinkButton, Modal, NumberInput, Page, PageHead, Segmented, Select, Tabs, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/sands-of-time';
import Eye from '~icons/lucide/eye';
import Edit from '~icons/lucide/pencil';
import Minus from '~icons/lucide/minus';
import Pause from '~icons/lucide/pause';
import Play from '~icons/lucide/play';
import Plus from '~icons/lucide/plus';
import Reset from '~icons/lucide/rotate-ccw';
import Trash from '~icons/lucide/trash-2';
import { anteil, FARBEN, KATEGORIEN, mitEinheit, rest, SCHRITTE, schrittOf, type Takt, taktOf, VORLAGEN, type Vorlage } from './logic';
import { echtzeit, patchTracker, resetTracker, setTracker } from './service';
import { Anzeige, Ritualuhr } from './Uhr';
import { Werte } from './Werte';
import { schrittweite, TAKT_TEXT, TrackerZeile } from './Zeile';

type Tracker = Entity<'tracker'>;
const STILE = [{ value: 'uhr' as const, label: 'Uhr' }, { value: 'balken' as const, label: 'Balken' }, { value: 'punkte' as const, label: 'Punkte' }, { value: 'countdown' as const, label: 'Countdown' }, { value: 'prozent' as const, label: 'Prozent' }];

export default function TrackerView({ id, query }: ModuleViewProps) {
  const campaign = useCampaign(), list = useEntities('tracker', { scope: 'kampagne' }) as Tracker[] | undefined;
  const [edit, setEdit] = useState(false), [neu, setNeu] = useState(query.get('neu') === '1'), [kat, setKat] = useState(''), [finale, setFinale] = useSetting('tracker:finale', true);
  const tab = query.get('ansicht') === 'werte' ? 'werte' : 'uhren';
  useEffect(() => { if (query.get('neu') === '1') setNeu(true); }, [query]);
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => anteil(b.data) - anteil(a.data) || b.updatedAt - a.updatedAt), [list]);
  const cats = [...new Set(sorted.map((t) => t.data.category || 'Sonstiges'))].sort((a, b) => KATEGORIEN.indexOf(a) - KATEGORIEN.indexOf(b));
  const main = sorted.find((t) => t.id === id) ?? sorted[0], shown = kat ? sorted.filter((t) => (t.data.category || 'Sonstiges') === kat) : sorted;
  if (!campaign) return <Page><EmptyState icon={Icon} title="Keine Kampagne offen" action={<LinkButton href="#/m/kampagnen" variant="haupt">Kampagne wählen</LinkButton>} /></Page>;
  return <Page>
    <PageHead icon={Icon} title="Tracker" lead="Wie nah ist das Unheil?" actions={<><Toggle checked={finale} onChange={setFinale}>Große Szene, wenn etwas voll ist</Toggle><Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Neuer Tracker</Button></>} />
    <Tabs value={tab} onChange={(v) => navigate(v === 'werte' ? 'm/tracker?ansicht=werte' : 'm/tracker')} tabs={[{ value: 'uhren', label: 'Uhren und Fristen', count: list?.length }, { value: 'werte', label: 'Alle Werte' }]} />
    {tab === 'werte' ? <Werte /> : !list ? <div className="laden" /> : !main ? <EmptyState icon={Icon} title="Noch tickt nichts" action={<Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Ersten Tracker anlegen</Button>}>Rituale, Verdacht, Vertrauen, einstürzende Höhlen: Was sich langsam füllt oder abläuft, gehört hierher.</EmptyState>
      : <div className="tr-buehne">
        <Haupt t={main} onEdit={() => setEdit(true)} />
        <div className="tr-liste">{cats.length > 1 && <div className="tr-kategorien" role="group" aria-label="Kategorie"><button type="button" aria-pressed={!kat} onClick={() => setKat('')}>Alle</button>{cats.map((c) => <button key={c} type="button" aria-pressed={kat === c} onClick={() => setKat(c)}>{c}</button>)}</div>}
          {shown.slice(0, 200).map((t) => <TrackerZeile key={t.id} t={t} active={t.id === main.id} onOpen={() => { navigate(`m/tracker/${t.id}`, true); document.querySelector('.tr-haupt')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }} />)}</div>
      </div>}
    {neu && <Neu campaign={campaign} onClose={() => { setNeu(false); if (query.get('neu')) navigate('m/tracker', true); }} />}
    {edit && main && <Bearbeiten t={main} onClose={() => setEdit(false)} />}
  </Page>;
}

/** The stage: one tracker large. */
function Haupt({ t, onEdit }: { t: Tracker; onEdit: () => void }) {
  const d = t.data, step = schrittweite(d.max), takt = taktOf(d), th = [...(d.thresholds ?? [])].sort((a, b) => a.at - b.at);
  const wann = takt === 'spielzeit' && d.dueTime != null && rest(d) > 0 ? `Endet am ${formatDate(d.dueTime)} um ${formatTime(d.dueTime)}` : takt === 'echtzeit' ? (d.ende ? 'Läuft in echten Minuten' : 'Echte Minuten, angehalten') : `Zählt ${TAKT_TEXT[takt]}`;
  return <section className="tr-haupt" aria-label={t.name}>
    <header><div><h2>{t.name}</h2><p>{d.category || 'Sonstiges'} · {wann}</p></div>{t.visibility === 'players' && <Chip icon={Eye} color="var(--gut)">Für alle sichtbar</Chip>}<Button size="klein" icon={Edit} onClick={onEdit}>Einrichten</Button></header>
    <Ritualuhr data={d} size="min(100%, 430px)" name={t.name} onSet={(v) => void setTracker(t.id, v)} />
    <div className="tr-steuer"><Button size="gross" icon={Minus} aria-label="Verringern" disabled={d.value <= 0} onClick={() => void setTracker(t.id, (v) => v - step)}>{step > 1 ? step : 'Zurück'}</Button><Button size="gross" variant="haupt" icon={Plus} aria-label="Erhöhen" disabled={d.value >= d.max} onClick={() => void setTracker(t.id, (v) => v + step)}>{step > 1 ? step : 'Weiter'}</Button>
      {takt === 'echtzeit' && rest(d) > 0 && <Button size="gross" icon={d.ende ? Pause : Play} onClick={() => void echtzeit(t.id, !d.ende)}>{d.ende ? 'Anhalten' : 'Starten'}</Button>}<ConfirmButton size="gross" variant="geist" icon={Reset} ask="Auf Anfang?" onConfirm={() => void resetTracker(t.id)}>Zurücksetzen</ConfirmButton></div>
    <div className="tr-unten">
      <div><h3>Was geschieht</h3>{th.length ? <ol className="tr-schwellen">{th.map((x, i) => <li key={i} className={x.done ? 'um' : ''}><b>{d.style === 'countdown' ? `noch ${d.max - x.at}` : x.at}</b>{x.text || 'Ohne Text'}</li>)}</ol> : <p className="leise">Noch keine Schwellen. Unter „Einrichten“ legst du fest, was bei welchem Stand passiert.</p>}</div>
      <div><h3>Verlauf</h3>{d.verlauf?.length ? <ul className="tr-verlauf">{d.verlauf.slice(0, 8).map((v) => <li key={v.at + ':' + v.to}><time>{new Date(v.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</time><b>{v.from} → {v.to}</b><span>{v.grund ?? 'Von Hand'}</span></li>)}</ul> : <p className="leise">Noch hat sich nichts bewegt.</p>}</div>
    </div>
  </section>;
}

async function anlegen(v: Vorlage, campaign: Entity<'campaign'>) {
  const d = v.data, due = d.takt === 'spielzeit' ? campaign.data.time + (d.max ?? 6) * (d.schritt ?? 1440) : undefined;
  return createEntity('tracker', { name: v.name.trim() || 'Neuer Tracker', campaignId: campaign.id, data: { ...d, value: 0, dueTime: due, thresholds: d.thresholds ?? [], verlauf: [] } });
}
function Neu({ campaign, onClose }: { campaign: Entity<'campaign'>; onClose: () => void }) {
  const [v, setV] = useState<Vorlage>({ name: '', data: { style: 'uhr', max: 6, category: 'Story', color: FARBEN[0] } });
  const make = async () => { const e = await anlegen(v, campaign); onClose(); setTimeout(() => navigate(`m/tracker/${e.id}`, true)); };
  const d = v.data as TrackerData;
  return <Modal title="Neuer Tracker" onClose={onClose} width={720} footer={<Button variant="haupt" icon={Plus} onClick={() => void make()}>Anlegen</Button>}>
    <div className="stapel" style={{ '--s': '16px' } as any}>
      <div className="tr-vorlagen">{VORLAGEN.map((x) => <button key={x.name} type="button" aria-pressed={v.name === x.name} onClick={() => setV({ name: x.name, data: { ...x.data } })}><b>{x.name}</b><Anzeige name={x.name} data={{ thresholds: [], ...x.data, value: Math.round((x.data.max ?? 6) * .6) } as TrackerData} /></button>)}</div>
      <Field label="Was verfolgst du?"><input className="eingabe" autoFocus value={v.name} placeholder="Zum Beispiel: Die Brücke gibt nach" onChange={(e) => setV({ ...v, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') void make(); }} /></Field>
      <Formular d={d} patch={(p) => setV((o) => ({ ...o, data: { ...o.data, ...p } }))} />
    </div>
  </Modal>;
}
function Formular({ d, patch }: { d: TrackerData; patch: (p: Partial<TrackerData>) => void }) {
  const takt = taktOf(d), zeit = takt === 'spielzeit' || takt === 'echtzeit';
  const setTakt = (t: Takt) => patch({ takt: t, ...(t === 'runde' ? { unit: 'Runden' } : t === 'spielzeit' ? { unit: 'Tage', schritt: 1440 } : t === 'echtzeit' ? { unit: 'Minuten', schritt: 1 } : {}) });
  return <>
    <Field label="Aussehen"><Segmented label="Aussehen" value={d.style} options={STILE} onChange={(style) => patch({ style, ...(style === 'prozent' ? { max: 100, unit: '' } : d.max === 100 && style !== 'balken' ? { max: style === 'punkte' ? 5 : 6 } : {}) })} /></Field>
    <div className="tr-felder">{d.style !== 'prozent' && <Field label={d.style === 'countdown' ? 'Dauer' : 'Voll bei'}><NumberInput label="Voll bei" value={d.max} min={1} max={999} onChange={(max) => patch({ max: Math.round(max) })} /></Field>}
      {zeit ? takt === 'spielzeit' && <Field label="Einheit"><Select label="Einheit" value={String(schrittOf(d))} options={SCHRITTE.map((s) => ({ value: String(s.min), label: s.name }))} onChange={(v) => patch({ schritt: Number(v), unit: SCHRITTE.find((s) => s.min === Number(v))!.name })} /></Field> : d.style !== 'prozent' && <Field label="Einheit"><TextInput value={d.unit} placeholder="keine" onChange={(unit) => patch({ unit })} /></Field>}
      <Field label="Kategorie"><Select label="Kategorie" value={d.category ?? 'Sonstiges'} options={KATEGORIEN.map((k) => ({ value: k, label: k }))} onChange={(category) => patch({ category })} /></Field>
      <Field label="Zählt weiter"><Select<Takt> label="Zählt weiter" value={takt} onChange={setTakt} options={[{ value: 'hand', label: 'Von Hand' }, { value: 'runde', label: 'Jede Kampfrunde' }, { value: 'spielzeit', label: 'Mit der Spielzeit' }, { value: 'echtzeit', label: 'In echten Minuten' }]} /></Field></div>
    <div className="feld"><span>Farbe</span><div className="tr-farben">{FARBEN.map((f) => <button key={f} type="button" aria-label={`Farbe ${f.slice(6, -1)}`} aria-pressed={(d.color ?? FARBEN[0]) === f} style={{ background: f }} onClick={() => patch({ color: f })} />)}</div></div>
  </>;
}
function Bearbeiten({ t, onClose }: { t: Tracker; onClose: () => void }) {
  const d = t.data, th = d.thresholds ?? [], patch = (p: Partial<TrackerData>) => void patchTracker(t.id, p), cd = d.style === 'countdown';
  const setTh = (i: number, p: object) => patch({ thresholds: th.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  return <Drawer title="Tracker einrichten" onClose={onClose} width={500}><div className="stapel" style={{ '--s': '16px' } as any}>
    <Field label="Name"><TextInput value={t.name} onChange={(name) => void updateEntity(t.id, { name: name || 'Ohne Namen' })} /></Field>
    <Formular d={d} patch={patch} />
    <Toggle checked={t.visibility === 'players'} onChange={(v) => void updateEntity(t.id, { visibility: v ? 'players' : 'dm' })}>Die Spielenden dürfen den Stand sehen</Toggle>
    <Toggle checked={t.favorite} onChange={(favorite) => void updateEntity(t.id, { favorite })}>Im Fenster immer oben</Toggle>
    <div className="stapel"><h3>Was geschieht wann</h3>
      {th.map((x, i) => <div key={i} className="tr-schwelle"><span>{cd ? 'noch' : 'bei'}</span><NumberInput plain label={cd ? 'Verbleibend' : 'Stand'} min={cd ? 0 : 1} max={d.max} value={cd ? d.max - x.at : x.at} onChange={(v) => setTh(i, { at: cd ? d.max - v : v })} /><TextInput aria-label="Was geschieht" placeholder="Der Boden bebt" value={x.text} onChange={(text) => setTh(i, { text })} />{x.done && <Button size="klein" variant="geist" title="Schon ausgelöst: wieder scharf stellen" onClick={() => setTh(i, { done: false })}>Erneut</Button>}<IconButton size="klein" icon={Trash} label="Schwelle entfernen" onClick={() => patch({ thresholds: th.filter((_, j) => j !== i) })} /></div>)}
      <Button icon={Plus} onClick={() => patch({ thresholds: [...th, { at: Math.min(d.max, Math.max(1, Math.ceil(d.value) + 1, ...th.map((x) => x.at + 1))), text: '' }] })}>Schwelle hinzufügen</Button>
      <p className="leise">Jede Schwelle meldet sich einmal. {mitEinheit(d.max, d.unit)} ist das Ende.</p></div>
    <ConfirmButton icon={Trash} onConfirm={() => { void deleteEntity(t.id); onClose(); navigate('m/tracker', true); toast(`${t.name} liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => { void restoreEntity(t.id); } } }); }}>Löschen</ConfirmButton>
  </div></Drawer>;
}
