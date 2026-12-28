import { type PointerEvent as RPointer, type ReactNode, useEffect, useRef, useState } from 'react';
import { updateEntity } from '@/core/db';
import type { IconType } from '@/core/registry';
import type { AutomationData, Id } from '@/core/types';
import { Button, EntityPicker, Field, IconButton, NumberInput, Select, TextInput } from '@/ui';
import Down from '~icons/lucide/chevron-down';
import Grip from '~icons/lucide/grip-vertical';
import Play from '~icons/lucide/play';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import Up from '~icons/lucide/chevron-up';
import If from '~icons/game-icons/scales';
import Lost from '~icons/game-icons/broken-heart';
import { aktion, AKTIONEN, AKTIONSGRUPPEN, aktionSatz, AUSLOESER, ausloeser, bedingungSatz, grossAnfang, GRUPPEN, stdParams, teile, wert, WERTE } from './katalog';
import { type Automatik, type Probe, probelauf } from './engine';
import { OPS } from './kern';
import { ParamFeld, useNamen } from './teile';

const Gruppiert = ({ value, onChange, gruppen, liste, label, leer }: { value: string; onChange: (v: string) => void; gruppen: string[]; liste: { id: string; gruppe: string; label: string }[]; label: string; leer?: string }) => <select className="eingabe" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{leer && <option value="">{leer}</option>}{gruppen.map((g) => { const l = liste.filter((x) => x.gruppe === g); return !!l.length && <optgroup key={g} label={g}>{l.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>; })}</select>;

function Glied({ art, icon: I, text, offen, onOpen, children, werkzeug, zug, probe, index, fehlt }: { art: 'Wenn' | 'Falls' | 'Dann'; icon: IconType; text: string; offen: boolean; onOpen?: () => void; children?: ReactNode; werkzeug?: ReactNode; zug?: string; probe?: 'ja' | 'nein'; index?: number; fehlt?: boolean }) {
  return <li className={`au-glied ${art.toLowerCase()}${offen ? ' offen' : ''}${zug ? ` ${zug}` : ''}${probe ? ` probe-${probe}` : ''}`} data-aktion={index}>
    <div className="au-block"><div className="au-block-kopf"><span className="au-art">{art}</span>
      {onOpen ? <button type="button" aria-expanded={offen} onClick={onOpen}><I aria-hidden /><span>{text}</span>{fehlt && <em>noch auszufüllen</em>}</button> : <div className="au-fest"><I aria-hidden /><span>{text}</span></div>}{werkzeug}</div>
      {offen && <div className="au-form">{children}</div>}</div></li>;
}

/** Wenn, Falls, Dann as a chain of linked blocks. Without `bearbeiten` it only shows (ready-made rules). */
export function Kette({ a, bearbeiten, probe }: { a: Automatik; bearbeiten: boolean; probe?: Probe }) {
  const d = a.data, n = useNamen(d), t = ausloeser(d.trigger.event), [offen, setOffen] = useState<string | null>(bearbeiten && !d.trigger.event ? 'w' : null), [zug, setZug] = useState<{ von: number; nach: number } | null>(null);
  const liste = useRef<HTMLOListElement>(null);
  useEffect(() => { setOffen(bearbeiten && !a.data.trigger.event ? 'w' : null); }, [a.id]);
  const aendere = (f: (d: AutomationData) => void) => void updateEntity<'automation'>(a.id, (e) => f(e.data));
  const um = (k: string) => (bearbeiten ? () => setOffen(offen === k ? null : k) : undefined);
  const schiebe = (von: number, nach: number) => { if (nach < 0 || nach >= d.actions.length || von === nach) return; setOffen(null); aendere((x) => { const [z] = x.actions.splice(von, 1); x.actions.splice(nach, 0, z); }); };
  const zieh = (i: number) => ({
    onPointerDown: (e: RPointer<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setZug({ von: i, nach: i }); },
    onPointerMove: (e: RPointer<HTMLButtonElement>) => { if (!zug) return; const g = [...(liste.current?.querySelectorAll<HTMLElement>('[data-aktion]') ?? [])], hit = g.findIndex((x) => { const r = x.getBoundingClientRect(); return e.clientY < r.bottom; }); const nach = hit < 0 ? g.length - 1 : hit; if (nach !== zug.nach) setZug({ ...zug, nach }); },
    onPointerUp: () => { if (zug) schiebe(zug.von, zug.nach); setZug(null); }, onPointerCancel: () => setZug(null),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'ArrowUp') { e.preventDefault(); schiebe(i, i - 1); } if (e.key === 'ArrowDown') { e.preventDefault(); schiebe(i, i + 1); } },
  });
  const werte = WERTE.filter((w) => !w.nur || w.nur.includes(d.trigger.event));
  return <ol className="au-kette" ref={liste}>
    <Glied art="Wenn" icon={t?.icon ?? Lost} text={t ? grossAnfang(t.satz(d.trigger.filter ?? {}, n)) : 'Wähle, worauf die Regel hört'} offen={offen === 'w'} onOpen={um('w')} probe={probe && (probe.ausloeser.ok ? 'ja' : 'nein')}>
      <Field label="Auslöser"><Gruppiert label="Auslöser" value={d.trigger.event} leer={d.trigger.event ? undefined : 'Bitte wählen'} gruppen={GRUPPEN} liste={AUSLOESER} onChange={(ev) => aendere((x) => { x.trigger = { event: ev, filter: stdParams(ausloeser(ev)?.filter ?? []) }; x.conditions = x.conditions.filter((b) => { const w = wert(b.left); return !w?.nur || w.nur.includes(ev); }); })} /></Field>
      {t?.filter.map((p) => <ParamFeld key={t.id + p.id} p={p} werte={d.trigger.filter ?? {}} onChange={(v) => aendere((x) => { x.trigger.filter = { ...x.trigger.filter, [p.id]: v, ...(p.id === 'mapId' ? { wallId: undefined, objectId: undefined, zoneId: undefined } : {}) }; })} />)}
    </Glied>
    {d.conditions.map((b, i) => { const w = wert(b.left), [wid, eid] = teile(b.left), k = `b${i}`;
      return <Glied key={k} art="Falls" icon={If} text={grossAnfang(bedingungSatz(b, n))} offen={offen === k} onOpen={um(k)} probe={probe?.bedingungen[i] && (probe.bedingungen[i].ok ? 'ja' : 'nein')} fehlt={!w || (!!w.von && !eid)}
        werkzeug={bearbeiten && <IconButton size="klein" icon={Trash} label="Bedingung entfernen" onClick={() => { setOffen(null); aendere((x) => { x.conditions.splice(i, 1); }); }} />}>
        <Field label="Was wird geprüft"><Gruppiert label="Was wird geprüft" value={wid} leer={wid ? undefined : 'Bitte wählen'} gruppen={['Aus dem Auslöser', 'Kampagne', 'Bestimmter Eintrag']} liste={werte} onChange={(v) => aendere((x) => { const neu = WERTE.find((y) => y.id === v); x.conditions[i] = { left: v, op: '=', right: neu?.typ === 'janein' ? true : neu?.optionen?.[0].value ?? '' }; })} /></Field>
        {w?.von && <div className="feld"><span>Von</span><EntityPicker kind={w.von} value={eid} allowCreate={false} onChange={(id) => aendere((x) => { x.conditions[i].left = id ? `${wid}:${id}` : wid; })} /></div>}
        {w && w.typ !== 'janein' && <Field label="Vergleich"><Select label="Vergleich" value={b.op} onChange={(op) => aendere((x) => { x.conditions[i].op = op; })} options={OPS.filter((o) => (w.typ === 'zahl' ? o.value !== 'enthaelt' : w.typ === 'text' ? ['=', '!=', 'enthaelt'].includes(o.value) : ['=', '!='].includes(o.value)))} /></Field>}
        {w && <div className="feld"><span>Wert</span>{w.typ === 'janein' ? <Select label="Wert" value={String(b.right)} onChange={(v) => aendere((x) => { x.conditions[i].right = v === 'true'; })} options={[{ value: 'true', label: 'ja' }, { value: 'false', label: 'nein' }]} /> : w.typ === 'zahl' ? <NumberInput label="Wert" value={b.right} onChange={(v) => aendere((x) => { x.conditions[i].right = v; })} /> : w.typ === 'auswahl' ? <Select label="Wert" value={b.right} onChange={(v) => aendere((x) => { x.conditions[i].right = v; })} options={w.optionen!} /> : w.typ === 'eintrag' ? <EntityPicker kind={w.kinds!} value={b.right} allowCreate={false} onChange={(v) => aendere((x) => { x.conditions[i].right = v; })} /> : <TextInput aria-label="Wert" value={b.right} onChange={(v) => aendere((x) => { x.conditions[i].right = v; })} />}</div>}
      </Glied>; })}
    {bearbeiten && <li className="au-dazu falls"><Button size="klein" variant="geist" icon={Plus} onClick={() => { aendere((x) => { x.conditions.push({ left: 'welt.wetter', op: '=', right: 'nebel' }); }); setOffen(`b${d.conditions.length}`); }}>Bedingung</Button></li>}
    {d.actions.map((x, i) => { const def = aktion(x.type), k = `a${i}`, fehlt = !!def?.params.some((p) => p.pflicht && (!p.wenn || p.wenn(x.params)) && !x.params[p.id]);
      return <Glied key={k} index={i} art="Dann" icon={def?.icon ?? Lost} text={`${grossAnfang(aktionSatz(x, n))}${x.delay ? `, nach ${x.delay} Sekunden` : ''}`} offen={offen === k} onOpen={um(k)} fehlt={fehlt} probe={probe && (probe.ausloeser.ok && probe.bedingungen.every((b) => b.ok) ? 'ja' : 'nein')} zug={zug ? (zug.von === i ? 'gezogen' : zug.nach === i ? (zug.nach > zug.von ? 'ziel-unten' : 'ziel-oben') : undefined) : undefined}
        werkzeug={bearbeiten && <>{d.actions.length > 1 && <button type="button" className="au-griff" aria-label="Verschieben: ziehen oder Pfeiltasten" title="Verschieben" {...zieh(i)}><Grip aria-hidden /></button>}<IconButton size="klein" icon={Trash} label="Aktion entfernen" onClick={() => { setOffen(null); aendere((y) => { y.actions.splice(i, 1); }); }} /></>}>
        <Field label="Aktion"><Gruppiert label="Aktion" value={x.type} gruppen={AKTIONSGRUPPEN} liste={AKTIONEN} onChange={(v) => aendere((y) => { y.actions[i] = { type: v, params: neueParams(v) }; })} /></Field>
        {def?.params.map((p) => <ParamFeld key={x.type + p.id} p={p} werte={x.params} onChange={(v) => aendere((y) => { y.actions[i].params = { ...y.actions[i].params, [p.id]: v }; })} />)}
        {x.type !== 'kette' && <Field label="Verzögerung in Sekunden"><NumberInput label="Verzögerung in Sekunden" min={0} max={600} value={x.delay ?? 0} onChange={(v) => aendere((y) => { y.actions[i].delay = v || undefined; })} /></Field>}
        {d.actions.length > 1 && <div className="reihe au-ordnen"><Button size="klein" icon={Up} disabled={!i} onClick={() => schiebe(i, i - 1)}>Nach oben</Button><Button size="klein" icon={Down} disabled={i === d.actions.length - 1} onClick={() => schiebe(i, i + 1)}>Nach unten</Button></div>}
      </Glied>; })}
    {bearbeiten && <li className="au-dazu"><Button size="klein" icon={Plus} onClick={() => { aendere((x) => { x.actions.push({ type: 'meldung', params: neueParams('meldung') }); }); setOffen(`a${d.actions.length}`); }}>Aktion</Button></li>}
  </ol>;
}
const neueParams = (type: string) => { const def = aktion(type); return { ...stdParams(def?.params ?? []), ...Object.fromEntries((def?.params ?? []).filter((p) => p.ausloeser && p.pflicht).map((p) => [p.id, '$wesen'])) }; };

