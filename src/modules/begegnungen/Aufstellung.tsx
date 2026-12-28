import { useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { updateEntity } from '@/core/db';
import { useEntity } from '@/core/hooks';
import { SIZES } from '@/core/rules';
import type { Entity, Id } from '@/core/types';
import { Button, EntityPicker, Field } from '@/ui';

type Punkt = { foeId: Id; n: number; x: number; y: number };
/** Plan where the foes stand. They appear there when the fight starts. */
export function Aufstellung({ e, monster }: { e: Entity<'encounter'>; monster: Map<Id, Entity<'monster'>> }) {
  const d = e.data, map = useEntity<'map'>(d.mapId), url = useAssetUrl(map?.data.background?.assetId);
  const svg = useRef<SVGSVGElement>(null), [zug, setZug] = useState<Punkt | null>(null), [wahl, setWahl] = useState<string | null>(null);
  const alle = d.foes.flatMap((f) => Array.from({ length: f.count }, (_, n) => ({ foeId: f.id, n, name: monster.get(f.monsterId)?.name ?? '?', size: SIZES.find((s) => s.id === monster.get(f.monsterId)?.data.size)?.cells ?? 1, wave: f.wave ?? 1 }))).slice(0, 80);
  const key = (p: { foeId: Id; n: number }) => `${p.foeId}/${p.n}`, punkte = d.placements ?? [];
  const setze = (p: Punkt) => updateEntity<'encounter'>(e.id, (x) => { x.data.placements = [...(x.data.placements ?? []).filter((q) => key(q) !== key(p)), p]; });
  const ort = (ev: React.PointerEvent): [number, number] => { const r = svg.current!.getBoundingClientRect(), h = (v: number) => Math.floor(v) + 0.5; return [h(Math.max(0, Math.min(map!.data.w - .1, ((ev.clientX - r.left) / r.width) * map!.data.w))), h(Math.max(0, Math.min(map!.data.h - .1, ((ev.clientY - r.top) / r.height) * map!.data.h)))]; };
  const offen = alle.filter((a) => !punkte.some((p) => key(p) === key(a)));
  const setzeGruppe = (x: number, y: number) => updateEntity<'encounter'>(e.id, { data: { heroStart: { x, y } } }), start = d.heroStart;
  const dran = wahl ?? (offen[0] ? key(offen[0]) : null);
  return <div className="stapel"><Field label="Karte"><EntityPicker kind="map" value={d.mapId} allowCreate={false} placeholder="Karte suchen" onChange={(id) => void updateEntity<'encounter'>(e.id, { data: { mapId: id, placements: [], heroStart: null } })} /></Field>
    {!map ? <p className="leise">Mit einer Karte stehen die Gegner beim Kampfbeginn schon am richtigen Platz. Karten baust du im <a href="#/m/karteneditor">Karteneditor</a> oder am <a href="#/m/spieltisch">Spieltisch</a>.</p> : <>
      <p>{wahl === 'gruppe' ? 'Tippe auf die Karte, wo die Gruppe beginnt.' : offen.length ? `Tippe auf die Karte, um ${alle.find((a) => key(a) === dran)?.name ?? 'den Gegner'} zu setzen. Noch ${offen.length}.` : 'Alle stehen. Zum Verschieben ziehen.'}</p>
      <svg ref={svg} className="aufstellung" viewBox={`0 0 ${map.data.w} ${map.data.h}`} role="img" aria-label={`Aufstellung auf ${map.name}`} onPointerDown={(ev) => { if (wahl === 'gruppe') { const [x, y] = ort(ev); setWahl(null); void setzeGruppe(x, y); return; } const a = alle.find((x) => key(x) === dran); if (!a) return; const [x, y] = ort(ev); setWahl(null); void setze({ foeId: a.foeId, n: a.n, x, y }); }} onPointerMove={(ev) => { if (zug) { const [x, y] = ort(ev); if (x !== zug.x || y !== zug.y) setZug({ ...zug, x, y }); } }} onPointerUp={() => { if (zug) { void setze(zug); setZug(null); } }}>
        <rect width={map.data.w} height={map.data.h} fill={map.data.background?.color ?? 'var(--nacht-2)'} />{url && <image href={url} width={map.data.w} height={map.data.h} preserveAspectRatio="none" />}
        <path d={`${Array.from({ length: map.data.w + 1 }, (_, i) => `M${i} 0V${map.data.h}`).join('')}${Array.from({ length: map.data.h + 1 }, (_, i) => `M0 ${i}H${map.data.w}`).join('')}`} stroke="rgba(255,255,255,.14)" strokeWidth=".03" />
        {(map.data.tokens ?? []).filter((t) => t.side === 'held').map((t) => <circle key={t.id} cx={t.x} cy={t.y} r={t.size * .42} fill="var(--gold)" stroke="#000" strokeWidth=".06" />)}
        {start && <g transform={`translate(${start.x} ${start.y})`}><title>Hier beginnt die Gruppe</title><circle r="1.1" fill="none" stroke="var(--gold)" strokeWidth=".1" strokeDasharray=".3 .2" /><circle r=".42" fill="var(--gold)" stroke="#1c0607" strokeWidth=".08" /><text textAnchor="middle" dy=".2" fontSize=".55" fontWeight="800" fill="#1c0607">G</text></g>}
        {punkte.map((p) => { const a = alle.find((x) => key(x) === key(p)); if (!a) return null; const q = zug && key(zug) === key(p) ? zug : p, r = a.size * .46; return <g key={key(p)} className="aufstellung-figur" transform={`translate(${q.x} ${q.y})`} onPointerDown={(ev) => { ev.stopPropagation(); svg.current?.setPointerCapture(ev.pointerId); setZug(p); }}><title>{a.name} {a.n + 1}</title><path d={`M0 ${-r}L${r * .87} ${-r / 2}V${r / 2}L0 ${r}L${-r * .87} ${r / 2}V${-r / 2}z`} fill="var(--blut)" stroke="#1c0607" strokeWidth=".08" /><text textAnchor="middle" dy=".2" fontSize=".55" fontWeight="800" fill="#1c0607">{a.name.slice(0, 1)}{a.n + 1}</text></g>; })}
      </svg>
      <div className="reihe"><Button size="klein" pressed={wahl === 'gruppe'} onClick={() => setWahl(wahl === 'gruppe' ? null : 'gruppe')}>{start ? 'Startplatz der Gruppe ändern' : 'Startplatz der Gruppe setzen'}</Button>{!!offen.length && <Button size="klein" onClick={() => void updateEntity<'encounter'>(e.id, (x) => { x.data.placements = [...(x.data.placements ?? []), ...offen.map((a, i) => ({ foeId: a.foeId, n: a.n, x: Math.min(map.data.w - 1, Math.max(1, Math.floor(map.data.w / 2) - 4 + (i % 8))) + .5, y: 1.5 + Math.floor(i / 8) }))]; })}>Rest am oberen Rand verteilen</Button>}{(!!punkte.length || !!start) && <Button size="klein" variant="geist" onClick={() => void updateEntity<'encounter'>(e.id, { data: { placements: [], heroStart: null } })}>Alle vom Feld nehmen</Button>}</div></>}</div>;
}
