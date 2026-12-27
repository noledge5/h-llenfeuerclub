import { useEffect, useRef, useState } from 'react';
import { emit } from '@/core/bus';
import { createEntity, db, deleteEntity, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { signed } from '@/core/rules';
import { navigate } from '@/core/router';
import { setStage, useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { CharacterData, Entity, Id } from '@/core/types';
import { Button, EntityImage, Page, Select, Toggle } from '@/ui';
import Back from '~icons/lucide/pencil';
import Again from '~icons/lucide/rotate-ccw';
import Speak from '~icons/lucide/volume-2';
import Screen from '~icons/lucide/monitor-up';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import { clearStage } from './actions';
import { available, describe, type DialogueChoice, type DialogueEffect, nodeById, resolve, skillBonus, tidy, type Voice } from './dialogue';
import { hush, speak, VOICE } from './speech';

interface Line { who: string; text: string; kind: 'npc' | 'wir' | 'probe' | 'folge' }
export function DialoguePlay({ entity: e }: { entity: Entity<'dialogue'> }) {
  const d = tidy(e.data), npc = useEntity<'npc'>(d.npcId), campaign = useCampaign(), stage = useStage();
  const quests = useEntities('quest', { scope: 'kampagne' }) ?? [], chars = useEntities('character', { scope: 'kampagne' }) ?? [];
  const party = chars.filter((c) => !campaign?.data.party.length || campaign.data.party.includes(c.id));
  const [at, setAt] = useState<Id | null>(d.start), [flags, setFlags] = useState(new Set<string>()), [used, setUsed] = useState(new Set<Id>()), [log, setLog] = useState<Line[]>([]);
  const [hero, setHero] = useState<Id | ''>(''), [apply, setApply] = useState(true), [aloud, setAloud] = useState(false), [show, setShow] = useState(false);
  const node = nodeById(d, at), name = npc?.name ?? d.speaker ?? 'Unbekannte Person', voice: Voice = { ...VOICE, ...d.voice, ...npc?.data.speech };
  const speaker = party.find((c) => c.id === hero) ?? party[0], end = useRef<HTMLDivElement>(null);
  const ctx = { attitude: npc?.data.attitude ?? 0, flags, quests: Object.fromEntries(quests.map((q) => [q.id, q.data.status])), used };
  const push = (id: Id) => void setStage({ mode: 'dialog', entityId: npc?.id ?? null, assetId: npc?.image ?? null, title: name, text: nodeById(d, id)?.text });
  const say = (id: Id | null) => { const n = nodeById(d, id); if (!n) return; setLog((l) => [...l, { who: name, text: n.text, kind: 'npc' }]); if (show) push(n.id); if (aloud) speak(n.text, voice); };
  const first = useRef(false);
  useEffect(() => { if (!first.current && (npc || !d.npcId)) { first.current = true; say(d.start); } }, [npc]);
  useEffect(() => () => hush(), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [log]);

  const carry = async (x: DialogueEffect) => {
    const note = (text: string, undo?: () => void) => { setLog((l) => [...l, { who: '', text, kind: 'folge' }]); if (undo) toast(text, { action: { label: 'Rückgängig', run: undo } }); };
    if (x.type === 'merkmal') { if (x.flag.trim()) { setFlags((f) => new Set(f).add(x.flag.trim().toLowerCase())); note(`Merkmal: ${x.flag}`); } return; }
    if (!apply) { note(x.type === 'hinweis' ? `Hinweis: ${x.text}` : x.type === 'haltung' ? `Haltung ${signed(x.delta)}, nicht eingetragen` : 'Quest nicht geändert'); return; }
    if (x.type === 'haltung' && npc) {
      const old = ((await db.entities.get(npc.id)) as Entity<'npc'>).data.attitude ?? 0, next = Math.max(-100, Math.min(100, old + x.delta));
      const put = async (a: number, delta: number) => { await updateEntity<'npc'>(npc.id, { data: { attitude: a } }); emit('npc.attitude', { npcId: npc.id, name, attitude: a, delta }); };
      if (next !== old) { await put(next, next - old); note(`${name}: Haltung ${signed(next - old)}, jetzt ${signed(next)}`, () => void put(old, old - next)); }
    }
    if (x.type === 'hinweis' && x.text.trim()) { const n = await createEntity('note', { name: x.text.slice(0, 60), body: x.text, tags: ['Hinweis'], visibility: 'players', campaignId: e.campaignId, links: npc ? [{ to: npc.id, rel: 'erfahren von' }] : [] }); note(`Hinweis notiert: ${x.text}`, () => void deleteEntity(n.id)); }
    if (x.type === 'quest') { const q = quests.find((k) => k.id === x.questId); if (q) { const old = q.data.status; await updateEntity<'quest'>(q.id, { data: { status: x.status } }); emit('quest.updated', { questId: q.id, name: q.name, status: x.status }); note(`Quest „${q.name}“: ${x.status}`, () => { void updateEntity<'quest'>(q.id, { data: { status: old } }); emit('quest.updated', { questId: q.id, name: q.name, status: old }); }); } }
  };
  const take = async (c: DialogueChoice, manual?: boolean) => {
    setUsed((u) => new Set(u).add(c.id)); hush();
    setLog((l) => [...l, { who: c.condition?.type === 'probe' && speaker ? speaker.name : 'Gruppe', text: c.text, kind: 'wir' }]);
    let total: number | undefined;
    if (c.condition?.type === 'probe') {
      const k = c.condition;
      if (manual !== undefined) { total = manual ? k.dc : k.dc - 1; setLog((l) => [...l, { who: '', text: `${describe(k)}: ${manual ? 'gelungen' : 'misslungen'} (selbst entschieden)`, kind: 'probe' }]); }
      else { const b = speaker ? skillBonus(speaker.data as CharacterData, k.skill) : 0; total = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${describe(k)}`, by: speaker?.name, characterId: speaker?.id }).total; setLog((l) => [...l, { who: '', text: `${describe(k)}: ${total}, ${total! >= k.dc ? 'gelungen' : 'misslungen'}`, kind: 'probe' }]); }
    }
    const r = resolve(c, total);
    for (const x of r.effects) await carry(x);
    setAt(r.to); say(r.to);
  };
  const restart = () => { hush(); setAt(d.start); setFlags(new Set()); setUsed(new Set()); setLog([]); say(d.start); };
  const options = node?.choices.filter((c) => available(c, ctx)) ?? [], hidden = (node?.choices.length ?? 0) - options.length;
  const live = stage.mode === 'dialog' && show;
  return <Page className="hd-spiel">
    <div className="reihe"><Button variant="geist" icon={Back} onClick={() => navigate(`m/handouts/${e.id}`)}>Bearbeiten</Button><h2>{e.name}</h2><span className="rechts reihe"><Button icon={Screen} pressed={live} onClick={() => { if (show) { setShow(false); void clearStage(); } else { setShow(true); if (node) push(node.id); } }}>{live ? 'Gruppe sieht mit' : 'Der Gruppe zeigen'}</Button><Button icon={Speak} pressed={aloud} onClick={() => { if (aloud) hush(); else if (node) speak(node.text, voice); setAloud(!aloud); }}>Vorlesen</Button><Button icon={Again} onClick={restart}>Von vorn</Button></span></div>
    <div className="hd-buehne">
      <div className="hd-gesicht"><EntityImage entity={npc ?? { kind: 'npc', name }} size="100%" style={{ aspectRatio: '3 / 4' }} /><b>{name}</b>{npc && <><span>{npc.data.job}</span><div className="hd-haltung" role="meter" aria-label="Haltung" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={ctx.attitude}><i style={{ left: `${(ctx.attitude + 100) / 2}%` }} /></div><span>Haltung {signed(ctx.attitude)}</span>{npc.data.voice && <span>Stimme: {npc.data.voice}</span>}</>}</div>
      <div className="stapel" style={{ '--s': '18px' } as any}>
        <div className="hd-blase" aria-live="polite">{node ? node.text || '…' : 'Das Gespräch ist zu Ende.'}</div>
        {node?.note && <p className="geheim">{node.note}</p>}
        <div className="hd-wahlen">{options.map((c) => <div key={c.id} className="hd-waehlen"><button type="button" onClick={() => void take(c)}><span>{c.text || '…'}</span>{c.condition?.type === 'probe' && <em><Dice aria-hidden />{describe(c.condition)}{speaker && ` (${signed(skillBonus(speaker.data as CharacterData, c.condition.skill))})`}</em>}</button>{c.condition?.type === 'probe' && <span className="hd-hand"><Button size="klein" variant="geist" onClick={() => void take(c, true)}>Gelungen</Button><Button size="klein" variant="geist" onClick={() => void take(c, false)}>Misslungen</Button></span>}</div>)}
          {!options.length && <Button variant="haupt" icon={Again} onClick={restart} className="hd-ende">Noch einmal von vorn</Button>}</div>
        {hidden > 0 && <p className="leise">{hidden === 1 ? 'Eine Wahl ist' : `${hidden} Wahlen sind`} gerade nicht möglich, die Bedingung fehlt.</p>}
        <div className="reihe">{party.length > 0 && <label className="reihe"><span>Es spricht</span><Select label="Wer spricht" value={speaker?.id ?? ''} onChange={setHero} options={party.map((c) => ({ value: c.id, label: c.name }))} /></label>}<Toggle checked={apply} onChange={setApply}>Folgen in die Kampagne eintragen</Toggle></div>
      </div>
      <div className="hd-protokoll"><h3>Verlauf</h3>{log.map((l, i) => <p key={i} className={l.kind}>{l.who && <b>{l.who}: </b>}{l.text}</p>)}<div ref={end} /></div>
    </div>
  </Page>;
}
