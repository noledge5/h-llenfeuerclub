import { useState } from 'react';
import Trash from '~icons/lucide/x';
import Plus from '~icons/lucide/plus';
import { emit } from '@/core/bus';
import { newId } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { peekEntity } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, IconButton, Meter, NumberInput, Select } from '@/ui';
import { type Derived, entryWeight, itemOf, type ItemMap } from './regeln';
import { change, type Hero } from './teile';

const kg = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('de-DE')} kg`;
const COINS = [['pm', 'Platin'], ['gm', 'Gold'], ['em', 'Elektrum'], ['sm', 'Silber'], ['km', 'Kupfer']] as const;
const BAG = ['behaelter', 'reittier'];

export function Inventar({ hero, x, items }: { hero: Hero; x: Derived; items: ItemMap }) {
  const d = hero.data, inv = d.inventory ?? [], [q, setQ] = useState('');
  const library = useEntities('item'), s = q.trim().toLowerCase();
  const hits = s.length > 1 ? (library ?? []).filter((i) => i.name.toLowerCase().includes(s)).sort((a, b) => Number(b.name.toLowerCase().startsWith(s)) - Number(a.name.toLowerCase().startsWith(s)) || a.name.length - b.name.length).slice(0, 8) : [];
  const patch = (id: string, p: Record<string, any>) => change(hero.id, (c) => { c.inventory = c.inventory.map((e) => (e.id === id ? { ...e, ...p } : e)); });
  const addItem = (i?: Entity<'item'>) => {
    const name = i?.name ?? q.trim(); if (!name) return;
    void change(hero.id, (c) => { const same = c.inventory.find((e) => (i ? e.itemId === i.id : !e.itemId && e.name === name)); if (same) same.qty++; else c.inventory = [...c.inventory, { id: newId(), itemId: i?.id ?? null, name, qty: 1 }]; });
    emit('item.gained', { itemId: i?.id, name, characterId: hero.id }); setQ('');
  };
  const equip = (id: string, on: boolean) => change(hero.id, (c) => {
    const kind = (e: (typeof inv)[number]) => itemOf(e, items)?.armor?.kind, me = c.inventory.find((e) => e.id === id)!, k = kind(me);
    // only one suit of armour and one shield at a time
    c.inventory = c.inventory.map((e) => (e.id === id ? { ...e, equipped: on } : on && k && kind(e) && (kind(e) === 'schild') === (k === 'schild') ? { ...e, equipped: false } : e));
  });
  const bags = inv.filter((e) => BAG.includes(itemOf(e, items)?.category ?? '') || /rucksack|beutel|tasche|truhe|sack/i.test(e.name));
  const row = (e: (typeof inv)[number], deep = 0) => { const i = itemOf(e, items), w = entryWeight(e, items); return <div key={e.id} className={`cb-ding${e.equipped ? ' an' : ''}`} style={deep ? { marginLeft: 22 } : undefined}>
    <button type="button" className="cb-anlegen" aria-pressed={!!e.equipped} onClick={() => void equip(e.id, !e.equipped)} title={e.equipped ? 'Ablegen' : 'Ausrüsten'}>{e.equipped ? 'An' : 'Aus'}</button>
    <div>{e.itemId ? <button type="button" className="cb-zaubername" onClick={() => peekEntity(e.itemId!)}>{e.unidentified ? i?.unidentified?.name ?? 'Unbekannter Gegenstand' : e.name}</button> : <b>{e.name}</b>}<small>{[w ? kg(w) : '', i?.attunement && (e.attuned ? 'eingestimmt' : 'braucht Einstimmung'), i?.armor && (i.armor.kind === 'schild' ? 'RK +2' : `RK ${i.armor.base}`), i?.weapon && i.weapon.damage.replace('d', 'W')].filter(Boolean).join(', ')}</small></div>
    {i?.attunement && <Button size="klein" pressed={!!e.attuned} onClick={() => void patch(e.id, { attuned: !e.attuned })}>Einstimmen</Button>}
    {bags.length > 0 && !bags.includes(e) && <Select className="cb-behaelter" label={`${e.name} verstauen`} value={e.parentId ?? ''} empty="am Körper" options={bags.map((b) => ({ value: b.id, label: b.name }))} onChange={(v) => void patch(e.id, { parentId: v || null })} />}
    <span className="cb-menge"><button type="button" aria-label={`${e.name}: einer weniger`} disabled={e.qty <= 1} onClick={() => void patch(e.id, { qty: e.qty - 1 })}>−</button><b>{e.qty}</b><button type="button" aria-label={`${e.name}: einer mehr`} onClick={() => void patch(e.id, { qty: e.qty + 1 })}>+</button></span>
    <IconButton size="klein" icon={Trash} label={`${e.name} weglegen`} onClick={() => void change(hero.id, (c) => { c.inventory = c.inventory.filter((y) => y.id !== e.id).map((y) => (y.parentId === e.id ? { ...y, parentId: null } : y)); })} />
  </div>; };
  const top = inv.filter((e) => !e.parentId || !inv.some((b) => b.id === e.parentId));
  return <div className="stapel">
    <div className="cb-muenzen">{COINS.map(([k, name]) => <label key={k} className={k}><i aria-hidden /><NumberInput plain label={name} min={0} value={d.coins?.[k] ?? 0} onChange={(v) => void change(hero.id, (c) => { c.coins = { ...c.coins, [k]: v }; })} /><span>{name}</span></label>)}</div>
    <div className="cb-last"><Meter value={x.carried} max={x.capacity} label="Traglast" color={x.overloaded ? 'var(--blut)' : x.carried > x.capacity / 2 ? 'var(--gold)' : 'var(--gut)'} /><span>{kg(x.carried)} von {kg(x.capacity)}</span>{!!x.attuned && <span>{x.attuned} eingestimmt</span>}</div>
    <div className="cb-suche"><input className="eingabe" aria-label="Gegenstand hinzufügen" placeholder="Gegenstand hinzufügen" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addItem(hits.find((h) => h.name.toLowerCase() === s)); }} /><Button icon={Plus} disabled={!s} onClick={() => addItem(hits.find((h) => h.name.toLowerCase() === s))}>Eintragen</Button>
      {!!hits.length && <div className="tafel cb-treffer-liste">{hits.map((h) => <button key={h.id} type="button" className="eintrag" onClick={() => addItem(h)}><div><b>{h.name}</b><small>{h.summary}</small></div></button>)}</div>}</div>
    {!inv.length && <p className="leise">Der Rucksack ist leer. Such oben nach einem Gegenstand oder tipp einen eigenen Namen ein.</p>}
    <div>{top.map((e) => [row(e), ...inv.filter((y) => y.parentId === e.id).map((y) => row(y, 1))])}</div>
  </div>;
}
