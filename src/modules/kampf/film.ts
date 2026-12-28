import type { BusEvents } from '@/core/bus';
import type { Combatant, CombatState, Id, MapData, Token } from '@/core/types';

/**
 * The recording of a fight. Pure. A film is a first picture plus steps; every step holds only what changed.
 * Playing it back never touches the campaign: hit points, statistics and automations do not notice.
 */
type Row = { id: Id } & Record<string, any>;
/** changes of a list of rows; a field set to null is gone */
export interface Zeilen { neu?: Record<Id, Record<string, any>>; weg?: Id[]; /** new order, only when it changed */ folge?: Id[] }
export interface Bild { runde: number; dran: Id | null; fertig?: boolean; sieg?: boolean; wer: Row[]; figuren: Row[]; tueren: Record<Id, boolean>; flaechen: Row[]; mapId: Id | null }
export interface Aenderung { runde?: number; dran?: Id | null; fertig?: boolean; sieg?: boolean; wer?: Zeilen; figuren?: Zeilen; tueren?: Record<Id, boolean>; flaechen?: Zeilen; mapId?: Id | null }
export interface Treffer { art: 'schaden' | 'heilung' | 'tod'; id?: Id; tokenId?: Id | null; name: string; n?: number; typ?: string; krit?: boolean; von?: string; seite?: string; boss?: boolean }
export interface FilmWurf { total: number; label?: string; von?: string; krit?: 'treffer' | 'patzer'; geheim?: boolean; expr?: string }
export interface FilmEffekt { effect: string; from?: [number, number]; to?: [number, number]; size?: number }
export interface FilmSchritt { at: number; d?: Aenderung; t?: Treffer[]; /** `t` was read from the numbers alone */ roh?: boolean; w?: FilmWurf; fx?: FilmEffekt; s?: { text: string; type?: string }[]; /** the way a figure went, when it moved several times in a row */ weg?: Record<Id, [number, number][]> }
export interface Film { v: 1; combatId: Id; name: string; start: Bild; schritte: FilmSchritt[]; jetzt: Bild; /** last line of the fight's log that is in the film */ log?: Id | null; voll?: boolean }
/** Nobody watches more than this, and it keeps the file small. */
export const MAX_SCHRITTE = 2500;

// ------------------------------------------------------------------ pictures
const WER = ['name', 'side', 'kind', 'entityId', 'tokenId', 'initiative', 'hp', 'maxHp', 'tempHp', 'dead', 'fled', 'hidden', 'boss', 'concentration', 'begleiterVon'] as const;
const sauber = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false));
const kaempfer = (c: Combatant): Row => ({ ...sauber(Object.fromEntries(WER.map((k) => [k, (c as any)[k]]))), hp: c.hp, maxHp: c.maxHp, id: c.id, ...(c.conditions.length ? { conditions: c.conditions.map((z) => z.id) } : {}), ...(c.gestalt ? { gestalt: { id: c.gestalt.id, name: c.gestalt.name, image: c.gestalt.image ?? null } } : {}) }) as Row;
const figur = (t: Token): Row => { const { gestalt, ...r } = t; return { ...sauber(r), id: t.id, x: t.x, y: t.y, ...(gestalt ? { gestalt: { id: gestalt.id, name: gestalt.name, monsterId: gestalt.monsterId ?? null } } : {}) } as Row; };
export function bildVon(s: CombatState, map?: Pick<MapData, 'tokens' | 'walls' | 'templates'> | null): Bild {
  return {
    runde: s.round, dran: s.combatants[s.turn]?.id ?? null, ...(s.status === 'fertig' ? { fertig: true, sieg: !!s.victory } : {}), wer: s.combatants.map(kaempfer), figuren: (map?.tokens ?? []).map(figur),
    tueren: Object.fromEntries((map?.walls ?? []).filter((w: any) => w.kind !== 'wand').map((w: any) => [w.id, !!w.open])), flaechen: (map?.templates ?? []).map((t: any) => structuredClone(t)), mapId: map ? s.mapId ?? null : null,
  };
}
/** The part of the map that stays the same during the fight. */
export function kulisse(m: MapData, scenery?: MapData['scenery']): MapData { const { editor: _, tokens: _t, templates: _p, ...r } = m; return structuredClone({ ...r, tokens: [], templates: [], ...(scenery ? { scenery } : {}) }) as MapData; }
export const karteZu = (k: MapData, b: Bild): MapData => ({ ...k, tokens: b.figuren as unknown as Token[], templates: b.flaechen as any, walls: (k.walls ?? []).map((w: any) => (w.id in b.tueren && !!w.open !== b.tueren[w.id] ? { ...w, open: b.tueren[w.id] } : w)) });
/** A picture in the shape every other part of the app knows, so that the same filter for players applies. */
export const standZu = (b: Bild): CombatState => ({ status: 'laeuft', round: b.runde, turn: Math.max(0, b.wer.findIndex((c) => c.id === b.dran)), log: [], mapId: b.mapId, combatants: b.wer.map((c) => ({ tempHp: 0, ac: 10, initiative: null, ...c, conditions: (c.conditions ?? []).map((id: any) => ({ id })) })) as unknown as Combatant[] });

