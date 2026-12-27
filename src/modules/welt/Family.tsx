import { useMemo, useState } from 'react';
import { updateEntity } from '@/core/db';
import { peekEntity } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, EmptyState, EntityImage, EntityPicker, Segmented } from '@/ui';
import Tree from '~icons/game-icons/family-tree';
import { viewHref } from './actions';
import { familyLayout, kinship } from './graph';

const TYPES = ['Elternteil', 'Kind', 'Ehe'] as const;
const CW = 172, CH = 176, PIC = 88;
/** The bond is stored once, on the first person: { to, type: 'Elternteil' } means `to` is a parent. */
const bond = (a: Id, b: Id, type: string) => updateEntity(a, (e: Entity<any>) => { const r = (e.data.relations ??= []); if (!r.some((x: any) => x.to === b && x.type === type)) r.push({ to: b, type, value: 0 }); });

export default function Family({ all, focus }: { all: Entity<any>[]; focus?: Id }) {
  const npcs = useMemo(() => all.filter((e) => e.kind === 'npc'), [all]), house = all.find((e) => e.id === focus && e.kind === 'lore');
  const [type, setType] = useState<(typeof TYPES)[number]>('Elternteil');
  const kin = useMemo(() => kinship(npcs), [npcs]);
  const houses = all.filter((e) => e.kind === 'lore' && e.data.type === 'haus');
  const start = house ? npcs.find((n) => n.id === house.data.headId) ?? npcs.find((n) => n.links.some((l) => l.to === house.id)) : npcs.find((n) => n.id === focus) ?? npcs.find((n) => kin.people.has(n.id));
  const lay = useMemo(() => (start ? familyLayout(kin, start.id) : null), [kin, start?.id]);
  const go = (id: Id | null) => { location.hash = id ? viewHref('stamm', { fokus: id }) : viewHref('stamm'); };
  if (!npcs.length) return <EmptyState icon={Tree} title="Noch niemand mit Verwandtschaft" action={<a className="knopf haupt" href="#/m/personen">Personen anlegen</a>}>Ein Stammbaum braucht mindestens eine Person.</EmptyState>;
  const at = new Map(lay?.boxes.map((b) => [b.id, { x: b.x * CW + CW / 2, y: b.gen * CH }])), cy = PIC / 2;
  const lines: string[] = [];
  if (lay) {
    for (const [a, set] of kin.spouses) for (const b of set) { const p = at.get(a), q = at.get(b); if (a < b && p && q) lines.push(`M${p.x} ${p.y + cy}H${q.x}`); }
    for (const [c, ps] of kin.parents) { const k = at.get(c), up = [...ps].map((p) => at.get(p)).filter((p) => !!p); if (!k || !up.length) continue; const mid = up.reduce((s, p) => s + p.x, 0) / up.length, py = Math.max(...up.map((p) => p.y)), pair = up.length === 2 && up[0].y === up[1].y, bar = k.y - 18; lines.push(`M${mid} ${pair ? py + cy : py + CH - 32}V${bar}H${k.x}V${k.y}`); }
  }
  return <div className="stapel" style={{ '--s': '14px' } as any}>
    <div className="welt-stamm-kopf"><div style={{ flex: '1 1 240px', maxWidth: 360 }}><EntityPicker kind="npc" value={start?.id ?? null} placeholder="Wessen Familie?" onChange={go} /></div>
      {!!houses.length && <div className="reihe">{houses.slice(0, 8).map((h) => <Button key={h.id} size="klein" pressed={h.id === focus} onClick={() => go(h.id)}>{h.name}</Button>)}</div>}</div>
    {house && !start && <p className="welt-luecke">{house.name} hat noch kein Oberhaupt. Trage es im Steckbrief ein, dann wächst hier der Stammbaum.</p>}
    {start && lay && <><div className="welt-stamm"><div className="welt-stamm-feld" style={{ width: lay.width * CW, height: lay.gens * CH - 20 }}><svg width={lay.width * CW} height={lay.gens * CH} aria-hidden>{lines.map((d, i) => <path key={i} d={d} />)}</svg>
      {lay.boxes.map((b) => { const n = npcs.find((x) => x.id === b.id)!, p = at.get(b.id)!; return <button type="button" key={b.id} className={`welt-ahne${n.data.status === 'tot' ? ' tot' : ''}${n.id === start.id ? ' an' : ''}`} style={{ left: p.x - 75, top: p.y }} onClick={() => (n.id === start.id ? peekEntity(n.id) : go(n.id))}><EntityImage entity={n} size={PIC} /><b>{n.name}</b>{(n.data.job || n.data.status === 'tot') && <small>{n.data.status === 'tot' ? 'verstorben' : n.data.job}</small>}</button>; })}</div></div>
      <section className="welt-kasten"><h4>Verwandte von {start.name} eintragen</h4><div className="welt-stamm-kopf"><Segmented label="Verwandtschaft" value={type} onChange={setType} options={TYPES.map((t) => ({ value: t, label: t === 'Ehe' ? 'Ehepartner' : t }))} /><div style={{ flex: '1 1 240px' }}><EntityPicker kind="npc" value={null} exclude={lay.boxes.map((b) => b.id)} placeholder="Name suchen oder neu anlegen" onChange={(id) => { if (id) void bond(start.id, id, type); }} /></div></div>
        {lay.boxes.length > 1 && <div className="reihe">{(start.data.relations ?? []).filter((r: any) => TYPES.includes(r.type)).map((r: any) => <Button key={r.to + r.type} size="klein" variant="geist" onClick={() => updateEntity(start.id, (e: Entity<any>) => { e.data.relations = e.data.relations.filter((x: any) => !(x.to === r.to && x.type === r.type)); })}>{npcs.find((n) => n.id === r.to)?.name} ({r.type}) lösen</Button>)}</div>}</section></>}
  </div>;
}
