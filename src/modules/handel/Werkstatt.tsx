import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { createEntity, deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { useEntities, useSetting } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, EntityPicker, Field, IconButton, Modal, NumberInput, Panel, SearchInput, Select, TextArea, TextInput, Toggle } from '@/ui';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { listOf } from '@/modules/gegenstaende/aktionen';
import { iconOf } from '@/modules/gegenstaende/icons';
import { priceText } from '@/modules/gegenstaende/logic';
import Anvil from '~icons/game-icons/anvil-impact';
import Basket from '~icons/game-icons/basket';
import Scroll from '~icons/game-icons/tied-scroll';
import Dice from '~icons/game-icons/rolling-dices';
import Hammer from '~icons/game-icons/hammer-nails';
import Pause from '~icons/lucide/pause';
import Play from '~icons/lucide/play';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash-2';
import Pen from '~icons/lucide/pencil';
import { AUTO_WORK, dropProject, finishProject, patchProject, projectsOf, rnd, startProject, stow } from './aktionen';
import type { Trade } from './hooks';
import { countOf, type Craft, craftsOf, daysLeft, gather, type Growth, isDone, piecesOf, type Project, rankOf, RANKS, type Recipe, type RecipeData, recipeByRule, type Terrain, TERRAINS } from './werk';

const EMPTY: RecipeData = { craft: 'schmiede', qty: 1, materials: [], gold: 0, days: 1, dc: 12 };
const dataOf = (r?: Recipe): RecipeData => ({ ...EMPTY, ...(r?.data ?? {}) });
/** Bonus of a hero for a craft: skill value, or proficiency with the tool plus the best fitting ability. */
export function bonusFor(t: Trade, heroId: Id | null | undefined, craft?: Craft): number {
  const h = t.heroes.find((x) => x.id === heroId); if (!h || !craft) return 0;
  const x = deriveCharacter(h, t.items as any); if (craft.skill) return x.skills[craft.skill]?.value ?? 0;
  const known = (h.data.proficiencies ?? []).some((p) => p.toLowerCase().includes(craft.tool.toLowerCase().slice(0, 9))), hand = craft.id === 'kraeuter' || craft.id === 'kochen' ? x.mods.wis : craft.id === 'alchemie' ? x.mods.int : Math.max(x.mods.dex, x.mods.str);
  return hand + (known ? x.pb : 0);
}
const sg = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

