import { useMemo, useState } from 'react';
import { createEntity, deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityRow, Field, IconButton, ListDetail, Modal, NumberInput, Panel, SearchInput, Select, TextArea, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/scroll-quill';
import Dice from '~icons/game-icons/perspective-dice-six-faces-random';
import Bars from '~icons/lucide/chart-column';
import Down from '~icons/lucide/download';
import Paste from '~icons/lucide/clipboard-paste';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { distribution, fitToDie, parseLines, ranges, rangeText, references, seedRng, newSeed, type OwnRow } from './engine';
import { GENERATORS } from './meta';
import { rollOwn, type OwnRoll } from './run';

const EXAMPLE: { weight: number; text: string }[] = [
  { weight: 6, text: 'Nichts als Wind und ein sehr mutiger Hase.' }, { weight: 4, text: '[[1d6+2]] Pilger, die sich verlaufen haben.' }, { weight: 4, text: 'Ein Bote von {{Wer}}. Er hat es eilig und verliert einen Brief.' },
  { weight: 3, text: 'Spuren von [[2d4]] Goblins, höchstens eine Stunde alt.' }, { weight: 2, text: 'Ein verlassener Wagen. Darin: {{Fundstück}}' }, { weight: 1, text: 'Am Himmel kreist ein junger Drache und zählt Schafe.' },
];
const DICE = [4, 6, 8, 10, 12, 20, 100];

export function OwnTables({ id }: { id?: string }) {
  const campaign = useCampaignId();
  const [q, setQ] = useState('');
  const tables = useEntities('table');
  const create = async (example: boolean) => { const t = await createEntity('table', { name: example ? 'Unterwegs auf der Handelsstraße' : 'Neue Zufallstabelle', campaignId: campaign, source: 'eigen', data: { category: 'Eigene', rows: (example ? EXAMPLE : [{ weight: 1, text: '' }]).map((r) => ({ id: newId(), ...r })) } }); navigate(`m/generatoren/${t.id}`); };
  const hits = tables?.filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase())) ?? [];
  if (tables && !tables.length) return <EmptyState icon={Icon} title="Noch keine eigene Tabelle" action={<div className="reihe"><Button variant="haupt" icon={Plus} onClick={() => void create(false)}>Leere Tabelle</Button><Button onClick={() => void create(true)}>Mit einem Beispiel beginnen</Button></div>}>Schreib Zeilen untereinander, gib häufigen Dingen mehr Gewicht und würfle. Die Tabelle steht danach auch auf dem Spielleiterschirm bereit.</EmptyState>;
  return <ListDetail open={!!id} list={<Panel><div className="stapel"><div className="reihe"><Button variant="haupt" icon={Plus} onClick={() => void create(false)}>Neue Tabelle</Button><Button variant="geist" onClick={() => void create(true)}>Beispiel</Button></div><SearchInput value={q} onChange={setQ} placeholder="Tabelle suchen" /><div>{hits.slice(0, 200).map((t) => <EntityRow key={t.id} entity={t} active={t.id === id} href={moduleHref('generatoren', t.id)} sub={`${t.data.rows.length} Zeilen`} />)}</div></div></Panel>}>
    {id ? <Editor id={id} key={id} /> : <EmptyState icon={Dice} title="Wähle links eine Tabelle">Oder lege eine neue an und füge deine Zeilen in einem Rutsch ein.</EmptyState>}
  </ListDetail>;
}

