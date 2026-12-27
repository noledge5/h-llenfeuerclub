import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { updateEntity } from '@/core/db';
import { isDice } from '@/core/dice';
import { useCampaignId, useEntities, useEntity, useSetting } from '@/core/hooks';
import type { Entity, Id, MapData } from '@/core/types';
import { EntityPicker, Field, NumberInput, Select, TextArea, TextInput, Toggle } from '@/ui';
import './automatik.css';
import { aktion, aktionSatz, EFFEKTE, KLAENGE, MUSIK, type Namen, type Param, satz } from './katalog';
import { type Automatik, istAn, namenFuer, OFFEN, SCHALTER, type Schalter, type Vorschlag } from './engine';

export function useNamen(v: any): Namen {
  const key = JSON.stringify(v ?? null);
  const n = useLiveQuery(() => namenFuer([v]), [key]);
  return useMemo(() => n ?? (() => '…'), [n]);
}
export function useSchalter() {
  const cid = useCampaignId(), [roh] = useSetting<Schalter>(SCHALTER(cid), OFFEN), s = { ...OFFEN, ...roh };
  return { ...s, cid, istAn: (a: Automatik) => istAn(a, s) };
}
export function useBriefe(status: 'offen' | 'fertig' = 'offen') {
  return useEntities('proposal', { scope: 'kampagne', filter: (e) => (status === 'offen') === (e.data.status === 'offen'), sort: (a, b) => (status === 'offen' ? Number(!!b.data.gross) - Number(!!a.data.gross) || b.createdAt - a.createdAt : b.updatedAt - a.updatedAt), deps: [status] }) as Vorschlag[] | undefined;
}
/** A rule as one German sentence. */
export function Satz({ a }: { a: Pick<Automatik, 'data'> }) {
  const n = useNamen(a.data), s = satz(a.data, n);
  return <><b>Wenn</b> {s.wenn}{s.und && <>, <b>falls</b> {s.und}</>}, <b>dann</b> {s.dann || '…'}.</>;
}

