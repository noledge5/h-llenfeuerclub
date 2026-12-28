import { useState } from 'react';
import { createEntity, deleteEntity, duplicateEntity, restoreEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity, useLog } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { updateEntity } from '@/core/db';
import { Button, ConfirmButton, EmptyState, IconButton, LinkButton, Page, PageHead, Segmented, Tabs, TextInput, Toggle } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Copy from '~icons/lucide/copy';
import Edit from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import Hour from '~icons/game-icons/hourglass';
import Icon from '~icons/game-icons/domino-tiles';
import Seal from '~icons/game-icons/wax-seal';
import { BriefFenster, RueckKnopf } from './Brief';
import { Kette, Probelauf } from './Editor';
import { type Automatik, legeWiederVor, type Probe, schalte, setzeAn, type Vorschlag } from './engine';
import { ausloeser, luecken } from './katalog';
import { Satz, useBriefe, useSchalter, Zeilen } from './teile';

type Ansicht = 'regeln' | 'post' | 'verlauf';
const zeit = (at: number) => new Date(at).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
const neueRegel = async (cid: Id | null) => { const e = await createEntity('automation', { name: 'Neue Regel', campaignId: cid, data: { enabled: false, confirm: false } }); navigate(`m/automatik/${e.id}`); };

export default function AutomatikView({ id, query }: ModuleViewProps) {
  const cid = useCampaignId(), e = useEntity(id), offen = useBriefe() ?? [], { pause } = useSchalter();
  const brief = e?.kind === 'proposal' ? (e as Vorschlag) : undefined, regel = e?.kind === 'automation' && !e.deletedAt ? (e as Automatik) : undefined;
  const ansicht: Ansicht = brief ? 'post' : (query.get('ansicht') as Ansicht) ?? 'regeln';
  if (!cid) return <Page><EmptyState icon={Icon} title="Erst eine Kampagne" action={<LinkButton href="#/m/kampagnen" variant="haupt">Kampagne wählen</LinkButton>}>Die Automatik hört auf das, was in deiner Kampagne geschieht.</EmptyState></Page>;
  if (regel) return <RegelSeite a={regel} />;
  return <Page className="automatik">
    <PageHead title="Automatik" icon={Icon} lead="Wenn dies geschieht, dann das. Bleibende Folgen legt sie dir immer erst vor." actions={<>
      <div className={pause ? 'au-haupt aus' : 'au-haupt'}><Toggle checked={!pause} onChange={(v) => void schalte(cid, (s) => ({ ...s, pause: !v }))}>{pause ? 'Alles pausiert' : 'Automatik läuft'}</Toggle></div><Button variant="haupt" icon={Plus} onClick={() => void neueRegel(cid)}>Neue Regel</Button></>} />
    <Tabs value={ansicht} onChange={(v) => navigate(v === 'regeln' ? 'm/automatik' : `m/automatik?ansicht=${v}`)} tabs={[{ value: 'regeln', label: 'Regeln', icon: Icon }, { value: 'post', label: 'Vorschläge', icon: Seal, count: offen.length }, { value: 'verlauf', label: 'Verlauf', icon: Hour }]} />
    {ansicht === 'regeln' && <Regeln />}{ansicht === 'post' && <Post offen={offen} zeige={brief?.id} />}{ansicht === 'verlauf' && <Verlauf />}
  </Page>;
}

function Regeln() {
  const s = useSchalter(), alle = useEntities('automation') as Automatik[] | undefined;
  if (!alle) return null;
  const eigene = alle.filter((a) => a.campaignId), fertig = alle.filter((a) => !a.campaignId).sort((a, b) => Number(b.data.enabled) - Number(a.data.enabled) || a.name.localeCompare(b.name, 'de'));
  const zeile = (a: Automatik) => { const t = ausloeser(a.data.trigger.event), I = t?.icon ?? Icon, an = s.istAn(a), fehlt = luecken(a.data).length > 0; return <li key={a.id} className={an && !s.pause ? 'au-regel an' : 'au-regel'}>
    <a href={moduleHref('automatik', a.id)}><I aria-hidden /><span><b>{a.name}</b><span className="au-satz"><Satz a={a} /></span></span></a>
    {fehlt ? <a className="au-fehlt" href={moduleHref('automatik', a.id)}>Noch unfertig</a> : <label className="schalter"><input type="checkbox" role="switch" aria-label={`${a.name} eingeschaltet`} checked={an} onChange={(ev) => void setzeAn(a, s.cid, ev.target.checked)} /><i aria-hidden /></label>}</li>; };
  return <div className="stapel" style={{ '--s': '22px' } as any}>
    <section><h2>Deine Regeln</h2>{eigene.length ? <ul className="au-regeln">{eigene.map(zeile)}</ul> : <p className="au-leer">Noch keine eigene. Fang mit „Neue Regel“ an, oder öffne eine fertige und wähle dort „Anpassen“.</p>}</section>
    <section><h2>Fertige Regeln</h2><ul className="au-regeln">{fertig.map(zeile)}</ul></section>
  </div>;
}

