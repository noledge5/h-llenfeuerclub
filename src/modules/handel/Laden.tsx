import { type CSSProperties, useMemo, useState } from 'react';
import { deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id, InventoryEntry } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityPicker, Field, IconButton, LinkButton, MarkdownEditor, NumberInput, Page, Panel, Segmented, Select, TextArea, TextInput, Toggle } from '@/ui';
import { Portrait } from '@/modules/personen/Portrait';
import { listOf } from '@/modules/gegenstaende/aktionen';
import { glowOf, priceText } from '@/modules/gegenstaende/logic';
import Back from '~icons/lucide/arrow-left';
import Check from '~icons/lucide/check';
import Close from '~icons/lucide/x';
import Eye from '~icons/lucide/eye';
import Gavel from '~icons/game-icons/gavel';
import Talk from '~icons/game-icons/shaking-hands';
import Trash from '~icons/lucide/trash-2';
import Truck from '~icons/lucide/package-plus';
import Dice from '~icons/game-icons/rolling-dices';
import { minimum } from './auktion';
import { buy, haggle, hammer, heroBid, hideShop, moneyOf, refill, refuseWish, roomBids, sell, settle, showShop, startAuction, stopAuction } from './aktionen';
import { SIGN } from './Gasse';
import type { Trade } from './hooks';
import { conditions, fillShelves, HAGGLE_SKILLS, haggleDc, offerFor, type PricePart, priceOf, r2, restockDue, type Shop, SHOP_TYPES, type ShopData, sizeOfPlace, typeOf, type Ware } from './markt';
import { rnd } from './aktionen';
import { Podium, Shelf } from './Regal';
import { wareName } from './public';

