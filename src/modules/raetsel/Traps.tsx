import { type CSSProperties, useMemo, useState } from 'react';
import { emit } from '@/core/bus';
import { createEntity, db, duplicateEntity, updateEntity } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { useCampaignId, useEntities } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Ability, DamageType, Entity } from '@/core/types';
import { Button, Chip, EntityPicker, Field, IconButton, NumberInput, Panel, SearchInput, Segmented, Select, TextArea, TextInput, Toggle } from '@/ui';
import Gears from '~icons/game-icons/clockwork';
import Magic from '~icons/game-icons/rune-stone';
import Nature from '~icons/game-icons/falling-rocks';
import TrapIcon from '~icons/game-icons/wolf-trap';
import Back from '~icons/lucide/arrow-left';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { NEW_TRAP, placeOnMap, setObject, trapOf } from './store';
import { ABIL, damageFor, dcFor, DMG, FAMILY, TIERS, trapSecret, type Tier, type TrapData, type TrapStage } from './traps';
import { Trashcan } from './View';

const ICON = { mechanisch: Gears, magisch: Magic, natur: Nature };
const TONE = { mechanisch: 'var(--gold)', magisch: 'var(--amethyst)', natur: 'var(--gut)' };
const german = (s: string) => s.replace(/d(?=\d)/gi, 'W');
export const createTrap = (campaignId: string | null) => createEntity('trap', { name: 'Neue Falle', campaignId, source: 'eigen', data: structuredClone(NEW_TRAP) });

