import { type CSSProperties, type PointerEvent as RP, useEffect, useMemo, useRef, useState } from 'react';
import Purse from '~icons/game-icons/two-coins';
import Back from '~icons/lucide/arrow-left';
import Veil from '~icons/lucide/eye-off';
import Minus from '~icons/lucide/minus';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import { newId } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id, InventoryEntry } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityImage, Field, IconButton, LinkButton, Meter, Modal, NumberInput, Select, TextInput } from '@/ui';
import { type Bearer, carry, changeGold, changeList, drink, listOf, patchEntry, shareOut, veiledName } from './aktionen';
import { Chest, iconOf } from './icons';
import { add, type Items, capacityOf, carryCapacity, childrenOf, contentWeight, glowOf, isContainer, kgText, loadOf, remove, shareGold, totalWeight, unpack, withContents } from './logic';

/** The heroes of the party. Without a party list everyone in the campaign counts. */
export function useParty(): { campaign?: Entity<'campaign'>; heroes: Entity<'character'>[]; items: Items; ready: boolean } {
  const campaign = useCampaign(), all = useEntities('character', { scope: 'kampagne' }), things = useEntities('item');
  const items = useMemo<Items>(() => new Map((things ?? []).map((e) => [e.id, e])), [things]), party = campaign?.data.party ?? [];
  const inParty = (all ?? []).filter((c) => party.includes(c.id));
  return { campaign, heroes: inParty.length ? inParty : all ?? [], items, ready: !!all && !!things };
}
type Hand = { from: Id; e: InventoryEntry; x: number; y: number };

export function Kasse({ campaign, heroes }: { campaign: Entity<'campaign'>; heroes: Entity<'character'>[] }) {
  const [n, setN] = useState(10), [why, setWhy] = useState(''), gold = campaign.data.gold ?? 0, share = shareGold(gold, heroes.length), book = (x: number) => { void changeGold(campaign.id, x, why.trim() || undefined); setWhy(''); };
  return <div className="gg-kasse"><Purse aria-hidden /><div className="gg-gold"><b>{gold.toLocaleString('de-DE')}</b><span>Goldmünzen</span></div>
    <div className="gg-buchen"><NumberInput label="Betrag in Gold" min={1} max={1e6} value={n} onChange={setN} /><TextInput aria-label="Wofür" placeholder="Wofür?" value={why} wait={0} onChange={setWhy} /><Button icon={Plus} onClick={() => book(n)}>Einnehmen</Button><Button icon={Minus} disabled={gold < n} onClick={() => book(-n)}>Ausgeben</Button></div>
    {heroes.length > 1 && share.each > 0 && <ConfirmButton ask={`Je ${share.each} GM austeilen?`} onConfirm={() => void shareOut(campaign, heroes)}>Aufteilen</ConfirmButton>}</div>;
}