// ------------------------------------------------------------------ differences
const gleich = (a: unknown, b: unknown) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export function vergleiche(alt: Row[], neu: Row[]): Zeilen | undefined {
  const vor = new Map(alt.map((r) => [r.id, r])), out: Zeilen = {}, da = new Set(neu.map((r) => r.id)), weg = alt.filter((r) => !da.has(r.id)).map((r) => r.id);
  for (const r of neu) {
    const v = vor.get(r.id), d: Record<string, any> = {};
    for (const k of new Set([...Object.keys(v ?? {}), ...Object.keys(r)])) if (k !== 'id' && !gleich(v?.[k], r[k])) d[k] = r[k] ?? null;
    if (!v || Object.keys(d).length) (out.neu ??= {})[r.id] = d;
  }
  if (weg.length) out.weg = weg;
  if (!gleich([...alt.filter((r) => da.has(r.id)).map((r) => r.id), ...neu.filter((r) => !vor.has(r.id)).map((r) => r.id)], neu.map((r) => r.id))) out.folge = neu.map((r) => r.id);
  return Object.keys(out).length ? out : undefined;
}
export function wendeAn(list: Row[], z?: Zeilen): Row[] {
  if (!z) return list;
  const weg = new Set(z.weg), neu = z.neu ?? {}, da = new Set(list.map((r) => r.id));
  const mit = (r: Row, d: Record<string, any>): Row => { const n: Record<string, any> = { ...r, ...d }; for (const k of Object.keys(d)) if (d[k] === null) delete n[k]; return n as Row; };
  const out = [...list.filter((r) => !weg.has(r.id)).map((r) => (neu[r.id] ? mit(r, neu[r.id]) : r)), ...Object.keys(neu).filter((id) => !da.has(id)).map((id) => mit({ id }, neu[id]))];
  if (!z.folge) return out;
  const platz = new Map(z.folge.map((id, i) => [id, i]));
  return out.sort((a, b) => (platz.get(a.id) ?? 0) - (platz.get(b.id) ?? 0));
}
export function aenderung(a: Bild, b: Bild): Aenderung | undefined {
  const d: Aenderung = {}, tueren = Object.fromEntries(Object.entries(b.tueren).filter(([id, auf]) => a.tueren[id] !== auf));
  if (a.runde !== b.runde) d.runde = b.runde;
  if (a.dran !== b.dran) d.dran = b.dran;
  if (!!a.fertig !== !!b.fertig) d.fertig = !!b.fertig;
  if (!!a.sieg !== !!b.sieg) d.sieg = !!b.sieg;
  if (a.mapId !== b.mapId) d.mapId = b.mapId;
  if (Object.keys(tueren).length) d.tueren = tueren;
  const wer = vergleiche(a.wer, b.wer), figuren = vergleiche(a.figuren, b.figuren), flaechen = vergleiche(a.flaechen, b.flaechen);
  if (wer) d.wer = wer; if (figuren) d.figuren = figuren; if (flaechen) d.flaechen = flaechen;
  return Object.keys(d).length ? d : undefined;
}
export function weiter(b: Bild, d?: Aenderung): Bild {
  if (!d) return b;
  const { wer, figuren, flaechen, tueren, ...rest } = d;
  return { ...b, ...rest, wer: wendeAn(b.wer, wer), figuren: wendeAn(b.figuren, figuren), flaechen: wendeAn(b.flaechen, flaechen), tueren: tueren ? { ...b.tueren, ...tueren } : b.tueren };
}
/** All pictures of a film: `bilder[0]` is the start, `bilder[i + 1]` the state after step i. Unchanged rows are shared, so this stays small. */
export function bilder(f: Pick<Film, 'start' | 'schritte'>): Bild[] { const out = [f.start]; for (const s of f.schritte) out.push(weiter(out[out.length - 1], s.d)); return out; }