// ---------------------------------------------------------------- one form field
type FeldProps = { p: Param; werte: Record<string, any>; onChange: (v: any) => void; bloss?: boolean };
export function ParamFeld(props: FeldProps) {
  const { p, werte, onChange, bloss } = props, v = werte[p.id];
  if (p.wenn && !p.wenn(werte)) return null;
  if (p.typ === 'schalter') return <div className="au-feld-schalter"><Toggle checked={v ?? p.std ?? false} onChange={onChange}>{p.label}</Toggle>{p.hinweis && <small>{p.hinweis}</small>}</div>;
  if (p.typ === 'teile') { const an: string[] = v?.length ? v : p.optionen!.map((o) => o.value); return <fieldset className="au-teile"><legend>{p.label}</legend>{p.optionen!.map((o) => <label key={o.value}><input type="checkbox" checked={an.includes(o.value)} onChange={(e) => { const next = e.target.checked ? [...an, o.value] : an.filter((x) => x !== o.value); if (next.length) onChange(next); }} />{o.label}</label>)}</fieldset>; }
  const feld = <Eingabe {...props} />;
  if (bloss) return <span className="au-wert">{feld}</span>;
  return p.typ === 'eintrag' ? <div className="feld"><span>{p.label}</span>{feld}{p.hinweis && <small>{p.hinweis}</small>}</div> : <Field label={p.label} hint={p.hinweis}>{feld}</Field>;
}
function Eingabe({ p, werte, onChange, bloss }: FeldProps) {
  const v = werte[p.id], label = p.label;
  switch (p.typ) {
    case 'zahl': return <NumberInput value={v ?? p.std} onChange={onChange} min={p.min} max={p.max} step={p.step} label={label} plain={bloss} />;
    case 'lang': return bloss ? <TextInput value={v} onChange={onChange} aria-label={label} /> : <TextArea value={v} onChange={onChange} rows={3} aria-label={label} />;
    case 'text': return <TextInput value={v} onChange={onChange} placeholder={p.leer} aria-label={label} />;
    case 'wuerfel': return <TextInput value={String(v ?? '').replace(/d/g, 'W')} onChange={(x) => { const f = x.replace(/w/gi, 'd'); if (isDice(f)) onChange(f); }} placeholder="2W6+3" aria-label={label} />;
    case 'auswahl': return <Select value={v ?? p.std ?? ''} onChange={onChange} options={p.optionen!} empty={p.leer} label={label} />;
    case 'klang': return <Select value={v ?? p.std} onChange={onChange} options={KLAENGE} label={label} />;
    case 'musik': return <AusEintraegen kind="playlist" fest={MUSIK} v={v} onChange={onChange} leer={p.leer} label={label} />;
    case 'effekt': return <AusEintraegen kind="effect" fest={EFFEKTE} v={v} onChange={onChange} label={label} />;
    case 'kartenteil': return <Kartenteil p={p} mapId={werte.mapId} v={v} onChange={onChange} />;
    case 'eintrag': return p.ausloeser ? <div className="au-ziel"><Select value={v === '$wesen' ? '$wesen' : 'fest'} onChange={(x) => onChange(x === '$wesen' ? (p.leer ? null : '$wesen') : null)} options={p.leer ? [{ value: 'fest', label: 'Selbst wählen' }] : [{ value: '$wesen', label: p.ausloeser }, { value: 'fest', label: 'Selbst wählen' }]} label={`${label}: woher`} />{v !== '$wesen' && <EntityPicker kind={p.kinds!} value={v} onChange={onChange} allowCreate={false} placeholder={p.leer ?? `${label} suchen`} />}</div>
      : <EntityPicker kind={p.kinds!} value={v} onChange={onChange} allowCreate={false} placeholder={p.leer ?? `${label} suchen`} />;
    default: return null;
  }
}
function AusEintraegen({ kind, fest, v, onChange, leer, label }: { kind: 'playlist' | 'effect'; fest: { value: string; label: string }[]; v: any; onChange: (v: any) => void; leer?: string; label: string }) {
  const eigene = useEntities(kind, { scope: 'alle' }) ?? [];
  return <Select value={v ?? ''} onChange={onChange} options={[...fest, ...eigene.filter((e) => !fest.some((f) => f.label === e.name)).slice(0, 200).map((e) => ({ value: e.id, label: e.name }))]} empty={leer} label={label} />;
}
const TUEREN = { tuer: 'Tür', geheimtuer: 'Geheimtür', fenster: 'Fenster' } as Record<string, string>;
function Kartenteil({ p, mapId, v, onChange }: { p: Param; mapId?: Id; v: any; onChange: (v: any) => void }) {
  const m = useEntity<'map'>(mapId)?.data as MapData | undefined;
  const o = !m ? [] : p.teil === 'tueren' ? m.walls.filter((w) => TUEREN[w.kind]).map((w, i) => ({ value: w.id, label: `${TUEREN[w.kind]} ${i + 1} (Feld ${Math.floor((w.a[0] + w.b[0]) / 2) + 1}, ${Math.floor((w.a[1] + w.b[1]) / 2) + 1})` }))
    : p.teil === 'objekte' ? (m.objects ?? []).map((x) => ({ value: x.id, label: x.name })) : p.teil === 'zonen' ? (m.zones ?? []).map((z, i) => ({ value: z.id, label: z.text || `Zone ${i + 1}` })) : m.tokens.map((t) => ({ value: t.id, label: `${t.name}${t.hidden ? ' (verborgen)' : ''}` }));
  return <Select value={v ?? ''} onChange={onChange} options={o} empty={p.leer ?? (o.length ? 'Bitte wählen' : 'Auf dieser Karte gibt es keine')} label={p.label} />;
}

// ---------------------------------------------------------------- lines of a letter
export function Zeilen({ v }: { v: Vorschlag }) {
  const n = useNamen(v.data.actions.map((a) => a.params)), fest = v.data.status !== 'offen';
  const gruppen = new Map<string, number[]>(); v.data.actions.forEach((a, i) => { const g = aktion(a.type)?.gruppe ?? 'Weiteres'; gruppen.set(g, [...(gruppen.get(g) ?? []), i]); });
  const setze = (i: number, f: (a: Entity<'proposal'>['data']['actions'][number]) => void) => void updateEntity<'proposal'>(v.id, (e) => { if (e.data.status === 'offen') f(e.data.actions[i]); });
  return <div className="au-zeilen">{[...gruppen].map(([g, idx]) => <section key={g}>{gruppen.size > 1 && <h3>{g}</h3>}<ul>{idx.map((i) => {
    const a = v.data.actions[i], def = aktion(a.type), I = def?.icon, p = def?.params.find((x) => x.id === def.wert);
    return <li key={i} className={a.on ? 'an' : ''}><label><input type="checkbox" checked={a.on} disabled={fest} onChange={(e) => { const on = e.target.checked; setze(i, (x) => { x.on = on; }); }} />{I && <I aria-hidden />}<span>{a.text}</span></label>
      {p && !fest && a.on && a.params.status !== 'erledigt' && <ParamFeld p={p} werte={a.params} bloss onChange={(w) => setze(i, (x) => { x.params = { ...x.params, [p.id]: w }; x.text = aktionSatz(x, n); })} />}</li>;
  })}</ul></section>)}</div>;
}
