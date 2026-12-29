import { useEffect, useMemo, useState } from 'react';
import { createEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import type { Entity, Id } from '@/core/types';
import { Button, EmptyState, Field, LinkButton, MarkdownEditor, Meter, Modal, Segmented, Select, TextArea, TextInput } from '@/ui';
import Printer from '~icons/lucide/printer';
import Gear from '~icons/lucide/sliders-horizontal';
import Back from '~icons/lucide/arrow-left';
import Tower from '~icons/game-icons/castle';
import Story from '~icons/game-icons/scroll-quill';
import Village from '~icons/game-icons/village';
import Gate from '~icons/game-icons/dungeon-gate';
import Spy from '~icons/game-icons/magnifying-glass';
import Road from '~icons/game-icons/mountain-road';
import Bandit from '~icons/game-icons/bandit';
import Star from '~icons/game-icons/star-swirl';
import { Board } from './Board';
import { createFromTemplate } from './data';
import { Emblem } from './Emblem';
import { type Adventure, buildTree, type Branch, type Scene, sumMinutes, TYPE_NAMES } from './logic';
import { Print } from './Print';
import { SceneEditor } from './SceneEditor';
import { Stage } from './Stage';
import { LEVELS, Tree } from './Tree';
import { fill, type Template, TEMPLATES } from './templates';
import './abenteuer.css';

const ICONS: Record<Template['id'], any> = { dorf: Village, dungeon: Gate, krimi: Spy, reise: Road, ueberfall: Bandit };

export default function AbenteuerView({ id, sub, query }: ModuleViewProps) {
  const cid = useCampaignId(), campaign = useCampaign();
  const all = useEntities<any>(['adventure', 'scene'] as any, { scope: 'kampagne' }) as Entity<any>[] | undefined;
  const [last, setLast] = useSetting<Id | null>(`abenteuer:zuletzt:${cid}`, null);
  const neu = query.has('neu'), setNeu = (on: boolean) => navigate(`/m/abenteuer${id ? `/${id}` : ''}${on ? '?neu=1' : ''}`, !on);
  const [showTree, setTree] = useState(false), [info, setInfo] = useState(false);
  const here = all?.find((e) => e.id === id), adventure = (here?.kind === 'scene' ? all?.find((e) => e.id === here.data.adventureId) : here) as Adventure | undefined;
  const scenes = useMemo(() => (all ?? []).filter((e) => e.kind === 'scene' && e.data.adventureId === adventure?.id) as Scene[], [all, adventure?.id]);
  useEffect(() => { if (adventure?.data.level === 'abenteuer' && last !== adventure.id) setLast(adventure.id); }, [adventure?.id]);
  // without an id: back to where you were
  useEffect(() => { if (id || !all || neu) return; const a = all.filter((e) => e.kind === 'adventure' && e.data.level === 'abenteuer'), to = a.find((e) => e.id === last) ?? a[0]; if (to) navigate(`/m/abenteuer/${to.id}`, true); }, [id, all, last, query]);

  if (!cid || !campaign) return <div className="ab-rahmen"><EmptyState icon={Tower} title="Erst braucht es eine Kampagne" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zu den Kampagnen</LinkButton>}>Abenteuer gehören zu einer Kampagne.</EmptyState></div>;
  if (!all) return <div className="laden" />;
  const modal = neu && <TemplateModal onClose={() => setNeu(false)} parentId={here?.kind === 'adventure' && here.data.level !== 'abenteuer' ? here.id : null} />;
  if (here?.kind === 'scene' && sub[0] === 'spielen') return <Stage key={here.id} scene={here as Scene} fromId={query.get('von')} />;
  if (adventure && sub[0] === 'drucken') return <Print adventure={adventure} scenes={scenes} />;
  if (!all.length) return <div className="ab-rahmen ab-anfang"><Begin onPick={() => setNeu(true)} />{modal}</div>;
  return <div className="ab-rahmen ab-geteilt" data-baum={showTree || undefined}>
    <Tree all={all} activeId={id} onTemplate={() => { setTree(false); setNeu(true); }} onPick={() => setTree(false)} />
    {showTree && <button type="button" className="ab-schleier" aria-label="Aufbau schließen" onClick={() => setTree(false)} />}
    <main className="ab-mitte">
      {adventure?.data.level === 'abenteuer' ? <>
        <div className="ab-titelzeile"><h1>{adventure.name}</h1><span className="ab-zusammen">{scenes.length} {scenes.length === 1 ? 'Szene' : 'Szenen'}{sumMinutes(scenes) > 0 && `, etwa ${String(Math.round(sumMinutes(scenes) / 30) / 2).replace('.', ',')} Std.`}</span><Button size="klein" variant="geist" icon={Gear} onClick={() => setInfo(true)}>Angaben</Button><LinkButton size="klein" variant="geist" icon={Printer} href={`#/m/abenteuer/${adventure.id}/drucken`}>Export</LinkButton></div>
        <Board key={adventure.id} adventure={adventure} scenes={scenes} openId={here?.kind === 'scene' ? here.id : undefined} onOpen={(s) => navigate(`/m/abenteuer/${s}`)} onTree={() => setTree(true)} />
      </> : here?.kind === 'adventure' ? <BranchPage e={here} all={all} onTree={() => setTree(true)} />
        : <EmptyState icon={Star} title={id && !here ? 'Diese Szene gibt es nicht mehr' : 'Wähle links ein Abenteuer'} action={<Button variant="haupt" onClick={() => setNeu(true)}>Neues Abenteuer</Button>}>{id && !here ? 'Sie liegt vielleicht im Papierkorb.' : 'Oder beginne ein neues, leer oder aus einer Vorlage.'}</EmptyState>}
      {here?.kind === 'scene' && <SceneEditor scene={here as Scene} scenes={scenes} onClose={() => navigate(adventure ? `/m/abenteuer/${adventure.id}` : '/m/abenteuer')} />}
    </main>
    {info && adventure && <Details e={adventure} scenes={scenes} onClose={() => setInfo(false)} />}
    {modal}
  </div>;
}