// ------------------------------------------------------------------ recording
export const beginne = (combatId: Id, name: string, start: Bild, log?: Id | null): Film => ({ v: 1, combatId, name, start, schritte: [], jetzt: start, log: log ?? null });
export const trefferAus = (type: string, p: any): Treffer | null => {
  const wer = { id: p.combatantId, tokenId: p.tokenId ?? undefined, name: p.name };
  if (type === 'creature.damaged') { const e = p as BusEvents['creature.damaged']; return { art: 'schaden', ...wer, n: e.amount, ...sauber({ typ: e.type, krit: e.crit, von: e.by }) } as Treffer; }
  if (type === 'creature.healed') return { art: 'heilung', ...wer, n: p.amount, ...sauber({ von: p.by }) } as Treffer;
  if (type === 'creature.defeated') return { art: 'tod', ...wer, ...sauber({ seite: p.side, boss: p.boss }) } as Treffer;
  return null;
};
/** hit points changed on the sheet or on the map: nobody reported it, the numbers tell */
function ausZahlen(a: Bild, b: Bild): Treffer[] {
  const out: Treffer[] = [];
  for (const c of b.wer) {
    const v = a.wer.find((x) => x.id === c.id); if (!v || v.gestalt?.id !== c.gestalt?.id) continue;
    const n = v.hp + (v.tempHp ?? 0) - c.hp - (c.tempHp ?? 0), wer = { id: c.id, tokenId: c.tokenId, name: c.name };
    if (n > 0) out.push({ art: 'schaden', ...wer, n }); else if (c.hp > v.hp) out.push({ art: 'heilung', ...wer, n: c.hp - v.hp });
    if (c.dead && !v.dead) out.push({ art: 'tod', ...wer, seite: c.side, ...(c.boss ? { boss: true } : {}) });
  }
  return out;
}
const nurWeg = (d?: Aenderung): Id[] | null => {
  if (!d || Object.keys(d).some((k) => k !== 'figuren') || d.figuren?.weg || d.figuren?.folge) return null;
  const e = Object.entries(d.figuren?.neu ?? {}); return e.length && e.every(([, x]) => Object.keys(x).every((k) => k === 'x' || k === 'y' || k === 'rotation')) ? e.map(([id]) => id) : null;
};
export interface Meldung { treffer?: Treffer[]; zeilen?: { id: Id; text: string; type?: string }[] }
/** Adds what has changed since the last picture. The same state twice adds nothing. */
export function nimmAuf(f: Film, b: Bild, m: Meldung = {}, at = Date.now()): Film {
  const d = aenderung(f.jetzt, b), roh = !m.treffer?.length;
  // The database was quicker than the fight: the numbers are in already, only who hit whom was still missing.
  if (!roh && f.schritte.length) {
    const da = m.treffer!.filter((x) => x.id && d?.wer?.neu?.[x.id]?.hp === undefined), k = f.schritte.findLastIndex((s) => !!s.roh && at - s.at < 2000 && s.t!.some((x) => da.some((y) => y.id === x.id)));
    if (k >= 0) { const { roh: _, ...s } = f.schritte[k], ids = new Set(da.map((x) => x.id)), rest = m.treffer!.filter((x) => !da.includes(x)); return nimmAuf({ ...f, schritte: f.schritte.map((x, j) => (j === k ? { ...s, at, t: [...s.t!.filter((y) => !ids.has(y.id)), ...da] } : x)) }, b, { ...m, treffer: rest }, at); }
  }
  const t = roh ? ausZahlen(f.jetzt, b) : m.treffer!, i = (m.zeilen ?? []).findIndex((z) => z.id === f.log), neu = (m.zeilen ?? []).slice(i + 1), log = m.zeilen?.at(-1)?.id ?? f.log;
  if (!d && !neu.length && !m.treffer?.length) return f;
  if (f.schritte.length >= MAX_SCHRITTE) return { ...f, voll: true };
  const wege = nurWeg(d), alt = f.schritte.at(-1);
  // the same figure walks on: one way instead of many little steps
  if (wege && !neu.length && alt && at - alt.at < 6000) {
    const vorher = nurWeg(alt.d);
    if (vorher && !alt.s && !alt.t && !alt.w && vorher.join() === wege.join()) {
      const weg = Object.fromEntries(wege.map((id) => { const p = (x: Bild): [number, number] => { const k = x.figuren.find((q) => q.id === id)!; return [k.x, k.y]; }; return [id, [...(alt.weg?.[id] ?? [p(f.jetzt)]), p(b)]]; }));
      return { ...f, jetzt: b, schritte: [...f.schritte.slice(0, -1), { ...alt, at, weg, d: { figuren: { neu: Object.fromEntries(wege.map((id) => [id, { ...alt.d!.figuren!.neu![id], ...d!.figuren!.neu![id] }])) } } }] };
    }
  }
  const s: FilmSchritt = { at, ...(d ? { d } : {}), ...(t.length ? { t, ...(roh ? { roh } : {}) } : {}), ...(neu.length ? { s: neu.map(({ text, type }) => ({ text, ...(type ? { type } : {}) })) } : {}) };
  return { ...f, jetzt: b, log, schritte: [...f.schritte, s] };
}
export const nimmWurf = (f: Film, w: FilmWurf, at = Date.now()): Film => (f.schritte.length >= MAX_SCHRITTE ? f : { ...f, schritte: [...f.schritte, { at, w }] });
export function nimmEffekt(f: Film, fx: FilmEffekt, at = Date.now()): Film {
  if (f.schritte.length >= MAX_SCHRITTE) return f;
  // the picture of an attack is reported a moment after its damage, but it belongs in front of it
  const letzter = f.schritte.at(-1), davor = letzter?.t && at - letzter.at < 500;
  return { ...f, schritte: davor ? [...f.schritte.slice(0, -1), { at: letzter.at, fx }, letzter] : [...f.schritte, { at, fx }] };
}
/** Undo in the fight takes the step out of the film as well: only what counted is shown. */
export function schneide(f: Film, ab: number, log?: Id | null): Film {
  const schritte = f.schritte.filter((s) => s.at < ab), n = schritte.length;
  // the roll and the spell that led to it go as well
  while (n < f.schritte.length && schritte.length && (schritte.at(-1)!.w || schritte.at(-1)!.fx) && ab - schritte.at(-1)!.at < 60_000) schritte.pop();
  return n === f.schritte.length ? { ...f, log: log ?? f.log } : { ...f, schritte, jetzt: bilder({ start: f.start, schritte }).at(-1)!, log: log ?? null };
}

