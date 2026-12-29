import { Suspense, useEffect, useState } from 'react';
import { useEntities, useEntity, useSetting } from '@/core/hooks';
import { setStage, type StageState, useStage } from '@/core/stage';
import { navigate } from '@/core/router';
import { toast, useApp } from '@/core/store';
import { loadTable, showGame } from '@/modules/raetsel/kneipe/tisch';
import type { Id, Kind } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityPicker, Field, IconButton, ImagePicker, Meter, Modal, Page, PageHead, Panel, Select, TextArea, TextInput, Toggle } from '@/ui';
import Beer from '~icons/game-icons/beer-stein';
import Table from '~icons/game-icons/round-table';
import Bell from '~icons/lucide/bell-ring';
import Black from '~icons/lucide/monitor-off';
import Copy from '~icons/lucide/copy';
import Hand from '~icons/lucide/hand';
import ImageIcon from '~icons/lucide/image';
import Kick from '~icons/lucide/user-x';
import MapIcon from '~icons/lucide/map';
import Mask from '~icons/lucide/message-circle';
import Pause from '~icons/lucide/pause';
import Projector from '~icons/lucide/projector';
import Puzzle from '~icons/lucide/puzzle';
import Shop from '~icons/lucide/store';
import Castle from '~icons/lucide/castle';
import Galleon from '~icons/game-icons/galleon';
import Scroll from '~icons/lucide/scroll-text';
import Send from '~icons/lucide/send';
import Settings from '~icons/lucide/settings';
import Title from '~icons/lucide/sparkles';
import { showShop } from '@/modules/handel/aktionen';
import { showPuzzle } from '@/modules/raetsel/store';
import { CHAT, RUNDE } from './boot';
import { Auftritte } from './Auftritte';
import { Buehne, Filmbuehne, MapView } from './Buehne';
import { fernVon } from './fern';
import { useBuehne } from './lokal';
import { TischRegie } from './Tischplatte';
import { openBeamer } from './manifest';
import { rechteVon, zaehle } from './projektion';
import { qrPath } from './qr';
import { type ChatMsg, RECHTE_TEXT, type Runde, type Teilnehmer } from './typen';
import { aendereRunde, beendeRunde, beitrittsAdresse, fernAdresse, gibZettel, rufeAlle, schreibe, starteRunde, useNetz, verbergeFern, wirfRaus, zeigeFern } from './verwaltung';
import Globe from '~icons/game-icons/globe';
import { zeigeWelt } from '@/modules/welt/wandel/taten';
import './spieler.css';

const zeige = (p: Partial<StageState>) => setStage({ entityId: null, assetId: null, title: undefined, text: undefined, camera: null, ...p });

export default function SpielerView() {
  const [r] = useSetting<Runde | null>(RUNDE, null);
  return <Page>
    <PageHead title="Spieler" icon={Table} lead="Oben im Bild siehst du genau das, was die Gruppe sieht" actions={<Button variant="haupt" icon={Projector} onClick={openBeamer}>Beamer öffnen</Button>} />
    <div className="rd-pult"><div className="stapel" style={{ '--s': '16px' } as any}><Regie /><Auftritte />{r?.aktiv && <Gespraech runde={r} />}</div><div className="stapel" style={{ '--s': '16px' } as any}>{r?.aktiv ? <Offen runde={r} /> : <Zu alt={r} />}</div></div>
  </Page>;
}

