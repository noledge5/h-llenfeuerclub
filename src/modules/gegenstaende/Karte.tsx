import type { CSSProperties, ReactNode } from 'react';
import Bond from '~icons/lucide/link';
import Curse from '~icons/game-icons/cursed-star';
import Veil from '~icons/lucide/eye-off';
import { ABILITIES, DAMAGE_TYPES } from '@/core/rules';
import { moduleHref } from '@/core/router';
import type { Entity, ItemData } from '@/core/types';
import { EntityImage, Markdown } from '@/ui';
import { iconOf } from './icons';
import { bonusText, categoryName, glowOf, kgText, priceText, PROPERTIES, rarityOf, SLOTS } from './logic';

const de = (s: string) => s.replace(/d(?=\d)/g, 'W').replace(/(\d)([+-])(\d)/g, (_, a, b, c) => `${a} ${b === '-' ? '−' : '+'} ${c}`);
const type = (t: string) => DAMAGE_TYPES.find((x) => x.id === t)?.name ?? t;
const ARMOR = { leicht: 'Leichte Rüstung', mittel: 'Mittelschwere Rüstung', schwer: 'Schwere Rüstung', schild: 'Schild' };
const CLASS: Record<string, string> = { kleriker: 'Kleriker', druide: 'Druide', paladin: 'Paladin', magier: 'Magier', zauberer: 'Zauberer', hexenmeister: 'Hexenmeister', barde: 'Barde', waldlaeufer: 'Waldläufer' };

/** Everything worth knowing at the table, as pairs. */
export function facts(d: ItemData): [string, ReactNode][] {
  const w = d.weapon, a = d.armor, out: [string, ReactNode][] = [];
  if (w) { out.push(['Schaden', `${de(w.damage)} ${type(w.type)}`]); if (w.versatile) out.push(['Zweihändig geführt', de(w.versatile)]); if (w.range) out.push(['Reichweite', `${String(w.range[0]).replace('.', ',')} / ${String(w.range[1]).replace('.', ',')} m`]); out.push(['Waffenart', w.group === 'krieg' ? 'Kriegswaffe' : 'Einfache Waffe']); if (w.mastery) out.push(['Meisterschaft', w.mastery]); }
  if (a) { out.push(['Rüstungsklasse', a.kind === 'schild' ? `+${a.base}` : `${a.base}${a.maxDex === 0 || a.kind === 'schwer' ? '' : ` + GES${a.maxDex ? ` (höchstens ${a.maxDex})` : ''}`}`], ['Art', ARMOR[a.kind]]); if (a.strength) out.push(['Stärke nötig', a.strength]); if (a.stealthDisadvantage) out.push(['Heimlichkeit', 'Nachteil']); }
  if (d.heal) out.push(['Heilung', de(d.heal)]);
  for (const x of (d.damage ?? []) as { dice: string; type: string }[]) out.push(['Schaden', `${de(x.dice)} ${type(x.type)}`]);
  if (d.charges) out.push(['Ladungen', <>{d.charges.max}{d.charges.recharge && <small>{d.charges.recharge}</small>}</>]);
  if (d.saveDc) out.push(['Rettungswurf-SG', d.saveDc]);
  if (d.capacity) out.push(['Fasst', kgText(d.capacity)]);
  if (d.bundle) out.push(['Menge', `${d.bundle} Stück`]);
  if (d.ability) out.push(['Attribut', ABILITIES.find((x) => x.id === d.ability)?.name ?? '']);
  if (d.ac) out.push(['Rüstungsklasse', d.ac]); if (d.hp) out.push(['Trefferpunkte', d.hp]); if (d.crew) out.push(['Besatzung', d.crew]); if (d.passengers) out.push(['Passagiere', d.passengers]);
  const slot = SLOTS.find((s) => s[0] === d.slot)?.[1]; if (slot) out.push(['Getragen', slot]);
  if (d.weight != null) out.push(['Gewicht', kgText(d.weight)]);
  if (d.price != null) out.push(['Preis', priceText(d.price)]);
  return out;
}

/** The thing on its pedestal, light in the colour of its rarity, below it the facts. */
export default function Karte({ item }: { item: Entity<'item'> }) {
  const d = item.data, I = iconOf(item.name, d), r = d.magic === false ? undefined : rarityOf(d.rarity), props = (d.weapon?.properties ?? []).map((p) => PROPERTIES.find((x) => x[0] === p)?.[1] ?? p), bonus = Object.entries(d.bonus ?? {}).filter(([, v]) => v);
  return <article className="gg-karte" style={{ '--schein': glowOf(d) } as CSSProperties}>
    <div className="gg-buehne"><div className="gg-strahlen" aria-hidden />{item.image ? <EntityImage entity={item} size={250} /> : <I className="gg-ding" aria-hidden />}<div className="gg-sockel" aria-hidden /></div>
    <header><p className="gg-art">{r ? <b>{r.name}</b> : d.rarity || d.magic ? null : <b>Alltäglich</b>}{categoryName(d.category)}</p><h1>{item.name}</h1>
      <div className="gg-marken">{d.attunement && <span><Bond aria-hidden />Einstimmung{d.attunementClasses?.length ? `: ${d.attunementClasses.map((c: string) => CLASS[c] ?? c).join(', ')}` : ''}</span>}{d.cursed && <span className="fluch"><Curse aria-hidden />Verflucht</span>}{d.unidentified && <span><Veil aria-hidden />Kann unerkannt sein</span>}{props.map((p) => <span key={p}>{p}</span>)}{bonus.map(([k, v]) => <span key={k} className="bonus">{bonusText(k, v)}</span>)}</div></header>
    <dl>{facts(d).map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {item.body && <Markdown text={item.body} className="gg-text" />}
    {!!d.contents?.length && <section><h2>Inhalt</h2><ul className="gg-inhalt">{(d.contents as { itemId?: string; name: string; qty: number }[]).map((c, i) => { const J = iconOf(c.name); return <li key={i}><J aria-hidden />{c.itemId ? <a href={moduleHref('gegenstaende', c.itemId)}>{c.name}</a> : c.name}{c.qty > 1 && <b>× {c.qty}</b>}</li>; })}</ul></section>}
    {d.unidentified && <section className="gg-schleier"><h2><Veil aria-hidden />Was die Runde sieht, solange es unerkannt ist</h2><b>{d.unidentified.name || 'Unbekannter Gegenstand'}</b>{d.unidentified.text && <p>{d.unidentified.text}</p>}</section>}
    {item.source?.startsWith('srd') && <footer>SRD{d.en ? `, englisch: ${d.en}` : ''}</footer>}
  </article>;
}