/** Trial run: choose with whom, see every step, nothing changes. */
export function Probelauf({ a, cid, probe, setProbe }: { a: Automatik; cid: Id | null; probe?: Probe; setProbe: (p?: Probe) => void }) {
  const t = ausloeser(a.data.trigger.event), [mit, setMit] = useState<Id | null>(null), key = JSON.stringify(a.data);
  useEffect(() => { setProbe(undefined); }, [key, a.id]);
  const los = async () => { setProbe(undefined); setProbe(await probelauf(a.data, cid, mit)); };
  const geht = probe && probe.ausloeser.ok && probe.bedingungen.every((b) => b.ok);
  return <section className="au-probe" aria-label="Probelauf"><div className="au-probe-kopf"><div><h3>Probelauf</h3><p>Zeigt, was geschehen würde. Es ändert sich nichts.</p></div>
    {t?.umKinds && <div className="au-probe-mit"><EntityPicker kind={t.umKinds} value={mit} onChange={(id) => { setMit(id); setProbe(undefined); }} allowCreate={false} placeholder="Mit wem? Sonst wählt die App" /></div>}<Button icon={Play} disabled={!t} onClick={() => void los()}>Ausprobieren</Button></div>
    {probe && <div className="au-probe-ergebnis" role="status"><p><b>{geht ? 'Die Regel greift.' : 'Die Regel greift hier nicht.'}</b> Wenn {probe.ausloeser.text}</p>
      {!!probe.bedingungen.length && <ul>{probe.bedingungen.map((b, i) => <li key={i} className={b.ok ? 'ja' : 'nein'}>Falls {b.text}: {b.ok ? 'stimmt' : 'stimmt nicht'}, gerade {b.ist}</li>)}</ul>}
      {geht && (probe.zeilen.length ? <ol>{probe.zeilen.map((z, i) => <li key={i}>{grossAnfang(z.text)} <span className="leise">{z.sofort ? 'sofort' : z.on ? 'wartet auf dein Ja' : 'zur Wahl, nicht angehakt'}</span></li>)}</ol> : <p>Es gäbe nichts zu tun: Zu diesem Beispiel fehlen Verknüpfungen.</p>)}</div>}
  </section>;
}