// ------------------------------------------------------------------ what the group sees
type Art = 'bild' | 'handout' | 'dialog' | 'raetsel' | 'laden' | 'festung' | 'schiff';
function Regie() {
  const campaignId = useApp((s) => s.campaignId), view = useBuehne(campaignId), stage = useStage(), maps = useEntities('map', { scope: 'kampagne' }) ?? [];
  const [wahl, setWahl] = useState<Art | null>(null), mapId = stage.mapId && maps.some((m) => m.id === stage.mapId) ? stage.mapId : maps[0]?.id, m = stage.mode;
  return <>
    <div className="rd-rahmen"><div role="img" aria-label="Das sieht die Gruppe">{view && <Buehne view={view} moving={false} karte={view.replay && Filmbuehne ? <Suspense fallback={null}><Filmbuehne key={view.replay.id} {...view.replay} /></Suspense> : view.mapId && MapView ? <Suspense fallback={null}><MapView mapId={view.mapId} role="spieler" interactive={false} /></Suspense> : undefined} />}</div></div>
    <div className="rd-schalter" role="group" aria-label="Bühne">
      <Button icon={Title} pressed={m === 'titel'} onClick={() => void zeige({ mode: 'titel' })}>Titel</Button>
      <Button icon={MapIcon} pressed={m === 'karte'} disabled={!mapId} title={mapId ? undefined : 'Lege zuerst auf dem Spieltisch eine Karte an'} onClick={() => void zeige({ mode: 'karte', mapId })}>Karte</Button>
      <Button icon={ImageIcon} pressed={m === 'bild'} onClick={() => setWahl('bild')}>Bild</Button>
      <Button icon={Scroll} pressed={m === 'handout'} onClick={() => setWahl('handout')}>Handout</Button>
      <Button icon={Mask} pressed={m === 'dialog'} onClick={() => setWahl('dialog')}>Gespräch</Button>
      <Button icon={Puzzle} pressed={m === 'raetsel'} onClick={() => setWahl('raetsel')}>Rätsel</Button>
      <Button icon={Beer} pressed={m === 'spiel'} onClick={() => void (async () => { if (await loadTable(campaignId)) await showGame(); else navigate('m/raetsel?ansicht=spiele'); })()}>Kneipenspiel</Button>
      <Button icon={Shop} pressed={m === 'laden'} onClick={() => setWahl('laden')}>Laden</Button>
      <Button icon={Castle} pressed={m === 'festung'} onClick={() => setWahl('festung')}>Festung</Button>
      <Button icon={Galleon} pressed={m === 'schiff'} onClick={() => setWahl('schiff')}>Schiff</Button>
      <Button icon={Globe} pressed={m === 'welt'} onClick={() => void (async () => { if (!(await zeigeWelt(campaignId))) navigate('m/welt?ansicht=karte'); })()}>Weltkarte</Button>
      <Button icon={Pause} pressed={m === 'pause'} onClick={() => void zeige({ mode: 'pause' })}>Pause</Button>
      <Button icon={Black} pressed={m === 'schwarz'} onClick={() => void zeige({ mode: 'schwarz' })}>Schwarz</Button>
    </div>
    <div className="reihe">
      {m === 'karte' && maps.length > 1 && <span><Select label="Karte" value={mapId} onChange={(id) => void zeige({ mode: 'karte', mapId: id })} options={maps.map((x) => ({ value: x.id, label: x.name }))} /></span>}
      <Toggle checked={stage.showInitiative} onChange={(v) => void setStage({ showInitiative: v })}>Reihenfolge im Kampf</Toggle><Toggle checked={stage.showDice} onChange={(v) => void setStage({ showDice: v })}>Offene Würfe</Toggle>
    </div>
    {m === 'karte' && mapId && <TischRegie mapId={mapId} />}
    <p className="leise">So kommt das Bild auf Fernseher oder Beamer: Kabel anschließen, Windows-Taste und P drücken, „Erweitern“ wählen. Dann hier auf „Beamer öffnen“ klicken, das neue Fenster hinüberziehen und F drücken. Geheimes erscheint dort nie.</p>
    {wahl && <Zeigen art={wahl} onClose={() => setWahl(null)} />}
  </>;
}
const LEER: Record<Exclude<Art, 'bild'>, { kind: Kind; title: string; make: string; to: string }> = {
  handout: { kind: 'handout', title: 'Noch kein Handout', make: 'Handout anlegen', to: 'handouts' }, dialog: { kind: 'npc', title: 'Noch keine Person', make: 'Person anlegen', to: 'personen' }, raetsel: { kind: 'puzzle', title: 'Noch kein Rätsel', make: 'Rätsel bauen', to: 'raetsel' },
  laden: { kind: 'shop', title: 'Noch kein Laden', make: 'Laden eröffnen', to: 'handel' }, festung: { kind: 'stronghold', title: 'Noch keine Festung', make: 'Festung gründen', to: 'festungen' }, schiff: { kind: 'ship', title: 'Noch kein Schiff', make: 'Schiff anschaffen', to: 'schiffe' },
};
function Zeigen({ art, onClose }: { art: Art; onClose: () => void }) {
  const [id, setId] = useState<Id | null>(null), [text, setText] = useState(''), [title, setTitle] = useState(''), leer = art === 'bild' ? null : LEER[art], gibt = useEntities(leer?.kind ?? 'handout'), textlos = art !== 'bild' && art !== 'dialog';
  const go = () => { if (art === 'raetsel') void showPuzzle(id!); else if (art === 'laden') void showShop(id!); else void zeige({ mode: art, ...(art === 'bild' ? { assetId: id } : { entityId: id }), title: title || undefined, text: text || undefined }); onClose(); };
  return <Modal title={art === 'bild' ? 'Bild zeigen' : art === 'handout' ? 'Handout zeigen' : { raetsel: 'Rätsel vorlegen', laden: 'Einen Laden betreten', festung: 'Festung zeigen', schiff: 'Schiff oder Wagen zeigen', dialog: 'Jemand spricht' }[art]} onClose={onClose} footer={<Button variant="haupt" disabled={!id} onClick={go}>Der Gruppe zeigen</Button>}>
    <div className="stapel" style={{ minHeight: art === 'bild' ? undefined : 330 }}>
      {!leer ? <ImagePicker value={id} onChange={(x) => setId(x ?? null)} height={240} /> : gibt?.length === 0 ? <EmptyState title={leer.title} action={<Button onClick={() => { onClose(); navigate(`m/${leer.to}`); }}>{leer.make}</Button>}>Leg zuerst etwas an, dann kannst du es hier zeigen.</EmptyState> : <EntityPicker kind={leer.kind} value={id} onChange={setId} allowCreate={false} />}
      {art === 'raetsel' && <p className="leise">Alle sehen das Gerät auf dem Beamer und auf dem Handy und bedienen es gemeinsam. Die Lösung bleibt bei dir. Hinweise gibst du unter „Rätsel & Fallen“ frei.</p>}
      {art === 'laden' && <p className="leise">Alle sehen die Regale mit den Preisen von heute. Auf dem Handy merken sie Waren vor, du verkaufst sie unter „Handel & Handwerk“.</p>}
      {!textlos && <Field label={art === 'bild' ? 'Überschrift' : 'Anderer Name'} hint={art === 'dialog' ? 'Leer lassen für den echten Namen. Mit anderem Namen bleiben Name und Beruf verborgen.' : undefined}><TextInput value={title} onChange={setTitle} wait={0} /></Field>}
      {!textlos && <Field label={art === 'bild' ? 'Text darunter' : 'Was die Person sagt'}><TextArea rows={3} value={text} onChange={setText} /></Field>}
    </div></Modal>;
}