type Mode = 'kaufen' | 'verkaufen' | 'einrichten';
export function Laden({ shop, t }: { shop: Shop; t: Trade }) {
  const d = { ...shop.data, stock: shop.data.stock ?? [], gold: shop.data.gold ?? 0, markup: shop.data.markup ?? 1, discount: shop.data.discount ?? 10 } as ShopData, s = { ...shop, data: d } as Shop, stage = useStage(), on = stage.mode === 'laden' && stage.entityId === shop.id, type = typeOf(d), Sign = SIGN[type.name];
  const [mode, setMode] = useState<Mode>(d.stock.length ? 'kaufen' : 'einrichten'), [pick, setPick] = useState<Id | null>(null), [payer, setPayer] = useSetting<Id>('handel:kasse', ''), [sold, setSold] = useState<Id | null>(null);
  const c = useMemo(() => conditions(s, t.get, t.day), [shop, t.get, t.day]), owner = t.get(d.ownerId), who: Entity<any> = t.heroes.find((h) => h.id === payer) ?? t.campaign!, due = restockDue(d, t.day);
  const cat = (w: Pick<Ware, 'itemId'>) => t.get(w.itemId)?.data.category, ware = d.stock.find((w) => w.id === pick), wishes = d.wishes ?? [];
  if (shop.deletedAt) return <Page><EmptyState title={`${shop.name} liegt im Papierkorb`} action={<Button variant="haupt" onClick={() => void restoreEntity(shop.id)}>Zurückholen</Button>} /></Page>;
  const bag = listOf(who as any).filter((e) => !e.equipped), entry = bag.find((e) => e.id === sold);
  const listPrice = (e: InventoryEntry) => (e.itemId ? t.get(e.itemId)?.data.price : undefined) ?? 0;
  return <Page className="hd-laden"><LinkButton href="#/m/handel" icon={Back} variant="geist" className="hd-zurueck">Marktgasse</LinkButton>
    <div className="hd-tresen" style={{ '--laden': type.color } as CSSProperties}>
      <div className="hd-wirt">{owner ? <a href={`#/m/personen/${owner.id}`} aria-label={owner.name}><Portrait entity={owner} size={150} /></a> : <span className="hd-emblem"><Sign aria-hidden /></span>}</div>
      <div className="hd-gruss"><TextInput aria-label="Name des Ladens" className="hd-titel" value={shop.name} onChange={(name) => name.trim() && void updateEntity(shop.id, { name })} /><p className="hd-blase">„{d.greeting || type.greeting}“</p><p className="leise">{[owner?.name, t.get(d.placeId)?.name, d.open, `${priceText(d.gold) || '0 GM'} in der Ladenkasse`].filter(Boolean).join(', ')}</p></div>
      <div className="stapel hd-knoepfe"><Button variant={on ? 'normal' : 'haupt'} icon={Eye} onClick={() => void (on ? hideShop() : showShop(shop.id))}>{on ? 'Von der Bühne nehmen' : 'Der Gruppe zeigen'}</Button>{!!due && <Button icon={Truck} onClick={() => void refill(s, t.day)}>Neue Ware ist da: auffüllen</Button>}</div>
    </div>
    {!!wishes.length && <Panel title="Die Gruppe möchte" className="hd-wuensche"><ul>{wishes.map((w) => { const x = d.stock.find((y) => y.id === w.ware), h = t.heroes.find((y) => y.id === w.heroId); if (!x) return null; const p = priceOf(x, cat(x), c).price; return <li key={w.id}><span><b>{w.name}</b>: {w.qty > 1 && `${w.qty} × `}{x.name} für {priceText(r2(p * w.qty))}{h && <small> (hat {priceText(moneyOf(h)) || '0 GM'})</small>}</span><Button size="klein" icon={Check} variant="haupt" onClick={async () => { const no = await buy(shop.id, x.id, w.qty, w.heroId, p, { wishId: w.id }); if (no) toast(no); }}>Verkaufen</Button><Button size="klein" icon={Close} onClick={() => void refuseWish(shop.id, w.id)}>Ablehnen</Button></li>; })}</ul></Panel>}
    {d.auction ? <Saal shop={s} t={t} /> : <>
      <div className="reihe hd-leiste"><Segmented<Mode> label="Was passiert hier?" value={mode} onChange={setMode} options={[{ value: 'kaufen', label: 'Kaufen' }, { value: 'verkaufen', label: 'Verkaufen' }, { value: 'einrichten', label: 'Laden einrichten' }]} />
        {mode !== 'einrichten' && <span className="reihe rechts"><span className="leise">{mode === 'kaufen' ? 'Es zahlt' : 'Es verkauft'}</span><Select label="Wer handelt" value={who.id} onChange={(id) => { setPayer(id); setSold(null); }} options={[{ value: t.campaign!.id, label: `Gruppe (${priceText(moneyOf(t.campaign)) || '0 GM'})` }, ...t.heroes.map((h) => ({ value: h.id, label: `${h.name} (${priceText(moneyOf(h)) || '0 GM'})` }))]} /></span>}</div>
      {mode === 'einrichten' ? <Setup shop={s} t={t} /> : <div className="hd-raum" style={{ '--laden': type.color } as CSSProperties}>
        {mode === 'kaufen' ? (d.stock.length ? <Shelf picked={pick} onPick={(w) => setPick(w.id)} wares={d.stock.map((w) => { const i = t.get(w.itemId); return { ...w, price: priceOf(w, cat(w), c).price, category: cat(w), glow: i ? glowOf(i.data) : undefined, wanted: wishes.filter((x) => x.ware === w.id).map((x) => x.name.split(' ')[0]) }; })} /> : <EmptyState title="Die Regale sind leer" action={<Button variant="haupt" onClick={() => setMode('einrichten')}>Laden einrichten</Button>} />)
          : bag.length ? <Shelf picked={sold} onPick={(w) => setSold(w.id)} wares={bag.map((e) => ({ id: e.id, name: e.name, qty: e.qty, price: offerFor(listPrice(e), cat(e as any), s, c), category: cat(e as any) }))} /> : <EmptyState title="Nichts zu verkaufen">{who.kind === 'campaign' ? 'Die Truhe der Gruppe ist leer.' : `${who.name} hat nichts dabei, was nicht angelegt ist.`}</EmptyState>}
        <aside className={`hd-handel${ware || entry ? ' hat' : ''}`}>{mode === 'kaufen' ? ware ? <Deal key={ware.id} name={ware.name} have={ware.qty} base={ware.price} {...priceOf(ware, cat(ware), c)} verb="Kaufen" money={moneyOf(who)} onDeal={(n, p) => buy(shop.id, ware.id, n, who.id, p)} extra={<Button icon={Gavel} disabled={!ware.qty} onClick={() => void startAuction(s, ware)}>Versteigern</Button>} itemId={ware.itemId} /> : <Haggling shop={s} t={t} parts={c.parts} />
          : entry ? <Deal key={entry.id} name={entry.name} have={entry.qty} base={listPrice(entry)} price={offerFor(listPrice(entry), cat(entry as any), s, c)} parts={[]} verb="Verkaufen" money={d.gold} onDeal={(n, p) => sell(shop.id, who.id, entry.id, n, p, listPrice(entry))} itemId={entry.itemId} /> : <div className="hd-leer"><Talk aria-hidden /><p>Wähle links ein Stück. Edelsteine und Rohstoffe behalten ihren Wert, Gebrauchtes bringt die Hälfte.</p></div>}</aside>
      </div>}</>}
  </Page>;
}