// ------------------------------------------------------------------ playing
const lang = (p?: [number, number][]) => (p ?? []).slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p![i][0], q[1] - p![i][1]), 0);
/** How long a step stays on screen, ms. */
export function dauer(s: FilmSchritt, vor: Bild): number {
  if (s.d?.fertig) return 3200;
  if (s.t?.some((t) => t.art === 'tod')) return s.t.some((t) => t.boss) ? 2800 : 1900;
  if (s.t?.some((t) => t.krit)) return 1900;
  if (s.w) return s.w.krit ? 1900 : 1250;
  if (s.t?.length) return 1300;
  if (s.d?.runde) return 1700;
  if (s.fx) return 1100;
  const f = Object.entries(s.d?.figuren?.neu ?? {}).filter(([, x]) => 'x' in x || 'y' in x);
  if (f.length) return Math.min(2600, 520 + Math.max(...f.map(([id, x]) => { const a = vor.figuren.find((k) => k.id === id); return s.weg?.[id] ? lang(s.weg[id]) : a ? Math.hypot((x.x ?? a.x) - a.x, (x.y ?? a.y) - a.y) : 0; })) * 95);
  if (s.d?.dran !== undefined) return 850;
  if (s.s?.length) return 1100;
  return 350;
}
export interface Plan { /** start of every step, ms; one more at the end */ zeit: number[]; ende: number }
/** `nur`: steps to show, everything else happens at once. */
export function plane(f: Pick<Film, 'schritte'>, b: Bild[], nur?: Set<number>): Plan {
  const zeit = [900]; f.schritte.forEach((s, i) => zeit.push(zeit[i] + (nur && !nur.has(i) ? 0 : dauer(s, b[i])))); return { zeit, ende: zeit[zeit.length - 1] + 900 };
}
/** Number of steps that have happened at a moment: the picture to show. */
export function standBei(p: Plan, ms: number): number { let a = 0, z = p.zeit.length - 1; while (a < z) { const m = (a + z) >> 1; if (p.zeit[m] <= ms) a = m + 1; else z = m; } return a; }
export interface Steuer { /** place in the film at `at`, ms */ ms: number; at: number; an: boolean; tempo: number; /** highlights only */ kurz?: boolean }
export const ortBei = (s: Steuer, now: number, ende: number) => Math.max(0, Math.min(ende, s.ms + (s.an ? (now - s.at) * s.tempo : 0)));

