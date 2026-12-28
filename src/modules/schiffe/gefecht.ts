import type { Id } from '@/core/types';
import { craft, gun, type Realm, type ShipData, valuesOf } from './schiff';

/** A duel of two craft in rounds of a few minutes. House rule built on hull, armour class and damage threshold. Pure: dice come from outside. */
export type Order = 'naehern' | 'abstand' | 'breitseite' | 'takelage' | 'rammen' | 'entern' | 'flicken' | 'fliehen';
export const ORDERS: { value: Order; label: string; text: string }[] = [
  { value: 'naehern', label: 'Näher heran', text: 'Einen Schritt näher, ein Drittel der Geschütze feuert' }, { value: 'abstand', label: 'Abstand halten', text: 'Einen Schritt weiter weg, ein Drittel der Geschütze feuert' },
  { value: 'breitseite', label: 'Breitseite', text: 'Alles, was Lärm macht, auf den Rumpf' }, { value: 'takelage', label: 'Auf den Antrieb zielen', text: 'Weniger Schaden am Rumpf, dafür werden sie langsam' },
  { value: 'rammen', label: 'Rammen', text: 'Nur aus der Nähe. Tut beiden weh' }, { value: 'entern', label: 'Entern', text: 'Seite an Seite: Mannschaft gegen Mannschaft' },
  { value: 'flicken', label: 'Löschen und flicken', text: 'Feuer aus, Löcher zu, Segel hoch' }, { value: 'fliehen', label: 'Davonfahren', text: 'Weg hier. Gelingt den Schnelleren' },
];
export const order = (o: Order) => ORDERS.find((x) => x.value === o)!;
export const RANGE = ['Seite an Seite', 'Ganz nah', 'In Rufweite', 'In Schussweite', 'Am Horizont', 'Entkommen'];
export const ESCAPED = 5;
export interface Party { name: string; type: string; color: string; hull: number; maxHull: number; ac: number; threshold: number; kmh: number; sail: number; crew: number; crewStart: number; skill: number; morale: number; guns: { id: string; count: number }[]; ram: number; board: number; helm: number; fire: number; order: Order; bonus: number; roll?: number; dealt?: number }
export type Outcome = 'sieg' | 'niederlage' | 'gekapert' | 'geentert' | 'entkommen' | 'verloren';
export interface Duel { round: number; range: number; ours: Party; theirs: Party; log: string[]; deeds: Id[]; over?: Outcome | null; auto?: boolean; /** both craft side by side on the table */ mapId?: Id | null; /** what the picture shows for the last round */ flash?: { ours?: boolean; theirs?: boolean; crash?: boolean } }
export interface Dice { ours: number; theirs: number; /** 1 … n */ die: (sides: number) => number }

export function partyOf(name: string, d: ShipData): Party {
  const v = valuesOf(d);
  return { name, type: d.type, color: d.color, hull: d.hull, maxHull: v.maxHull, ac: v.ac, threshold: v.threshold, kmh: v.kmh, sail: d.sail, crew: d.crew, crewStart: Math.max(1, d.crew), skill: d.skill, morale: Math.round(40 + d.mood * 0.5), guns: d.guns.filter((g) => g.count > 0), ram: v.ram, board: v.board, helm: v.helm, fire: 0, order: 'naehern', bonus: 0 };
}
const pace = (p: Party) => p.kmh * (0.25 + 0.75 * (p.sail / 100));
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const WORD: Record<Realm, { down: string; drive: string }> = { see: { down: 'sinkt', drive: 'Segel' }, luft: { down: 'stürzt ab', drive: 'Hülle' }, land: { down: 'bricht auseinander', drive: 'Geschirr' } };