/** One piece on the counter: why it costs what it costs, and the last word of the game master. */
function Deal({ name, have, base, price, parts, verb, money, onDeal, extra, itemId }: { name: string; have: number; base: number; price: number; parts: PricePart[]; verb: string; money: number; onDeal: (qty: number, each: number) => Promise<string | null>; extra?: React.ReactNode; itemId?: Id | null }) {
  const [qty, setQty] = useState(1), [own, setOwn] = useState<number | null>(null), each = own ?? price, sum = r2(each * qty);
  const go = async () => { const no = await onDeal(qty, each); if (no) toast(no); else setQty(1); };
  return <><h2>{name}</h2>{itemId && <a className="leise" href={`#/m/gegenstaende/${itemId}`}>Nachlesen</a>}
    <dl className="hd-rechnung"><dt>Listenpreis</dt><dd>{priceText(base) || 'unbekannt'}</dd>{parts.map((p) => <div key={p.label} className={p.percent > 0 ? 'teurer' : 'billiger'}><dt>{p.label}</dt><dd>{p.percent > 0 ? '+' : '−'}{Math.abs(p.percent)} %</dd></div>)}</dl>
    <div className="hd-zwei"><Field label="Anzahl"><NumberInput label="Anzahl" min={1} max={Math.max(1, have)} value={Math.min(qty, Math.max(1, have))} onChange={setQty} /></Field><Field label="Preis je Stück"><NumberInput label="Preis je Stück" plain min={0} value={each} onChange={(v) => setOwn(v === price ? null : r2(v))} /></Field></div>
    <p className="hd-summe">{priceText(sum) || '0 GM'}{sum > money && <small>{verb === 'Kaufen' ? 'Dafür reicht das Geld nicht' : 'So viel hat der Laden nicht'}</small>}</p>
    <Button variant="haupt" size="gross" disabled={have < 1 || sum > money} onClick={() => void go()}>{have < 1 ? 'Ausverkauft' : verb}</Button>{extra}</>;
}
function Haggling({ shop, t, parts }: { shop: Shop; t: Trade; parts: PricePart[] }) {
  const [hero, setHero] = useState<Id>(t.heroes[0]?.id ?? ''), [skill, setSkill] = useState<(typeof HAGGLE_SKILLS)[number]['id']>('ueberzeugen'), h = shop.data.haggle, today = h && h.day === t.day, who = t.heroes.find((x) => x.id === hero), owner = t.get(shop.data.ownerId);
  return <><h2>Feilschen</h2>{today ? <p>{h!.by} hat heute {h!.percent < 0 ? `${-h!.percent} % herausgehandelt` : h!.percent > 0 ? `es übertrieben: alles ${h!.percent} % teurer` : 'nichts erreicht'} (Wurf {h!.total}).</p> : <p>Ein Versuch am Tag gilt für alle. {owner ? `${owner.name} ist mit SG ${haggleDc(owner.data.attitude)} zu knacken` : `Schwierigkeit ${haggleDc(0)}`}, höchstens {shop.data.discount} % Nachlass.</p>}
    {!!t.heroes.length && !today && <><Select label="Wer feilscht" value={hero} onChange={setHero} options={t.heroes.map((x) => ({ value: x.id, label: x.name }))} /><Select label="Womit" value={skill} onChange={setSkill} options={HAGGLE_SKILLS.map((x) => ({ value: x.id, label: x.name }))} /><Button variant="haupt" icon={Dice} disabled={!who} onClick={async () => { const r = await haggle(shop, who!, skill, t.day, t.items); toast(`${r.total} gegen SG ${r.dc}: ${r.text}.`, { tone: r.percent < 0 ? 'gut' : undefined }); }}>Feilschen</Button></>}
    {today && <Button size="klein" onClick={() => void updateEntity<'shop'>(shop.id, { data: { haggle: null } })}>Noch einmal erlauben</Button>}
    {!!parts.length && <dl className="hd-rechnung">{parts.map((p) => <div key={p.label} className={p.percent > 0 ? 'teurer' : 'billiger'}><dt>{p.label}</dt><dd>{p.percent > 0 ? '+' : '−'}{Math.abs(p.percent)} %</dd></div>)}</dl>}
    <p className="leise">Tippe links eine Ware an, um sie zu kaufen.</p></>;
}

