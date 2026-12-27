import { useState } from 'react';
import Goal from '~icons/game-icons/checklist';
import Chest from '~icons/game-icons/locked-chest';
import Trail from '~icons/game-icons/trail';
import Cross from '~icons/game-icons/crossroad';
import Cowled from '~icons/game-icons/cowled';
import Mask from '~icons/game-icons/domino-mask';
import Back from '~icons/lucide/arrow-left';
import Check from '~icons/lucide/check';
import Down from '~icons/lucide/arrow-down';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Plus from '~icons/lucide/plus';
import Show from '~icons/lucide/monitor-up';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash';
import Up from '~icons/lucide/arrow-up';
import { DAY, formatDate, formatTime, toTime, gameDate } from '@/core/clock';
import { deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId } from '@/core/hooks';
import { navigate } from '@/core/router';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { CalendarData, Id, QuestData } from '@/core/types';
import { forPlayers } from '@/core/visibility';
import { Button, ConfirmButton, EntityPicker, Field, IconButton, LinkButton, MarkdownEditor, NumberInput, Panel, Select, TextArea, TextInput, Toggle } from '@/ui';
import { Note } from './Board';
import { Chain } from './Chain';
import { CompleteDialog } from './CompleteDialog';
import { countdown, isClosed, progress, type Quest, QUEST_STATUS, QUEST_TYPES, type QuestStatus, setQuestStatus, toggleGoal } from './logic';

/** Text for the players' screen, built only from what forPlayers() lets through. */
export async function showQuest(q: Quest) {
  if (q.visibility !== 'players') await updateEntity(q.id, { visibility: 'players' });
  const pub = forPlayers({ ...q, visibility: 'players' });
  if (!pub) return;
  const goals = (pub.data.goals as QuestData['goals']).map((g) => `${g.done ? '✓' : '•'} ${g.text}`).join('\n');
  await setStage({ mode: 'titel', title: pub.name, text: [pub.summary, goals].filter(Boolean).join('\n\n'), entityId: null });
  toast(`„${q.name}“ ist auf dem Spielerbildschirm.`, { tone: 'gut' });
}