interface Volley { hull: number; sail: number; crew: number; fire: number; hits: number; shots: number }
/** Every manned gun rolls to hit. A shot that stays below the threshold only makes noise. */
export function volley(a: Party, b: Party, helm: number, range: number, share: number, rig: boolean, die: Dice['die']): Volley {
  const out: Volley = { hull: 0, sail: 0, crew: 0, fire: 0, hits: 0, shots: 0 }; let hands = a.crew;
  for (const g of a.guns) {
    const t = gun(g.id); if (t.reach < range) continue;
    for (let i = 0; i < Math.ceil(g.count * share) && hands >= t.hands; i++) {
      hands -= t.hands; out.shots++;
      if (die(20) + a.skill * 2 + Math.floor((helm - 10) / 4) - range < b.ac - 3) continue;
      let n = 0; for (let k = 0; k < t.dice[0]; k++) n += die(t.dice[1]);
      if (t.crew) { out.crew += Math.ceil((n / 4) * t.crew); out.hits++; continue; }
      if (n < b.threshold) continue;
      out.hits++;
      if (rig) { out.sail += (n / b.maxHull) * 100 * (1 + (t.sail ?? 0)); out.hull += n * 0.25; } else { out.hull += n; out.sail += (n / b.maxHull) * 100 * (t.sail ?? 0.12); }
      out.crew += n / 28; if (t.fire && die(100) <= t.fire * 100) out.fire++;
    }
  }
  return { ...out, hull: Math.round(out.hull), sail: Math.round(out.sail), crew: Math.floor(out.crew) };
}
const strength = (p: Party) => p.crew * (1 + p.skill * 0.35) * (0.6 + p.morale / 250);

export function duel(b: Duel, dice: Dice): Duel {
  if (b.over) return b;
  const realm = craft(b.ours.type).realm, w = WORD[realm], say: string[] = [], a: Party = { ...b.ours }, e: Party = { ...b.theirs }, ha = dice.ours + a.skill * 2 + a.helm + a.bonus, he = dice.theirs + e.skill * 2 + e.helm + e.bonus;
  // 1. manoeuvres: whoever wants to change the distance needs the better helm or the faster craft
  const want = (p: Party) => (p.order === 'naehern' || p.order === 'rammen' || p.order === 'entern' ? -1 : p.order === 'abstand' ? 1 : p.order === 'fliehen' ? 1.5 : 0), wa = want(a), we = want(e), va = ha + (pace(a) - pace(e)) * 1.6, ve = he + (pace(e) - pace(a)) * 1.6;
  let range = b.range;
  if (wa && we && Math.sign(wa) !== Math.sign(we)) { const win = va >= ve ? wa : we; range += Math.sign(win); say.push(Math.sign(win) < 0 ? 'Der Abstand schrumpft.' : 'Der Abstand wächst.'); }
  else if (wa || we) { const s = Math.sign(wa || we), both = wa && we, far = s > 0 && Math.max(wa, we) > 1 && Math.abs(va - ve) > 6; range += s * (both || far || (s < 0 && b.range > 2 && Math.max(wa ? va : 0, we ? ve : 0) > 22) ? 2 : 1); }
  range = clamp(range, 0, ESCAPED);
  // 2. guns
  const share = (p: Party) => (p.order === 'breitseite' || p.order === 'takelage' ? 1 : p.order === 'naehern' || p.order === 'abstand' ? 1 / 3 : 0), va2 = share(a) && range < 4 ? volley(a, e, ha, range, share(a), a.order === 'takelage', dice.die) : null, ve2 = share(e) && range < 4 ? volley(e, a, he, range, share(e), e.order === 'takelage', dice.die) : null;
  const hurt = (p: Party, v: Volley | null, by: Party) => { by.dealt = v?.hull ?? 0; if (!v || !v.shots) return; p.hull -= v.hull; p.sail = clamp(p.sail - v.sail, 0, 100); p.crew = Math.max(0, p.crew - v.crew); p.fire = Math.min(3, p.fire + v.fire); p.morale -= Math.round((v.hull / p.maxHull) * 70 + (v.crew / p.crewStart) * 50); say.push(v.hits ? `${by.name}: ${v.hits} von ${v.shots} ${v.shots === 1 ? 'Schuss trifft' : 'Schüssen treffen'}${v.hull ? `, ${v.hull} Schaden` : ''}${v.fire ? '. Es brennt!' : '.'}` : `${by.name} feuert ins Leere.`); };
  hurt(e, va2, a); hurt(a, ve2, e);
  // 3. ramming
  let crash = false; const ram = (p: Party, q: Party, h: number, hq: number) => { if (p.order !== 'rammen') return; if (range > 1 || h + 3 < hq) { say.push(`${p.name} verfehlt den Stoß.`); return; } crash = true; range = 0; const n = Math.round(Math.min(p.maxHull, q.maxHull * 1.6) * (0.1 + dice.die(10) / 100) * (1 + p.ram * 0.6)); q.hull -= n; p.hull -= Math.round(n * (0.55 - p.ram * 0.6)); q.morale -= 14; say.push(`${p.name} rammt! ${n} Schaden.`); };
  ram(a, e, ha, he); ram(e, a, he, ha);
  // 4. boarding
  const board = (p: Party, q: Party, h: number, hq: number) => { if (p.order !== 'entern') return; if (range > 0) { say.push(`${p.name} wirft die Haken, sie fallen zu kurz.`); return; } const sp = strength(p) * (1 + p.board + h / 40), sq = strength(q) * (1.1 + hq / 40), all = sp + sq || 1, lq = Math.ceil(q.crew * 0.34 * (sp / all) * 1.5), lp = Math.ceil(p.crew * 0.34 * (sq / all) * 1.5); q.crew = Math.max(0, q.crew - lq); p.crew = Math.max(0, p.crew - lp); q.morale -= Math.round(34 * (sp / all) * 1.3); p.morale -= Math.round(20 * (sq / all)); say.push(`${p.name} entert: ${lq} drüben, ${lp} hier gefallen oder über Bord.`); };
  board(a, e, ha, he); board(e, a, he, ha);
  // 5. fire and carpenters
  for (const [p, h] of [[a, ha], [e, he]] as const) { if (p.order === 'flicken') { p.fire = Math.max(0, p.fire - (h >= 14 ? 2 : 1)); p.hull = Math.min(p.maxHull, p.hull + Math.round(p.maxHull * (h >= 14 ? 0.05 : 0.03))); p.sail = clamp(p.sail + 12, 0, 100); say.push(`${p.name} flickt, was noch da ist.`); } if (p.fire) { p.hull -= Math.round(p.maxHull * 0.025 * p.fire); p.morale -= p.fire * 2; } p.hull = Math.max(0, Math.round(p.hull)); p.morale = clamp(Math.round(p.morale), 0, 100); p.bonus = 0; }
  a.roll = dice.ours; e.roll = dice.theirs;
  const beaten = (p: Party) => p.crew <= 0 || p.morale < 12, over: Outcome | null = a.hull <= 0 ? 'niederlage' : e.hull <= 0 ? 'sieg' : beaten(a) ? 'geentert' : beaten(e) ? 'gekapert' : range >= ESCAPED ? (wa > 0 ? 'entkommen' : 'verloren') : null;
  if (over) say.push({ sieg: `${e.name} ${w.down}.`, niederlage: `${a.name} ${w.down}!`, gekapert: `${e.name} streicht die Flagge.`, geentert: `${a.name} muss sich ergeben.`, entkommen: 'Ihr seid entkommen.', verloren: `${e.name} verschwindet am Horizont.` }[over]);
  if (a.sail <= 15 && b.ours.sail > 15) say.push(`${a.name}: Nur noch Fetzen. ${w.drive} hin.`);
  return { ...b, round: b.round + 1, range, ours: a, theirs: e, over, deeds: [], log: [`Runde ${b.round + 1}, ${RANGE[range].toLowerCase()}: ${say.join(' ')}`, ...b.log].slice(0, 60), flash: { ours: !!va2?.shots, theirs: !!ve2?.shots, crash } };
}