/** The auction room: secret limits stay here, everybody sees podium and hammer. */
function Saal({ shop, t }: { shop: Shop; t: Trade }) {
  const a = shop.data.auction!, next = minimum(a), over = a.call >= 3, [amount, setAmount] = useState<number | null>(null), w = shop.data.stock.find((x) => x.id === a.ware);
  return <div className="hd-saal"><Podium a={{ ...a, next, category: t.get(w?.itemId)?.data.category, name: w ? wareName(w, t.get) : a.name }}>
      <div className="reihe">{over ? <Button variant="haupt" size="gross" onClick={async () => { const no = await settle(shop); if (no) toast(no); }}>{a.by?.heroId ? 'Bezahlen und mitnehmen' : 'Auktion schließen'}</Button> : <><Button variant="haupt" onClick={() => void roomBids(shop.id)}>Der Saal ist dran</Button><Button icon={Gavel} onClick={() => void hammer(shop.id)}>Hammer heben</Button></>}<ConfirmButton onConfirm={() => void stopAuction(shop.id)}>Abbrechen</ConfirmButton></div></Podium>
    <div className="hd-bieter"><Panel title="Die Gruppe bietet"><div className="stapel"><Field label="Gebot" hint={`mindestens ${priceText(next)}`}><NumberInput label="Gebot in Gold" min={0} step={1} value={amount ?? next} onChange={setAmount} /></Field><div className="reihe">{t.heroes.map((h) => <Button key={h.id} disabled={over || a.by?.heroId === h.id} onClick={async () => { const no = await heroBid(shop.id, h, Math.max(next, amount ?? next)); if (no) toast(no); setAmount(null); }}>{h.name}</Button>)}</div></div></Panel>
      <Panel title="Im Saal, nur für dich"><ul className="hd-saalliste">{a.bidders.map((b, i) => <li key={b.id} className={b.limit < next ? 'raus' : ''}><span>{b.name}{a.by?.bidder === b.id && ' (führt)'}</span><NumberInput plain label={`Grenze von ${b.name}`} min={0} value={b.limit} onChange={(limit) => void updateEntity<'shop'>(shop.id, (e) => { if (e.data.auction?.bidders[i]) e.data.auction.bidders[i].limit = limit; })} /></li>)}</ul></Panel>
      <Panel title="Verlauf"><ol className="hd-verlauf">{a.log.slice(0, 12).map((x, i) => <li key={a.log.length - i}>{x}</li>)}{!a.log.length && <li className="leise">Noch ist es still im Saal.</li>}</ol></Panel></div></div>;
}