export function QuestDetail({ quest: q, quests, now, cal }: { quest: Quest; quests: Quest[]; now: number; cal?: CalendarData }) {
  const campaign = useCampaign(), cid = useCampaignId();
  const [finish, setFinish] = useState(false), [goal, setGoal] = useState('');
  const d = q.data, p = progress(d), time = countdown(d.deadline, now);
  const set = (data: Partial<QuestData>) => void updateEntity<'quest'>(q.id, { data });
  const goals = (f: (g: QuestData['goals']) => QuestData['goals']) => void updateEntity<'quest'>(q.id, (e) => { e.data.goals = f(e.data.goals ?? []); });
  const patchGoal = (id: Id, x: Partial<QuestData['goals'][number]>) => goals((l) => l.map((g) => (g.id === id ? { ...g, ...x } : g)));
  const move = (i: number, by: number) => goals((l) => { const c = [...l], [g] = c.splice(i, 1); c.splice(i + by, 0, g); return c; });
  const addGoal = () => { if (goal.trim()) { goals((l) => [...l, { id: newId(), text: goal.trim(), done: false }]); setGoal(''); } };
  const reward = (r: Partial<NonNullable<QuestData['reward']>>) => set({ reward: { ...d.reward, ...r } });
  const status = async (s: QuestStatus) => {
    if (s === d.status) return;
    if (s === 'erledigt') { setFinish(true); return; }
    const undo = await setQuestStatus(q.id, s);
    if (s === 'gescheitert') toast(`„${q.name}“ ist gescheitert.${d.consequence ? ` Folge: ${d.consequence}` : ''}`, { tone: 'gefahr', action: { label: 'Rückgängig', run: () => void undo() } });
  };
  const ways: { id: Id; text: string }[] = d.ways ?? [];
  const g = d.deadline != null ? gameDate(d.deadline, cal) : null;
  const months = cal?.months ?? [];
  const day = (x: { year?: number; month?: number; day?: number }) => g && cal && set({ deadline: toTime(cal, x.year ?? g.year, x.month ?? g.month, Math.min(x.day ?? g.day, months[x.month ?? g.month]?.days ?? 30), g.hour, g.minute) });
  return <>
    <div className="reihe"><LinkButton href="#/m/quests" variant="geist" icon={Back}>Zum Brett</LinkButton>
      <span className="rechts reihe"><IconButton icon={Star} label={q.favorite ? 'Kein Favorit mehr' : 'Als Favorit merken'} pressed={!!q.favorite} onClick={() => void updateEntity(q.id, { favorite: !q.favorite })} />
        <ConfirmButton icon={Trash} onConfirm={async () => { await deleteEntity(q.id); navigate('m/quests'); toast(`„${q.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(q.id) } }); }}>Löschen</ConfirmButton></span></div>
    <div className="quests-einzel">
      <div className="quests-aushang">
        <Note quest={q} now={now} full />
        <div className="reihe">{!isClosed(d.status) ? <><Button variant="haupt" size="gross" icon={Check} style={{ flex: 1 }} onClick={() => setFinish(true)}>Abschließen</Button><ConfirmButton size="gross" onConfirm={() => void status('gescheitert')}>Gescheitert</ConfirmButton></> : <Button style={{ flex: 1 }} onClick={() => void status('aktiv')}>Wieder aufnehmen</Button>}</div>
        <Button icon={Show} onClick={() => void showQuest(q)}>Am Spielerbildschirm zeigen</Button>
        <Toggle checked={q.visibility === 'players'} onChange={(v) => void updateEntity(q.id, { visibility: v ? 'players' : 'dm' })}>Steht im Spielerjournal</Toggle>
      </div>
      <div className="stapel" style={{ '--s': '16px' } as any}>
        <Panel><div className="stapel"><TextInput aria-label="Titel" value={q.name} onChange={(name) => void updateEntity(q.id, { name: name || 'Ohne Titel' })} style={{ fontFamily: 'var(--schrift-titel)', fontSize: 27 }} />
          <TextArea aria-label="Kurztext am Brett" rows={2} placeholder="Kurztext am Brett: Was wird gesucht, wer bittet darum?" value={q.summary} onChange={(summary) => void updateEntity(q.id, { summary })} />
          <div className="quests-felder"><Field label="Art"><Select value={d.type} onChange={(type) => set({ type })} options={QUEST_TYPES.map((t) => ({ value: t.id, label: t.label }))} /></Field><Field label="Status"><Select value={d.status} onChange={(s) => void status(s)} options={QUEST_STATUS.map((s) => ({ value: s.id, label: s.label }))} /></Field>
            {d.type === 'wiederkehrend' && <Field label="Wiederholt sich alle (Tage)"><NumberInput label="Tage" min={0} value={d.repeatDays ?? 7} onChange={(repeatDays) => set({ repeatDays })} /></Field>}</div></div></Panel>
        <Panel title={`Ziele${p.total ? `: ${p.done} von ${p.total}` : ''}`} icon={Goal}>
          {d.goals.map((x, i) => <div key={x.id} className={`quests-ziel${x.hidden ? ' versteckt' : ''}`}><input type="checkbox" aria-label={`${x.text}: geschafft`} checked={x.done} onChange={() => void toggleGoal(q.id, x.id)} /><TextInput aria-label={`Ziel ${i + 1}`} value={x.text} onChange={(text) => patchGoal(x.id, { text })} />
            <span className="reihe"><Button size="klein" variant="geist" pressed={!!x.optional} onClick={() => patchGoal(x.id, { optional: !x.optional })}>Optional</Button><IconButton size="klein" icon={x.hidden ? EyeOff : Eye} label={x.hidden ? 'Verborgen, antippen zum Aufdecken' : 'Sichtbar, antippen zum Verbergen'} pressed={!!x.hidden} onClick={() => patchGoal(x.id, { hidden: !x.hidden })} /><IconButton size="klein" icon={Up} label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)} /><IconButton size="klein" icon={Down} label="Nach unten" disabled={i === d.goals.length - 1} onClick={() => move(i, 1)} /><IconButton size="klein" icon={Trash} label="Ziel entfernen" onClick={() => goals((l) => l.filter((y) => y.id !== x.id))} /></span></div>)}
          <div className="reihe" style={{ marginTop: 8, flexWrap: 'nowrap' }}><input className="eingabe" aria-label="Neues Ziel" placeholder="Neues Ziel, Enter" value={goal} onChange={(e) => setGoal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addGoal(); }} /><Button icon={Plus} onClick={addGoal} disabled={!goal.trim()}>Ziel</Button></div>
          {p.ready && !isClosed(d.status) && <p style={{ marginTop: 10, color: 'var(--gut)', fontWeight: 700 }}>Alle Pflichtziele sind geschafft. Du kannst die Quest abschließen.</p>}
        </Panel>
        <div className="quests-spalten">
          <Panel title="Belohnung" icon={Chest}><div className="stapel"><div className="quests-felder"><Field label="EP für die Gruppe" hint="wird geteilt"><NumberInput label="EP" min={0} step={50} value={d.reward?.xp ?? 0} onChange={(xp) => reward({ xp })} /></Field><Field label="Gold" hint="in die Gruppenkasse"><NumberInput label="Gold" min={0} step={10} value={d.reward?.gold ?? 0} onChange={(gold) => reward({ gold })} /></Field></div>
            {(d.reward?.itemIds ?? []).map((id) => <EntityPicker key={id} kind="item" value={id} onChange={(n) => reward({ itemIds: (d.reward?.itemIds ?? []).flatMap((x) => (x === id ? (n ? [n] : []) : [x])) })} />)}
            <EntityPicker key={(d.reward?.itemIds ?? []).length} kind="item" placeholder="Gegenstand dazulegen" exclude={d.reward?.itemIds} onChange={(n) => n && reward({ itemIds: [...(d.reward?.itemIds ?? []), n] })} />
            <TextInput aria-label="Andere Belohnung" placeholder="Sonst noch: ein Gefallen, ein Haus, ein Titel" value={d.reward?.text} onChange={(text) => reward({ text })} /></div></Panel>
          <Panel title="Wer und wo" icon={Cowled}><div className="stapel"><Field label="Auftrag von"><EntityPicker kind="npc" value={d.giverId} onChange={(giverId) => set({ giverId })} /></Field><Field label="Ort"><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => set({ placeId })} /></Field>
            {(d.type === 'persoenlich' || d.characterId) && <Field label="Betrifft"><EntityPicker kind="character" value={d.characterId} onChange={(characterId) => set({ characterId })} /></Field>}{(d.type === 'fraktion' || d.factionId) && <Field label="Fraktion"><EntityPicker kind="faction" value={d.factionId} onChange={(factionId) => set({ factionId })} /></Field>}</div></Panel>
          <Panel title="Frist" icon={Trail} className="quests-breit"><div className="stapel">{d.deadline == null ? <div className="reihe"><span className="leise">Keine Frist.</span>{[1, 3, 7, 14].map((n) => <Button key={n} size="klein" onClick={() => set({ deadline: now + n * DAY })}>{n === 1 ? '1 Tag' : `${n} Tage`}</Button>)}</div>
            : <><p><b style={{ color: time?.overdue || time?.soon ? 'var(--blut)' : undefined }}>{time?.text}</b> <span className="leise">bis {formatDate(d.deadline, cal)}, {formatTime(d.deadline, cal)} Uhr</span></p>{g && <div className="quests-felder"><Field label="Tag"><NumberInput label="Tag" min={1} max={months[g.month]?.days} value={g.day} onChange={(x) => day({ day: x })} /></Field><Field label="Monat"><Select value={String(g.month)} onChange={(x) => day({ month: Number(x) })} options={months.map((m, i) => ({ value: String(i), label: m.name }))} /></Field><Field label="Jahr"><NumberInput label="Jahr" value={g.year} onChange={(x) => day({ year: x })} /></Field><Button onClick={() => set({ deadline: null })}>Ohne Frist</Button></div>}</>}</div></Panel>
          <Panel title="Wege und Folgen" icon={Cross} className="quests-breit"><div className="stapel"><h4>So könnte es auch gehen</h4>{ways.map((w, i) => <div key={w.id} className="reihe" style={{ flexWrap: 'nowrap' }}><TextInput aria-label={`Weg ${i + 1}`} placeholder="Schleichen, verhandeln, überlisten …" value={w.text} onChange={(text) => set({ ways: ways.map((x) => (x.id === w.id ? { ...x, text } : x)) })} /><IconButton icon={Trash} label="Weg entfernen" onClick={() => set({ ways: ways.filter((x) => x.id !== w.id) })} /></div>)}<div><Button size="klein" icon={Plus} onClick={() => set({ ways: [...ways, { id: newId(), text: '' }] })}>Lösungsweg</Button></div>
            <Field label="Wenn sie scheitern oder zu spät kommen"><TextArea rows={2} value={d.consequence} onChange={(consequence) => set({ consequence })} placeholder="Was passiert dann in der Welt?" /></Field></div></Panel>
          <Panel title="Danach" icon={Trail} className="quests-breit"><div className="stapel">{(d.nextQuestIds ?? []).map((id) => <EntityPicker key={id} kind="quest" value={id} onChange={(n) => set({ nextQuestIds: (d.nextQuestIds ?? []).flatMap((x) => (x === id ? (n ? [n] : []) : [x])) })} />)}
            <EntityPicker key={(d.nextQuestIds ?? []).length} kind="quest" placeholder="Folge-Quest suchen oder neu anlegen" exclude={[q.id, ...(d.nextQuestIds ?? [])]} onChange={(n, e) => { if (!n) return; set({ nextQuestIds: [...(d.nextQuestIds ?? []), n] }); if (e && Date.now() - e.createdAt < 5000) void updateEntity<'quest'>(n, { data: { status: 'geruecht' } }); }} /><p className="leise">Folge-Quests im Status „Gerücht“ öffnen sich beim Abschluss von selbst.</p><Chain quests={quests} focus={q.id} /></div></Panel>
          <Panel title="Beschreibung" className="quests-breit"><MarkdownEditor value={q.body} onChange={(body) => void updateEntity(q.id, { body })} rows={6} label="Beschreibung" /></Panel>
          <Panel title="Nur für Dich" icon={Mask} className="quests-breit"><MarkdownEditor value={q.secret} onChange={(secret) => void updateEntity(q.id, { secret })} rows={5} label="Geheimnis" placeholder="Wer lügt? Was steckt wirklich dahinter?" /></Panel>
        </div>
      </div>
    </div>
    {finish && <CompleteDialog id={q.id} onClose={() => setFinish(false)} />}
    {void campaign}{void cid}
  </>;
}
