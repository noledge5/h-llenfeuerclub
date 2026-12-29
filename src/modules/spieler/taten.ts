import { emit } from '@/core/bus';
import { db, newId, updateEntity } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { emitPowers } from '@/core/homebrew';
import { toast } from '@/core/store';
import { ABILITIES } from '@/core/rules';
import type { CharacterData, Combatant, CombatState, Entity, Id } from '@/core/types';
import { gleicheAb, optionen, tu } from '@/modules/kampf/aktionen';
import { rettung } from '@/modules/kampf/aktionswerte';
import { kritisch, vorteil } from '@/modules/kampf/klug';
import * as L from '@/modules/kampf/logik';
import { schritt } from '@/modules/kampf/schritt';
import { combatantFor, hit } from '@/modules/spieltisch/aktionen';
import { ANTRAEGE } from './boot';
import { type Werte } from './projektion';
import { type Antrag, summeVon, zauberFuer } from './tat';
import type { Wunsch } from './typen';

/** What a player does from the phone: this browser rolls it and puts it in front of the game master. Nothing hurts anybody before their yes. */
type TatWunsch = Extract<Wunsch, { a: 'tat' }>;
const plus = (n: number) => (n < 0 ? String(n) : `+${n}`);
const aendere = (fn: (l: Antrag[]) => Antrag[]) => db.transaction('rw', db.kv, async () => { const old = ((await db.kv.get(ANTRAEGE))?.value ?? []) as Antrag[]; await db.kv.put({ key: ANTRAEGE, value: fn(old).slice(-30) }); });
const wuerfle = (list: Antrag['wuerfel'], label: string, by: string, characterId: Id, krit = false): Antrag['teile'] => list.map((d) => { const dice = krit ? kritisch(d.dice) : d.dice, flat = /^\d+$/.test(dice); return { dice, typ: d.type, wert: flat ? Number(dice) : isDice(dice) ? Math.max(0, roll(dice, { label: `${label}, Schaden${krit ? ' (kritisch)' : ''}`, by, characterId }).total) : 0 }; });

/** The sheet changed on a phone: figures and running fights follow, whatever page the game master is on. */
export async function ziehNach(heldId: Id) {
  const e = (await db.entities.get(heldId)) as Entity<'character'> | undefined; if (!e) return;
  const rows = (await db.entities.where('kind').anyOf('combat', 'map').toArray()) as Entity<any>[], cond = (e.data.conditions ?? []).map((c) => c.id);
  for (const m of rows) if (m.kind === 'map' && !m.deletedAt && m.campaignId === e.campaignId && m.data.tokens?.some((t: any) => t.entityId === heldId && (t.hp !== e.data.hp || t.maxHp !== e.data.maxHp || String(t.conditions ?? []) !== String(cond)))) await updateEntity<'map'>(m.id, (x) => { for (const t of x.data.tokens) if (t.entityId === heldId) { t.hp = e.data.hp; t.maxHp = e.data.maxHp; t.conditions = cond; if (e.data.hp > 0) t.dead = false; } }, { version: false });
  for (const c of rows) if (c.kind === 'combat' && !c.deletedAt && c.data.status !== 'fertig' && c.data.combatants?.some((k: any) => k.entityId === heldId)) await gleicheAb(c.id);
}