function Setup({ shop, t }: { shop: Shop; t: Trade }) {
  const d = shop.data, set = (data: Partial<ShopData>) => void updateEntity<'shop'>(shop.id, { data }), ware = (id: Id, p: Partial<Ware>) => void updateEntity<'shop'>(shop.id, (e) => { e.data.stock = (e.data.stock ?? []).map((w) => (w.id === id ? { ...w, ...p } : w)); }), [free, setFree] = useState('');
  const add = (w: Partial<Ware> & { name: string }) => void updateEntity<'shop'>(shop.id, (e) => { e.data.stock = [...(e.data.stock ?? []), { id: newId(), itemId: null, price: 1, qty: 1, full: 1, ...w }]; });
  const remove = async () => { await deleteEntity(shop.id); toast(`${shop.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(shop.id) } }); navigate('m/handel'); };
  const fill = () => void updateEntity<'shop'>(shop.id, (e) => { e.data.stock = fillShelves(typeOf(d), sizeOfPlace(t.get(d.placeId)), t.things, rnd, newId); e.data.restocked = t.day; });
  return <div className="hd-einrichten"><Panel title="Waren"><div className="stapel"><div className="rollt"><table className="liste"><thead><tr><th>Ware</th><th>Preis</th><th>Da</th><th>Volles Regal</th><th>Unter dem Ladentisch</th><th /></tr></thead><tbody>{d.stock.map((w) => <tr key={w.id}><td>{w.itemId ? <b>{w.name}</b> : <TextInput aria-label="Name der Ware" value={w.name} onChange={(name) => ware(w.id, { name })} />}</td><td><NumberInput plain label={`Preis von ${w.name}`} min={0} value={w.price} onChange={(price) => ware(w.id, { price })} /></td><td><NumberInput plain label={`Anzahl von ${w.name}`} min={0} value={w.qty} onChange={(qty) => ware(w.id, { qty: Math.round(qty) })} /></td><td><NumberInput plain label={`Volles Regal von ${w.name}`} min={0} value={w.full ?? w.qty} onChange={(full) => ware(w.id, { full: Math.round(full) })} /></td><td><Toggle checked={w.hidden} onChange={(hidden) => ware(w.id, { hidden })}><span className="sr">{w.name} verbergen</span></Toggle></td><td><IconButton icon={Trash} label={`${w.name} entfernen`} onClick={() => set({ stock: d.stock.filter((x) => x.id !== w.id) })} /></td></tr>)}</tbody></table></div>
      <div className="hd-zwei"><Field label="Gegenstand ins Regal"><EntityPicker kind="item" value={null} allowCreate={false} onChange={(_, e) => e && add({ itemId: e.id, name: e.name, price: e.data.price ?? 1 })} /></Field><Field label="Oder etwas Eigenes"><span className="reihe" style={{ flexWrap: 'nowrap' }}><TextInput wait={0} value={free} placeholder="Geräucherter Aal" onChange={setFree} /><Button disabled={!free.trim()} onClick={() => { add({ name: free.trim() }); setFree(''); }}>Dazu</Button></span></Field></div>
      <div className="reihe">{d.stock.length ? <ConfirmButton icon={Dice} ask="Alles austauschen?" onConfirm={fill}>Regale neu auswürfeln</ConfirmButton> : <Button variant="haupt" icon={Dice} onClick={fill}>Regale füllen</Button>}</div></div></Panel>
    <Panel title="Der Laden"><div className="stapel"><div className="hd-zwei"><Field label="Womit wird gehandelt?"><Select value={typeOf(d).name} onChange={(type) => set({ type })} options={SHOP_TYPES.map((x) => ({ value: x.name, label: x.name }))} /></Field><Field label="Geöffnet"><TextInput value={d.open} placeholder="08:00 bis 18:00" onChange={(open) => set({ open })} /></Field><Field label="Inhaber"><EntityPicker kind="npc" value={d.ownerId} onChange={(ownerId) => set({ ownerId })} /></Field><Field label="Ort"><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => set({ placeId })} /></Field>
        <Field label="Aufschlag in Prozent"><NumberInput label="Aufschlag in Prozent" min={-90} max={900} step={5} value={Math.round(((d.markup ?? 1) - 1) * 100)} onChange={(n) => set({ markup: 1 + n / 100 })} /></Field><Field label="Höchster Nachlass in Prozent"><NumberInput label="Höchster Nachlass in Prozent" min={0} max={90} step={5} value={d.discount} onChange={(discount) => set({ discount })} /></Field>
        <Field label="Ankauf in Prozent vom Listenpreis"><NumberInput label="Ankauf in Prozent" min={0} max={100} step={5} value={Math.round((d.buys ?? 0.5) * 100)} onChange={(n) => set({ buys: n / 100 })} /></Field><Field label="Ladenkasse in Gold"><NumberInput label="Ladenkasse" min={0} step={10} value={d.gold} onChange={(gold) => set({ gold })} /></Field><Field label="Neue Ware alle … Tage" hint="0 = nie"><NumberInput label="Neue Ware alle Tage" min={0} max={365} value={d.restockDays ?? 0} onChange={(restockDays) => set({ restockDays, restocked: d.restocked ?? t.day })} /></Field></div>
      <Field label="Begrüßung" hint="Die Gruppe liest sie auf dem Beamer und auf dem Handy"><TextArea rows={2} value={d.greeting ?? ''} onChange={(greeting) => set({ greeting })} /></Field>
      <Toggle checked={d.express} onChange={(express) => set({ express })}>Vom Handy sofort kaufen, ohne mich zu fragen</Toggle>
      <Field label="Beschreibung"><MarkdownEditor value={shop.body} onChange={(body) => void updateEntity(shop.id, { body })} /></Field><Field label="Nur für dich"><MarkdownEditor value={shop.secret} onChange={(secret) => void updateEntity(shop.id, { secret })} /></Field>
      <div className="reihe"><ConfirmButton icon={Trash} onConfirm={() => void remove()}>Laden löschen</ConfirmButton></div></div></Panel></div>;
}