// ------------------------------------------------------------------ the round
function Zu({ alt }: { alt: Runde | null }) {
  const [server, setServer] = useState(alt?.server ?? ''), [busy, setBusy] = useState(false), [fehler, setFehler] = useState(''), [auf, setAuf] = useState(!!alt?.server);
  const go = async () => { setBusy(true); setFehler(''); try { await starteRunde(server.trim()); } catch (e) { setFehler((e as Error).message); setAuf(true); } setBusy(false); };
  return <Panel title="Runde mit Handys" icon={Table}><div className="stapel" style={{ '--s': '14px' } as any}>
    <p>Freiwillig: Alle sehen auf dem eigenen Handy ihren Bogen und die Karte und würfeln dort. Mit Papier und echten Würfeln spielt es sich genauso gut.</p>
    <Button variant="haupt" size="gross" disabled={busy} onClick={() => void go()}>{busy ? 'Ich suche den Server …' : 'Runde öffnen'}</Button>
    {fehler && <div className="geheim" role="alert"><b>{fehler}</b> Ohne Server bleibt der Beamer. Er braucht nur diesen Rechner.</div>}
    <details className="rd-einrichten" open={auf} onToggle={(e) => setAuf(e.currentTarget.open)}><summary>Zum ersten Mal? So richtest du es ein</summary><div className="stapel" style={{ '--s': '14px' } as any}>
    <p>Damit die Handys mitspielen können, läuft auf diesem Computer ein kleines Zusatzprogramm, der Server. Am besten richtet es jemand ein, der sich ein bisschen auskennt.</p>
    <Field label="Adresse des Servers" hint="Leer lassen, wenn du diese Seite vom Server geöffnet hast."><TextInput value={server} onChange={setServer} wait={0} placeholder="zum Beispiel 192.168.178.20:8787" /></Field>
    <h4>Den Server starten</h4>
    <ol className="rd-schritte"><li>Im Projektordner <code>npm run build</code> und danach <code>npm run server</code></li><li>Hier im Browser <code>http://localhost:8787</code> öffnen. Deine Kampagnen liegen je Adresse getrennt: nimm sie über Einstellungen, Sichern mit.</li><li>Alle Handys ins selbe WLAN, dann den QR-Code zeigen</li></ol>
    <p className="leise">Deine Daten bleiben in diesem Browser. Der Server reicht nur weiter, was die Spielenden sehen dürfen, und speichert nichts auf der Festplatte.</p></div></details>
  </div></Panel>;
}
function Offen({ runde: r }: { runde: Runde }) {
  const netz = useNetz(), url = beitrittsAdresse(r), qr = r.code ? qrPath(url) : null, leute = Object.values(r.teilnehmer).filter((t) => !t.fern).sort((a, b) => (a.hand ?? Infinity) - (b.hand ?? Infinity) || a.seit - b.seit), [regeln, setRegeln] = useState(false);
  return <>
    <Panel title="Einladung" icon={Table} actions={<Button size="klein" icon={Bell} onClick={() => { if (rufeAlle()) toast('Alle Handys klingeln.', { tone: 'gut' }); }}>Alle zusammenrufen</Button>}>
      <div className="stapel" style={{ '--s': '14px' } as any}>
        {netz.zustand !== 'offen' && <p className="rd-band">{netz.abgeloest ? 'Diese Runde läuft in einem anderen Fenster.' : 'Der Server ist nicht erreichbar. Ich versuche es weiter.'}</p>}
        <div className="rd-code">{qr ? <svg className="qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR-Code zum Beitreten"><path d={qr.d} fill="#000" shapeRendering="crispEdges" /></svg> : <span />}
          <div className="stapel" style={{ '--s': '6px' } as any}><strong>{r.code || '…'}</strong><span className="adr">{url}</span><span><Button size="klein" icon={Copy} onClick={() => { const p = navigator.clipboard?.writeText(url); if (p) void p.then(() => toast('Adresse kopiert.')); else toast('Dieser Browser erlaubt hier kein Kopieren. Markiere die Adresse.', { tone: 'warnung' }); }}>Kopieren</Button></span></div></div>
        <div className="reihe"><Button size="klein" icon={Settings} onClick={() => setRegeln(!regeln)} pressed={regeln}>Rechte für alle</Button><span className="rechts"><ConfirmButton size="klein" ask="Alle trennen?" onConfirm={() => void beendeRunde()}>Runde beenden</ConfirmButton></span></div>
        {regeln && <div className="stapel" style={{ '--s': '4px' } as any}><Toggle checked={r.freieWahl} onChange={(v) => void aendereRunde((x) => ({ ...x, freieWahl: v }))}>Figur selbst wählen</Toggle>{RECHTE_TEXT.map((x) => <Toggle key={x.id} checked={rechteVon(r)[x.id]} onChange={(v) => void aendereRunde((y) => ({ ...y, rechte: { ...y.rechte, [x.id]: v } }))}>{x.name}: <span className="leise">{x.text}</span></Toggle>)}</div>}
      </div></Panel>
    <Panel title={`Am Tisch (${leute.filter((t) => t.online && t.bereit).length} von ${leute.filter((t) => t.online).length} bereit)`}>
      {leute.length ? <div className="rd-leute">{leute.map((t) => <Person key={t.id} t={t} runde={r} />)}</div> : <p className="leise">Noch niemand da. Zeig den QR-Code auf dem Beamer oder sag den Code an.</p>}</Panel>
    <Fernbedienung runde={r} />
    <Abstimmung runde={r} />
  </>;
}
/** The QR code holds a key, so it stands here only and never on the beamer. */
function Fernbedienung({ runde: r }: { runde: Runde }) {
  const f = fernVon(r), qr = r.fernKey && r.code ? qrPath(fernAdresse(r)) : null;
  useEffect(() => () => void verbergeFern(), []);
  return <Panel title="Fernbedienung" actions={f && <ConfirmButton size="klein" ask="Handy trennen?" onConfirm={() => void wirfRaus(f.id)}>Trennen</ConfirmButton>}><div className="stapel">
    {f ? <p><i className={`rd-punkt ${f.online ? 'bereit' : ''}`} /> {f.online ? 'Dein Handy ist gekoppelt.' : 'Dein Handy ist gekoppelt, aber gerade nicht da.'}</p> : <p>Reihenfolge, Lebenspunkte, Werte der Monster, Bühne, Musik und verdeckte Würfe auf deinem eigenen Handy.</p>}
    {qr ? <><div className="rd-code"><svg className="qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR-Code für die Fernbedienung"><path d={qr.d} fill="#000" shapeRendering="crispEdges" /></svg><p>Nur für dich: Wer diesen Code scannt, sieht alles Geheime. Er gilt ein einziges Mal.</p></div><Button size="klein" onClick={() => void verbergeFern()}>Code verbergen</Button></> : <span><Button onClick={() => void zeigeFern()}>{f ? 'Anderes Handy koppeln' : 'Mein Handy koppeln'}</Button></span>}
  </div></Panel>;
}
function Person({ t, runde }: { t: Teilnehmer; runde: Runde }) {
  const [auf, setAuf] = useState(false), helden = useEntities('character', { scope: 'kampagne' }) ?? [], held = useEntity(t.characterId), rechte = rechteVon(runde, t), [zettel, setZettel] = useState<Id | null>(null), [text, setText] = useState('');
  const setze = (p: Partial<Teilnehmer>) => void aendereRunde((r) => ({ ...r, teilnehmer: { ...r.teilnehmer, [t.id]: { ...r.teilnehmer[t.id], ...p } } }));
  return <article className={`rd-person${t.hand ? ' meldet' : ''}`}>
    <i className={`rd-punkt ${t.online ? (t.bereit ? 'bereit' : 'da') : ''}`} title={t.online ? (t.bereit ? 'Bereit' : 'Verbunden') : 'Getrennt'} />
    <div><b>{t.name}</b><small>{!t.online ? 'getrennt, ' : ''}{held ? `spielt ${held.name}` : 'noch ohne Figur'}</small></div>
    <div className="reihe">{t.hand && <Button size="klein" icon={Hand} onClick={() => setze({ hand: null })}>Drannehmen</Button>}<IconButton size="klein" icon={Settings} label={`${t.name} verwalten`} pressed={auf} onClick={() => setAuf(!auf)} /></div>
    {auf && <div className="mehr stapel" style={{ '--s': '10px' } as any}>
      <Field label="Figur"><Select value={t.characterId} empty="Keine" onChange={(id) => void aendereRunde((r) => ({ ...r, teilnehmer: Object.fromEntries(Object.values(r.teilnehmer).map((x) => [x.id, x.id === t.id ? { ...x, characterId: id || null } : id && x.characterId === id ? { ...x, characterId: null } : x])) }))} options={helden.map((h) => ({ value: h.id, label: h.name }))} /></Field>
      <div>{RECHTE_TEXT.map((x) => <div key={x.id}><Toggle checked={rechte[x.id]} onChange={(v) => setze({ rechte: { ...t.rechte, [x.id]: v } })}>{x.name}</Toggle></div>)}</div>
      <form className="reihe" onSubmit={(e) => { e.preventDefault(); void schreibe(text, t.id); setText(''); }}><input className="eingabe" style={{ flex: 1 }} aria-label={`Geheime Nachricht an ${t.name}`} placeholder="Geheime Nachricht" value={text} onChange={(e) => setText(e.target.value)} /><IconButton icon={Send} label="Senden" type="submit" /></form>
      <Field label="Handout nur für diese Person"><EntityPicker kind="handout" value={zettel} onChange={setZettel} allowCreate={false} /></Field>
      <div className="reihe"><Button size="klein" disabled={!zettel} onClick={() => { void gibZettel(t.id, zettel!); toast(`${t.name} liest jetzt das Handout.`, { tone: 'gut' }); setZettel(null); }}>Zustecken</Button><span className="rechts"><ConfirmButton size="klein" icon={Kick} onConfirm={() => void wirfRaus(t.id)}>Entfernen</ConfirmButton></span></div>
    </div>}
  </article>;
}
function Abstimmung({ runde: r }: { runde: Runde }) {
  const [frage, setFrage] = useState(''), [wahl, setWahl] = useState('Ja\nNein'), u = r.umfrage;
  if (u) { const n = zaehle(u), sum = n.reduce((a, b) => a + b, 0); return <Panel title={u.frage} actions={<Button size="klein" onClick={() => void aendereRunde((x) => ({ ...x, umfrage: u.offen ? { ...u, offen: false } : null }))}>{u.offen ? 'Auflösen' : 'Schließen'}</Button>}><div className="stapel">{u.optionen.map((o, i) => <div key={i} className="rd-wahl"><span>{o}</span><b>{n[i]}</b><Meter value={n[i]} max={Math.max(1, sum)} label={o} /></div>)}<p className="leise">{u.offen ? 'Die Gruppe sieht das Ergebnis erst, wenn du auflöst.' : 'Alle sehen das Ergebnis.'}</p></div></Panel>; }
  const options = wahl.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6);
  return <Panel title="Abstimmung"><div className="stapel"><TextInput value={frage} onChange={setFrage} wait={0} aria-label="Frage" placeholder="Geht ihr in die Mine?" maxLength={120} /><TextArea rows={3} value={wahl} onChange={setWahl} aria-label="Antworten, je Zeile eine" /><Button disabled={!frage.trim() || options.length < 2} onClick={() => { void aendereRunde((x) => ({ ...x, umfrage: { id: String(Date.now()), frage: frage.trim(), optionen: options, stimmen: {}, offen: true } })); setFrage(''); }}>Abstimmen lassen</Button></div></Panel>;
}
function Gespraech({ runde: r }: { runde: Runde }) {
  const [chat] = useSetting<ChatMsg[]>(CHAT, []), [text, setText] = useState('');
  return <Panel title="Gespräch"><div className="stapel">
    <div className="rd-chat" ref={(el) => { if (el) el.scrollTop = el.scrollHeight; }}>{chat.length ? chat.slice(-100).map((m) => <p key={m.id} className={`${m.von === 'leitung' ? 'ich' : ''}${m.an ? ' privat' : ''}`}><small>{m.name}{m.an ? ` an ${m.an === 'leitung' ? 'dich' : r.teilnehmer[m.an]?.name ?? 'jemanden'}, geheim` : ''}</small>{m.text}</p>) : <span className="leise">Noch still. Schreib allen etwas oder schick einer Person eine geheime Nachricht.</span>}</div>
    <form className="reihe" onSubmit={(e) => { e.preventDefault(); void schreibe(text); setText(''); }}><input className="eingabe" style={{ flex: 1 }} aria-label="Nachricht an alle" placeholder="Nachricht an alle" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /><Button icon={Send} type="submit">Senden</Button></form>
  </div></Panel>;
}
