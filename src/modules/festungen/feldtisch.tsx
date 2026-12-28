import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { saveAsset } from '@/core/assets';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { many, scatter } from '@/core/malen';
import type { Entity, Id, MapData, Token, Wall } from '@/core/types';
import type { Fort } from './aktionen';
import type { StrongholdData } from './bau';
import type { Battle, Side } from './schlacht';
import { FIELD, lineUp, wallAt } from './stellung';
import { Soldat } from './Soldat';

/** Brings a battle onto the table: a painted field and one figure for each regiment. */
const C = 40, W = FIELD.w * C, H = FIELD.h * C;
async function paint(el: ReactElement, w: number, h: number, name: string): Promise<Id> {
  const box = document.createElement('div'), root = createRoot(box); flushSync(() => root.render(el)); const svg = box.innerHTML; root.unmount();
  const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild fehlt'))), 'image/webp', 0.88)); return (await saveAsset(blob, { name: `${name}.webp`, tags: ['Schlacht'], folder: 'Schlachten' })).id;
}
const NS = 'http://www.w3.org/2000/svg';
/** Seen from above: meadow, field, stream, trees, and a wall if somebody sits behind one. */
function Field({ wall, snow, seed }: { wall: number | null; snow: boolean; seed: number }) {
  const r = (n: number) => scatter(n + seed * 13), g = snow ? ['#dfe7ea', '#cfdadf', '#e9eef0'] : ['#7f9a54', '#6d8a48', '#93ab62'], tree = (x: number, y: number, s: number, i: number) => <g key={`${x}-${i}`} transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx="9" cy="11" rx="30" ry="27" fill="#0003" /><circle r="28" fill={snow ? '#b9c9cc' : ['#3f6638', '#4a7340', '#35592f'][i % 3]} /><circle cx="-7" cy="-8" r="17" fill={snow ? '#e6eef0' : ['#527d48', '#5c8a4f', '#46703e'][i % 3]} /><circle cx="-11" cy="-12" r="7" fill="#fff" opacity=".14" /></g>;
  return <svg xmlns={NS} width={W} height={H} viewBox={`0 0 ${W} ${H}`}><rect width={W} height={H} fill={g[0]} />{many(70, (i) => <ellipse key={i} cx={r(i) * W} cy={r(i + 90) * H} rx={60 + r(i + 200) * 130} ry={30 + r(i + 260) * 60} fill={g[1 + (i % 2)]} opacity=".35" />)}
    <path d={`M${W * 0.5} -20q${-80 + r(4) * 160} ${H * 0.25} ${20 - r(5) * 60} ${H * 0.5}t${r(6) * 90} ${H * 0.55}`} stroke={snow ? '#b7c6cf' : '#b89a68'} strokeWidth="46" fill="none" opacity=".75" /><path d={`M-20 ${H * 0.5}Q${W * 0.3} ${H * (0.44 + r(7) * 0.1)} ${W * 0.5} ${H * 0.5}T${W + 20} ${H * 0.5}`} stroke={snow ? '#c5d0d5' : '#c4a874'} strokeWidth="58" fill="none" /><path d={`M-20 ${H * 0.5}Q${W * 0.3} ${H * (0.44 + r(7) * 0.1)} ${W * 0.5} ${H * 0.5}T${W + 20} ${H * 0.5}`} stroke="#0002" strokeWidth="6" strokeDasharray="60 26" fill="none" />
    {many(2, (i) => <g key={i} transform={`translate(${W * (i ? 0.72 : 0.2)} ${H * (i ? 0.16 : 0.8)}) rotate(${-8 + i * 14})`}><rect x="-120" y="-52" width="240" height="104" fill={snow ? '#d4dadb' : ['#c7a94f', '#a98a4a'][i]} />{many(9, (j) => <path key={j} d={`M-120 ${-46 + j * 12}h240`} stroke="#0002" strokeWidth="3" />)}</g>)}
    {many(420, (i) => { const x = r(i + 500) * W, y = r(i + 950) * H; return <path key={i} d={`M${x} ${y}l-3-9M${x} ${y}v-11M${x} ${y}l4-8`} stroke={snow ? '#a9babd' : '#5a7a3a'} strokeWidth="2" opacity=".6" />; })}{many(26, (i) => <ellipse key={i} cx={r(i + 1500) * W} cy={r(i + 1600) * H} rx={6 + r(i) * 12} ry={5 + r(i) * 8} fill="#8f8a86" stroke="#5a554f" strokeWidth="2" />)}
    {many(34, (i) => tree((i / 33) * W + r(i) * 30 - 15, i % 2 ? 18 + r(i + 40) * 40 : H - 14 - r(i + 40) * 44, 0.8 + r(i + 70) * 0.8, i))}
    {wall !== null && <g><path d={`M${wall * C - 26} 0h60v${H}h-60z`} fill="#0003" /><path d={`M${wall * C - 20} 0h40v${H}h-40z`} fill="#9a948c" />{many(H / 24, (i) => <path key={i} d={`M${wall * C - 20} ${i * 24}h40M${wall * C + (i % 2 ? -7 : 7)} ${i * 24}v24`} stroke="#5e5850" strokeWidth="2" />)}{many(H / 34, (i) => <path key={i} d={`M${wall * C - 24} ${i * 34}h9v18h-9zM${wall * C + 15} ${i * 34}h9v18h-9z`} fill="#b7b0a6" stroke="#5e5850" strokeWidth="2" />)}
      {[0.1, 0.36, 0.64, 0.9].map((t) => <g key={t} transform={`translate(${wall * C} ${H * t})`}><circle cx="6" cy="8" r="50" fill="#0003" /><circle r="46" fill="#a39c92" stroke="#5e5850" strokeWidth="5" /><circle r="32" fill="#7e776e" />{many(10, (i) => <rect key={i} x="-6" y="-46" width="12" height="12" fill="#c2bbb0" stroke="#5e5850" strokeWidth="2" transform={`rotate(${i * 36})`} />)}</g>)}<path d={`M${wall * C - 26} ${H / 2 - 42}h52v84h-52z`} fill="#6b4a30" stroke="#3a2618" strokeWidth="6" />{many(5, (i) => <path key={i} d={`M${wall * C - 24} ${H / 2 - 28 + i * 14}h48`} stroke="#3a2618" strokeWidth="3" />)}</g>}
    <rect width={W} height={H} fill="none" stroke="#0004" strokeWidth="30" /></svg>;
}
function Block({ unit, color }: { unit: string; color: string }) {
  const at: [number, number, number][] = unit === 'geschuetz' ? [[80, 116, 2.5]] : unit === 'reiter' ? [[52, 88, 1.9], [104, 94, 1.9], [76, 138, 2]] : [[44, 78, 1.55], [80, 74, 1.55], [116, 78, 1.55], [60, 116, 1.7], [100, 116, 1.7], [80, 150, 1.75]];
  return <svg xmlns={NS} width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#241c33" /><circle cx="80" cy="80" r="78" fill={color} opacity=".45" /><ellipse cx="80" cy="128" rx="70" ry="24" fill="#0005" />{at.map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><Soldat unit={unit} color={color} /></g>)}</svg>;
}
const label = (name: string) => name.slice(0, 28);
export async function toTable(f: Fort, b: Battle, color: string, snow: boolean): Promise<Id> {
  const wall = wallAt(b.inside), seed = Math.floor(Math.random() * 900), name = `${b.ours.name} gegen ${b.theirs.name}`, ground = await paint(<Field wall={wall} snow={snow} seed={seed} />, W, H, name), pics = new Map<string, Id>(), tokens: Token[] = [];
  for (const [s, left] of [[b.ours, true], [b.theirs, false]] as [Side, boolean][]) { const at = lineUp(s, left, b.inside === (left ? 'ours' : 'theirs')), c = left ? color : '#8a3f6f'; for (const r of s.regiments) { const p = at.get(r.id); if (!p) continue; const k = `${r.unit}${c}`; if (!pics.has(k)) pics.set(k, await paint(<Block unit={r.unit} color={c} />, 160, 160, `Regiment ${r.unit}`)); tokens.push({ id: r.id, name: label(r.name), x: p.x, y: p.y, size: 3, side: left ? 'verbuendet' : 'gegner', image: pics.get(k), color: c, hp: r.count, maxHp: r.start, vision: null } as Token); } }
  const x = wall ?? 0, gap = 1.05, walls: Wall[] = wall === null ? [] : [{ id: newId(), a: [x, 0], b: [x, FIELD.h / 2 - gap], kind: 'wand' }, { id: newId(), a: [x, FIELD.h / 2 - gap], b: [x, FIELD.h / 2 + gap], kind: 'tuer', locked: true }, { id: newId(), a: [x, FIELD.h / 2 + gap], b: [x, FIELD.h], kind: 'wand' }];
  const data: MapData = { type: 'battlemap', w: FIELD.w, h: FIELD.h, cell: C, grid: { type: 'quadrat', visible: true, unit: FIELD.unit }, background: { assetId: ground }, walls, lights: [], tokens, objects: [], zones: [], drawings: [], templates: [], fog: { enabled: false, ops: [] }, ambient: 1, vision: false, back: { href: `#/m/festungen/${f.id}?ansicht=schlacht`, label: 'Zur Schlacht' } };
  const map = await createEntity('map', { name, campaignId: f.campaignId, image: ground, tags: ['Schlacht'], data });
  await updateEntity<'stronghold'>(f.id, (e) => { if (e.data.battle) (e.data as StrongholdData).battle = { ...e.data.battle, mapId: map.id }; }, { version: false }); return map.id;
}
/** After a round the figures show who is left. */
export async function pushHeads(mapId: Id, b: Battle) {
  const all = new Map([...b.ours.regiments, ...b.theirs.regiments].map((r) => [r.id, r])); if (!((await db.entities.get(mapId)) as Entity<'map'> | undefined)) return;
  await updateEntity<'map'>(mapId, (e) => { e.data.tokens = e.data.tokens.map((t) => { const r = all.get(t.id); return r ? { ...t, hp: r.count, maxHp: r.start, dead: r.count <= 0 } : t; }); }, { version: false });
}