/** The other captain. Flees when beaten, boards when stronger, shoots otherwise. */
export function foeOrder(b: Duel): Order {
  const { theirs: e, ours: a } = b, armed = e.guns.some((g) => gun(g.id).reach >= b.range && g.count), stronger = strength(e) > strength(a) * 1.15;
  if (e.fire >= 2) return 'flicken';
  if (e.hull / e.maxHull < 0.3 && a.hull / a.maxHull > 0.35) return pace(e) >= pace(a) * 0.8 ? 'fliehen' : armed ? 'breitseite' : 'flicken';
  if (b.range === 0) return stronger ? 'entern' : armed ? 'breitseite' : 'abstand';
  if (stronger && b.range <= 1) return b.range === 1 && e.ram ? 'rammen' : 'naehern';
  if (armed && b.range <= 3) return a.sail > 55 && pace(a) > pace(e) && b.round % 2 === 0 ? 'takelage' : 'breitseite';
  return 'naehern';
}

export interface Foe { name: string; type: string; realm: Realm; crew: number; skill: number; guns: { id: string; count: number }[]; refits?: string[]; color: string; text: string }
export const FOES: Foe[] = [
  { name: 'Schmuggler', type: 'kielboot', realm: 'see', crew: 8, skill: 2, guns: [{ id: 'drehbasse', count: 1 }], color: '#3a3a4a', text: 'Wollen nur weg' },
  { name: 'Piraten', type: 'segler', realm: 'see', crew: 45, skill: 2, guns: [{ id: 'balliste', count: 3 }, { id: 'drehbasse', count: 1 }], refits: ['enterhaken'], color: '#1e1b24', text: 'Wollen eure Fracht und eure Stiefel' },
  { name: 'Nordlandfahrer', type: 'langschiff', realm: 'see', crew: 70, skill: 3, guns: [{ id: 'balliste', count: 1 }], refits: ['enterhaken'], color: '#8a2f2f', text: 'Entern gern, reden selten' },
  { name: 'Königliche Patrouille', type: 'kriegsschiff', realm: 'see', crew: 90, skill: 2, guns: [{ id: 'balliste', count: 5 }, { id: 'schleuder', count: 2 }], color: '#2f4f9e', text: 'Haben Fragen und Geschütze' },
  { name: 'Geisterschiff', type: 'segler', realm: 'see', crew: 35, skill: 3, guns: [{ id: 'balliste', count: 2 }, { id: 'feuerrohr', count: 1 }], color: '#5f8f8a', text: 'Hat seit hundert Jahren keinen Hafen gesehen' },
  { name: 'Himmelsräuber', type: 'luftschiff', realm: 'luft', crew: 22, skill: 2, guns: [{ id: 'balliste', count: 2 }, { id: 'drehbasse', count: 2 }], refits: ['enterhaken'], color: '#7a1f2a', text: 'Kommen gern von oben' },
  { name: 'Sturmflotte', type: 'himmelsgaleone', realm: 'luft', crew: 50, skill: 3, guns: [{ id: 'balliste', count: 4 }, { id: 'kanone', count: 1 }], color: '#3a4a7a', text: 'Bringen ihr eigenes Gewitter mit' },
  { name: 'Wegelagerer', type: 'planwagen', realm: 'land', crew: 8, skill: 1, guns: [], color: '#6a5a3a', text: 'Der Wagen ist auch gestohlen' },
  { name: 'Verfolger zu Wagen', type: 'kutsche', realm: 'land', crew: 7, skill: 2, guns: [{ id: 'drehbasse', count: 1 }], color: '#2a2a34', text: 'Schwarze Kutsche, schwarze Handschuhe' },
  { name: 'Orkischer Streitwagen', type: 'kriegswagen', realm: 'land', crew: 12, skill: 2, guns: [{ id: 'balliste', count: 1 }, { id: 'feuerrohr', count: 1 }], refits: ['sporn'], color: '#5a6a2a', text: 'Bremsen wurden abgeschafft' },
];
export const DEEDS: { value: string; label: string }[] = [
  { value: 'wahrnehmung', label: 'Geschütze richten (Wahrnehmung)' }, { value: 'athletik', label: 'Ruder herumreißen (Athletik)' }, { value: 'akrobatik', label: 'In den Seilen kämpfen (Akrobatik)' }, { value: 'ueberleben', label: 'Wind und Weg lesen (Überleben)' },
  { value: 'ueberzeugen', label: 'Mut machen (Überzeugen)' }, { value: 'einschuechtern', label: 'Hinüberbrüllen (Einschüchtern)' }, { value: 'arkane-kunde', label: 'Magie lenken (Arkane Kunde)' }, { value: 'heilkunde', label: 'Verwundete versorgen (Heilkunde)' },
];
export const WON: Outcome[] = ['sieg', 'gekapert'];
/** What the duel leaves on our own craft. With a sick bay more of the lost come back. */
export function afterDuel(d: ShipData, b: Duel): ShipData {
  const v = valuesOf(d), lost = Math.max(0, d.crew - b.ours.crew), back = Math.round(lost * (0.3 + v.save)), won = !!b.over && WON.includes(b.over);
  return { ...d, battle: null, hull: b.ours.hull, sail: Math.round(b.ours.sail), crew: b.ours.crew + back, mood: clamp(d.mood + (won ? 12 : b.over === 'entkommen' ? 3 : b.over ? -10 : 0), 0, 100), skill: won && b.round >= 3 ? Math.min(4, d.skill + (d.skill < 3 ? 1 : 0)) : d.skill };
}
/** A tenth of what the prize was worth, if it still swims half of that more. */
export const lootOf = (b: Duel) => Math.round((craft(b.theirs.type).price * (b.over === 'gekapert' ? 0.03 : 0.012) * (0.6 + b.theirs.hull / b.theirs.maxHull / 2)) / 5) * 5;
