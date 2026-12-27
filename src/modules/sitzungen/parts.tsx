import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import Halt from '~icons/game-icons/halt';
import Star from '~icons/lucide/star';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { emit } from '@/core/bus';
import { newId } from '@/core/db';
import { useEntities, useSetting } from '@/core/hooks';
import { useStage } from '@/core/stage';
import Play from '~icons/lucide/play';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, IconButton, TextInput } from '@/ui';
import { type Check, resume, type Session, sessionLog, X_KEY, xCard } from './logic';
import { groupOf, type LogGroup, sentence } from './sentences';

export const useNow = (on = true, every = 1000) => { const [n, set] = useState(Date.now()); useEffect(() => { if (!on) return; set(Date.now()); const t = setInterval(() => set(Date.now()), every); return () => clearInterval(t); }, [on, every]); return n; };
export const useNames = () => { const h = useEntities(['character', 'npc'] as any, { scope: 'kampagne' }); return useMemo(() => new Map((h ?? []).map((e: any) => [e.id as string, e.name as string])), [h]); };

/** The evening as a candle: it burns down over the planned time. */
export function Candle({ rest, lit, size = 190 }: { rest: number; lit: boolean; size?: number }) {
  const h = 26 + 112 * Math.max(0, Math.min(1, rest)), top = 176 - h;
  return <svg className={`sitz-kerze${lit ? ' an' : ''}`} viewBox="0 0 120 200" height={size} width={size * 0.6} role="img" aria-label={`Noch ${Math.round(Math.max(0, rest) * 100)} Prozent der geplanten Zeit`}>
    <defs><linearGradient id="sitz-wachs" x1="0" x2="1"><stop offset="0" stopColor="#b98c55" /><stop offset=".3" stopColor="#f3dfb4" /><stop offset=".62" stopColor="#e2c48c" /><stop offset="1" stopColor="#8a6136" /></linearGradient><radialGradient id="sitz-schein"><stop offset="0" stopColor="#ffb45c" stopOpacity=".75" /><stop offset="1" stopColor="#ff8a3c" stopOpacity="0" /></radialGradient><linearGradient id="sitz-messing" x1="0" x2="1"><stop offset="0" stopColor="#5d4216" /><stop offset=".4" stopColor="#e5bd68" /><stop offset="1" stopColor="#4d3510" /></linearGradient></defs>
    {lit && <circle className="schein" cx="60" cy={top - 16} r="58" fill="url(#sitz-schein)" />}
    <path d={`M38 ${top + 5}Q60 ${top - 5} 82 ${top + 5}V178H38z`} fill="url(#sitz-wachs)" /><ellipse cx="60" cy={top + 4} rx="22" ry="5" fill={lit ? '#ffe6b0' : '#d9bd8b'} />
    <path d={`M80 ${top + 6}c7 4 5 12 6 20s-6 9-7 1zM41 ${top + 5}c-6 5-5 20-5 28s7 7 6-2z`} fill="#ecd3a0" />
    <path d={`M60 ${top + 3}q-2-7 1-13`} stroke="#2c1d12" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    {lit && <g className="flamme" style={{ transformOrigin: `60px ${top - 6}px` }}><path d={`M60 ${top - 46}c4 12 13 18 13 29a13 13 0 0 1-26 0c0-9 9-14 13-29z`} fill="#ff9a3c" /><path d={`M60 ${top - 32}c2 7 7 10 7 17a7 7 0 0 1-14 0c0-6 5-9 7-17z`} fill="#fff1c4" /></g>}
    <path d="M22 176h76l-9 12H31z" fill="url(#sitz-messing)" /><path d="M30 188h60v5H30z" fill="url(#sitz-messing)" /><path d="M97 178c17-3 18 13 2 11" stroke="#c39a48" strokeWidth="4" fill="none" />
  </svg>;
}