// ------------------------------------------------------------------ looking back
export interface Moment { i: number; art: 'krit' | 'schlag' | 'fall' | 'boss' | 'auf' | 'knapp' | 'patzer' | 'ende'; titel: string; text: string; wert: number }
export interface Leistung { id: Id; name: string; side: string; entityId?: Id; aus: number; ein: number; heil: number; siege: number; krits: number }
/** Everything worth telling again, in the order it happened, and what everybody did. */
export function rueckblick(f: Pick<Film, 'schritte'>, b: Bild[]): { momente: Moment[]; leistung: Leistung[] } {
  const L = new Map<string, Leistung>(), ms: Moment[] = [], ende = b[b.length - 1];
  for (const p of b) for (const c of p.wer) if (!L.has(c.id)) L.set(c.id, { id: c.id, name: c.name, side: c.side, entityId: c.entityId, aus: 0, ein: 0, heil: 0, siege: 0, krits: 0 });
  const nach = (name?: string) => (name ? [...L.values()].find((l) => l.name === name) : undefined);
  let schlag: Moment | null = null, knapp: { c: Row; i: number; p: number } | null = null;
  f.schritte.forEach((s, i) => {
    const vor = b[i], jetzt = b[i + 1]; let von: string | undefined;
    if (s.w && !s.w.geheim && s.w.krit) { const w = nach(s.w.von); if (w && s.w.krit === 'treffer') w.krits++; ms.push(s.w.krit === 'treffer' ? { i, art: 'krit', titel: 'Kritischer Wurf', text: s.w.label ?? s.w.von ?? 'Eine 20', wert: 40 } : { i, art: 'patzer', titel: 'Patzer', text: s.w.label ?? s.w.von ?? 'Eine 1', wert: 22 }); }
    for (const t of s.t ?? []) {
      const c = jetzt.wer.find((x) => x.id === t.id) ?? vor.wer.find((x) => x.id === t.id), l = L.get(t.id ?? '');
      if (t.art === 'schaden') {
        von = t.von; const q = nach(t.von); if (l) l.ein += t.n ?? 0; if (q && q !== l) q.aus += t.n ?? 0;
        const wert = ((t.n ?? 0) / Math.max(1, c?.maxHp ?? 20)) * 60 + (t.n ?? 0) / 4;
        if ((t.n ?? 0) > 0 && (!schlag || wert > schlag.wert)) schlag = { i, art: 'schlag', titel: `${t.n} Schaden auf einmal`, text: t.von ? `${t.von} trifft ${t.name}` : t.name, wert: Math.max(35, wert) };
        const a = vor.wer.find((x) => x.id === t.id);
        if (c && a && a.hp > 0 && c.hp <= 0 && !c.dead) ms.push({ i, art: 'fall', titel: `${t.name} geht zu Boden`, text: t.von ? `durch ${t.von}` : `${t.n} Schaden`, wert: 60 });
        else if (c && c.side === 'held' && c.hp > 0) { const p = c.hp / Math.max(1, c.maxHp); if (p <= 0.25 && (!knapp || p < knapp.p)) knapp = { c, i, p }; }
      } else if (t.art === 'heilung') {
        const a = vor.wer.find((x) => x.id === t.id), an = vor.wer.find((x) => x.id === vor.dran), q = nach(t.von) ?? (an && (an.side === 'gegner') === (c?.side === 'gegner') ? an : undefined); if (q) L.get(q.id)!.heil += t.n ?? 0;
        if (a && a.hp <= 0) ms.push({ i, art: 'auf', titel: `${t.name} steht wieder auf`, text: `${t.n} TP geheilt`, wert: 55 });
      } else { const q = nach(von) ?? null; if (q && q !== l) q.siege++; ms.push(t.boss || t.seite === 'held' ? { i, art: t.boss ? 'boss' : 'fall', titel: t.boss ? `${t.name} ist besiegt` : `${t.name} stirbt`, text: von ? `durch ${von}` : '', wert: 90 } : { i, art: 'schlag', titel: `${t.name} fällt`, text: von ? `durch ${von}` : '', wert: 25 }); }
    }
    if (s.d?.fertig) ms.push({ i, art: 'ende', titel: jetzt.sieg ? 'Sieg' : 'Ende des Kampfes', text: `nach ${jetzt.runde} ${jetzt.runde === 1 ? 'Runde' : 'Runden'}`, wert: 70 });
  });
  if (schlag) ms.push(schlag);
  const k = knapp as { c: Row; i: number } | null; if (k && !ms.some((m) => m.art === 'fall' && m.titel.startsWith(k.c.name))) ms.push({ i: k.i, art: 'knapp', titel: `Knapp: ${k.c.name}`, text: `nur noch ${k.c.hp} von ${k.c.maxHp} TP`, wert: 38 });
  // one step, one moment: the bigger one stays. Then the best eight in order.
  const best = new Map<number, Moment>(); for (const m of ms) if (!best.has(m.i) || best.get(m.i)!.wert < m.wert) best.set(m.i, m);
  return { momente: [...best.values()].sort((x, y) => y.wert - x.wert).slice(0, 8).sort((x, y) => x.i - y.i), leistung: [...L.values()].filter((l) => ende.wer.some((c) => c.id === l.id) || l.ein || l.aus) };
}
/** Steps of the short version: every moment with the way to it. */
export function kurzfassung(f: Pick<Film, 'schritte'>, m: Moment[]): Set<number> { const out = new Set<number>(); for (const x of m) for (let i = Math.max(0, x.i - 3); i <= Math.min(f.schritte.length - 1, x.i + 1); i++) out.add(i); return out; }
/** Strength of both sides over the film, 0 … 1, for the two curves. */
export function kraefte(b: Bild[]): { held: number; gegner: number }[] {
  const max = { held: 1, gegner: 1 }, roh = b.map((p) => { const n = { held: 0, gegner: 0 }, m = { held: 0, gegner: 0 }; for (const c of p.wer) { const k = c.side === 'gegner' ? 'gegner' : c.side === 'neutral' ? null : 'held'; if (!k) continue; n[k] += c.dead || c.fled ? 0 : Math.max(0, c.hp); m[k] += c.maxHp; } max.held = Math.max(max.held, m.held); max.gegner = Math.max(max.gegner, m.gegner); return n; });
  return roh.map((n) => ({ held: Math.min(1, n.held / max.held), gegner: Math.min(1, n.gegner / max.gegner) }));
}