function Editor({ id }: { id: string }) {
  const t = useEntity<'table'>(id);
  const all = useEntities('table');
  const [result, setResult] = useState<OwnRoll | null>(null);
  const [counts, setCounts] = useState<number[] | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const [cond, setCond] = useState(false);
  const rows = (t?.data.rows ?? []) as OwnRow[];
  const dice = useMemo(() => ranges(rows.map((r) => r.weight)), [rows]);
  if (!t) return <EmptyState icon={Icon} title="Diese Tabelle gibt es nicht mehr">Sie liegt vielleicht im Papierkorb.</EmptyState>;
  const sum = dice.at(-1)?.to ?? 0;
  const save = (next: OwnRow[]) => updateEntity<'table'>(id, { data: { rows: next } });
  const patch = (i: number, p: Partial<OwnRow>) => updateEntity<'table'>(id, (e) => { Object.assign(e.data.rows[i], p); });
  const showCond = cond || rows.some((r) => r.condition);
  const names = [...(all ?? []).filter((x) => x.id !== id).map((x) => x.name)];
  const unknown = [...new Set(rows.flatMap((r) => references(r.text)))].filter((n) => !BUILTIN.includes(n) && !(all ?? []).some((x) => x.name.trim().toLowerCase() === n.trim().toLowerCase()));
  const exportText = () => { const text = `${t.name}\n${rows.map((r, i) => `${rangeText(dice[i])}\t${r.text}`).join('\n')}`; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = `${t.name.replace(/[^\p{L}\d]+/gu, '-')}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  return <div className="zufall-tab">
    <Panel title={<TextInput value={t.name} aria-label="Name der Tabelle" onChange={(name) => void updateEntity(id, { name: name || 'Ohne Namen' })} />} icon={Icon}>
      <div className="stapel">
        <div className="reihe">
          <Button icon={Paste} onClick={() => setPaste('')}>Zeilen einfügen</Button>
          <Button icon={Down} onClick={exportText}>Als Text speichern</Button>
          <Toggle checked={showCond} onChange={setCond}>Bedingungen</Toggle>
          <span className="rechts"><ConfirmButton icon={Trash} onConfirm={async () => { await deleteEntity(id); navigate('m/generatoren?ansicht=tabellen'); toast(`„${t.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(id) } }); }}>Löschen</ConfirmButton></span>
        </div>
        <div>
          <div className="zufall-kopfzeile"><span>1W{sum || '?'}</span><span>Gewicht</span><span>Ergebnis</span><span /></div>
          {rows.map((r, i) => <div key={r.id} className={`zufall-zeile${result?.index === i ? ' treffer' : ''}`}>
            <span className="augen">{rangeText(dice[i])}</span>
            <NumberInput plain label={`Gewicht Zeile ${i + 1}`} value={r.weight} min={0} max={1000} onChange={(weight) => void patch(i, { weight: Math.round(weight) })} />
            <TextArea rows={1} aria-label={`Text Zeile ${i + 1}`} value={r.text} placeholder="Was passiert? [[2W6]] würfelt, {{Name}} zieht aus einer anderen Tabelle." onChange={(text) => void patch(i, { text })} />
            <IconButton icon={Trash} label={`Zeile ${i + 1} löschen`} onClick={() => void save(rows.filter((_, j) => j !== i))} />
            {showCond && <TextInput className="bedingung" aria-label={`Bedingung Zeile ${i + 1}`} value={r.condition} placeholder="Nur wenn, z. B. stufe >= 5 und gelände = wald" onChange={(condition) => void patch(i, { condition: condition || undefined })} />}
          </div>)}
        </div>
        <div className="reihe">
          <Button icon={Plus} onClick={() => void save([...rows, { id: newId(), weight: 1, text: '' }])}>Zeile</Button>
          <Select label="Andere Tabelle einbauen" value="" empty="Andere Tabelle einbauen" options={[...names.map((n) => ({ value: n, label: n })), ...BUILTIN.map((n) => ({ value: n, label: `${n} (eingebaut)` }))]} onChange={(n) => void save([...rows, { id: newId(), weight: 1, text: `{{${n}}}` }])} className="zufall-als" />
          <Select label="Auf echten Würfel verteilen" value="" empty="Auf echten Würfel verteilen" className="zufall-als" options={DICE.filter((d) => d >= rows.length).map((d) => ({ value: String(d), label: `1W${d}` }))} onChange={(d) => { const w = fitToDie(rows.map((r) => r.weight), Number(d)); void save(rows.map((r, i) => ({ ...r, weight: w[i] }))); }} />
        </div>
        {!!unknown.length && <p style={{ color: 'var(--gold)' }}>Diese Namen kenne ich nicht: {unknown.join(', ')}. Lege eine Tabelle mit dem Namen an oder ändere den Text.</p>}
      </div>
    </Panel>
    <div className="stapel" style={{ '--s': '16px' } as any}>
      <Panel title="Probewurf" icon={Dice} actions={<IconButton icon={Bars} label="1000 Würfe auswerten" onClick={() => setCounts(distribution(rows, 1000, seedRng(newSeed()), t.data as any))} />}>
        <div className="stapel"><div className="vorlesen zufall-probe" aria-live="polite">{result ? result.text || 'Keine Zeile passt.' : 'Noch nichts gezogen.'}</div><Button variant="haupt" size="gross" icon={Dice} disabled={!rows.length} onClick={async () => setResult(await rollOwn(t))}>Würfeln</Button>
          {counts && <><div className="zufall-verteilung" role="img" aria-label="Verteilung von 1000 Würfen">{counts.map((c, i) => <i key={i} title={`${rangeText(dice[i])}: ${c} von 1000`} className={result?.index === i ? 'an' : ''} style={{ height: `${(c / Math.max(...counts, 1)) * 100}%` }} />)}</div><p className="leise">1000 Würfe: am häufigsten „{rows[counts.indexOf(Math.max(...counts))]?.text.slice(0, 60)}“ mit {Math.max(...counts)} Treffern.</p></>}</div>
      </Panel>
      <Panel title="Wofür"><Field label="Worum geht es?" hint="Steht in der Suche unter dem Namen."><TextInput value={t.summary} onChange={(summary) => void updateEntity(id, { summary })} /></Field></Panel>
    </div>
    {paste !== null && <Modal title="Zeilen einfügen" onClose={() => setPaste(null)} footer={<><Button variant="geist" onClick={() => setPaste(null)}>Abbrechen</Button><Button variant="haupt" disabled={!parseLines(paste).length} onClick={() => { const add = parseLines(paste).map((r) => ({ id: newId(), ...r })); void save([...rows.filter((r) => r.text.trim()), ...add]); setPaste(null); toast(`${add.length} Zeilen eingefügt`, { tone: 'gut' }); }}>{parseLines(paste).length} Zeilen übernehmen</Button></>}>
      <div className="stapel"><p>Eine Zeile je Ergebnis. Wurfbereiche wie „1–3 Regen“ und Häufigkeiten wie „2x Regen“ werden erkannt.</p><textarea className="eingabe" rows={12} aria-label="Zeilen" autoFocus value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'1–3 Leichter Regen\n4–5 Nebel\n6 Ein Gewitter'} /></div>
    </Modal>}
  </div>;
}
/** Built-in tables that make sense inside own rows. */
export const BUILTIN = ['Wer', 'Kurzname', 'Fundstück', 'GeruechtWas', 'Aussehen', 'Stimme', 'Wesen', 'Geheim', 'Beschimpfung', 'TaverneName', 'DorfName', 'Gericht', 'Getränk', 'Wildmagie'];
export type OwnTable = Entity<'table'>;
void GENERATORS;