export function CheckList({ items, onChange, placeholder, add = 'Punkt', plain }: { /** no tick boxes, for lists that are never done */ plain?: boolean; items: Check[]; onChange: (l: Check[]) => void; placeholder: string; add?: string }) {
  const [t, setT] = useState('');
  const put = () => { if (t.trim()) { onChange([...items, { id: newId(), text: t.trim(), done: false }]); setT(''); } };
  return <div className="stapel" style={{ '--s': '5px' } as any}>{items.map((c) => <div key={c.id} className={`sitz-punkt${c.done ? ' fertig' : ''}`}>{plain ? <span aria-hidden>•</span> : <input type="checkbox" aria-label={`${c.text}: erledigt`} checked={c.done} onChange={() => onChange(items.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />}<TextInput aria-label="Text" value={c.text} onChange={(text) => onChange(items.map((x) => (x.id === c.id ? { ...x, text } : x)))} /><IconButton size="klein" icon={Trash} label={`${c.text} entfernen`} onClick={() => onChange(items.filter((x) => x.id !== c.id))} /></div>)}
    <div className="reihe" style={{ flexWrap: 'nowrap', marginTop: 4 }}><input className="eingabe" aria-label={placeholder} placeholder={placeholder} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') put(); }} /><Button icon={Plus} disabled={!t.trim()} onClick={put}>{add}</Button></div></div>;
}

/** Quick note. It goes over the bus into the log, with its time. */
export function NoteField({ autoFocus, rows = 2 }: { autoFocus?: boolean; rows?: number }) {
  const [t, setT] = useState('');
  const put = (marked: boolean) => { const text = t.trim(); if (!text) return; emit('note.logged', { text, ...(marked ? { marked } : {}) }); setT(''); };
  return <div className="stapel" style={{ '--s': '8px' } as any}><textarea className="eingabe" autoFocus={autoFocus} rows={rows} aria-label="Notiz" placeholder="Was passiert gerade? Enter speichert." value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); put(e.ctrlKey || e.metaKey); } }} />
    <div className="reihe"><Button variant="haupt" disabled={!t.trim()} onClick={() => put(false)}>Notieren</Button><Button icon={Star} disabled={!t.trim()} title="Strg und Enter" onClick={() => put(true)}>Wichtige Entscheidung</Button></div></div>;
}
export function XCard({ sessionId, size }: { sessionId?: Id | null; size?: 'klein' }) {
  const [before] = useSetting<unknown>(X_KEY, null), stage = useStage(), up = !!before && stage.mode === 'pause';
  if (up) return <Button size={size} icon={Play} title="Zeigt den Spielenden wieder, was vor der X-Karte zu sehen war." onClick={() => void resume(sessionId)}>X-Karte aufheben</Button>;
  return <Button className="sitz-x" size={size} variant="gefahr" icon={Halt} title="Hält sofort alles an, was die Spielenden sehen. Niemand muss erklären, warum." onClick={async () => { const back = await xCard(sessionId); toast('X-Karte: Alles steht still. Der Spielerbildschirm zeigt die Pause.', { tone: 'warnung', action: { label: 'Weiter', run: () => void back() } }); }}>X-Karte</Button>;
}

export const useSessionLog = (s?: Session) => useLiveQuery(() => (s ? sessionLog(s) : []), [s?.id, s?.data.startedAt, s?.data.endedAt]);
const GROUPS: { id: LogGroup; label: string }[] = [{ id: 'notiz', label: 'Notizen' }, { id: 'geschichte', label: 'Geschichte' }, { id: 'kampf', label: 'Kampf' }, { id: 'beute', label: 'Beute' }, { id: 'wurf', label: 'Würfe' }];
export function Protocol({ session, compact }: { session: Session; compact?: boolean }) {
  const log = useSessionLog(session), names = useNames();
  const [off, setOff] = useState<LogGroup[]>(['wurf']);
  const rows = (log ?? []).filter((e) => !off.includes(groupOf(e.type))).map((e) => ({ e, text: sentence(e, names) })).filter((r) => r.text);
  return <div className="sitz-protokoll">{!compact && <div className="reihe">{GROUPS.map((g) => <Button key={g.id} size="klein" pressed={!off.includes(g.id)} onClick={() => setOff(off.includes(g.id) ? off.filter((x) => x !== g.id) : [...off, g.id])}>{g.label}</Button>)}</div>}
    <ol>{rows.slice(compact ? -8 : -200).reverse().map(({ e, text }) => <li key={e.id} className={`${groupOf(e.type)}${e.marked ? ' wichtig' : ''}`}><time>{new Date(e.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</time><span>{e.marked && <Star aria-label="Wichtig" />}{text}</span></li>)}</ol>
    {!rows.length && <p className="leise">Noch nichts passiert. Szenen, Kämpfe, Beute und Deine Notizen erscheinen hier von selbst.</p>}
    {!compact && rows.length > 200 && <p className="leise">Gezeigt werden die letzten 200 von {rows.length} Einträgen.</p>}</div>;
}