/** Who is meant: somebody in the fight, or a figure on the map that stands in for one. */
async function gemeint(key: Id, kampf: Entity<'combat'> | undefined, map: Entity<'map'> | undefined): Promise<Combatant | undefined> {
  const c = kampf?.data.combatants.find((x) => x.tokenId === key || x.id === key); if (c) return c;
  const t = map?.data.tokens.find((x) => x.id === key); return t ? { ...(await combatantFor(t)), id: t.id } : undefined;
}
export interface Lage { von: string; held: Entity<'character'>; werte: Werte | null; kampf?: Entity<'combat'>; map?: Entity<'map'>; /** ids this player can see */ sichtbar: Set<Id> }
/** Rolls the deed. Returns a sentence when it cannot be done. */
export async function tuTat(w: TatWunsch, l: Lage): Promise<string | null> {
  const { held, werte: x, kampf, map } = l, d = held.data, opt = await optionen(), mode = w.mode === 'vorteil' || w.mode === 'nachteil' ? w.mode : null;
  if (d.hp <= 0) return 'Du liegst am Boden.';
  const ziele = [...new Set(Array.isArray(w.ziele) ? w.ziele.filter((z) => typeof z === 'string' && l.sichtbar.has(z)) : [])].slice(0, 12), waffe = x?.attacks.find((a) => a.id === w.id);
  const spells = waffe ? [] : (await db.entities.bulkGet((d.spells ?? []).map((s) => s.spellId).filter(Boolean) as Id[])).filter(Boolean) as Entity<any>[], z = waffe ? undefined : zauberFuer(held, x, (id) => spells.find((s) => s.id === id)).find((s) => s.id === w.id);
  if (!waffe && !z) return 'Das steht nicht auf deinem Bogen.';
  if (z && !z.bereit) return `${z.name} ist gerade nicht vorbereitet.`;
  const wirkung = z && (z.level ? z.stufen.find((s) => s.stufe === w.stufe) : z.stufen[0]), attack = waffe ? waffe.bonus : z!.attack, heilt = wirkung?.heal, wuerfel = waffe ? [{ dice: waffe.damage, type: waffe.type as any }] : wirkung?.damage ?? [];
  if (z && !wirkung) return 'Diesen Zauberplatz hast du nicht.';
  const art: Antrag['art'] = attack !== undefined ? 'angriff' : heilt ? 'heilung' : z?.save || wuerfel.length ? 'rettung' : 'zauber', name = waffe?.name ?? z!.name;
  if (art !== 'zauber' && !ziele.length) return 'Wähle zuerst ein Ziel.';
  const ich = kampf?.data.combatants.find((c) => c.entityId === held.id), dran = !!ich && L.aktiv(kampf!.data)?.id === ich.id, opfer = (await Promise.all(ziele.map((k) => gemeint(k, kampf, map)))).map((c, i) => c && { c, key: ziele[i] }).filter((o): o is { c: Combatant; key: Id } => !!o);
  if (art !== 'zauber' && !opfer.length) return 'Dieses Ziel ist nicht mehr da.';
  if (z?.level) {
    const max = x?.slots.find((s) => s.level === wirkung!.stufe)?.max ?? 0; if ((d.slotsUsed?.[wirkung!.stufe] ?? 0) >= max) return `Du hast keinen Platz mehr auf Grad ${wirkung!.stufe}.`;
  }
  if (z && (z.level || z.konzentration)) {
    const old = structuredClone(d); let after: CharacterData | undefined;
    await updateEntity<'character'>(held.id, (e) => { if (z.level) e.data.slotsUsed = { ...e.data.slotsUsed, [wirkung!.stufe]: (e.data.slotsUsed?.[wirkung!.stufe] ?? 0) + 1 }; if (z.konzentration) e.data.concentration = z.name; after = e.data; });
    if (after) emitPowers(held, old, after);
    if (kampf) await gleicheAb(kampf.id);
  }
  const a: Antrag = { id: newId(), at: Date.now(), von: l.von, cid: held.id, held: held.name, name, mapId: map?.id ?? kampf?.data.mapId, kampfId: kampf?.id, quelle: ich && !dran ? 'reaktion' : z?.bonus ? 'bonus' : 'aktion', spellId: z && spells.some((s) => s.id === z.id) ? z.id : undefined, effect: spells.find((s) => s.id === z?.id)?.data.effect, stufe: wirkung?.stufe, konz: z?.konzentration ? { neu: z.name, alt: d.concentration ?? null } : undefined, art, gruende: ich && !dran ? ['nicht am Zug'] : [], half: z?.save?.half, ziele: [], wuerfel, teile: [], stand: 'offen' };
  if (z) emit('spell.cast', { spellId: a.spellId, name: z.name, casterId: held.id, mapId: map?.id, effect: a.effect });
  if (art === 'zauber') { a.stand = 'ja'; a.ergebnis = 'Gewirkt'; a.ziele = opfer.map((o) => ({ key: o.key, name: o.c.name, trifft: true, info: '' })); const an = a.ziele.length ? ` auf ${a.ziele.map((k) => k.name).join(', ')}` : ''; toast(`${held.name} wirkt ${name}${an}.`); if (kampf && ich) await tu(kampf.id, (s) => L.notiere(L.verbrauche(s, ich.id, a.quelle, true).state, `${held.name} wirkt ${name}${an}.`, 'aktion')); }
  else if (art === 'angriff') {
    const o = opfer[0];
    const rat = ich && opt.vorteil ? vorteil(ich, o.c, false) : { mode: 'normal' as const, gruende: [] }, r = roll(`1d20${plus(attack!)}`, { label: `${name} gegen ${o.c.name}`, by: held.name, characterId: held.id, mode: mode ?? rat.mode });
    const trifft = r.crit === 'treffer' ? true : r.crit === 'patzer' ? false : opt.treffer ? r.total >= o.c.ac : null;
    Object.assign(a, { wurf: r.total, krit: r.crit, gruende: [...a.gruende, ...(mode ? [mode === 'vorteil' ? 'mit Vorteil' : 'mit Nachteil'] : rat.gruende)], ziele: [{ key: o.key, name: o.c.name, trifft, info: `RK ${o.c.ac}` }] });
    if (trifft) a.teile = wuerfle(wuerfel, name, held.name, held.id, r.crit === 'treffer');
  } else {
    const ents = new Map((await db.entities.bulkGet(opfer.map((o) => o.c.entityId).filter(Boolean) as Id[])).filter(Boolean).map((e) => [e!.id, e as Entity<any>])), s = z!.save;
    a.dc = s?.dc;
    a.ziele = opfer.map(({ c, key }) => {
      if (!s) return { key, name: c.name, trifft: true, info: '' };
      if (c.kind === 'character') return { key, name: c.name, trifft: null, info: `Rettungswurf ${ABILITIES.find((q) => q.id === s.ability)?.name}` };
      const n = roll(`1d20${plus(rettung(ents.get(c.entityId ?? ''), c, s.ability))}`, { label: `${c.name}: Rettungswurf`, by: c.name, secret: true }).total; return { key, name: c.name, trifft: n < s.dc, info: `${n} gegen SG ${s.dc}` };
    });
    a.teile = art === 'heilung' ? [{ dice: heilt!, wert: roll(heilt!, { label: `${name}, Heilung`, by: held.name, characterId: held.id }).total }] : wuerfle(wuerfel, name, held.name, held.id);
  }
  await aendere((list) => [...list, a]);
  return null;
}