function Begin({ onPick }: { onPick: () => void }) {
  return <div className="ab-beginn"><Star aria-hidden /><h1>Deine erste Geschichte</h1><p>Jede Szene ist ein Stern, jede Entscheidung eine Linie. Wähle eine Vorlage und fülle nur ein paar Namen aus, oder beginne mit leerem Himmel.</p><Button size="gross" variant="haupt" icon={Story} onClick={onPick}>Abenteuer beginnen</Button></div>;
}
function TemplateModal({ onClose, parentId }: { onClose: () => void; parentId?: Id | null }) {
  const cid = useCampaignId()!, [t, setT] = useState<Template | null>(null), [words, setWords] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const w = t ? Object.fromEntries(t.fields.map((f) => [f.key, words[f.key]?.trim() || f.example])) : {};
  const make = async () => { if (busy) return; setBusy(true); const id = t ? await createFromTemplate(t, words, cid, parentId) : (await createEntity('adventure', { name: 'Neues Abenteuer', campaignId: cid, data: { parentId: parentId ?? null } })).id; onClose(); navigate(`/m/abenteuer/${id}`); };
  return <Modal title={t ? `${t.name}: Wer und wo?` : 'Neues Abenteuer'} width={820} onClose={onClose} footer={t ? <><Button variant="geist" icon={Back} onClick={() => setT(null)}>Andere Vorlage</Button><Button variant="haupt" disabled={busy} onClick={() => void make()}>Abenteuer anlegen</Button></> : <Button onClick={() => void make()} disabled={busy}>Leer beginnen</Button>}>
    <div data-bereich="planen">{!t && <p className="ab-vorlagentext">Such dir aus, was für eine Geschichte es werden soll. Alle Szenen mit Vorlesetext liegen dann schon bereit, und du änderst, was du magst.</p>}{!t ? <div className="ab-vorlagen">{TEMPLATES.map((x) => { const I = ICONS[x.id]; return <button key={x.id} type="button" onClick={() => { setWords({}); setT(x); }}><I aria-hidden /><span><b>{x.name}</b><p>{x.lead}</p><small>{x.scenes.length} Szenen, {x.scenes.filter((s) => s.type === 'ende').length} Enden, {x.hours}</small></span></button>; })}</div>
      : <div className="ab-ausfuellen"><div className="stapel">{t.fields.map((f) => <Field key={f.key} label={f.label}><input className="eingabe" value={words[f.key] ?? ''} placeholder={f.example} onChange={(e) => setWords({ ...words, [f.key]: e.target.value })} /></Field>)}<small className="leise">Was du leer lässt, füllt der Vorschlag im Feld. Alles bleibt später änderbar.</small></div>
        <div className="vorlesen"><b>{fill(t.title, w)}</b>{'\n'}{fill(t.scenes[0].read, w)}</div></div>}</div>
  </Modal>;
}
function Details({ e, scenes, onClose }: { e: Adventure; scenes: Scene[]; onClose: () => void }) {
  return <Modal title="Angaben zum Abenteuer" width={680} onClose={onClose}><div className="stapel" data-bereich="planen" style={{ '--s': '16px' } as any}><Fields e={e} />
    <Field label="Erste Szene"><Select label="Erste Szene" empty="Automatisch: die Szene ganz links" value={e.data.startId} options={scenes.map((s) => ({ value: s.id, label: `${s.name} (${TYPE_NAMES[s.data.type]})` }))} onChange={(startId) => void updateEntity(e.id, { data: { startId: startId || null } })} /></Field></div></Modal>;
}
function Fields({ e }: { e: Adventure }) {
  return <><Field label="Titel"><TextInput value={e.name} onChange={(name) => void updateEntity(e.id, { name: name || 'Ohne Titel' })} /></Field>
    <div className="reihe" style={{ alignItems: 'end' }}><div className="feld"><span>Stand</span><Segmented label="Stand" value={e.data.status ?? 'entwurf'} onChange={(status) => void updateEntity<'adventure'>(e.id, { data: { status } })} options={[{ value: 'entwurf', label: 'Entwurf' }, { value: 'bereit', label: 'Bereit' }, { value: 'laeuft', label: 'Läuft' }, { value: 'fertig', label: 'Fertig' }]} /></div><Field label="Stufe" style={{ width: 120 }}><TextInput value={e.data.levelRange} placeholder="1 bis 3" onChange={(levelRange) => void updateEntity(e.id, { data: { levelRange } })} /></Field></div>
    <Field label="Worum geht es?"><TextArea rows={2} value={e.summary} onChange={(summary) => void updateEntity(e.id, { summary })} /></Field>
    <Field label="Nur für dich: die Wahrheit dahinter" className="ab-geheimfeld"><TextArea rows={3} value={e.secret} onChange={(secret) => void updateEntity(e.id, { secret })} /></Field>
    <div><h4>Hintergrund</h4><MarkdownEditor label="Hintergrund" rows={5} value={e.body} onChange={(body) => void updateEntity(e.id, { body })} /></div></>;
}
/** Act or chapter: what it is about and how far its parts are. */
function BranchPage({ e, all, onTree }: { e: Adventure; all: Entity<any>[]; onTree: () => void }) {
  const find = (l: Branch[]): Branch | undefined => { for (const b of l) { if (b.e.id === e.id) return b; const k = find(b.kids); if (k) return k; } }, me = find(buildTree(all));
  return <div className="ab-zweig"><Button className="ab-nur-klein" size="klein" onClick={onTree}>Aufbau</Button><p className="leise">{LEVELS[e.data.level].name}{me?.total ? `, ${me.done} von ${me.total} Szenen erledigt` : ''}</p>
    {!!me?.total && <Meter value={me.done} max={me.total} label="Fortschritt" />}
    {me?.kids.length ? <ul className="ab-teile">{me.kids.map((k) => { const I = LEVELS[k.e.data.level as 'akt']?.icon ?? Story; return <li key={k.e.id}><a href={`#/m/abenteuer/${k.e.id}`}><I aria-hidden /><span><b>{k.e.name}</b><small>{k.e.summary ?? LEVELS[k.e.data.level as 'akt']?.name}</small></span><span className="ab-perlen">{scenesIn(k).slice(0, 14).map((s) => <Emblem key={s.id} type={s.data.type} state={s.data.done ? 'erledigt' : 'offen'} size={26} title={s.name} />)}</span></a></li>; })}</ul> : <p>Noch leer. Lege links ein Abenteuer an oder ziehe eines am Griff hierher.</p>}
    <div className="stapel" style={{ '--s': '16px' } as any}><Fields e={e} /></div></div>;
}
const scenesIn = (b: Branch): Entity<any>[] => (b.e.kind === 'scene' ? [b.e] : b.kids.flatMap(scenesIn));
