import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { createEntity, db, updateEntity } from '@/core/db';
import { useCampaign, useEntity } from '@/core/hooks';
import { navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { setStage } from '@/core/stage';
import { peekEntity, toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { CampaignCover } from '../kampagnen/Cover';
import { Button, Einstieg, EntityChip, EntityImage, IconButton, LinkButton, Markdown } from '@/ui';
import Play from '~icons/lucide/play';
import Check from '~icons/lucide/check';
import Back from '~icons/lucide/arrow-left';
import Pencil from '~icons/lucide/pencil';
import MapIcon from '~icons/game-icons/treasure-map';
import Swords from '~icons/game-icons/crossed-swords';
import Music from '~icons/game-icons/musical-notes';
import Horn from '~icons/game-icons/human-ear';
import Voice from '~icons/game-icons/public-speaker';
import Cast from '~icons/lucide/cast';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Mask from '~icons/game-icons/evil-eyes';
import Hourglass from '~icons/game-icons/hourglass';
import { finishScene, playHref, reopenScene, showMap, startSceneNow } from './data';
import { Emblem, STATE_NAMES, TYPES } from './Emblem';
import { passages, type Scene, sceneState } from './logic';

const clean = (t: string) => t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a).replace(/[*_#>`]/g, '');
/** only one text is read at a time */
let halt: (() => void) | null = null;
/** Lowers the music while somebody reads aloud: the game master, or the browser's German voice. */
export function useReading(text: string) {
  const [mode, setMode] = useState<'aus' | 'selbst' | 'stimme'>('aus');
  const run = useRef(0);
  const canSpeak = typeof speechSynthesis !== 'undefined';
  const stop = () => { run.current++; if (canSpeak) speechSynthesis.cancel(); sound.duck(false); setMode('aus'); };
  useEffect(() => () => { run.current++; if (canSpeak) speechSynthesis.cancel(); sound.duck(false); }, [canSpeak]);
  const speak = () => {
    halt?.(); halt = stop; speechSynthesis.cancel(); const mine = ++run.current;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('de'));
    const parts = clean(text).split(/(?<=[.!?…“])\s+/).filter((s) => s.trim());
    if (!parts.length) return;
    sound.duck(true); setMode('stimme');
    // sentence by sentence: Chrome stops long texts after 15 seconds
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.lang = 'de-DE'; if (voice) u.voice = voice; u.rate = 0.92; const end = () => { if (run.current === mine) stop(); }; if (i === parts.length - 1) u.onend = end; u.onerror = end; speechSynthesis.speak(u); });
  };
  return { mode, canSpeak, stop, speak, self: () => { halt?.(); halt = stop; if (canSpeak) speechSynthesis.cancel(); run.current++; sound.duck(true); setMode('selbst'); } };
}
export const tick = (scene: Scene, id: Id, done: boolean) => updateEntity<'scene'>(scene.id, (e) => { e.data.checklist = (e.data.checklist ?? []).map((c) => (c.id === id ? { ...c, done } : c)); }, { version: false });
export function Checklist({ scene }: { scene: Scene }) {
  return <ul className="ab-checkliste">{(scene.data.checklist ?? []).map((c) => <li key={c.id}><label data-fertig={c.done || undefined}><input type="checkbox" checked={c.done} onChange={(e) => void tick(scene, c.id, e.target.checked)} /><span>{c.text}</span></label></li>)}</ul>;
}