export function Werkstatt({ t, recipeId }: { t: Trade; recipeId?: Id }) {
  const recipes = (useEntities('recipe') ?? []) as Recipe[], crafts = craftsOf(t.campaign), [auto, setAuto] = useSetting(AUTO_WORK, true), projects = projectsOf(t.campaign);
  const [craft, setCraft] = useState(''), [q, setQ] = useState(''), [plan, setPlan] = useState<{ r: RecipeData; name: string; id?: Id; text?: string } | null>(null), [edit, setEdit] = useState<Id | null>(recipeId ?? null), [thing, setThing] = useState(false), [trades, setTrades] = useState(false);
  useEffect(() => { if (recipeId) setEdit(recipeId); }, [recipeId]);
  const shown = recipes.filter((r) => (!craft || dataOf(r).craft === craft) && r.name.toLowerCase().includes(q.toLowerCase())), stash = listOf(t.campaign as any);
  const neu = async () => setEdit((await createEntity('recipe', { name: 'Neues Rezept', campaignId: t.campaign!.id, source: 'eigen', data: { ...EMPTY, craft: craft || 'schmiede' } })).id);
  return <div className="stapel" style={{ '--s': '20px' } as CSSProperties}>
    <section className="hd-werkbank"><header><Anvil aria-hidden /><h2>Auf der Werkbank</h2><Toggle checked={auto} onChange={setAuto}>Arbeit läuft mit der Spielzeit weiter</Toggle></header>
      {projects.length ? <div className="hd-stuecke">{projects.map((p) => <Piece key={p.id} p={p} t={t} crafts={crafts} />)}</div> : <p className="hd-kalt">Die Esse ist kalt. Wähle unten ein Rezept oder baue einen Gegenstand nach Regel.</p>}</section>
    <Search t={t} />
    <Panel title="Rezeptbuch" icon={Scroll} actions={<span className="reihe"><Button size="klein" icon={Hammer} onClick={() => setThing(true)}>Gegenstand nach Regel bauen</Button><Button size="klein" icon={Plus} onClick={() => void neu()}>Eigenes Rezept</Button><Button size="klein" onClick={() => setTrades(true)}>Berufe</Button></span>}>
      <div className="stapel"><div className="reihe hd-filter"><span style={{ flex: '1 1 220px' }}><SearchInput value={q} onChange={setQ} placeholder="Rezept suchen" /></span><span><Select label="Handwerk" value={craft} empty="Jedes Handwerk" onChange={setCraft} options={crafts.map((c) => ({ value: c.id, label: c.name }))} /></span></div>
        <div className="hd-rezepte">{shown.slice(0, 120).map((r) => { const d = dataOf(r), I = iconOf(r.name, t.get(d.itemId)?.data as any), ok = d.materials.every((m) => countOf(stash, m) >= m.qty); return <article key={r.id} className={ok ? 'bereit' : ''}><I aria-hidden /><div><h3>{r.name}</h3><small>{crafts.find((c) => c.id === d.craft)?.name ?? d.craft}, {d.days} {d.days === 1 ? 'Tag' : 'Tage'}, SG {d.dc}</small></div>
          <p>{r.body}</p><ul>{d.materials.map((m, i) => { const n = countOf(stash, m); return <li key={i} className={n >= m.qty ? 'da' : ''}>{m.name} <b>{Math.min(n, m.qty)}/{m.qty}</b></li>; })}{d.gold > 0 && <li>{priceText(d.gold)}</li>}</ul>
          <div className="reihe"><Button size="klein" variant={ok ? 'haupt' : 'normal'} onClick={() => setPlan({ r: d, name: t.get(d.itemId)?.name ?? d.result ?? r.name, id: r.id, text: r.body })}>Herstellen</Button>{r.campaignId && <IconButton size="klein" icon={Pen} label={`${r.name} bearbeiten`} onClick={() => setEdit(r.id)} />}</div></article>; })}</div>
        {!shown.length && <p className="leise">Kein Rezept passt dazu.</p>}</div></Panel>
    {plan && <Plan {...plan} t={t} crafts={crafts} onClose={() => setPlan(null)} />}
    {thing && <ByRule t={t} onClose={() => setThing(false)} onPick={(e) => { const r = recipeByRule(e); setThing(false); if (r) setPlan({ r, name: e.name }); else toast('Dafür gibt es keinen Preis und damit keine Regel. Lege ein eigenes Rezept an.'); }} />}
    {edit && <EditRecipe id={edit} recipes={recipes} crafts={crafts} t={t} onClose={() => setEdit(null)} />}
    {trades && <Trades t={t} crafts={crafts} onClose={() => setTrades(false)} />}
  </div>;
}
function Piece({ p, t, crafts }: { p: Project; t: Trade; crafts: Craft[] }) {
  const I = iconOf(p.name, t.get(p.itemId)?.data as any), craft = crafts.find((c) => c.id === p.craft), hero = t.heroes.find((h) => h.id === p.heroId), rank = rankOf(piecesOf(t.campaign, p.heroId, p.craft)), done = isDone(p), bonus = bonusFor(t, p.heroId, craft), part = p.days ? p.done / p.days : 1, left = daysLeft(p, rank.speed), cid = t.campaign!.id;
  return <article className={`hd-stueck${done ? ' fertig' : ''}${p.working ? '' : ' ruht'}`} style={{ '--glut-an': part } as CSSProperties}><div className="hd-esse"><svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="45" /><circle cx="50" cy="50" r="45" pathLength={1} strokeDasharray={`${part} 1`} /></svg><I aria-hidden /></div>
    <div className="hd-arbeit"><h3>{p.qty > 1 && `${p.qty} × `}{p.name}</h3><p>{craft?.name ?? p.craft}{hero ? `, ${hero.name} (${rank.name})` : ', in fremden Händen'}</p><strong>{done ? 'Bereit zur Werkprobe' : p.working ? `noch ${left} ${left === 1 ? 'Tag' : 'Tage'}` : 'ruht gerade'}</strong>
      <div className="reihe">{done ? <Button variant="haupt" size="klein" icon={Dice} onClick={async () => { const r = await finishProject(t.campaign!, p, bonus, hero?.name); if (!r.ok) toast(`${r.total} gegen SG ${p.dc}. ${r.text}.`); }}>Werkprobe ({sg(bonus)}, SG {p.dc})</Button> : <><Button size="klein" icon={p.working ? Pause : Play} onClick={() => void patchProject(cid, p.id, { working: !p.working })}>{p.working ? 'Ruhen lassen' : 'Weiterarbeiten'}</Button><Button size="klein" onClick={() => void patchProject(cid, p.id, { done: Math.min(p.days, p.done + rank.speed) })}>Ein Tag Arbeit</Button></>}<ConfirmButton size="klein" icon={Trash} aria-label={`${p.name} abbrechen`} onConfirm={() => void dropProject(t.campaign!, p)} /></div></div></article>;
}
function Plan({ r, name, id, text, t, crafts, onClose }: { r: RecipeData; name: string; id?: Id; text?: string; t: Trade; crafts: Craft[]; onClose: () => void }) {
  const [hero, setHero] = useState<Id>(''), [times, setTimes] = useState(1), [d, setD] = useState(r), [why, setWhy] = useState(''), craft = crafts.find((c) => c.id === d.craft), who = t.heroes.find((h) => h.id === hero), have = [...listOf(t.campaign as any), ...(who ? listOf(who) : [])];
  const missing = d.materials.map((m) => ({ ...m, qty: Math.max(0, m.qty * times - countOf(have, m)) })).filter((m) => m.qty), cost = Math.round(missing.reduce((s, m) => s + m.qty * (t.get(m.itemId)?.data.price ?? 1), 0) * 100) / 100, rank = rankOf(piecesOf(t.campaign, hero, d.craft)), days = Math.ceil((d.days * times) / rank.speed);
  const go = async (buy: boolean) => { const no = await startProject(t.campaign!, d, name, { recipeId: id, heroId: hero || null, times, buyMissing: buy ? cost : 0 }); if (no) setWhy(no); else onClose(); };
  return <Modal title={name} width={640} onClose={onClose} footer={<>{!!missing.length && <Button onClick={() => void go(true)}>Fehlendes zukaufen ({priceText(cost)})</Button>}<Button variant="haupt" disabled={!!missing.length} onClick={() => void go(false)}>An die Arbeit</Button></>}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}>
    {text && <p className="hd-rat">{text}</p>}
    <div className="hd-zwei"><Field label="Wer arbeitet daran?" hint={who ? `${rank.name}, ${sg(bonusFor(t, hero, craft))} auf die Werkprobe` : 'Jemand, den ihr bezahlt'}><Select value={hero} empty="Fremde Hände" onChange={setHero} options={t.heroes.map((h) => ({ value: h.id, label: h.name }))} /></Field><Field label="Wie oft?" hint={r.qty > 1 ? `je ${r.qty} Stück` : undefined}><NumberInput label="Wie oft" min={1} max={50} value={times} onChange={(n) => setTimes(Math.round(n))} /></Field>
      <Field label="Tage"><NumberInput label="Tage" min={0} max={3650} value={d.days} onChange={(x) => setD({ ...d, days: x })} /></Field><Field label="Kosten in Gold"><NumberInput label="Kosten in Gold" min={0} value={d.gold} onChange={(x) => setD({ ...d, gold: x })} /></Field></div>
    {!!d.materials.length && <ul className="hd-zutaten">{d.materials.map((m, i) => { const n = countOf(have, m); return <li key={i} className={n >= m.qty * times ? 'da' : ''}><span>{m.name}</span><b>{n} von {m.qty * times}</b></li>; })}</ul>}
    <p>Dauert {days} {days === 1 ? 'Tag' : 'Tage'}, kostet {priceText(d.gold * times) || 'nichts'} aus der Gruppenkasse. Am Ende steht eine Werkprobe gegen SG {d.dc}.</p>{why && <p className="geheim" role="alert">{why}</p>}</div></Modal>;
}
function ByRule({ t, onPick, onClose }: { t: Trade; onPick: (e: Entity<'item'>) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), hits = useMemo(() => t.things.filter((e) => (e.data.price ?? 0) > 0 && e.data.category !== 'material' && e.name.toLowerCase().includes(q.toLowerCase())).slice(0, 60), [q, t.things]);
  return <Modal title="Gegenstand nach Regel bauen" onClose={onClose}><div className="stapel"><p className="leise">Gewöhnliches kostet die Hälfte des Preises und einen Tag je 10 GM. Magisches braucht deutlich länger.</p><SearchInput value={q} onChange={setQ} placeholder="Gegenstand suchen" /><div className="hd-wahl">{hits.map((e) => { const r = recipeByRule(e), I = iconOf(e.name, e.data); return r && <button key={e.id} type="button" className="eintrag" onClick={() => onPick(e)}><I aria-hidden width={28} height={28} /><div><b>{e.name}</b><small>{priceText(r.gold)}, {r.days} {r.days === 1 ? 'Tag' : 'Tage'}, SG {r.dc}</small></div></button>; })}</div></div></Modal>;
}
function EditRecipe({ id, recipes, crafts, t, onClose }: { id: Id; recipes: Recipe[]; crafts: Craft[]; t: Trade; onClose: () => void }) {
  const r = recipes.find((x) => x.id === id); if (!r) return null;
  const d = dataOf(r), set = (data: Partial<RecipeData>) => void updateEntity<'recipe'>(id, (e) => { e.data = { ...dataOf(e as Recipe), ...data }; });
  if (!r.campaignId) return <Modal title={r.name} onClose={onClose} footer={<Button variant="haupt" onClick={onClose}>Gut</Button>}><p className="hd-rat">{r.body}</p></Modal>;
  const remove = async () => { await deleteEntity(id); onClose(); toast(`${r.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(id) } }); };
  return <Modal title="Rezept" width={700} onClose={onClose} footer={<><ConfirmButton icon={Trash} onConfirm={() => void remove()}>Löschen</ConfirmButton><Button variant="haupt" onClick={onClose}>Fertig</Button></>}><div className="stapel" style={{ '--s': '14px' } as CSSProperties}>
    <div className="hd-zwei"><Field label="Name"><TextInput value={r.name} onChange={(name) => name.trim() && void updateEntity(id, { name })} /></Field><Field label="Handwerk"><Select value={d.craft} onChange={(craft) => set({ craft })} options={crafts.map((c) => ({ value: c.id, label: c.name }))} /></Field><Field label="Was kommt heraus?"><EntityPicker kind="item" value={d.itemId} onChange={(itemId) => set({ itemId })} /></Field><Field label="Stück je Durchgang"><NumberInput label="Stück je Durchgang" min={1} value={d.qty} onChange={(qty) => set({ qty })} /></Field><Field label="Tage"><NumberInput label="Tage" min={0} value={d.days} onChange={(days) => set({ days })} /></Field><Field label="Schwierigkeit"><NumberInput label="Schwierigkeit" min={1} max={35} value={d.dc} onChange={(dc) => set({ dc })} /></Field><Field label="Zusätzliches Gold"><NumberInput label="Zusätzliches Gold" min={0} value={d.gold} onChange={(gold) => set({ gold })} /></Field></div>
    <Field label="Zutaten"><ul className="hd-zutaten">{d.materials.map((m, i) => <li key={i}><span>{m.name}</span><NumberInput label={`Menge ${m.name}`} min={1} value={m.qty} onChange={(qty) => set({ materials: d.materials.map((x, k) => (k === i ? { ...x, qty } : x)) })} /><IconButton icon={Trash} label={`${m.name} entfernen`} onClick={() => set({ materials: d.materials.filter((_, k) => k !== i) })} /></li>)}</ul></Field>
    <Field label="Zutat hinzufügen"><EntityPicker kind="item" value={null} onChange={(itemId, e) => e && set({ materials: [...d.materials, { itemId, name: e.name, qty: 1 }] })} /></Field><Field label="Anleitung"><TextArea rows={3} value={r.body ?? ''} onChange={(body) => void updateEntity(id, { body })} /></Field></div></Modal>;
}
function Trades({ t, crafts, onClose }: { t: Trade; crafts: Craft[]; onClose: () => void }) {
  const [name, setName] = useState(''), [tool, setTool] = useState(''), cid = t.campaign!.id, own = (t.campaign!.data.crafts ?? []) as Craft[];
  const save = (l: Craft[]) => void updateEntity<'campaign'>(cid, { data: { crafts: l } });
  return <Modal title="Berufe" width={820} onClose={onClose}><div className="stapel"><p className="leise">Übung macht schneller: {RANKS.slice(1).map((r) => `${r.name} ab ${r.at} Stücken`).join(', ')}. Du kannst die Zahl der fertigen Stücke von Hand setzen.</p><div className="rollt"><table className="liste hd-berufe"><thead><tr><th>Beruf</th>{t.heroes.map((h) => <th key={h.id}>{h.name.split(' ')[0]}</th>)}<th /></tr></thead><tbody>{crafts.map((c) => <tr key={c.id}><td><b>{c.name}</b><small>{c.tool}</small></td>{t.heroes.map((h) => { const n = piecesOf(t.campaign, h.id, c.id); return <td key={h.id}><NumberInput plain label={`${c.name}: ${h.name}`} min={0} value={n} onChange={(v) => void updateEntity<'campaign'>(cid, (e) => { ((e.data.practice ??= {})[h.id] ??= {})[c.id] = Math.round(v); })} /><small>{rankOf(n).name}</small></td>; })}<td>{c.own && <IconButton icon={Trash} label={`${c.name} entfernen`} onClick={() => save(own.filter((x) => x.id !== c.id))} />}</td></tr>)}</tbody></table></div>
    <div className="hd-drei"><Field label="Eigener Beruf"><TextInput wait={0} value={name} placeholder="Drachenzahnschnitzerei" onChange={setName} /></Field><Field label="Werkzeug"><TextInput wait={0} value={tool} placeholder="Holzschnitzwerkzeuge" onChange={setTool} /></Field><Button icon={Plus} disabled={!name.trim()} onClick={() => { save([...own, { id: newId(), name: name.trim(), tool: tool.trim() || 'eigenes Werkzeug' }]); setName(''); setTool(''); }}>Dazu</Button></div></div></Modal>;
}

/** A walk through the woods: one roll, whatever grows there. */
function Search({ t }: { t: Trade }) {
  const [terrain, setTerrain] = useState<Terrain>('wald'), [hero, setHero] = useState<Id>(t.heroes[0]?.id ?? ''), [time, setTime] = useState(true), [found, setFound] = useState<{ item: Entity<'item'>; qty: number }[] | null>(null), [total, setTotal] = useState(0);
  const who = t.heroes.find((h) => h.id === hero), grows = t.things.filter((e) => (e.data.growth as Growth | undefined)?.terrain.includes(terrain));
  const go = () => { const x = who ? deriveCharacter(who, t.items as any).skills : undefined, b = Math.max(x?.naturkunde?.value ?? 0, x?.ueberleben?.value ?? 0), r = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: 'Material sammeln', by: who?.name, characterId: who?.id }); setTotal(r.total); setFound(gather(r.total, terrain, t.things, rnd)); };
  return <Panel title="Material sammeln" icon={Basket} className={`hd-sammeln ${terrain}`}><div className="stapel"><div className="reihe"><span><Select label="Gelände" value={terrain} onChange={(x) => { setTerrain(x); setFound(null); }} options={[...TERRAINS]} /></span><span><Select label="Wer sucht" value={hero} empty="Irgendwer" onChange={setHero} options={t.heroes.map((h) => ({ value: h.id, label: h.name }))} /></span><Button variant="haupt" icon={Dice} onClick={go}>Suchen</Button><Toggle checked={time} onChange={setTime}>Kostet 4 Stunden</Toggle></div>
    {found ? found.length ? <div className="hd-fund"><p>Wurf {total}: {found.map((f, i) => <span key={f.item.id}>{i > 0 && ' und '}<b>{f.qty} × {f.item.name}</b></span>)}</p><Button variant="haupt" onClick={() => { void stow(t.campaign!.id, found, time ? 4 : 0); setFound(null); }}>Einpacken</Button></div> : <p>Wurf {total}: Nichts gefunden, nur nasse Füße.</p>
      : <div className="reihe">{grows.map((e) => <Chip key={e.id} title={e.body}>{e.name}, SG {(e.data.growth as Growth).dc}</Chip>)}{!grows.length && <EmptyState title="Hier wächst nichts" />}</div>}</div></Panel>;
}