export default function Gruppe() {
  const { campaign, heroes, items, ready } = useParty(), [hand, setHand] = useState<Hand | null>(null), [over, setOver] = useState(''), [open, setOpen] = useState<{ b: Id; e: Id } | null>(null);
  const drag = useRef<{ from: Id; e: InventoryEntry; x: number; y: number; on: boolean } | null>(null), dragged = useRef(false), itemsRef = useRef(items); itemsRef.current = items;
  useEffect(() => {
    const aim = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-ziel]') as HTMLElement | null)?.dataset.ziel ?? '';
    const mv = (ev: PointerEvent) => { const d = drag.current; if (!d || (!d.on && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6)) return; d.on = true; dragged.current = true; setHand({ from: d.from, e: d.e, x: ev.clientX, y: ev.clientY }); setOver(aim(ev.clientX, ev.clientY)); };
    const stop = () => { drag.current = null; setHand(null); setOver(''); };
    const up = (ev: PointerEvent) => { const d = drag.current; stop(); if (!d?.on) return; const [to, box] = aim(ev.clientX, ev.clientY).split('|'); if (!to || box === d.e.id || (to === d.from && (box || null) === (d.e.parentId ?? null))) return; void carry(d.from, to, d.e.id, box || null, itemsRef.current); };
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') stop(); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', stop); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', stop); window.removeEventListener('keydown', esc); };
  }, []);
  if (!campaign || !ready) return <div className="gg-gruppe" />;
  const bearers: Bearer[] = [campaign, ...heroes];
  // on touch only the picture is a handle, the rest scrolls the page
  const take = (from: Id, e: InventoryEntry) => (ev: RP) => { dragged.current = false; if (ev.button || (ev.pointerType === 'touch' && !(ev.target as Element).closest('.gg-griff'))) return; if ((ev.target as Element).hasPointerCapture?.(ev.pointerId)) (ev.target as Element).releasePointerCapture(ev.pointerId); drag.current = { from, e, x: ev.clientX, y: ev.clientY, on: false }; };
  const row = (b: Bearer, e: InventoryEntry, list: InventoryEntry[], deep: number) => {
    const d = e.itemId ? items.get(e.itemId)?.data : undefined, I = iconOf(e.name, d), box = isContainer(e, items), kids = box ? childrenOf(list, e.id) : [], cap = capacityOf(e, items), key = `${b.id}|${e.id}`;
    return <li key={e.id} data-ziel={box ? key : undefined} className={over === key && hand?.e.id !== e.id ? 'ziel' : undefined}>
      <button type="button" className={`gg-stueck${hand?.e.id === e.id ? ' weg' : ''}`} style={{ '--schein': d ? glowOf(d) : '#c9a877' } as CSSProperties} onPointerDown={take(b.id, e)} onClick={() => { if (!dragged.current) setOpen({ b: b.id, e: e.id }); dragged.current = false; }}>
        <span className="gg-griff"><I aria-hidden /></span><span className="gg-was"><b>{e.name}</b>{(e.unidentified || box) && <small>{[e.unidentified && `unerkannt: ${veiledName(d)}`, box && (cap ? `${kgText(contentWeight(list, e.id, items))} von ${kgText(cap)}` : 'Behälter')].filter(Boolean).join(', ')}</small>}</span>{e.unidentified && <Veil aria-hidden />}{e.qty > 1 && <span className="gg-zahl">{e.qty}</span>}<span className="gg-kg">{kgText(loadOf(list, e, items))}</span></button>
      {!!kids.length && deep < 6 && <ul>{kids.map((k) => row(b, k, list, deep + 1))}</ul>}</li>;
  };
  const chosen = open && bearers.find((b) => b.id === open.b), entry = chosen && listOf(chosen).find((x) => x.id === open.e);
  return <div className="gg-gruppe"><div className="gg-leiste"><LinkButton icon={Back} href={moduleHref('gegenstaende')}>Rüstkammer</LinkButton><h1>Inventar der Gruppe</h1></div>
    <Kasse campaign={campaign} heroes={heroes} />
    <div className="gg-spalten">{bearers.map((b) => { const list = listOf(b), hero = b.kind === 'character' ? b : null, kg = totalWeight(list, items), cap = hero ? carryCapacity(hero.data.abilities.str) : 0, key = `${b.id}|`;
      return <section key={b.id} data-ziel={key} className={`gg-spalte${hero ? '' : ' truhe'}${over === key ? ' ziel' : ''}`} aria-label={hero ? hero.name : 'Gemeinsame Truhe'}>
        <header>{hero ? <EntityImage entity={hero} size={52} /> : <Chest className="gg-truhe" aria-hidden />}<div><h2>{hero ? hero.name : 'Gemeinsame Truhe'}</h2>{hero ? <><Meter value={kg} max={cap} color={kg > cap ? 'var(--blut)' : 'var(--gold)'} /><span className={kg > cap ? 'gg-schwer' : undefined}>{kgText(kg)} von {kgText(cap)}{kg > cap ? ', überladen' : ''}, {(hero.data.coins?.gm ?? 0).toLocaleString('de-DE')} GM</span></> : <span>{kgText(kg)}</span>}</div></header>
        {list.length ? <ul>{childrenOf(list, null).map((e) => row(b, e, list, 0))}</ul> : <p className="gg-leer">{hero ? 'Trägt nichts. Zieh etwas hierher.' : 'Die Truhe ist leer. Leg Beute aus der Rüstkammer hinein.'}</p>}</section>; })}</div>
    {!heroes.length && <EmptyState icon={Chest} title="Noch keine Helden" action={<LinkButton variant="haupt" href={moduleHref('charaktere')}>Zu den Charakterbögen</LinkButton>}>Sobald Helden in der Kampagne sind, trägt hier jeder sein Gepäck.</EmptyState>}
    {hand && <div className="gg-hand" style={{ transform: `translate(${hand.x + 10}px, ${hand.y + 8}px)` }}>{hand.e.name}{hand.e.qty > 1 && ` × ${hand.e.qty}`}</div>}
    {chosen && entry && <Menue key={entry.id} b={chosen} e={entry} bearers={bearers} items={items} onClose={() => setOpen(null)} />}</div>;
}

