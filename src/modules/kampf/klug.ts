import { average, isDice } from '@/core/dice';
import type { Action, Combatant, CombatState, MonsterData, StatBlock } from '@/core/types';
import { grundMoral, lebt, moral, unfaehig, verfeindet } from './logik';

/** Numbers of attacks per action name out of „führt drei Angriffe aus: einen Biss- und zwei Klauenangriffe“. */
const ZAHL: Record<string, number> = { ein: 1, eine: 1, einen: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7 };
const zahl = (w: string) => ZAHL[w.toLowerCase()] ?? (/^\d+$/.test(w) ? Number(w) : 0);
export function mehrfach(d: Partial<StatBlock>): { action: Action; count: number }[] {
  const all = d.actions ?? [], m = all.find((a) => /mehrfachangriff|multiattack/i.test(a.name));
  const waffen = all.filter((a) => a.attack && a.damage?.length);
  if (!m || !waffen.length) return waffen.length ? [{ action: beste(waffen), count: 1 }] : [];
  const out: { action: Action; count: number }[] = [];
  for (const a of waffen) {
    const stamm = a.name.toLowerCase().replace(/\(.*\)/, '').trim().slice(0, Math.max(4, a.name.length - 2));
    const hit = new RegExp(`(?<!\\p{L})(${Object.keys(ZAHL).join('|')}|\\d+)\\s+(?:[\\p{L}-]+\\s+)?${stamm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu').exec(m.text);
    const n = hit ? zahl(hit[1]) : 0;
    if (n) out.push({ action: a, count: n });
  }
  if (out.length) return out;
  const total = [...m.text.matchAll(/(\p{L}+|\d+)\s+\p{L}*angriff/giu)].map((x) => zahl(x[1])).find((n) => n > 1) ?? 2;
  return [{ action: beste(waffen), count: total }];
}
export const mittel = (a: Action) => (a.damage ?? []).reduce((n, x) => n + (isDice(x.dice) ? average(x.dice) : 0), 0);
const beste = (list: Action[]) => [...list].sort((a, b) => mittel(b) - mittel(a))[0];
/** Average damage of a full turn, for the difficulty check and the trial run. */
export const zugSchaden = (d: Partial<StatBlock>) => mehrfach(d).reduce((n, x) => n + mittel(x.action) * x.count, 0);

export interface Rat { text: string; grund: string; zielId?: string; aktion?: string }
/** One line „what does this foe do?“. Only a hint, nothing happens by itself. */
export function rat(s: CombatState, c: Combatant, d?: Partial<MonsterData>): Rat | null {
  if (!lebt(c)) return null;
  if (unfaehig(c)) return { text: 'Kann gerade nicht handeln.', grund: 'Der Zustand lässt keine Aktion zu.' };
  const feinde = s.combatants.filter((x) => lebt(x) && !x.hidden && verfeindet(c, x) && x.hp > 0), freunde = s.combatants.filter((x) => lebt(x) && x.side === c.side && x.id !== c.id);
  if (!feinde.length) return null;
  const v = c.behaviour ?? d?.behaviour ?? 'aggressiv';
  const wund = c.hp <= c.maxHp / 2, schwer = c.hp <= c.maxHp / 4;
  const waffen = (d?.actions ?? []).filter((a) => a.attack), nah = waffen.filter((a) => a.attack!.kind !== 'fern'), fern = waffen.filter((a) => a.attack!.kind === 'fern' || a.attack!.range);
  const flaeche = (d?.actions ?? []).find((a) => a.area && a.damage?.length);
  const m = moral(s, c);
  const klein = [...feinde].sort((a, b) => a.hp - b.hp)[0], weich = [...feinde].sort((a, b) => a.ac - b.ac || a.hp - b.hp)[0], zauber = feinde.find((x) => x.concentration), stark = [...feinde].sort((a, b) => b.maxHp - a.maxHp)[0];
  const mit = (a?: Action) => (a ? ` mit ${a.name}` : '');
  const angriff = (z: Combatant, a: Action | undefined, grund: string): Rat => ({ text: `Greift ${z.name}${mit(a)} an.`, grund, zielId: z.id, aktion: a?.name });
  const letzter = s.combatants.find((x) => x.lastFoe === c.id && lebt(x) && verfeindet(c, x));

  if (v === 'aengstlich' && (wund || !freunde.length)) return { text: wund ? 'Sucht einen Fluchtweg und ergibt sich, wenn keiner da ist.' : 'Weicht zurück und ruft um Hilfe.', grund: wund ? 'Ängstlich und verletzt.' : 'Ängstlich und allein.' };
  if (schwer && m.wert < 50 && grundMoral(c) < 100) return { text: 'Versucht, aus dem Kampf zu kommen.', grund: `Moral ${m.wert} von 100: ${m.gruende.join(', ') || 'schwer verletzt'}.` };
  if (flaeche && feinde.length >= 3 && v !== 'aengstlich') return { text: `Setzt ${flaeche.name} gegen möglichst viele ein.`, grund: `${feinde.length} Ziele stehen noch.`, aktion: flaeche.name };
  switch (v) {
    case 'aggressiv': return letzter ? angriff(letzter, beste(nah) ?? waffen[0], 'Aggressiv: schlägt zurück, wo es zuletzt weh tat.') : angriff(stark, beste(nah) ?? waffen[0], 'Aggressiv: stürzt sich auf die größte Bedrohung.');
    case 'defensiv': return wund ? { text: 'Geht in Deckung und nimmt die Ausweichen-Aktion.', grund: 'Defensiv und unter der Hälfte der Trefferpunkte.' } : angriff(letzter ?? weich, fern[0] ?? beste(nah), fern[0] ? 'Defensiv: bleibt auf Abstand.' : 'Defensiv: hält die Stellung und greift nur an, wer nahe kommt.');
    case 'taktisch': return zauber ? angriff(zauber, fern[0] ?? beste(waffen), `Taktisch: will die Konzentration auf ${zauber.concentration} brechen.`) : klein.hp <= mittel(beste(waffen) ?? { name: '', text: '' }) * 1.3 ? angriff(klein, beste(waffen), `Taktisch: ${klein.name} hat nur noch ${klein.hp} TP.`) : angriff(weich, beste(waffen), `Taktisch: ${weich.name} hat die niedrigste Rüstungsklasse (${weich.ac}).`);
    case 'beschuetzend': { const schutz = freunde.find((x) => x.boss) ?? [...freunde].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; const gegner = schutz ? s.combatants.find((x) => x.id === schutz.lastFoe && lebt(x)) : undefined; return schutz ? { ...angriff(gegner ?? feinde[0], beste(nah) ?? waffen[0], `Beschützend: stellt sich vor ${schutz.name}.`), text: `Stellt sich vor ${schutz.name} und greift ${(gegner ?? feinde[0]).name} an.` } : angriff(feinde[0], beste(nah) ?? waffen[0], 'Beschützend, aber niemand ist mehr zu schützen.'); }
    case 'hinterhaeltig': return { ...angriff(klein, fern[0] ?? beste(nah), `Hinterhältig: sucht das schwächste Ziel (${klein.hp} TP) und verschwindet wieder.`), text: `Greift ${klein.name}${mit(fern[0] ?? beste(nah))} aus der Deckung an und versteckt sich.` };
    default: return angriff(klein, waffen[0], 'Sucht das schwächste Ziel.');
  }
}

/** Advantage or disadvantage from conditions, with the reason. */
export function vorteil(a: Combatant, z: Combatant, fern = false): { mode: 'normal' | 'vorteil' | 'nachteil'; gruende: string[] } {
  const hat = (c: Combatant, ...ids: string[]) => c.conditions.some((x) => ids.includes(x.id));
  const plus: string[] = [], minus: string[] = [];
  if (hat(z, 'betaeubt', 'bewusstlos', 'blind', 'festgesetzt', 'gelaehmt', 'versteinert')) plus.push(`${z.name} ist wehrlos oder eingeschränkt`);
  if (hat(z, 'liegend')) (fern ? minus : plus).push(`${z.name} liegt am Boden`);
  if (hat(z, 'unsichtbar')) minus.push(`${z.name} ist unsichtbar`);
  if (hat(a, 'unsichtbar')) plus.push(`${a.name} ist unsichtbar`);
  if (hat(a, 'blind', 'liegend', 'festgesetzt', 'vergiftet', 'veraengstigt')) minus.push(`${a.name} ist eingeschränkt`);
  return { mode: plus.length && minus.length ? 'normal' : plus.length ? 'vorteil' : minus.length ? 'nachteil' : 'normal', gruende: [...plus, ...minus] };
}
/** 2d6+3 becomes 4d6+3. */
export const kritisch = (dice: string) => dice.replace(/(\d*)([dw])(\d+)/gi, (_, n, w, s) => `${(n ? Number(n) : 1) * 2}${w}${s}`);