/** One text to read aloud with everything one does with it. */
function ReadAloud({ scene, text }: { scene: Scene; text: string }) {
  const reading = useReading(text);
  return <section className="ab-lesen" data-liest={reading.mode !== 'aus' || undefined}><div className="vorlesen">{clean(text)}</div><div className="reihe">
    {reading.mode === 'aus' ? <><Button icon={Voice} variant="haupt" onClick={reading.self}>Vorlesen</Button>{reading.canSpeak && <Button icon={Horn} onClick={reading.speak}>Stimme lesen lassen</Button>}</> : <><Button icon={Check} pressed onClick={reading.stop}>{reading.mode === 'selbst' ? 'Fertig gelesen' : 'Stimme anhalten'}</Button><span className="leise">Die Musik ist leiser.</span></>}
    <Button variant="geist" icon={Cast} onClick={() => void setStage({ mode: 'handout', entityId: scene.id, title: undefined, text: clean(text), assetId: scene.image ?? null }).then(() => toast('Der Text steht auf dem Spielerbildschirm.'))}>Text zeigen</Button></div></section>;
}
/** Calm, large page for running one scene at the table. */
export function Stage({ scene, fromId }: { scene: Scene; fromId?: Id | null }) {
  const d = scene.data, campaign = useCampaign(), state = sceneState(scene, campaign?.data.currentSceneId), adventure = useEntity<'adventure'>(d.adventureId), from = useEntity<'scene'>(fromId);
  const people = useLiveQuery(async () => ((await db.entities.bulkGet(d.npcIds ?? [])) as (Entity<'npc'> | undefined)[]).filter((e): e is Entity<'npc'> => !!e && !e.deletedAt), [String(d.npcIds)]) ?? [];
  const ways = useLiveQuery(async () => { const t = (await db.entities.bulkGet(d.next.map((n) => n.to))) as (Scene | undefined)[]; return d.next.map((n, i) => ({ n, to: t[i] })).filter((x) => x.to && !x.to.deletedAt) as { n: Scene['data']['next'][number]; to: Scene }[]; }, [JSON.stringify(d.next)]) ?? [];
  const [hidden, setHidden] = useState(false), [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView(); }, [scene.id]);
  const once = (f: () => Promise<unknown>) => { if (busy) return; setBusy(true); void f().finally(() => setBusy(false)); };
  const choose = (w: (typeof ways)[number]) => once(async () => { halt?.(); await finishScene(scene, w.n); navigate(`${playHref(w.to.id)}?von=${scene.id}`); });
  const give = async () => { await createEntity('note', { name: scene.name, body: d.playerNotes, visibility: 'players', campaignId: scene.campaignId, links: [{ to: scene.id, rel: 'aus Szene' }] }); await updateEntity<'scene'>(scene.id, { data: { notesGiven: true } }, { version: false }); toast('Die Gruppe hat jetzt eine Notiz dazu.', { tone: 'gut' }); };
  const came = from?.data.next.find((n) => n.id === from.data.chosen);
  return <div className="ab-buehne" data-stand={state} style={{ '--art': TYPES[d.type]?.color } as React.CSSProperties}>{campaign && <div className="ab-kulisse" aria-hidden><CampaignCover campaign={scene.image ? { ...campaign, image: scene.image } : campaign} /></div>}<div ref={top} className="ab-spiel" key={scene.id}>
    <header className="ab-spielkopf">
      <Emblem type={d.type} state={state} image={scene.image} size={104} />
      <div><p className="ab-pfad">{adventure ? <a href={`#/m/abenteuer/${adventure.id}`}>{adventure.name}</a> : 'Ohne Abenteuer'}<span>{TYPES[d.type]?.name}, {STATE_NAMES[state]}</span>{!!d.minutes && <span><Hourglass aria-hidden />etwa {d.minutes} Min.</span>}{d.placeId && <EntityChip id={d.placeId} />}</p><h1>{scene.name}</h1></div>
      <div className="ab-haupttun">{state === 'laeuft' ? <Button size="gross" icon={Check} disabled={busy} onClick={() => once(async () => { halt?.(); await finishScene(scene); })}>Szene abschließen</Button> : <Button size="gross" variant="haupt" icon={Play} disabled={busy} onClick={() => once(() => startSceneNow(scene))}>{state === 'erledigt' ? 'Nochmal starten' : 'Szene starten'}</Button>}</div>
    </header>
    {state !== 'erledigt' && <Einstieg id="szene" schritte={[...(state === 'laeuft' ? [] : ['Szene starten']), 'Den hellen Text vorlesen', 'Fragen: „Was tut ihr?“', 'Unten wählen, wie es weitergeht']} />}
    {from?.data.outcome && from.id !== scene.id && <aside className="ab-vorher"><div><b>{came?.label || from.name}</b>{from.data.consequence ? <p>Folge: {from.data.consequence}</p> : <p>Aus „{from.name}“, im Protokoll vermerkt.</p>}</div><Button size="klein" icon={Back} onClick={() => void reopenScene(from).then(() => navigate(playHref(from.id)))}>Doch anders</Button></aside>}
    {state === 'erledigt' && d.consequence && <aside className="ab-vorher"><div><b>Folge dieser Szene</b><p>{d.consequence}</p></div></aside>}
    {d.condition && state === 'offen' && <p className="ab-nurwenn">Voraussetzung: {d.condition}</p>}
    <div className="ab-spalten"><div className="ab-haupt">
      {d.readAloud ? <ReadAloud key={scene.id} scene={scene} text={d.readAloud} />
        : <p className="ab-ohne">Kein Vorlesetext. <a href={`#/m/abenteuer/${scene.id}`}>Jetzt schreiben</a></p>}
      {(d.mapId || d.encounterId || d.music || scene.image) && <div className="ab-werkzeug">
        {d.mapId && <Button size="gross" icon={MapIcon} onClick={() => void showMap(d.mapId!).then(() => toast('Die Karte ist auf dem Spielerbildschirm.'))}>Karte zeigen</Button>}
        {d.encounterId && <LinkButton size="gross" icon={Swords} href={`#/m/begegnungen/${d.encounterId}?start=1`}>Kampf starten</LinkButton>}
        {d.music && <Button size="gross" icon={Music} onClick={() => sound.music(d.music!)}>Musik</Button>}
        {scene.image && <Button size="gross" icon={Cast} onClick={() => void setStage({ mode: 'bild', assetId: scene.image, entityId: null, title: undefined, text: undefined }).then(() => toast('Das Bild ist auf dem Spielerbildschirm.'))}>Bild zeigen</Button>}
      </div>}
      {scene.body && <section className="ab-notizen"><h2>Notizen</h2>{passages(scene.body).map((p, i) => (p.aloud ? <ReadAloud key={`${scene.id}-${i}`} scene={scene} text={p.text} /> : <Markdown key={`${scene.id}-${i}`} text={p.text} />))}</section>}
      {!!ways.length && <section className="ab-wege"><h2>{ways.length > 1 ? 'Was tut die Gruppe?' : 'Wie geht es weiter?'}</h2>{ways.map((w) => <button key={w.n.id} type="button" disabled={busy} data-gewaehlt={(d.done && d.chosen === w.n.id) || undefined} style={{ '--art': TYPES[w.to.data.type]?.color } as React.CSSProperties} onClick={() => choose(w)}><Emblem type={w.to.data.type} state={sceneState(w.to)} image={w.to.image} size={58} /><span><b>{w.n.label || 'Weiter'}</b><small>{w.to.name}</small>{w.n.condition && <em>Nur wenn: {w.n.condition}</em>}</span></button>)}</section>}
      {!ways.length && d.type === 'ende' && <section className="ab-schluss"><h2>{state === 'erledigt' ? 'Das Abenteuer ist vorbei' : 'Hier endet die Geschichte'}</h2><p>{state === 'erledigt' ? 'Dieses Ende ist als Ausgang des Abenteuers vermerkt.' : 'Schließe die Szene ab, dann gilt dieses Ende als Ausgang des Abenteuers.'}</p></section>}
    </div>
    <aside className="ab-neben">
      {(scene.secret || (d.handoutIds ?? []).length > 0) && <section className="ab-dm" data-zu={hidden || undefined}><header><Mask aria-hidden /><h3>Nur für dich</h3><IconButton size="klein" icon={hidden ? Eye : EyeOff} label={hidden ? 'Geheimnis zeigen' : 'Geheimnis verdecken'} onClick={() => setHidden(!hidden)} /></header>{!hidden && <Markdown text={scene.secret} />}</section>}
      {!!d.checklist?.length && <section><h3>{d.checklistName || 'Checkliste'}</h3><Checklist scene={scene} /></section>}
      {!!people.length && <section><h3>Personen</h3>{people.map((n) => <article key={n.id} className="ab-person"><EntityImage entity={n} size={64} /><div><button type="button" className="verweis" onClick={() => peekEntity(n.id)}>{n.name}</button>{n.data.job && <small>{n.data.job}</small>}{n.data.voice && <p>Stimme: {n.data.voice}</p>}{n.data.motivation && <p>Will: {n.data.motivation}</p>}</div><IconButton size="klein" icon={Cast} label={`${n.name} auf dem Spielerbildschirm zeigen`} onClick={() => void setStage({ mode: 'dialog', entityId: n.id, assetId: null, title: undefined, text: undefined }).then(() => toast(`${n.name} ist auf dem Spielerbildschirm.`))} /></article>)}</section>}
      {!!(d.handoutIds ?? []).length && <section><h3>Handouts</h3>{d.handoutIds.map((id: Id) => <div key={id} className="ab-handout"><EntityChip id={id} fallback="Gelöscht" /><Button size="klein" icon={Cast} onClick={() => void setStage({ mode: 'handout', entityId: id, assetId: null, title: undefined, text: undefined }).then(() => toast('Das Handout ist auf dem Spielerbildschirm.'))}>Zeigen</Button></div>)}</section>}
      {d.playerNotes && <section><h3>Das weiß die Gruppe danach</h3><p>{d.playerNotes}</p><Button size="klein" icon={d.notesGiven ? Check : Cast} onClick={() => void give()}>{d.notesGiven ? 'Nochmal geben' : 'Der Gruppe geben'}</Button></section>}
      <LinkButton size="klein" variant="geist" icon={Pencil} href={`#/m/abenteuer/${scene.id}`}>Szene bearbeiten</LinkButton>
    </aside></div>
  </div></div>;
}