/** The same moves without dragging, and all that can be done with one thing. */
function Menue({ b, e, bearers, items, onClose }: { b: Bearer; e: InventoryEntry; bearers: Bearer[]; items: Items; onClose: () => void }) {
  const d = e.itemId ? items.get(e.itemId)?.data : undefined, list = listOf(b), [qty, setQty] = useState(e.qty), [to, setTo] = useState(''), inside = new Set(withContents(list, e.id).map((x) => x.id));
  const part = Math.min(qty, e.qty - 1), left = (d?.charges?.max ?? 0) - (e.chargesUsed ?? 0);
  const targets = bearers.flatMap((x) => { const n = x.kind === 'campaign' ? 'Gemeinsame Truhe' : x.name; return [{ value: `${x.id}|`, label: n }, ...listOf(x).filter((y) => isContainer(y, items) && !inside.has(y.id)).map((y) => ({ value: `${x.id}|${y.id}`, label: `${n}: ${y.name}` }))]; }).filter((t) => t.value !== `${b.id}|${e.parentId ?? ''}`);
  const go = async () => { const [t, box] = to.split('|'); if (await carry(b.id, t, e.id, box || null, items, qty < e.qty ? qty : undefined)) onClose(); };
  const drop = async () => { const kids = list.filter((x) => x.parentId === e.id).map((x) => x.id); await changeList(b.id, (l) => remove(l, e.id)); onClose(); toast(`${e.name} entfernt.`, { action: { label: 'Rückgängig', run: () => void changeList(b.id, (l) => [...l.map((x) => (kids.includes(x.id) ? { ...x, parentId: e.id } : x)), e]) } }); };
  const split = () => { void changeList(b.id, (l) => [...l.map((x) => (x.id === e.id ? { ...x, qty: x.qty - part } : x)), { ...e, id: newId(), qty: part, equipped: false }]); onClose(); };
  return <Modal title={e.name} onClose={onClose} width={520}><div className="stapel">
    {e.unidentified && <div className="gg-schleier"><p>Die Runde kennt es als <b>{veiledName(d)}</b>.</p><Button variant="haupt" onClick={() => { void patchEntry(b.id, e.id, { unidentified: false }); toast(`${e.name} ist erkannt.`); }}>Als erkannt zeigen</Button></div>}
    <div className="gg-felder"><Field label="Anzahl"><NumberInput label="Anzahl" min={1} max={e.qty} value={qty} onChange={setQty} /></Field><Field label="Wohin"><Select label="Wohin" value={to} empty="Ziel wählen" options={targets} onChange={setTo} /></Field></div>
    <div className="reihe"><Button variant="haupt" disabled={!to} onClick={() => void go()}>Verschieben</Button>{e.qty > 1 && <Button onClick={split}>{part} abteilen</Button>}
      {b.kind === 'character' && d?.heal && <Button onClick={() => { void drink(b, e, d.heal); onClose(); }}>Trinken</Button>}
      {!!d?.contents?.length && <Button onClick={() => { void changeList(b.id, (l) => unpack(e, d, newId).reduce((x, y) => (y.parentId ? [...x, y] : add(x, y, items)), remove(l, e.id))); onClose(); }}>Auspacken</Button>}
      {!e.unidentified && d && <Button icon={Veil} onClick={() => void patchEntry(b.id, e.id, { unidentified: true })}>Verschleiern</Button>}</div>
    {d?.charges && <div className="gg-ladung"><span>Ladungen: <b>{left}</b> von {d.charges.max}</span><IconButton icon={Minus} label="Ladung verbrauchen" disabled={left <= 0} onClick={() => void patchEntry(b.id, e.id, { chargesUsed: (e.chargesUsed ?? 0) + 1 })} /><IconButton icon={Plus} label="Ladung zurückgeben" disabled={!e.chargesUsed} onClick={() => void patchEntry(b.id, e.id, { chargesUsed: (e.chargesUsed ?? 0) - 1 })} /></div>}
    <div className="reihe">{e.itemId && d && <LinkButton href={moduleHref('gegenstaende', e.itemId)}>Karte ansehen</LinkButton>}<span className="rechts"><ConfirmButton icon={Trash} onConfirm={() => void drop()}>Entfernen</ConfirmButton></span></div>
  </div></Modal>;
}