export function TrapList() {
  const campaign = useCampaignId(), all = useEntities('trap'), [q, setQ] = useState(''), [fam, setFam] = useState<'alle' | TrapData['family']>('alle');
  const list = (all ?? []).filter((t) => (fam === 'alle' || trapOf(t).family === fam) && `${t.name} ${t.summary ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(a.campaignId === null) - Number(b.campaignId === null));
  return <>
    <div className="rz-kopf"><div style={{ flex: '1 1 240px' }}><SearchInput value={q} onChange={setQ} placeholder="Falle suchen" /></div><Segmented label="Art" value={fam} onChange={setFam} options={[{ value: 'alle', label: 'Alle' }, { value: 'mechanisch', label: 'Mechanisch' }, { value: 'magisch', label: 'Magisch' }, { value: 'natur', label: 'Natur' }]} /><Button variant="haupt" icon={Plus} onClick={async () => navigate(`m/raetsel/${(await createTrap(campaign)).id}`)}>Eigene Falle</Button></div>
    <div className="rz-fallen">{list.slice(0, 150).map((t) => { const d = trapOf(t), I = ICON[d.family]; return <a key={t.id} href={moduleHref('raetsel', t.id)} style={{ '--bereich': TONE[d.family] } as CSSProperties}><I aria-hidden /><b>{t.name}</b><span>{t.summary}</span><small>{t.campaignId ? 'Kampagne' : 'Bibliothek'}, SG {dcFor(d.detect.dc, d.tier)}</small></a>; })}</div>
    {all && !list.length && <p className="leise">Keine Falle passt dazu. Bau eine eigene.</p>}
  </>;
}

interface Outcome { attack?: number; hit?: boolean; damage?: number; text: string }
export function TrapEditor({ e }: { e: Entity<'trap'> }) {
  const campaign = useCampaignId(), lib = e.campaignId === null, [libTier, setLibTier] = useState<Tier>(1), d = useMemo(() => ({ ...trapOf(e), ...(lib ? { tier: libTier } : {}) }), [e, lib, libTier]), [log, setLog] = useState<Record<number, Outcome>>({}), [ac, setAc] = useState(14);
  const I = ICON[d.family], { mapId, objectId } = e.data as { mapId?: string; objectId?: string };
  const save = (p: Partial<TrapData>) => { const next = { ...d, ...p }; void updateEntity<'trap'>(e.id, { data: next, secret: trapSecret(next) }); };
  const stage = (i: number, p: Partial<TrapStage>) => save({ stages: d.stages.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const adopt = async (edit?: boolean) => { const c = await duplicateEntity<'trap'>(e.id, { campaignId: campaign, name: e.name, source: 'eigen', data: d }); if (c && edit) navigate(`m/raetsel/${c.id}`); return c; };
  const fire = (i: number) => {
    const s = d.stages[i], o: Outcome = { text: '' };
    if (s.attack !== undefined) { const r = roll(`1d20+${dcFor(s.attack, d.tier)}`, { label: `${e.name}: Angriff` }); o.attack = r.total; o.hit = r.crit === 'treffer' || (r.crit !== 'patzer' && r.total >= ac); }
    if (s.damage && isDice(s.damage.dice) && o.hit !== false) o.damage = roll(damageFor(s.damage.dice, d.tier), { label: `${e.name}: ${DMG[s.damage.type]}schaden` }).total;
    setLog((l) => ({ ...l, [i]: o })); sound.sfx('falle');
    if (d.fx) void (mapId ? db.entities.get(mapId) : Promise.resolve(undefined)).then((m) => { const spot = (m as Entity<'map'> | undefined)?.data.objects?.find((x) => x.id === objectId); emit('fx.play', { effect: d.fx!, mapId: spot ? mapId : undefined, to: spot ? [spot.x, spot.y] : undefined, size: 2 }); });
    if (i === 0) { emit('note.logged', { text: `Falle ausgelöst: ${e.name}` }); if (!lib) { save({ state: 'ausgeloest' }); void setObject(e, 'ausgelöst'); } }
  };
  return <div className="seite rz rz-falle" style={{ '--bereich': TONE[d.family] } as CSSProperties}>
    <div className="rz-kopf"><IconButton icon={Back} label="Alle Fallen" onClick={() => navigate('m/raetsel?ansicht=fallen')} /><span className="rz-wappen"><I aria-hidden /></span>{lib ? <h1>{e.name}</h1> : <TextInput className="rz-name" aria-label="Name" value={e.name} onChange={(name) => void updateEntity(e.id, { name: name || 'Falle' })} />}
      {lib ? <><Button variant="haupt" onClick={async () => { if (await adopt(true)) toast('Liegt jetzt in deiner Kampagne', { tone: 'gut' }); }}>In die Kampagne übernehmen</Button></> : <Trashcan e={e} />}</div>
    <div className="rz-tisch falle">
      <section className="rz-ablauf">
        {lib ? <p className="rz-kurz">{e.summary}</p> : <TextInput value={e.summary} placeholder="Ein Satz, der die Falle beschreibt" aria-label="Kurzbeschreibung" onChange={(summary) => void updateEntity(e.id, { summary })} />}
        <div className="reihe"><Segmented label="Stufe der Gruppe" value={String(d.tier)} options={TIERS} onChange={(v) => { const tier = Number(v) as Tier; if (lib) setLibTier(tier); else save({ tier }); }} />{d.stages.some((s) => s.attack !== undefined) && <label className="reihe">Rüstungsklasse des Ziels <NumberInput plain label="Rüstungsklasse" value={ac} onChange={setAc} /></label>}</div>
        <ol>{d.stages.map((s, i) => { const o = log[i]; return <li key={i}><span className="rz-stufe">{i + 1}</span><div className="stapel">
          {lib ? <p className="rz-text">{s.text}</p> : <TextArea rows={2} aria-label={`Stufe ${i + 1}`} value={s.text} placeholder="Was geschieht?" onChange={(text) => stage(i, { text })} />}
          <div className="reihe">{s.attack !== undefined && <Chip color="var(--blut)">Angriff +{dcFor(s.attack, d.tier)}</Chip>}{s.save && <Chip color="var(--arkan)">{ABIL[s.save.ability]} SG {dcFor(s.save.dc, d.tier)}{s.save.half && s.damage ? ', halbiert' : ''}</Chip>}{s.damage && <Chip color="var(--glut)">{german(damageFor(s.damage.dice, d.tier))} {DMG[s.damage.type]}</Chip>}{s.condition && <Chip color="var(--amethyst)">{s.condition}</Chip>}</div>
          {!lib && <StageFields s={s} set={(p) => stage(i, p)} />}
          <div className="reihe"><Button variant={i === 0 ? 'haupt' : 'normal'} size={i === 0 ? 'gross' : undefined} icon={TrapIcon} onClick={() => fire(i)}>{i === 0 ? 'Auslösen' : 'Nächste Stufe'}</Button>{!lib && d.stages.length > 1 && <IconButton icon={Trash} label={`Stufe ${i + 1} löschen`} onClick={() => save({ stages: d.stages.filter((_, j) => j !== i) })} />}
            {o && <output className="rz-ergebnis">{o.attack !== undefined && <span>Angriff {o.attack}: {o.hit ? 'trifft' : 'verfehlt'}</span>}{o.damage !== undefined && <span><b>{o.damage}</b> Schaden{s.save?.half ? `, bei gelungenem Wurf ${Math.floor(o.damage / 2)}` : s.save ? ', bei gelungenem Wurf keiner' : ''}</span>}{o.attack === undefined && o.damage === undefined && <span>{s.save ? `Jetzt: ${ABIL[s.save.ability]} SG ${dcFor(s.save.dc, d.tier)}` : 'Es geschieht.'}</span>}</output>}</div>
        </div></li>; })}</ol>
        {!lib && <Button icon={Plus} onClick={() => save({ stages: [...d.stages, { text: '', save: { ability: 'dex', dc: 12, half: true }, damage: { dice: '1d10', type: 'wucht' } }] })}>Weitere Stufe</Button>}
      </section>
      <aside className="stapel">
        <Panel title="Vorher"><div className="stapel">{lib ? <><Fact l="Auslöser">{d.trigger}</Fact><Fact l="Entdecken">{d.detect.skill} SG {dcFor(d.detect.dc, d.tier)}</Fact><Fact l="Entschärfen">{d.disarm.skill} SG {dcFor(d.disarm.dc, d.tier)}. {d.disarm.text}</Fact></> : <>
          <Field label="Auslöser"><TextArea rows={2} value={d.trigger} onChange={(trigger) => save({ trigger })} /></Field>
          <div className="reihe"><Field label="Entdecken" style={{ flex: 1 }}><TextInput value={d.detect.skill} onChange={(skill) => save({ detect: { ...d.detect, skill } })} /></Field><Field label="SG"><NumberInput plain value={d.detect.dc} onChange={(dc) => save({ detect: { ...d.detect, dc } })} /></Field></div>
          <div className="reihe"><Field label="Entschärfen" style={{ flex: 1 }}><TextInput value={d.disarm.skill} onChange={(skill) => save({ disarm: { ...d.disarm, skill } })} /></Field><Field label="SG"><NumberInput plain value={d.disarm.dc} onChange={(dc) => save({ disarm: { ...d.disarm, dc } })} /></Field></div>
          <TextArea rows={2} aria-label="So entschärft man sie" placeholder="So entschärft man sie" value={d.disarm.text} onChange={(text) => save({ disarm: { ...d.disarm, text } })} />
          <Segmented label="Art" value={d.family} options={(Object.keys(FAMILY) as TrapData['family'][]).map((value) => ({ value, label: FAMILY[value] }))} onChange={(family) => save({ family })} /></>}</div></Panel>
        <Panel title="Anzeichen für Aufmerksame"><div className="stapel">{lib ? d.hints.map((h) => <p key={h} className="vorlesen">{h}</p>) : <TextArea rows={4} aria-label="Anzeichen, eins je Zeile" placeholder="Eins je Zeile" value={d.hints.join('\n')} onChange={(t) => save({ hints: t.split('\n').filter((x) => x.trim()) })} />}</div></Panel>
        <Panel title="Einbauen"><div className="stapel">
          <div className="feld"><span>Auf eine Karte setzen</span><EntityPicker kind="map" allowCreate={false} value={(e.data as any).mapId} onChange={async (m) => { if (!m) { void updateEntity(e.id, { data: { mapId: null, objectId: null } as any }); return; } const target = lib ? await adopt() : e; if (target) { await placeOnMap(target, m); if (lib) navigate(`m/raetsel/${target.id}`); } }} /></div>
          {!lib && <><div className="feld"><span>Ort</span><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => save({ placeId })} /></div>
            <Toggle checked={d.state === 'entschaerft'} onChange={(on) => { save({ state: on ? 'entschaerft' : 'scharf' }); void setObject(e, on ? 'entschärft' : 'scharf'); }}>Entschärft</Toggle>{d.state === 'ausgeloest' && <Button onClick={() => { save({ state: 'scharf' }); void setObject(e, 'scharf'); setLog({}); }}>Wieder scharf machen</Button>}</>}
        </div></Panel>
      </aside>
    </div>
  </div>;
}
const Fact = ({ l, children }: { l: string; children: React.ReactNode }) => <p><b>{l}:</b> {children}</p>;
function StageFields({ s, set }: { s: TrapStage; set: (p: Partial<TrapStage>) => void }) {
  return <div className="rz-felder">
    <Toggle checked={s.attack !== undefined} onChange={(on) => set({ attack: on ? 5 : undefined })}>Angriff</Toggle>{s.attack !== undefined && <NumberInput label="Angriffsbonus" plain value={s.attack} onChange={(attack) => set({ attack })} />}
    <Toggle checked={!!s.save} onChange={(on) => set({ save: on ? { ability: 'dex', dc: 13, half: true } : undefined })}>Rettungswurf</Toggle>{s.save && <><Select label="Attribut" value={s.save.ability} options={(Object.keys(ABIL) as Ability[]).map((value) => ({ value, label: ABIL[value] }))} onChange={(ability) => set({ save: { ...s.save!, ability } })} /><NumberInput label="SG" plain value={s.save.dc} onChange={(dc) => set({ save: { ...s.save!, dc } })} /><Toggle checked={s.save.half} onChange={(half) => set({ save: { ...s.save!, half } })}>halbiert</Toggle></>}
    <Toggle checked={!!s.damage} onChange={(on) => set({ damage: on ? { dice: '2d10', type: 'stich' } : undefined })}>Schaden</Toggle>{s.damage && <><TextInput aria-label="Würfel auf Stufe 1 bis 4" value={german(s.damage.dice)} onChange={(v) => { const dice = v.replace(/w/gi, 'd'); if (isDice(dice)) set({ damage: { ...s.damage!, dice } }); else toast('Diese Würfelformel verstehe ich nicht, zum Beispiel 2W10', { tone: 'warnung' }); }} /><Select label="Schadensart" value={s.damage.type} options={(Object.keys(DMG) as DamageType[]).map((value) => ({ value, label: DMG[value] }))} onChange={(type) => set({ damage: { ...s.damage!, type } })} /></>}
  </div>;
}
