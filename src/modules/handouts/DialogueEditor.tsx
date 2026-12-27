import { useMemo, useState } from 'react';
import { newId, updateEntity } from '@/core/db';
import { useEntities, useEntity } from '@/core/hooks';
import { navigate } from '@/core/router';
import { ABILITIES, SKILLS } from '@/core/rules';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityPicker, Field, IconButton, LinkButton, NumberInput, Page, Panel, Select, Slider, TextArea, TextInput, Toggle } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Play from '~icons/lucide/play';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import Flag from '~icons/lucide/flag';
import Speak from '~icons/lucide/volume-2';
import { trash } from './actions';
import { describe, type DialogueChoice, type DialogueCondition, type DialogueData, type DialogueEffect, type DialogueNode, HEAD_H, layout, NODE_W, problems, QUEST_STATUS, ROW_H, tidy, type Voice } from './dialogue';
import { speak, useVoices, VOICE } from './speech';

const SKILL_OPTIONS = [...SKILLS.map((s) => ({ value: s.id, label: s.name })), ...ABILITIES.map((a) => ({ value: a.id as string, label: `${a.name} (Attribut)` }))].sort((a, b) => a.label.localeCompare(b.label, 'de'));

export function DialogueEditor({ entity: e }: { entity: Entity<'dialogue'> }) {
  const d = useMemo(() => tidy(e.data), [e.data]), [sel, setSel] = useState<Id>(d.start);
  const npc = useEntity<'npc'>(d.npcId), quests = useEntities('quest', { scope: 'kampagne' }) ?? [];
  const node = d.nodes.find((n) => n.id === sel) ?? d.nodes[0], bad = problems(d);
  const { placed, width, height } = useMemo(() => layout(d), [d]);
  const questName = (id: Id) => quests.find((q) => q.id === id)?.name ?? 'Quest';
  const save = (f: (d: DialogueData) => void) => void updateEntity<'dialogue'>(e.id, (x) => { const c = tidy(x.data); f(c); x.data = c; });
  const edit = (id: Id, f: (n: DialogueNode) => void) => save((x) => { const n = x.nodes.find((m) => m.id === id); if (n) f(n); });
  const choice = (cid: Id, f: (c: DialogueChoice) => void) => edit(node.id, (n) => { const c = n.choices.find((m) => m.id === cid); if (c) f(c); });
  /** new answer, already connected */
  const grow = (cid: Id, key: 'to' | 'failTo') => { const id = newId(); save((x) => { x.nodes.push({ id, text: '', choices: [] }); const c = x.nodes.find((n) => n.id === node.id)?.choices.find((m) => m.id === cid); if (c) c[key] = id; }); setSel(id); };
  const voice: Voice = { ...VOICE, ...d.voice, ...npc?.data.speech };
  const setVoice = (v: Partial<Voice>) => void (npc ? updateEntity<'npc'>(npc.id, { data: { speech: { ...voice, ...v } } }) : save((x) => { x.voice = { ...voice, ...v }; }));
  const voices = useVoices();
  const at = new Map(placed.map((p) => [p.node.id, p]));
  return <Page>
    <div className="reihe"><Button variant="geist" icon={Back} onClick={() => navigate('m/handouts?art=dialoge')}>Gespräche</Button><div style={{ flex: '1 1 240px', maxWidth: 460 }}><TextInput aria-label="Name des Gesprächs" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /></div>
      <span className="rechts reihe"><ConfirmButton icon={Trash} onConfirm={() => { void trash(e); navigate('m/handouts?art=dialoge'); }}>Löschen</ConfirmButton><LinkButton href={`#/m/handouts/${e.id}/spielen`} variant="haupt" icon={Play}>Am Tisch spielen</LinkButton></span></div>
    <div className="hd-baum" tabIndex={0} aria-label="Verlauf des Gesprächs"><div style={{ width, height, position: 'relative' }}>
      <svg width={width} height={height} aria-hidden>{placed.flatMap((p) => p.node.choices.flatMap((c, i) => ([['to', c.to], ['failTo', c.failTo]] as const).map(([k, to]) => { const t = to && at.get(to); if (!t) return null; const x1 = p.x + NODE_W, y1 = p.y + HEAD_H + i * ROW_H + ROW_H / 2, x2 = t.x, y2 = t.y + 30, back = x2 <= x1; const mid = back ? 60 : (x2 - x1) / 2; return <path key={c.id + k} className={k === 'failTo' ? 'fehl' : back ? 'rueck' : ''} d={back ? `M${x1} ${y1}C${x1 + 60} ${y1} ${x1 + 60} ${Math.max(p.y + p.h, t.y + t.h) + 14} ${(x1 + x2) / 2} ${Math.max(p.y + p.h, t.y + t.h) + 14}S${x2 - 40} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${x1 + mid} ${y1} ${x2 - mid} ${y2} ${x2} ${y2}`} />; })))}</svg>
      {placed.map((p) => <button type="button" key={p.node.id} className="hd-knoten" aria-pressed={p.node.id === node.id} style={{ left: p.x, top: p.y, width: NODE_W, height: p.h }} onClick={() => setSel(p.node.id)}><span className="hd-rede">{p.node.id === d.start && <Flag aria-label="Anfang" />}{p.node.text || 'Noch kein Text'}</span>{p.node.choices.length ? p.node.choices.map((c) => <span className="hd-zweig" key={c.id}><span>{c.text || 'Wahl ohne Text'}</span>{c.condition && <em>{c.condition.type === 'probe' ? `SG ${c.condition.dc}` : 'wenn'}</em>}</span>) : <span className="hd-zweig ende">Ende des Gesprächs</span>}</button>)}
    </div></div>
    {!!bad.length && <div className="reihe">{bad.slice(0, 4).map((b) => <Chip key={b} color="var(--gold)">{b}</Chip>)}</div>}
    <div className="hd-dialogwerk">
      <Panel title={node.id === d.start ? 'Begrüßung' : 'Antwort'} actions={<span className="reihe">{node.id !== d.start && <><Button size="klein" icon={Flag} onClick={() => save((x) => { x.start = node.id; })}>Als Anfang</Button><ConfirmButton size="klein" icon={Trash} onConfirm={() => { save((x) => { x.nodes = x.nodes.filter((n) => n.id !== node.id); for (const n of x.nodes) for (const c of n.choices) { if (c.to === node.id) c.to = null; if (c.failTo === node.id) c.failTo = null; } }); setSel(d.start); }}>Löschen</ConfirmButton></>}<Button size="klein" icon={Speak} onClick={() => speak(node.text, voice)}>Anhören</Button></span>}>
        <div className="stapel" key={node.id}>
          <Field label={`Was ${npc?.name ?? 'die Person'} sagt`}><TextArea rows={4} className="hd-redetext" value={node.text} onChange={(text) => edit(node.id, (n) => { n.text = text; })} /></Field>
          <Field label="Regie, nur für dich"><TextInput value={node.note} placeholder="flüstert, sieht ständig zur Tür" onChange={(note) => edit(node.id, (n) => { n.note = note; })} /></Field>
          <h3>Was die Gruppe antworten kann</h3>
          {node.choices.map((c) => <div className="hd-antwort" key={c.id}>
            <div className="reihe" style={{ flexWrap: 'nowrap' }}><TextInput aria-label="Wahl" value={c.text} placeholder="Was sagt die Gruppe?" onChange={(text) => choice(c.id, (x) => { x.text = text; })} /><IconButton icon={Trash} label="Wahl löschen" onClick={() => edit(node.id, (n) => { n.choices = n.choices.filter((x) => x.id !== c.id); })} /></div>
            <Cond c={c} quests={quests} onChange={(k) => choice(c.id, (x) => { x.condition = k; if (k?.type !== 'probe') { x.failTo = null; x.failEffects = []; } })} />
            <Target label={c.condition?.type === 'probe' ? 'Gelingt' : 'Danach'} d={d} me={node.id} value={c.to} onChange={(to) => choice(c.id, (x) => { x.to = to; })} onNew={() => grow(c.id, 'to')} />
            <Effects list={c.effects ?? []} quests={quests} onChange={(l) => choice(c.id, (x) => { x.effects = l; })} />
            {c.condition?.type === 'probe' && <><Target label="Misslingt" d={d} me={node.id} value={c.failTo} onChange={(to) => choice(c.id, (x) => { x.failTo = to; })} onNew={() => grow(c.id, 'failTo')} /><Effects list={c.failEffects ?? []} quests={quests} onChange={(l) => choice(c.id, (x) => { x.failEffects = l; })} /></>}
            <Toggle checked={c.once} onChange={(once) => choice(c.id, (x) => { x.once = once; })}>Nur einmal wählbar</Toggle>
            {c.condition && c.condition.type !== 'probe' && <p className="leise">Erscheint nur bei: {describe(c.condition, questName)}</p>}
          </div>)}
          <Button icon={Plus} onClick={() => edit(node.id, (n) => { n.choices.push({ id: newId(), text: '', to: null, effects: [] }); })}>Wahl hinzufügen</Button>
        </div>
      </Panel>
      <Panel title="Wer spricht?"><div className="stapel">
        <EntityPicker kind="npc" value={d.npcId} onChange={(npcId) => save((x) => { x.npcId = npcId; })} />
        {!d.npcId && <Field label="Oder nur ein Name"><TextInput value={d.speaker} placeholder="Die Wache am Tor" onChange={(speaker) => save((x) => { x.speaker = speaker; })} /></Field>}
        <h3>Stimme beim Vorlesen</h3>
        <div className="hd-regler"><span>Höhe</span><Slider label="Stimmhöhe" min={0.3} max={1.8} step={0.1} value={voice.pitch} onChange={(pitch) => setVoice({ pitch })} /><b>{voice.pitch.toLocaleString('de')}</b></div>
        <div className="hd-regler"><span>Tempo</span><Slider label="Sprechtempo" min={0.5} max={1.6} step={0.1} value={voice.rate} onChange={(rate) => setVoice({ rate })} /><b>{voice.rate.toLocaleString('de')}</b></div>
        {voices.length > 1 && <Select label="Stimme" value={voice.name} empty="Standardstimme" onChange={(name) => setVoice({ name })} options={voices.map((v) => ({ value: v.name, label: v.name }))} />}
        {!voices.length && <p className="leise">Dieser Browser bringt keine deutsche Stimme mit. Vorlesen klingt dann womöglich fremd.</p>}
      </div></Panel>
    </div>
  </Page>;
}
function Target({ label, d, me, value, onChange, onNew }: { label: string; d: DialogueData; me: Id; value?: Id | null; onChange: (id: Id | null) => void; onNew: () => void }) {
  return <div className="hd-ziel"><span>{label}</span><Select label={label} value={value ?? ''} onChange={(v) => (v === '+' ? onNew() : onChange(v || null))} options={[{ value: '', label: 'Gespräch endet' }, { value: '+', label: 'Neue Antwort schreiben' }, ...d.nodes.map((n) => ({ value: n.id, label: `${n.id === me ? 'Zurück hierher: ' : ''}${n.text.slice(0, 44) || 'Ohne Text'}` }))]} /></div>;
}
type Quests = Entity<'quest'>[];
function Cond({ c, quests, onChange }: { c: DialogueChoice; quests: Quests; onChange: (k: DialogueCondition | null) => void }) {
  const k = c.condition;
  return <div className="hd-ziel"><span>Bedingung</span><div className="reihe"><Select label="Bedingung" className="hd-halb" value={k?.type ?? ''} onChange={(t: string) => onChange(t === 'probe' ? { type: 'probe', skill: 'ueberzeugen', dc: 13 } : t === 'haltung' ? { type: 'haltung', min: 20 } : t === 'quest' ? { type: 'quest', questId: quests[0]?.id, status: 'aktiv' } : t === 'merkmal' ? { type: 'merkmal', flag: 'kennt das Losungswort' } : null)} options={[{ value: '', label: 'Immer möglich' }, { value: 'probe', label: 'Probe würfeln' }, { value: 'haltung', label: 'Haltung der Person' }, ...(quests.length ? [{ value: 'quest', label: 'Stand einer Quest' }] : []), { value: 'merkmal', label: 'Merkmal' }]} />
    {k?.type === 'probe' && <><Select label="Fertigkeit" className="hd-halb" value={k.skill} onChange={(skill) => onChange({ ...k, skill })} options={SKILL_OPTIONS} /><NumberInput label="Schwierigkeitsgrad" value={k.dc} min={1} max={40} onChange={(dc) => onChange({ ...k, dc })} /></>}
    {k?.type === 'haltung' && <><Select label="Richtung" className="hd-halb" value={k.min !== undefined ? 'ab' : 'bis'} onChange={(v) => onChange(v === 'ab' ? { type: 'haltung', min: k.min ?? k.max ?? 0 } : { type: 'haltung', max: k.max ?? k.min ?? 0 })} options={[{ value: 'ab', label: 'mindestens' }, { value: 'bis', label: 'höchstens' }]} /><NumberInput label="Haltung" min={-100} max={100} step={5} value={k.min ?? k.max ?? 0} onChange={(n) => onChange(k.min !== undefined ? { ...k, min: n } : { ...k, max: n })} /></>}
    {k?.type === 'quest' && <><Select label="Quest" className="hd-halb" value={k.questId} onChange={(questId) => onChange({ ...k, questId })} options={quests.map((q) => ({ value: q.id, label: q.name }))} /><Select label="Stand" className="hd-halb" value={k.status} onChange={(status) => onChange({ ...k, status })} options={QUEST_STATUS} /></>}
    {k?.type === 'merkmal' && <><div className="hd-halb"><TextInput aria-label="Merkmal" value={k.flag} onChange={(flag) => onChange({ ...k, flag })} /></div><Toggle checked={k.not} onChange={(not) => onChange({ ...k, not })}>fehlt</Toggle></>}
  </div></div>;
}
function Effects({ list, quests, onChange }: { list: DialogueEffect[]; quests: Quests; onChange: (l: DialogueEffect[]) => void }) {
  const put = (e: DialogueEffect) => onChange(list.map((x) => (x.id === e.id ? e : x)));
  return <div className="hd-ziel"><span>Folgen</span><div className="stapel" style={{ '--s': '6px' } as any}>
    {list.map((e) => <div className="reihe" key={e.id}>
      {e.type === 'haltung' && <><span>Haltung ändert sich um</span><NumberInput label="Änderung der Haltung" step={5} min={-100} max={100} value={e.delta} onChange={(delta) => put({ ...e, delta })} /></>}
      {e.type === 'hinweis' && <div style={{ flex: 1 }}><TextInput aria-label="Hinweis für die Gruppe" placeholder="Hinweis, den die Gruppe behält" value={e.text} onChange={(text) => put({ ...e, text })} /></div>}
      {e.type === 'quest' && <><Select label="Quest" className="hd-halb" value={e.questId} onChange={(questId) => put({ ...e, questId })} options={quests.map((q) => ({ value: q.id, label: q.name }))} /><Select label="Neuer Stand" className="hd-halb" value={e.status} onChange={(status) => put({ ...e, status })} options={QUEST_STATUS} /></>}
      {e.type === 'merkmal' && <div style={{ flex: 1 }}><TextInput aria-label="Merkmal setzen" placeholder="Merkmal, z. B. kennt das Losungswort" value={e.flag} onChange={(flag) => put({ ...e, flag })} /></div>}
      <IconButton size="klein" icon={Trash} label="Folge löschen" onClick={() => onChange(list.filter((x) => x.id !== e.id))} /></div>)}
    <Select label="Folge hinzufügen" value="" empty="Folge hinzufügen …" onChange={(t: string) => { const id = newId(); if (t) onChange([...list, t === 'haltung' ? { id, type: 'haltung', delta: 10 } : t === 'hinweis' ? { id, type: 'hinweis', text: '' } : t === 'quest' ? { id, type: 'quest', questId: quests[0]?.id, status: 'aktiv' } : { id, type: 'merkmal', flag: '' }]); }} options={[{ value: 'haltung', label: 'Haltung ändern' }, { value: 'hinweis', label: 'Hinweis geben' }, ...(quests.length ? [{ value: 'quest', label: 'Quest ändern' }] : []), { value: 'merkmal', label: 'Merkmal setzen' }]} />
  </div></div>;
}