const setze = (id: string, p: Partial<Antrag>) => aendere((l) => l.map((a) => (a.id === id ? { ...a, ...p } : a)));
/** The game master changes their mind about one target. A late hit rolls its damage now. */
export async function entscheide(a: Antrag, key: Id, trifft: boolean) { await setze(a.id, { ziele: a.ziele.map((z) => (z.key === key ? { ...z, trifft } : z)), ...(trifft && !a.teile.length && a.wuerfel.length ? { teile: wuerfle(a.wuerfel, a.name, a.held, a.cid, a.krit === 'treffer') } : {}) }); }
/** Never happened: the slot comes back. */
export async function verwirf(a: Antrag) {
  let mein = false; await aendere((l) => l.map((x) => (x.id === a.id && x.stand === 'offen' ? ((mein = true), { ...x, stand: 'weg' as const, ergebnis: 'Zurückgenommen' }) : x))); if (!mein) return;
  if (a.stufe || a.konz) await updateEntity<'character'>(a.cid, (e) => { if (a.konz && e.data.concentration === a.konz.neu) e.data.concentration = a.konz.alt; if (a.stufe) e.data.slotsUsed = { ...e.data.slotsUsed, [a.stufe!]: Math.max(0, (e.data.slotsUsed?.[a.stufe!] ?? 0) - 1) }; });
  if (a.kampfId) await gleicheAb(a.kampfId);
}
/** The yes. `wert` replaces the sum that was rolled. */
export async function bestaetige(a: Antrag, wert?: number) {
  const teile = wert !== undefined && wert !== summeVon(a) ? [{ betrag: wert, typ: a.teile[0]?.typ }] : a.teile.map((t) => ({ betrag: t.wert, typ: t.typ })), summe = teile.reduce((n, t) => n + t.betrag, 0), treffer = a.ziele.filter((z) => z.trifft || (a.half && a.art === 'rettung')), voll = a.ziele.filter((z) => z.trifft);
  const ergebnis = a.art === 'heilung' ? `${summe} Trefferpunkte geheilt` : voll.length ? `${a.art === 'angriff' ? 'Treffer' : `${voll.map((z) => z.name).join(', ')} getroffen`}${summe ? `: ${summe} Schaden` : ''}` : a.half && treffer.length ? 'Ausgewichen: halber Schaden' : 'Daneben';
  // two windows or two quick taps: only the first yes counts
  let mein = false; await aendere((l) => l.map((x) => (x.id === a.id && x.stand === 'offen' ? ((mein = true), { ...x, stand: 'ja' as const, ergebnis }) : x))); if (!mein) return;
  const kampf = a.kampfId ? ((await db.entities.get(a.kampfId)) as Entity<'combat'> | undefined) : undefined, live = kampf && !kampf.deletedAt && kampf.data.status !== 'fertig' ? kampf : undefined, map = a.mapId ? ((await db.entities.get(a.mapId)) as Entity<'map'> | undefined) : undefined;
  const finde = (s: CombatState, key: Id) => s.combatants.find((c) => c.tokenId === key || c.id === key), von = live?.data.combatants.find((c) => c.entityId === a.cid);
  if (a.effect && map) { const p = (t?: { x: number; y: number }) => (t ? ([t.x, t.y] as [number, number]) : undefined); for (const z of treffer.slice(0, 3)) emit('fx.play', { effect: a.effect, mapId: map.id, from: p(map.data.tokens.find((t) => t.entityId === a.cid)), to: p(map.data.tokens.find((t) => t.id === z.key)) }); }
  const inFight = live ? treffer.filter((z) => finde(live.data, z.key)) : [], rest = treffer.filter((z) => !inFight.includes(z));
  if (live) {
    const r = await schritt(map?.id, live.id, `${a.held}: ${a.name}`, (s) => {
      let out: L.Schritt = { state: von ? L.verbrauche(s, von.id, a.quelle, true).state : s, events: [], hints: [] };
      if (!voll.length) out.state = L.notiere(out.state, `${a.held} verfehlt ${a.ziele.map((z) => z.name).join(', ')} mit ${a.name}.`, 'fehl');
      for (const z of inFight) { const c = finde(out.state, z.key)!, q = a.art === 'heilung' ? L.heile(out.state, c.id, summe, a.held) : L.schaden(out.state, c.id, teile, { von: a.held, vonId: von?.id, krit: a.krit === 'treffer', halb: !z.trifft }); out = { state: q.state, events: [...out.events, ...q.events], hints: [...out.hints, ...q.hints] }; }
      return out;
    });
    for (const h of (r?.hints ?? []).slice(0, 3)) toast(h.text, { tone: 'warnung' });
  }
  if (map) for (const z of rest) {
    const t = map.data.tokens.find((k) => k.id === z.key); if (!t) continue;
    if (a.art === 'heilung') await hit(map.id, t.id, summe); else { const n = L.vorschau(await combatantFor(t), teile, { halb: !z.trifft }).betrag; if (n) await hit(map.id, t.id, -n); }
  }
}
