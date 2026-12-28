import { DAY, DEFAULT_CALENDAR, formatDuration, gameDate, toTime } from '@/core/clock';
import { deleteEntity, linkEntities, restoreEntity, unlinkEntities, updateEntity } from '@/core/db';
import { toast } from '@/core/store';
import type { CalendarData, Entity } from '@/core/types';
import { Button, Chip, ConfirmButton, Drawer, EntityChip, EntityPicker, Field, IconButton, ImagePicker, MarkdownEditor, NumberInput, Segmented, Select, TextInput, Toggle } from '@/ui';
import Check from '~icons/lucide/check';
import Trash from '~icons/lucide/trash';
import Close from '~icons/lucide/x';
import { ERA_COLORS, TYPES } from './types';

const patch = (id: string, data: Record<string, any>) => updateEntity(id, { data });

/** Day, month, year and hour in the calendar of the campaign. */
export function DateField({ time, onChange, cal = DEFAULT_CALENDAR, label }: { time: number; onChange: (t: number) => void; cal?: CalendarData; label: string }) {
  const g = gameDate(time, cal);
  const set = (p: Partial<{ year: number; month: number; day: number; hour: number }>) => { const n = { year: g.year, month: g.month, day: g.day, hour: g.hour, ...p }; onChange(toTime(cal, Math.round(n.year), n.month, Math.min(n.day, cal.months[n.month].days), n.hour, g.minute)); };
  return <div className="feld" role="group" aria-label={label}><span>{label}</span><div className="zeit-datum">
    <NumberInput plain label={`${label}: Tag`} min={1} max={cal.months[g.month].days} value={g.day} onChange={(day) => set({ day })} />
    <Select label={`${label}: Monat`} value={String(g.month)} onChange={(m) => set({ month: Number(m) })} options={cal.months.map((m, i) => ({ value: String(i), label: m.name }))} />
    <NumberInput plain label={`${label}: Jahr`} value={g.year} onChange={(year) => set({ year })} />
    <Select label={`${label}: Uhrzeit`} value={String(g.hour)} onChange={(h) => set({ hour: Number(h) })} options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${h} Uhr` }))} /></div>
    <small>{g.weekday}{g.year < 0 ? `, ${-g.year} Jahre vor der Zeitrechnung` : ''}</small></div>;
}

/** An event that was planned has happened: it moves into the history. */
export async function markHappened(e: Entity<'event'>) {
  await updateEntity<'event'>(e.id, { data: { type: 'geschichte', done: true } });
  toast(`${e.name} ist jetzt Geschichte.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void updateEntity<'event'>(e.id, { data: { type: 'geplant', done: false } }) } });
}

export function EventEditor({ e, cal, now, onClose }: { e: Entity<'event'>; cal?: CalendarData; now: number; onClose: () => void }) {
  const d = e.data, people = e.links.filter((l) => l.rel === 'beteiligt');
  const setTime = (time: number) => patch(e.id, { time, ...(d.endTime != null ? { endTime: Math.max(time, d.endTime + (time - d.time)) } : {}) });
  return <Drawer title={d.era ? 'Epoche' : 'Ereignis'} onClose={onClose}><div className="stapel" style={{ '--s': '15px' } as any}>
    <Field label="Name"><TextInput value={e.name} onChange={(v) => v.trim() && updateEntity(e.id, { name: v.trim() })} /></Field>
    {!d.era && <Field label="Art"><Select value={d.type} onChange={(type) => patch(e.id, { type, done: false })} options={TYPES.map((t) => ({ value: t.id, label: t.one }))} /></Field>}
    {d.type === 'geplant' && !d.era && <div className="reihe"><Chip color="#b9a1ff">{d.time <= now ? 'Fällig' : `In ${formatDuration(d.time - now)}`}</Chip><Button size="klein" icon={Check} onClick={() => markHappened(e)}>Ist eingetreten</Button></div>}
    <DateField label={d.era || d.endTime != null ? 'Beginn' : 'Zeitpunkt'} time={d.time} cal={cal} onChange={setTime} />
    {!d.era && <Toggle checked={d.endTime != null} onChange={(v) => patch(e.id, { endTime: v ? d.time + DAY : null })}>Dauert länger an</Toggle>}
    {(d.era || d.endTime != null) && <DateField label="Ende" time={d.endTime ?? d.time} cal={cal} onChange={(t) => patch(e.id, { endTime: Math.max(d.time, t) })} />}
    {d.era && <Field label="Farbe"><Select value={d.color ?? 'var(--gold)'} onChange={(color) => patch(e.id, { color })} options={ERA_COLORS} /></Field>}
    <Field label="In einem Satz"><TextInput value={e.summary} onChange={(summary) => updateEntity(e.id, { summary })} /></Field>
    <div className="feld"><span>Ort</span><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => patch(e.id, { placeId })} placeholder="Wo geschieht es?" /></div>
    <div className="feld"><span>Beteiligte</span>{people.map((l) => <div key={l.to} className="reihe"><EntityChip id={l.to} fallback="gelöscht" /><IconButton className="rechts" size="klein" icon={Close} label="Entfernen" onClick={() => unlinkEntities(e.id, l.to, 'beteiligt')} /></div>)}
      <EntityPicker kind={['npc', 'faction', 'character', 'monster']} value={null} exclude={people.map((l) => l.to)} placeholder="Person oder Fraktion" onChange={(id) => { if (id) void linkEntities(e.id, id, 'beteiligt'); }} /></div>
    <div className="feld"><span>Was geschieht?</span><MarkdownEditor key={e.id} value={e.body} rows={6} label="Was geschieht?" onChange={(body) => updateEntity(e.id, { body })} /></div>
    <div className="feld"><span>Nur für dich</span><MarkdownEditor key={`${e.id}s`} value={e.secret} rows={3} label="Geheimes" placeholder="Was wirklich geschah." onChange={(secret) => updateEntity(e.id, { secret })} /></div>
    <div className="feld"><span>Wer weiß davon?</span><Segmented label="Wer weiß davon?" value={e.visibility} onChange={(visibility) => updateEntity(e.id, { visibility })} options={[{ value: 'dm', label: e.knownBy?.length ? 'Nur Eingeweihte' : 'Nur du' }, { value: 'players', label: 'Alle Spielenden' }]} /></div>
    <div className="feld"><span>Bild</span><ImagePicker value={e.image} height={130} onChange={(image) => updateEntity(e.id, { image })} /></div>
    <div><ConfirmButton icon={Trash} onConfirm={async () => { onClose(); await deleteEntity(e.id); toast(`„${e.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div>
  </div></Drawer>;
}