function RegelSeite({ a }: { a: Automatik }) {
  const s = useSchalter(), eigen = a.campaignId !== null, fehlt = luecken(a.data), [probe, setProbe] = useState<Probe>();
  const kopiere = async () => { const k = await duplicateEntity<'automation'>(a.id, { campaignId: s.cid, name: eigen ? `${a.name} (Kopie)` : a.name, tags: [], source: 'eigen' }); if (!k) return; if (!eigen) { await updateEntity<'automation'>(k.id, { data: { enabled: s.istAn(a) } }); await setzeAn(a, s.cid, false); toast('Deine eigene Fassung. Das Original ist jetzt ausgeschaltet.'); } navigate(`m/automatik/${k.id}`); };
  const weg = async () => { await deleteEntity(a.id); navigate('m/automatik'); toast(`„${a.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(a.id) } }); };
  return <Page className="automatik">
    <div className="au-regel-kopf"><IconButton icon={Back} label="Alle Regeln" onClick={() => navigate('m/automatik')} />{eigen ? <TextInput className="au-name" aria-label="Name der Regel" value={a.name} onChange={(name) => void updateEntity(a.id, { name })} /> : <h1>{a.name}</h1>}
      <div className="reihe">{!fehlt.length && <Toggle checked={s.istAn(a)} onChange={(v) => void setzeAn(a, s.cid, v)}>{s.istAn(a) ? 'Eingeschaltet' : 'Ausgeschaltet'}</Toggle>}
        {eigen ? <><IconButton icon={Copy} label="Kopieren" onClick={() => void kopiere()} /><ConfirmButton icon={Trash} onConfirm={() => void weg()}>Löschen</ConfirmButton></> : <Button variant="haupt" icon={Edit} onClick={() => void kopiere()}>Anpassen</Button>}</div></div>
    {s.pause && <p className="au-hinweis">Die ganze Automatik ist pausiert. <button type="button" className="verweis" onClick={() => void schalte(s.cid, (x) => ({ ...x, pause: false }))}>Wieder starten</button></p>}
    <p className="vorlesen au-spruch"><Satz a={a} /></p>
    {!eigen && a.summary && <p>{a.summary}</p>}
    {!!fehlt.length && <p className="au-hinweis">Damit sie laufen kann, wähle noch {fehlt.join(', ')}.</p>}
    <div className="au-flaeche"><Kette a={a} bearbeiten={eigen} probe={probe} />
    <aside>    <div className="au-fragen"><h3>Stimmung und Ansagen</h3>{eigen ? <Segmented label="Stimmung und Ansagen" value={a.data.confirm ? 'frage' : 'sofort'} onChange={(v) => void updateEntity<'automation'>(a.id, { data: { confirm: v === 'frage' } })} options={[{ value: 'sofort', label: 'Sofort ausführen' }, { value: 'frage', label: 'Auch erst vorlegen' }]} /> : <b>{a.data.confirm ? 'Werden erst vorgelegt' : 'Laufen sofort'}</b>}<p>Musik, Klang, Effekte, Würfe und Zettel an dich. Alles, was Einträge verändert, wartet immer auf dein Ja.</p></div>
    <Probelauf a={a} cid={s.cid} probe={probe} setProbe={setProbe} /></aside></div>
  </Page>;
}

function Post({ offen, zeige }: { offen: Vorschlag[]; zeige?: Id }) {
  const fertig = useBriefe('fertig') ?? [], [auf, setAuf] = useState<Id | null>(offen.some((v) => v.id === zeige) ? zeige! : null);
  return <div className="stapel" style={{ '--s': '22px' } as any}>
    {!offen.length ? <EmptyState icon={Seal} title="Nichts zu entscheiden" action={<LinkButton href={moduleHref('automatik')}>Regeln ansehen</LinkButton>}>Löst eine Regel etwas Bleibendes aus, liegt es hier als Brief, bis du es annimmst oder verwirfst.</EmptyState>
      : <ul className="au-briefe">{offen.map((v) => <li key={v.id} className={v.data.gross ? 'gross' : ''}><button type="button" onClick={() => setAuf(v.id)}><Seal aria-hidden /><span><b>{v.name}</b><span>{v.data.reason}</span><small>{v.data.actions.length} {v.data.actions.length === 1 ? 'Folge' : 'Folgen'}, {zeit(v.createdAt)}</small></span></button></li>)}</ul>}
    {!!fertig.length && <section><h2>Entschieden</h2><div className="au-akten">{fertig.slice(0, 25).map((v) => <details key={v.id} open={v.id === zeige}><summary><b>{v.name}</b><span className="leise">{v.data.status === 'angenommen' ? `${v.data.actions.filter((a) => a.on).length} übernommen` : 'verworfen'}, {zeit(v.updatedAt)}</span></summary><Zeilen v={v} /><div className="reihe">{v.data.status === 'angenommen' ? <RueckKnopf id={v.id} /> : <Button size="klein" onClick={() => void legeWiederVor(v.id)}>Wieder vorlegen</Button>}</div></details>)}</div></section>}
    {auf && <BriefFenster start={auf} onClose={() => setAuf(null)} />}
  </div>;
}

function Verlauf() {
  const log = useLog({ type: 'automatik', limit: 120 }), regeln = useEntities('automation', { scope: 'alle' }) ?? [];
  if (!log) return null;
  if (!log.length) return <EmptyState icon={Hour} title="Noch nichts gelaufen" action={<LinkButton href={moduleHref('automatik')}>Regeln ansehen</LinkButton>}>Hier steht später, welche Regel wann angeschlagen hat und was daraus wurde.</EmptyState>;
  return <ol className="au-verlauf">{log.map((l) => { const a = regeln.find((r) => r.id === l.payload?.automationId); return <li key={l.id} className={l.payload?.ergebnis}><time>{zeit(l.at)}</time><div><b>{a ? <a href={moduleHref('automatik', a.id)}>{l.payload.name}</a> : l.payload?.name}</b>{l.payload?.wenn && <span>Weil {l.payload.wenn}</span>}</div><span>{l.text}</span></li>; })}</ol>;
}