// ------------------------------------------------------------------ words
/** One line under the picture. The game master reads the log, players only what they could see: `namen` holds what they may know. */
export function satz(s: FilmSchritt | undefined, b: Bild, sicht?: Set<Id>): string {
  if (!s) return '';
  // A hidden goblin may share its name with a visible one: a name counts as known only when nobody hidden bears it.
  const geheim = sicht ? b.wer.filter((c) => !sicht.has(c.id)).map((c) => c.name) : [], kennt = (n?: string) => !!n && !geheim.includes(n), wer = (id?: Id | null) => b.wer.find((c) => c.id === id)?.name;
  if (s.w && !(sicht && (s.w.geheim || geheim.some((n) => s.w!.von === n || s.w!.label?.includes(n))))) return `${s.w.label ?? s.w.von ?? 'Wurf'}: ${s.w.total}`;
  if (!sicht && s.s?.length) return s.s.map((x) => x.text).join(' ');
  if (s.d?.fertig) return b.sieg ? 'Die Gruppe hat gesiegt.' : 'Der Kampf ist vorbei.';
  const t = (s.t ?? []).filter((x) => !sicht || (!!x.id && sicht.has(x.id))).map((x) => (x.art === 'tod' ? `${x.name} ist besiegt.` : x.art === 'heilung' ? (kennt(x.von) ? `${x.von} heilt ${x.name}: ${x.n} TP.` : `${x.name}: ${x.n} TP geheilt.`) : kennt(x.von) ? `${x.von} trifft ${x.name}: ${x.n} Schaden${x.krit ? ', kritisch' : ''}.` : `${x.name}: ${x.n} Schaden.`));
  if (t.length) return t.join(' ');
  if (s.d?.runde) return `Runde ${b.runde}`;
  if (s.d?.dran !== undefined) { const n = wer(b.dran); return n && (!sicht || sicht.has(b.dran!)) ? `${n} ist dran.` : ''; }
  return '';
}
