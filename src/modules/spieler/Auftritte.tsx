import { useState } from 'react';
import Plus from '~icons/lucide/plus'; import Edit from '~icons/lucide/pencil'; import Play from '~icons/lucide/play';
import { useAssetUrl } from '@/core/assets';
import { useCampaign, useEntities } from '@/core/hooks';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, ConfirmButton, Field, IconButton, ImagePicker, Modal, Panel, Segmented, Select, TextArea, TextInput } from '@/ui';
import { AMBIENCE, MOODS } from '@/modules/klang/catalog';
import { aendereAuftritte, type Auftritt, auftritteVon, FAHRTEN, neuerAuftritt, spieleAuftritt } from './auftritt';

const LASSEN = 'lassen', STILLE = 'stille';
/** Picture, title and sound enter together with one tap. */
export function Auftritte() {
  const c = useCampaign(), list = auftritteVon(c), stage = useStage(), [offen, setOffen] = useState<Id | null>(null);
  if (!c) return null;
  const neu = async () => { const a = neuerAuftritt(); await aendereAuftritte(c.id, (l) => [...l, a]); setOffen(a.id); }, wahl = list.find((a) => a.id === offen);
  return <Panel title="Szenenkarten" actions={<Button size="klein" icon={Plus} onClick={() => void neu()}>Neue Karte</Button>}>
    {list.length ? <div className="rd-auftritte">{list.map((a) => <Karte key={a.id} a={a} an={stage.film?.id === a.id} bearbeite={() => setOffen(a.id)} />)}</div> : <p className="leise">Bild, Titel und Musik kommen mit einem Tippen zusammen auf den Beamer, wie der Vorspann eines Films.</p>}
    {wahl && <Bearbeiten a={wahl} campaignId={c.id} zu={() => setOffen(null)} />}
  </Panel>;
}
function Karte({ a, an, bearbeite }: { a: Auftritt; an: boolean; bearbeite: () => void }) {
  const url = useAssetUrl(a.assetId);
  return <article className={an ? 'an' : ''}><button type="button" aria-pressed={an} onClick={() => void spieleAuftritt(a)}>{url && <img src={url} alt="" />}<Play aria-hidden /><b>{a.titel || 'Ohne Titel'}</b></button><IconButton size="klein" icon={Edit} label={`${a.titel || 'Karte'} bearbeiten`} onClick={bearbeite} /></article>;
}
function Bearbeiten({ a, campaignId, zu }: { a: Auftritt; campaignId: Id; zu: () => void }) {
  const set = (p: Partial<Auftritt>) => void aendereAuftritte(campaignId, (l) => l.map((x) => (x.id === a.id ? { ...x, ...p } : x))), listen = useEntities('playlist', { scope: 'kampagne' }) ?? [], szenen = (useEntities('scene', { scope: 'kampagne' }) ?? []).filter((s) => s.image);
  const weg = async () => { let at = 0; await aendereAuftritte(campaignId, (l) => { at = l.findIndex((x) => x.id === a.id); return l.filter((x) => x.id !== a.id); }); zu(); toast('Szenenkarte gelöscht', { action: { label: 'Rückgängig', run: () => void aendereAuftritte(campaignId, (l) => [...l.slice(0, at), a, ...l.slice(at)]) } }); };
  return <Modal title="Szenenkarte" onClose={zu} footer={<><ConfirmButton onConfirm={() => void weg()}>Löschen</ConfirmButton><Button variant="haupt" disabled={!a.assetId && !a.titel} onClick={() => { void spieleAuftritt(a); zu(); }}>Der Gruppe zeigen</Button></>}>
    <div className="stapel">
      {!!szenen.length && !a.assetId && <Field label="Aus einer Szene übernehmen"><Select label="Aus einer Szene übernehmen" value="" empty="Szene wählen" onChange={(id) => { const s = szenen.find((x) => x.id === id); if (s) set({ assetId: s.image!, titel: a.titel || s.name, ...(s.data.music ? { musik: s.data.music } : {}) }); }} options={szenen.map((s) => ({ value: s.id, label: s.name }))} /></Field>}
      <ImagePicker value={a.assetId} onChange={(id) => set({ assetId: id ?? null })} height={200} />
      <Field label="Titel" hint="Den lesen alle."><TextInput value={a.titel} placeholder="Die Mine von Rabengrund" onChange={(titel) => set({ titel })} /></Field>
      <Field label="Zweite Zeile"><TextArea rows={2} value={a.text ?? ''} placeholder="Drei Tage später" onChange={(text) => set({ text })} /></Field>
      <div className="rd-paar"><Field label="Musik"><Select label="Musik" value={a.musik === undefined ? LASSEN : a.musik ?? STILLE} onChange={(v) => set({ musik: v === LASSEN ? undefined : v === STILLE ? null : v })} options={[{ value: LASSEN, label: 'Unverändert lassen' }, { value: STILLE, label: 'Verstummt' }, ...MOODS.map((m) => ({ value: m.id, label: m.name })), ...listen.map((l) => ({ value: l.id, label: l.name }))]} /></Field>
        <Field label="Umgebung"><Select label="Umgebung" value={a.umgebung === undefined ? LASSEN : a.umgebung[0] ?? STILLE} onChange={(v) => set({ umgebung: v === LASSEN ? undefined : v === STILLE ? [] : [v] })} options={[{ value: LASSEN, label: 'Unverändert lassen' }, { value: STILLE, label: 'Verstummt' }, ...AMBIENCE.map((m) => ({ value: m.id, label: m.name }))]} /></Field></div>
      <div className="feld"><span>Kamerafahrt</span><Segmented label="Kamerafahrt" value={a.fahrt} onChange={(fahrt) => set({ fahrt })} options={FAHRTEN} /></div>
    </div></Modal>;
}
