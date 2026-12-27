import { useEffect, useState } from 'react';
import { DEFAULT_CALENDAR, formatDate, type Season, yearLength } from '@/core/clock';
import { createEntity, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { toast } from '@/core/store';
import type { CalendarData, Entity } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityRow, Field, IconButton, ListDetail, NumberInput, Panel, Select, TextInput } from '@/ui';
import Plus from '~icons/lucide/plus';
import Copy from '~icons/lucide/copy';
import Up from '~icons/lucide/arrow-up';
import Trash from '~icons/lucide/trash';
import Check from '~icons/lucide/check';
import { isPreset } from './presets';

const SEASONS: { value: Season; label: string }[] = [{ value: 'fruehling', label: 'Frühling' }, { value: 'sommer', label: 'Sommer' }, { value: 'herbst', label: 'Herbst' }, { value: 'winter', label: 'Winter' }];

export function CalendarEditor({ campaign, id }: { campaign: Entity<'campaign'>; id?: string }) {
  const all = useEntities('calendar') ?? [];
  const activeId = campaign.data.calendarId || 'kalender-standard';
  const [open, setOpen] = useState<string>(id ?? activeId);
  useEffect(() => { if (id) setOpen(id); }, [id]);
  const e = all.find((x) => x.id === open) ?? all[0];
  const use = (x: Entity) => { void updateEntity<'campaign'>(campaign.id, { data: { calendarId: x.id } }); toast(`${x.name} gilt jetzt für diese Kampagne.`, { tone: 'gut' }); };
  const copy = async (x: Entity<'calendar'>) => { const c = await duplicateEntity<'calendar'>(x.id, { campaignId: campaign.id, name: `${x.name} (eigen)`, tags: [], source: 'eigen' }); if (c) { setOpen(c.id); use(c); } };
  const fresh = async () => { const c = await createEntity('calendar', { name: 'Mein Kalender', campaignId: campaign.id, data: structuredClone(DEFAULT_CALENDAR) }); setOpen(c.id); };
  return <ListDetail open={false} width={300} list={<div className="stapel"><div className="tafel" style={{ padding: 6 }}>{all.map((x) => <EntityRow key={x.id} entity={x} active={x.id === e?.id} onClick={() => setOpen(x.id)} sub={x.summary ?? `${x.data.months.length} Monate, ${yearLength(x.data)} Tage`} right={x.id === activeId ? <Chip icon={Check} color="var(--gut)">aktiv</Chip> : undefined} />)}</div><Button icon={Plus} onClick={() => void fresh()}>Neuer Kalender</Button></div>}>
    {e && <Edit key={e.id} e={e} campaign={campaign} active={e.id === activeId} onUse={() => use(e)} onCopy={() => void copy(e)} onDelete={() => { void deleteEntity(e.id); if (e.id === activeId) void updateEntity<'campaign'>(campaign.id, { data: { calendarId: null } }); setOpen('kalender-standard'); toast(`${e.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }} />}
  </ListDetail>;
}

function Edit({ e, campaign, active, onUse, onCopy, onDelete }: { e: Entity<'calendar'>; campaign: Entity<'campaign'>; active: boolean; onUse: () => void; onCopy: () => void; onDelete: () => void }) {
  const c = e.data, locked = isPreset(e.id);
  const set = (f: (d: CalendarData) => void) => void updateEntity<'calendar'>(e.id, (x) => f(x.data));
  const swap = <T,>(a: T[], i: number) => { [a[i - 1], a[i]] = [a[i], a[i - 1]]; };
  const actions = <>{!active && <Button size="klein" variant="haupt" icon={Check} onClick={onUse}>Für die Kampagne</Button>}<Button size="klein" icon={Copy} onClick={onCopy}>Kopieren und ändern</Button>{!locked && <ConfirmButton size="klein" onConfirm={onDelete}>Löschen</ConfirmButton>}</>;
  return <div className="stapel kal-bauen" style={{ '--s': '16px' } as any}>
    <Panel title={e.name} actions={actions}>
      <p>{c.months.length} Monate, {yearLength(c)} Tage im Jahr, Wochen zu {c.weekdays.length} Tagen. Heute ist hier der <b>{formatDate(campaign.data.time, c)}</b>.</p>
      {locked ? <p className="leise">Das ist eine Vorlage. Mit „Kopieren und ändern“ baust du daraus deinen eigenen Kalender.</p> : <div className="kal-reihen"><Field label="Name"><TextInput value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /></Field><Field label="Jahreszählung"><TextInput value={c.yearName} placeholder="n. d. Fall" onChange={(v) => set((d) => { d.yearName = v; })} /></Field></div>}
    </Panel>
    <fieldset disabled={locked} className="kal-feldsatz">
      <Panel title="Monate" actions={!locked && <Button size="klein" icon={Plus} onClick={() => set((d) => { d.months.push({ name: `Monat ${d.months.length + 1}`, days: 30, season: 'sommer' }); })}>Monat</Button>}>
        <div className="kal-liste">{c.months.map((m, i) => <div key={i} data-jahr={m.season ?? 'sommer'}><span className="kal-nummer">{i + 1}</span><TextInput aria-label={`Name von Monat ${i + 1}`} value={m.name} disabled={locked} onChange={(v) => set((d) => { d.months[i].name = v; })} /><NumberInput label={`Tage in ${m.name}`} min={1} max={400} value={m.days} onChange={(v) => set((d) => { d.months[i].days = Math.round(v); })} /><Select label={`Jahreszeit von ${m.name}`} value={m.season ?? 'sommer'} options={SEASONS} disabled={locked} onChange={(v) => set((d) => { d.months[i].season = v; })} />
          {!locked && <span className="reihe"><IconButton size="klein" icon={Up} label={`${m.name} nach oben`} disabled={!i} onClick={() => set((d) => swap(d.months, i))} /><IconButton size="klein" icon={Trash} label={`${m.name} entfernen`} disabled={c.months.length < 2} onClick={() => set((d) => { d.months.splice(i, 1); d.holidays = d.holidays.filter((h) => h.month !== i).map((h) => ({ ...h, month: h.month > i ? h.month - 1 : h.month })); })} /></span>}</div>)}</div></Panel>
      <div className="kal-paar">
        <Panel title="Wochentage" actions={!locked && <Button size="klein" icon={Plus} onClick={() => set((d) => { d.weekdays.push(`Tag ${d.weekdays.length + 1}`); })}>Tag</Button>}><div className="kal-liste schmal">{c.weekdays.map((w, i) => <div key={i}><span className="kal-nummer">{i + 1}</span><TextInput aria-label={`Wochentag ${i + 1}`} value={w} disabled={locked} onChange={(v) => set((d) => { d.weekdays[i] = v; })} />{!locked && <IconButton size="klein" icon={Trash} label={`${w} entfernen`} disabled={c.weekdays.length < 2} onClick={() => set((d) => { d.weekdays.splice(i, 1); })} />}</div>)}</div></Panel>
        <Panel title="Sonne"><div className="kal-liste schmal">{SEASONS.map((s) => { const v = (c.sun ?? DEFAULT_CALENDAR.sun!)[s.value]; const put = (k: 0 | 1, n: number) => set((d) => { d.sun = { ...(d.sun ?? DEFAULT_CALENDAR.sun!) }; d.sun[s.value] = [...d.sun[s.value]] as [number, number]; d.sun[s.value][k] = n; }); return <div key={s.value} data-jahr={s.value}><b>{s.label}</b><NumberInput plain label={`Aufgang im ${s.label}`} min={0} max={12} step={.5} value={v[0]} onChange={(n) => put(0, n)} /><span>bis</span><NumberInput plain label={`Untergang im ${s.label}`} min={12} max={24} step={.5} value={v[1]} onChange={(n) => put(1, n)} /><span>Uhr</span></div>; })}</div></Panel>
      </div>
      <Panel title="Monde" actions={!locked && <Button size="klein" icon={Plus} onClick={() => set((d) => { d.moons.push({ name: `Mond ${d.moons.length + 1}`, cycle: 20, shift: 0, color: '#c9b7ff' }); })}>Mond</Button>}>
        <div className="kal-liste">{c.moons.map((m, i) => <div key={i}><input type="color" aria-label={`Farbe von ${m.name}`} value={m.color ?? '#e8e4ff'} onChange={(ev) => set((d) => { d.moons[i].color = ev.target.value; })} /><TextInput aria-label={`Name von Mond ${i + 1}`} value={m.name} disabled={locked} onChange={(v) => set((d) => { d.moons[i].name = v; })} /><Field label="Umlauf in Tagen"><NumberInput label={`Umlauf von ${m.name}`} min={2} max={1000} step={.5} value={m.cycle} onChange={(v) => set((d) => { d.moons[i].cycle = v; })} /></Field><Field label="Verschiebung"><NumberInput label={`Verschiebung von ${m.name}`} value={m.shift} onChange={(v) => set((d) => { d.moons[i].shift = v; })} /></Field>{!locked && <IconButton size="klein" icon={Trash} label={`${m.name} entfernen`} onClick={() => set((d) => { d.moons.splice(i, 1); })} />}</div>)}{!c.moons.length && <p className="leise">Kein Mond am Himmel. Lege oben einen an.</p>}</div></Panel>
      <Panel title="Feste" actions={!locked && <Button size="klein" icon={Plus} onClick={() => set((d) => { d.holidays.push({ name: 'Neues Fest', month: 0, day: 1 }); })}>Fest</Button>}>
        <div className="kal-liste">{c.holidays.map((h, i) => <div key={i}><NumberInput plain label={`Tag von ${h.name}`} min={1} max={c.months[h.month]?.days ?? 30} value={h.day} onChange={(v) => set((d) => { d.holidays[i].day = Math.round(v); })} /><Select label={`Monat von ${h.name}`} disabled={locked} value={String(h.month)} options={c.months.map((m, k) => ({ value: String(k), label: m.name }))} onChange={(v) => set((d) => { d.holidays[i].month = Number(v); })} /><TextInput aria-label={`Name von Fest ${i + 1}`} value={h.name} disabled={locked} onChange={(v) => set((d) => { d.holidays[i].name = v; })} /><TextInput aria-label={`Brauch: ${h.name}`} value={h.text} disabled={locked} placeholder="Was tun die Leute?" onChange={(v) => set((d) => { d.holidays[i].text = v; })} />{!locked && <IconButton size="klein" icon={Trash} label={`${h.name} entfernen`} onClick={() => set((d) => { d.holidays.splice(i, 1); })} />}</div>)}{!c.holidays.length && <p className="leise">Noch keine Feste.</p>}</div></Panel>
    </fieldset>
  </div>;
}
