import { Fragment, useMemo, useState } from 'react';
import { createEntity } from '@/core/db';
import { isDice } from '@/core/dice';
import { useCampaignId, useEntities } from '@/core/hooks';
import { crLabel, XP_BY_CR } from '@/core/rules';
import type { Entity } from '@/core/types';
import { Button, Field, NumberInput, SearchInput, Select, TextInput } from '@/ui';
import Plus from '~icons/lucide/plus';
import { Medaillon } from './Medaillon';

export const LEBENSRAUM: Record<string, string> = { wasser: 'Wasser', kueste: 'Küste', stadt: 'Stadt', sumpf: 'Sumpf', wueste: 'Wüste', gebirge: 'Gebirge', huegel: 'Hügel', wald: 'Wald', vulkan: 'Vulkan', arktis: 'Arktis', ebenen: 'Andere Ebenen', ruine: 'Ruine', dungeon: 'Dungeon', grasland: 'Grasland', dschungel: 'Dschungel', unterreich: 'Unterreich', hoehle: 'Höhle', wildnis: 'Wildnis' };
const STUFEN: Record<string, [number, number]> = { a: [0, .5], b: [1, 3], c: [4, 8], d: [9, 15], e: [16, 30] };
const MAX = 60;

/** Bestiary browser: search, filter by challenge, type and habitat. A tap adds one. */
export function GegnerWahl({ onAdd }: { onAdd: (m: Entity<'monster'>) => void }) {
  const alle = useEntities('monster');
  const [q, setQ] = useState(''), [cr, setCr] = useState(''), [typ, setTyp] = useState(''), [ort, setOrt] = useState(''), [frei, setFrei] = useState(false);
  const typen = useMemo(() => [...new Set((alle ?? []).map((m) => m.data.type).filter(Boolean))].sort(), [alle]);
  const orte = useMemo(() => [...new Set((alle ?? []).flatMap((m) => m.data.habitat ?? []))].sort(), [alle]);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(), r = STUFEN[cr];
    return (alle ?? []).filter((m) => (!s || m.name.toLowerCase().includes(s) || m.data.family?.toLowerCase().includes(s)) && (!r || (m.data.cr >= r[0] && m.data.cr <= r[1])) && (!typ || m.data.type === typ) && (!ort || m.data.habitat?.includes(ort)))
      .sort((a, b) => Number(b.campaignId !== null) - Number(a.campaignId !== null) || a.data.cr - b.data.cr || a.name.localeCompare(b.name, 'de'));
  }, [alle, q, cr, typ, ort]);
  return <div className="stapel gegnerwahl">
    <SearchInput value={q} onChange={setQ} placeholder="Monster suchen" />
    <div className="gegnerwahl-filter">
      <Select label="Herausforderung" empty="Alle HG" value={cr} onChange={setCr} options={[{ value: 'a', label: 'HG 0 bis 1/2' }, { value: 'b', label: 'HG 1 bis 3' }, { value: 'c', label: 'HG 4 bis 8' }, { value: 'd', label: 'HG 9 bis 15' }, { value: 'e', label: 'HG 16 und mehr' }]} />
      <Select label="Art" empty="Alle Arten" value={typ} onChange={setTyp} options={typen.map((t) => ({ value: t, label: t }))} />
      <Select label="Lebensraum" empty="Überall" value={ort} onChange={setOrt} options={orte.map((t) => ({ value: t, label: LEBENSRAUM[t] ?? t }))} />
    </div>
    {frei ? <FreierGegner name={q} onDone={(m) => { setFrei(false); if (m) onAdd(m); }} /> : <Button icon={Plus} onClick={() => setFrei(true)}>Freier Gegner</Button>}
    <div className="gegnerwahl-liste">{hits.slice(0, MAX).map((m, i, l) => <Fragment key={m.id}>{l[0].campaignId !== null && (i === 0 || (l[i - 1].campaignId !== null && m.campaignId === null)) && <h4>{m.campaignId !== null ? 'Aus deiner Kampagne' : 'Aus dem Bestiarium'}</h4>}<button type="button" className="eintrag" onClick={() => onAdd(m)} aria-label={`${m.name} hinzufügen`}>
      <Medaillon entityId={m.id} name={m.name} size={46} /><div><b>{m.name}</b><small>HG {crLabel(m.data.cr)}, RK {m.data.ac}, {m.data.hp} TP</small></div><Plus aria-hidden width={20} /></button></Fragment>)}
      {hits.length > MAX && <p className="leise">{hits.length - MAX} weitere. Suche oder filtere genauer.</p>}
      {alle && !hits.length && <p className="leise">Kein Monster passt. Lege oben einen freien Gegner an.</p>}</div>
  </div>;
}
/** Name, HP, AC and one attack are enough. Lands as a monster in the campaign, so it can be used again. */
export function FreierGegner({ name = '', onDone }: { name?: string; onDone: (m?: Entity<'monster'>) => void }) {
  const campaign = useCampaignId();
  const [d, setD] = useState({ name: name || '', hp: 11, ac: 12, bonus: 4, dmg: '1w6+2', cr: '0.25' });
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const gut = isDice(d.dmg);
  const anlegen = async () => onDone(await createEntity('monster', { name: d.name.trim() || 'Gegner', campaignId: campaign, source: 'eigen', summary: `Freier Gegner, HG ${crLabel(Number(d.cr))}`, data: { hp: d.hp, ac: d.ac, cr: Number(d.cr), xp: XP_BY_CR[d.cr] ?? 0, actions: [{ name: 'Angriff', text: '', attack: { bonus: d.bonus, kind: 'nah', reach: 1.5 }, damage: [{ dice: d.dmg.replace(/w/gi, 'd'), type: 'wucht' }] }] } }));
  return <div className="freier-gegner"><Field label="Name"><TextInput value={d.name} onChange={(v) => set({ name: v })} wait={0} placeholder="Gegner" /></Field>
    <Field label="TP"><NumberInput label="TP" value={d.hp} min={1} onChange={(v) => set({ hp: v })} plain /></Field><Field label="RK"><NumberInput label="RK" value={d.ac} min={1} onChange={(v) => set({ ac: v })} plain /></Field>
    <Field label="Angriff +"><NumberInput label="Angriffsbonus" value={d.bonus} onChange={(v) => set({ bonus: v })} plain /></Field><Field label="Schaden" hint={gut ? undefined : 'Zum Beispiel 1W6+2'}><TextInput value={d.dmg} onChange={(v) => set({ dmg: v })} wait={0} /></Field>
    <Field label="HG"><Select label="HG" value={d.cr} onChange={(v) => set({ cr: v })} options={Object.keys(XP_BY_CR).map(Number).sort((a, b) => a - b).map((c) => ({ value: String(c), label: crLabel(c) }))} /></Field>
    <div className="reihe"><Button variant="haupt" disabled={!gut} onClick={anlegen}>Hinzufügen</Button><Button variant="geist" onClick={() => onDone()}>Abbrechen</Button></div></div>;
}
