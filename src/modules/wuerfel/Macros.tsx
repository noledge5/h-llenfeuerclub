import type { CSSProperties } from 'react';
import { createEntity, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { isDice, showDice } from '@/core/dice';
import { useCampaignId, useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, Field, IconButton, Modal, Segmented, TextInput, Toggle } from '@/ui';
import Dices from '~icons/game-icons/rolling-dices';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import { quickRoll } from './state';
import { german, MODES, OPENNESS, useForm } from './Tray';
import type { DicePresetData } from './types';

type Preset = Entity<'dicepreset'>;
const COLORS = ['#ff8a3c', '#f0585c', '#e5bd68', '#74d39a', '#63cdaa', '#8fb6ff', '#b9a1ff', '#ff8ad4'];
const open = (id?: string) => navigate(id ? `m/wuerfel/${id}` : 'm/wuerfel?t=makros', true);

export function Macros({ id }: { id?: string }) {
  const list = useEntities('dicepreset'), campaign = useCampaignId(), formula = useForm((s) => s.formula);
  const add = async () => { const f = formula.trim() && isDice(formula) ? formula.trim() : '1d20'; const e = await createEntity('dicepreset', { name: 'Neues Makro', campaignId: campaign, data: { formula: f, color: COLORS[0] } }); open(e.id); };
  const groups: [string, Preset[]][] = [['Diese Kampagne', (list ?? []).filter((m) => m.campaignId)], ['Bibliothek', (list ?? []).filter((m) => !m.campaignId).sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99))]];
  const edit = list?.find((m) => m.id === id);
  if (!list) return null;
  return <div className="stapel">
    <div className="reihe"><p style={{ flex: 1 }}>Häufige Würfe auf einem Knopf, auch in der Würfelschale.</p><Button icon={Plus} variant="haupt" onClick={add}>{formula.trim() && isDice(formula) ? `${german(formula)} als Makro` : 'Neues Makro'}</Button></div>
    {!list.length && <EmptyState icon={Dices} title="Noch keine Makros" action={<Button onClick={add}>Erstes Makro anlegen</Button>}>Zum Beispiel „Schwertangriff“ mit 1W20+5.</EmptyState>}
    {groups.map(([title, rows]) => !!rows.length && <section key={title} className="stapel"><h4>{title}</h4><div className="gitter" style={{ '--spalte': '230px' } as CSSProperties}>{rows.map((m) => <div key={m.id} className={`wu-makro${m.id === id ? ' an' : ''}`} style={{ '--m': m.data.color } as CSSProperties}>
      <button type="button" onClick={() => quickRoll(m.data.formula, { label: m.name, mode: m.data.mode, openness: m.data.openness })}><b>{m.name}</b><span>{showDice(m.data.formula)}{m.data.mode && m.data.mode !== 'normal' ? `, ${m.data.mode === 'vorteil' ? 'Vorteil' : 'Nachteil'}` : ''}{m.data.openness && m.data.openness !== 'offen' ? `, ${m.data.openness}` : ''}</span></button>
      <div><IconButton size="klein" icon={Pencil} label={`${m.name} bearbeiten`} onClick={() => open(m.id)} /></div>
    </div>)}</div></section>)}
    {edit && <Editor macro={edit} campaign={campaign} />}
  </div>;
}
function Editor({ macro: m, campaign }: { macro: Preset; campaign: string | null }) {
  const data = (d: Partial<DicePresetData>) => void updateEntity(m.id, { data: d }), ok = isDice(m.data.formula);
  const remove = async () => { await deleteEntity(m.id); open(); toast(`„${m.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(m.id) } }); };
  return <Modal title="Würfelmakro" width={560} onClose={() => open()} footer={<><ConfirmButton onConfirm={remove}>Löschen</ConfirmButton><Button onClick={async () => { const c = await duplicateEntity(m.id, { campaignId: campaign }); if (c) open(c.id); }}>Kopieren</Button><Button variant="haupt" disabled={!ok} onClick={() => { open(); quickRoll(m.data.formula, { label: m.name, mode: m.data.mode, openness: m.data.openness }); }}>Würfeln</Button></>}>
    <div className="stapel">
      <Field label="Name"><TextInput value={m.name} onChange={(name) => updateEntity(m.id, { name: name || 'Makro' })} /></Field>
      <Field label="Formel" hint={ok ? `Gelesen als ${showDice(m.data.formula)}` : 'So geht es: 2W6+3, 4W6kh3 (die 3 besten), 6W6! (explodierend)'}><TextInput value={german(m.data.formula)} onChange={(formula) => data({ formula: formula.replace(/w/gi, 'd').replace(/−/g, '-') })} /></Field>
      <div className="feld"><span>Farbe</span><div className="wu-farben">{COLORS.map((c, i) => <button type="button" key={c} aria-label={`Farbe ${i + 1}`} aria-pressed={m.data.color === c} style={{ '--m': c } as CSSProperties} onClick={() => data({ color: c })} />)}</div></div>
      <div className="feld"><span>Vorteil oder Nachteil</span><Segmented value={m.data.mode ?? 'normal'} onChange={(mode) => data({ mode })} options={MODES} /></div>
      <div className="feld"><span>Wer sieht den Wurf</span><Segmented value={m.data.openness ?? 'offen'} onChange={(openness) => data({ openness })} options={OPENNESS} /></div>
      <Toggle checked={!m.campaignId} onChange={(v) => void updateEntity(m.id, { campaignId: v ? null : campaign })}>In allen Kampagnen zeigen</Toggle>
    </div>
  </Modal>;
}
