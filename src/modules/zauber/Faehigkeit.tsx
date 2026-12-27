import { useState } from 'react';
import Feat from '~icons/game-icons/laurel-crown';
import Back from '~icons/lucide/arrow-left';
import Trash from '~icons/lucide/trash-2';
import Use from '~icons/game-icons/embrassed-energy';
import { emit } from '@/core/bus';
import { deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { useEntities } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Entity, Feature } from '@/core/types';
import { Button, ConfirmButton, Field, LinkButton, MarkdownEditor, NumberInput, Panel, Select, TextInput } from '@/ui';
import { german, PER } from './logic';
import { DamageRows, EffectFields } from './Werkstatt';

/** Own abilities: text, damage, uses that come back with rests, days or rounds. */
export default function Faehigkeit({ f }: { f: Entity<'feature'> }) {
  const d = f.data, u = d.uses, left = u ? u.max - (u.used ?? 0) : 1, heroes = useEntities('character', { scope: 'kampagne' }) ?? [], [hero, setHero] = useState('');
  const put = (data: Partial<typeof d>) => void updateEntity<'feature'>(f.id, { data });
  const use = () => {
    if (d.sound) sound.sfx(d.sound);
    if (d.effect) emit('fx.play', { effect: d.effect });
    for (const x of d.damage ?? []) roll(x.dice, { label: f.name });
    if (u) put({ uses: { ...u, used: (u.used ?? 0) + 1 } });
    if (!d.damage?.length) toast(`${f.name} eingesetzt.`, { tone: 'gut' });
  };
  const give = async () => { const h = heroes.find((x) => x.id === hero); if (!h) return; const feature: Feature = { id: newId(), name: f.name, text: f.body ?? '', ...(u ? { uses: { max: u.max, per: u.per, used: 0 } } : {}) }; await updateEntity<'character'>(h.id, (e) => { e.data.features = [...(e.data.features ?? []), feature]; }); toast(`${h.name} beherrscht jetzt ${f.name}.`, { tone: 'gut' }); };
  const drop = async () => { await deleteEntity(f.id); navigate(moduleHref('zauber', undefined, { liste: 'faehigkeiten' })); toast(`${f.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(f.id) } }); };
  return <div className="zb-detail"><div className="zb-leiste"><LinkButton className="zb-zurueck" icon={Back} href={moduleHref('zauber', undefined, { liste: 'faehigkeiten' })}>Liste</LinkButton><Button variant="haupt" icon={Use} disabled={left <= 0} onClick={use}>{left > 0 ? 'Einsetzen' : 'Verbraucht'}</Button><span className="rechts" /><ConfirmButton icon={Trash} onConfirm={() => void drop()}>Löschen</ConfirmButton></div>
    <div className="zb-kraftkopf"><Feat aria-hidden /><div><h1>{f.name}</h1><p>{[d.damage?.map((x) => german(x.dice)).join(' + '), u && `${left} von ${u.max} ${PER.find((p) => p[0] === u.per)?.[1]}`].filter(Boolean).join(', ') || 'Beliebig oft'}</p>
      {u && u.max <= 12 && <div className="zb-punkte" role="group" aria-label="Verbrauchte Einsätze">{Array.from({ length: u.max }, (_, i) => <button key={i} type="button" aria-pressed={i < left} aria-label={`Einsatz ${i + 1}`} onClick={() => put({ uses: { ...u, used: i < left ? u.max - i : u.max - i - 1 } })} />)}</div>}</div></div>
    <Panel><div className="stapel">
      <Field label="Name"><TextInput value={f.name} onChange={(name) => name.trim() && void updateEntity(f.id, { name })} /></Field>
      <MarkdownEditor label="Beschreibung" value={f.body} onChange={(body) => void updateEntity(f.id, { body, summary: body.slice(0, 140) })} placeholder="Was kann die Figur damit?" />
      <div className="zb-felder"><Field label="Einsätze"><Select label="Einsätze" value={u ? u.per : ''} empty="Beliebig oft" options={PER.map(([value, label]) => ({ value, label }))} onChange={(v) => put({ uses: v ? { max: u?.max ?? 1, used: u?.used ?? 0, per: v as any } : null })} /></Field>{u && <Field label="Wie oft"><NumberInput label="Wie oft" min={1} max={20} value={u.max} onChange={(max) => put({ uses: { ...u, max, used: Math.min(u.used ?? 0, max) } })} /></Field>}<EffectFields effect={d.effect} sfx={d.sound} onEffect={(effect) => put({ effect })} onSound={(s) => put({ sound: s })} /></div>
      <div className="feld"><span>Schaden</span><DamageRows value={d.damage} onChange={(damage) => put({ damage })} /></div>
    </div></Panel>
    {!!heroes.length && <Panel title="An eine Figur geben"><div className="reihe"><Select className="zb-held" label="Figur" value={hero} empty="Figur wählen" options={heroes.map((h) => ({ value: h.id, label: h.name }))} onChange={setHero} /><Button disabled={!hero} onClick={() => void give()}>Auf den Bogen schreiben</Button></div></Panel>}
  </div>;
}
