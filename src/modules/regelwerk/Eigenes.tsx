import { type CSSProperties, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, updateEntity } from '@/core/db';
import type { Homebrew, OwnPower } from '@/core/homebrew';
import { DAMAGE_TYPES } from '@/core/rules';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, IconButton, NumberInput, Select, TextInput } from '@/ui';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';

const COLORS = ['#7d6bd6', '#e4593f', '#f0a13a', '#e8d15c', '#6fcf76', '#4fc7c0', '#5aa2f0', '#e26bb8', '#b8b3a8'];
/** Damage types and powers of this campaign. They show up in every list, also in the automation. */
export function OwnRules({ campaign }: { campaign: Entity<'campaign'> }) {
  const own = (campaign.data.homebrew ?? {}) as Homebrew, damage = own.damage ?? [], powers = own.powers ?? [], [art, setArt] = useState(''), [kraft, setKraft] = useState('');
  const save = (f: (h: Required<Homebrew>) => void) => updateEntity<'campaign'>(campaign.id, (c) => { const h = { damage: [], powers: [], ...(c.data.homebrew ?? {}) }; f(h); c.data.homebrew = h; });
  const party = (useLiveQuery(() => db.entities.bulkGet(campaign.data.party ?? []), [campaign.data.party]) ?? []).filter((e): e is Entity<'character'> => !!e && !e.deletedAt);
  const name = art.trim(), taken = DAMAGE_TYPES.some((d) => d.id === name || d.name.toLowerCase() === name.toLowerCase());
  const add = () => { if (!name || taken) return; void save((h) => { h.damage.push({ id: name, name, color: COLORS[h.damage.length % COLORS.length] }); }); setArt(''); };
  const invent = () => { const n = kraft.trim(); if (!n) return; void save((h) => { h.powers.push({ id: `eigen:${newId()}`, name: n, max: 3, per: 'lang' }); }); setKraft(''); };
  /** The heroes carry their own copy, so uses stay with each of them. */
  const hand = async (p: OwnPower) => {
    for (const h of party) await updateEntity<'character'>(h.id, (e) => { const r = e.data.resources ?? [], old = r.find((x) => x.id === p.id); e.data.resources = old ? r.map((x) => (x.id === p.id ? { ...x, name: p.name, max: p.max, per: p.per, used: Math.min(x.used, p.max) } : x)) : [...r, { id: p.id, name: p.name, max: p.max, used: 0, per: p.per }]; });
    toast(`Alle in der Gruppe haben jetzt „${p.name}“.`, { tone: 'gut' });
  };
  return <>
    <h2>Eigene Schadensarten</h2>
    {damage.length ? <ul className="rw-eigenes">{damage.map((d) => <li key={d.id}>
      <label className="rw-farbe" style={{ '--z': d.color } as CSSProperties}><input type="color" value={d.color} aria-label={`Farbe von ${d.name}`} onChange={(e) => { const color = e.target.value; void save((h) => { for (const x of h.damage) if (x.id === d.id) x.color = color; }); }} /></label>
      <TextInput aria-label="Name der Schadensart" value={d.name} onChange={(v) => void save((h) => { for (const x of h.damage) if (x.id === d.id) x.name = v || d.id; })} />
      <ConfirmButton size="klein" icon={Trash} aria-label={`${d.name} löschen`} onConfirm={() => { void save((h) => { h.damage = h.damage.filter((x) => x.id !== d.id); }); toast(`„${d.name}“ ist gelöscht.`, { action: { label: 'Rückgängig', run: () => void save((h) => { h.damage.push(d); }) } }); }} />
    </li>)}</ul> : <p className="leise">Schattenflamme, Zeitriss, Heimweh: Sie erscheinen bei Zaubern, Waffen, Monstern, im Kampf und in der Automatik.</p>}
    <form className="reihe" onSubmit={(e) => { e.preventDefault(); add(); }}><input className="eingabe rw-neu" aria-label="Neue Schadensart" placeholder="Neue Schadensart" value={art} maxLength={40} onChange={(e) => setArt(e.target.value)} /><Button type="submit" icon={Plus} disabled={!name || taken}>Schadensart anlegen</Button>{!!name && taken && <span className="leise">Die gibt es schon.</span>}</form>
    <h2>Eigene Kräfte</h2>
    {powers.length ? <ul className="rw-eigenes">{powers.map((p) => { const have = party.filter((h) => h.data.resources?.some((r) => r.id === p.id && r.name === p.name && r.max === p.max && r.per === p.per)).length; const set = (x: Partial<OwnPower>) => void save((h) => { h.powers = h.powers.map((y) => (y.id === p.id ? { ...y, ...x } : y)); }); return <li key={p.id}>
      <TextInput aria-label="Name der Kraft" value={p.name} onChange={(v) => set({ name: v || 'Kraft' })} />
      <NumberInput label={`Anwendungen von ${p.name}`} min={1} max={98} value={p.max} onChange={(max) => set({ max })} />
      <Select label="Kommt zurück" className="rw-rast" value={p.per} onChange={(per) => set({ per })} options={[{ value: 'kurz', label: 'kurze Rast' }, { value: 'lang', label: 'lange Rast' }]} />
      <Button size="klein" disabled={!party.length || have === party.length} onClick={() => void hand(p)}>{!party.length ? 'Noch keine Gruppe' : have === party.length ? 'Alle haben sie' : 'Der Gruppe geben'}</Button>
      <IconButton icon={Trash} label={`${p.name} löschen, auf den Bögen bleibt sie`} onClick={() => { void save((h) => { h.powers = h.powers.filter((x) => x.id !== p.id); }); toast(`„${p.name}“ ist gelöscht.`, { action: { label: 'Rückgängig', run: () => void save((h) => { h.powers.push(p); }) } }); }} />
    </li>; })}</ul> : <p className="leise">Mut, Glut, Wahnsinn: ein Vorrat auf jedem Bogen, den die Automatik kennt und verändern kann.</p>}
    <form className="reihe" onSubmit={(e) => { e.preventDefault(); invent(); }}><input className="eingabe rw-neu" aria-label="Neue Kraft" placeholder="Neue Kraft" value={kraft} maxLength={40} onChange={(e) => setKraft(e.target.value)} /><Button type="submit" icon={Plus} disabled={!kraft.trim()}>Kraft anlegen</Button></form>
  </>;
}
