import { type CSSProperties, useState } from 'react';
import { formatDate, DAY, DEFAULT_CALENDAR } from '@/core/clock';
import { newId } from '@/core/db';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityChip, EntityPicker, Field, Modal, NumberInput, Segmented, TextInput, Toggle } from '@/ui';
import { priceText } from '@/modules/gegenstaende/logic';
import Bank from '~icons/game-icons/bank';
import Chest from '~icons/game-icons/locked-chest';
import Debt from '~icons/game-icons/broken-heart';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import { accountsOf, bookInterest, setAccounts, transfer } from './aktionen';
import type { Trade } from './hooks';
import { type Account, interestDue } from './werk';

const gm = (n: number) => priceText(n) || '0 GM';
export function Kontor({ t }: { t: Trade }) {
  const c = t.campaign!, list = accountsOf(c), [neu, setNeu] = useState(false), plus = list.filter((a) => a.kind === 'guthaben').reduce((s, a) => s + a.amount, 0), minus = list.filter((a) => a.kind === 'schuld').reduce((s, a) => s + a.amount, 0);
  return <div className="stapel" style={{ '--s': '18px' } as CSSProperties}><div className="hd-bilanz"><div><b>{gm(c.data.gold ?? 0)}</b><span>in der Gruppenkasse</span></div><div className="plus"><b>{gm(plus)}</b><span>auf der Bank</span></div><div className="minus"><b>{gm(minus)}</b><span>Schulden</span></div><Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Konto oder Schuld</Button></div>
    {list.length ? <div className="hd-konten">{list.map((a) => <Card key={a.id} a={a} t={t} />)}</div> : <EmptyState icon={Bank} title="Niemand schuldet euch etwas, und ihr niemandem" action={<Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Etwas eintragen</Button>}>Ein Schließfach bei der Bank, ein Darlehen vom Fürsten, eine alte Schuld bei der Diebesgilde.</EmptyState>}
    {neu && <Create t={t} onClose={() => setNeu(false)} />}</div>;
}
function Card({ a, t }: { a: Account; t: Trade }) {
  const [n, setN] = useState(10), c = t.campaign!, debt = a.kind === 'schuld', { months, amount } = interestDue(a, t.day), I = debt ? Debt : Chest, left = a.due == null ? null : a.due - t.day;
  const go = async (x: number, text: string) => { const no = await transfer(c, a, x, text); if (no) toast(no); };
  return <article className={`hd-konto ${a.kind}${left !== null && left < 0 && a.amount > 0 ? ' faellig' : ''}`}><header><I aria-hidden /><div><h3>{a.name}</h3>{a.withId && <EntityChip id={a.withId} />}</div><strong>{gm(a.amount)}</strong></header>
    <p>{a.rate ? `${String(a.rate).replace('.', ',')} % Zinsen im Monat` : 'Ohne Zinsen'}{left !== null && a.amount > 0 && `, ${left > 0 ? `fällig in ${left} ${left === 1 ? 'Tag' : 'Tagen'}` : left === 0 ? 'heute fällig' : `seit ${-left} ${left === -1 ? 'Tag' : 'Tagen'} überfällig`}`}</p>{a.note && <p className="leise">{a.note}</p>}
    {!!months && amount > 0 && <Button size="klein" onClick={() => void bookInterest(c, a.id)}>Zinsen anrechnen: {gm(amount)}</Button>}
    <div className="reihe"><NumberInput label={`Betrag für ${a.name}`} min={0.01} value={n} onChange={setN} />{debt ? <><Button size="klein" onClick={() => void go(-Math.min(n, a.amount), 'Schulden bezahlt')} disabled={!a.amount}>Zurückzahlen</Button><Button size="klein" onClick={() => void go(n, 'Geld geliehen')}>Mehr leihen</Button></> : <><Button size="klein" onClick={() => void go(-n, 'Eingezahlt')}>Einzahlen</Button><Button size="klein" disabled={!a.amount} onClick={() => void go(Math.min(n, a.amount), 'Abgehoben')}>Abheben</Button></>}</div>
    {!!a.log?.length && <details><summary>Buch</summary><ul>{a.log.slice(0, 20).map((l, i) => <li key={i}><span>{formatDate(l.day * DAY, DEFAULT_CALENDAR)}, {l.text}</span><b>{gm(Math.abs(l.amount))}</b></li>)}</ul></details>}
    <ConfirmButton size="klein" icon={Trash} onConfirm={() => { void setAccounts(c.id, (l) => l.filter((x) => x.id !== a.id)); toast(`${a.name} ist gestrichen.`, { action: { label: 'Rückgängig', run: () => void setAccounts(c.id, (l) => [...l, a]) } }); }}>Streichen</ConfirmButton></article>;
}
function Create({ t, onClose }: { t: Trade; onClose: () => void }) {
  const [kind, setKind] = useState<Account['kind']>('guthaben'), [name, setName] = useState(''), [withId, setWith] = useState<Id | null>(null), [amount, setAmount] = useState(100), [rate, setRate] = useState(1), [due, setDue] = useState(0), [note, setNote] = useState(''), [move, setMove] = useState(true), debt = kind === 'schuld';
  const go = async () => {
    const a: Account = { id: newId(), name: name.trim() || (debt ? 'Alte Schuld' : 'Schließfach'), kind, withId, amount: move ? 0 : amount, rate, booked: t.day, due: debt && due ? t.day + due : null, note: note.trim() || undefined };
    await setAccounts(t.campaign!.id, (l) => [...l, a]); if (move && amount) { const no = await transfer(t.campaign!, a, debt ? amount : -amount, debt ? 'Geld geliehen' : 'Eingezahlt'); if (no) toast(no); } onClose();
  };
  return <Modal title="Konto oder Schuld" onClose={onClose} footer={<Button variant="haupt" onClick={() => void go()}>Eintragen</Button>}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}><Segmented label="Art" value={kind} onChange={(k) => { setKind(k); setRate(k === 'schuld' ? 5 : 1); }} options={[{ value: 'guthaben', label: 'Guthaben' }, { value: 'schuld', label: 'Schulden' }]} />
    <div className="hd-zwei"><Field label="Name"><TextInput wait={0} value={name} placeholder={debt ? 'Darlehen der Kaufmannsgilde' : 'Schließfach in der Hauptstadt'} onChange={setName} /></Field><Field label="Bei wem?"><EntityPicker kind={['npc', 'faction', 'shop']} value={withId} onChange={setWith} allowCreate={false} /></Field><Field label="Betrag in Gold"><NumberInput label="Betrag in Gold" min={0} step={10} value={amount} onChange={setAmount} /></Field><Field label="Zinsen im Monat, Prozent"><NumberInput label="Zinsen" min={0} max={100} step={0.5} value={rate} onChange={setRate} /></Field>{debt && <Field label="Fällig in … Tagen" hint="0 = irgendwann"><NumberInput label="Fällig in Tagen" min={0} value={due} onChange={(x) => setDue(Math.round(x))} /></Field>}</div>
    <Field label="Bemerkung"><TextInput wait={0} value={note} placeholder={debt ? 'Wer nicht zahlt, bekommt Besuch' : 'Losungswort: Mondkalb'} onChange={setNote} /></Field><Toggle checked={move} onChange={setMove}>{debt ? 'Das Geld kommt jetzt in die Gruppenkasse' : 'Das Geld kommt jetzt aus der Gruppenkasse'}</Toggle></div></Modal>;
}
