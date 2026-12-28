import { type BusMessage, on } from '@/core/bus';
import { campaignCalendar, formatDate, formatTime } from '@/core/clock';
import { createEntity, db, getSetting, purgeEntity, setSetting, updateEntity } from '@/core/db';
import { toast } from '@/core/store';
import type { AutomationData, Entity, Id, ProposalData } from '@/core/types';
import { fuehreAus, gruppe, Protokoll } from './aktionen';
import { aktion, aktionSatz, AUSLOESER, ausloeser, bedingungSatz, type Beispiel, fraktionenVon, istBoss, type Kontext, luecken, type Namen, teile, wert } from './katalog';
import { type Aktionszeile, kette } from './kette';
import { fuelle, vergleiche, Waechter, zurueck } from './kern';

/** Hears the bus, finds the rules that fit and turns them into announcements (at once) or letters (lasting changes wait for a yes). */
declare module './../../core/types' { interface ProposalData { pfad?: Id[]; subjectId?: Id | null; gross?: boolean; verzoegert?: number[]; angewendet?: number } }
export type Automatik = Entity<'automation'>;
export type Vorschlag = Entity<'proposal'>;

// ---------------------------------------------------------------- switches, one set per campaign
export interface Schalter { pause: boolean; an: Record<Id, boolean> }
export const SCHALTER = (campaignId: Id | null) => `automatik:schalter:${campaignId ?? ''}`;
export const OFFEN: Schalter = { pause: false, an: {} };
/** ready-made rules live in the library, so each campaign keeps its own switch */
export const istAn = (a: Automatik, s: Schalter) => (a.campaignId === null ? s.an[a.id] ?? a.data.enabled : a.data.enabled);
export async function schalte(campaignId: Id | null, f: (s: Schalter) => Schalter) {
  await db.transaction('rw', db.kv, async () => { const key = SCHALTER(campaignId); await db.kv.put({ key, value: f({ ...OFFEN, ...((await db.kv.get(key))?.value ?? {}) }) }); });
}
export async function setzeAn(a: Automatik, campaignId: Id | null, an: boolean) {
  if (a.campaignId === null) await schalte(campaignId, (s) => ({ ...s, an: { ...s.an, [a.id]: an } }));
  else await updateEntity<'automation'>(a.id, { data: { enabled: an } });
}

// ---------------------------------------------------------------- context of one event
const lade = async (id?: Id | null) => (id ? ((await db.entities.get(id)) as Entity<any> | undefined) : undefined);
export async function kontext(event: string, payload: any, campaignId: Id | null, vorher?: number): Promise<Kontext> {
  const campaign = (await lade(campaignId)) as Entity<'campaign'> | undefined, def = AUSLOESER.find((a) => a.bus === event || a.id === event);
  return { event, payload, campaignId, campaign, cal: await campaignCalendar(campaign), wesen: await lade(def?.um?.(payload)), vorher, get: lade };
}
async function liesWert(left: string, c: Kontext): Promise<any> {
  const w = wert(left), id = teile(left)[1];
  if (!w) return undefined;
  if (w.id === 'besitz') { const name = (await lade(id))?.name; return (await gruppe(c.campaignId)).some((h) => h.data.inventory.some((x) => x.itemId === id || (!!name && x.name === name))); }
  return w.lies(c, w.von ? await lade(id) : undefined);
}
export async function pruefeBedingungen(d: AutomationData, c: Kontext) {
  return Promise.all((d.conditions ?? []).map(async (b) => { const ist = await liesWert(b.left, c); return { b, ist, ok: Array.isArray(ist) && b.op === '=' ? ist.includes(b.right) : Array.isArray(ist) && b.op === '!=' ? !ist.includes(b.right) : vergleiche(ist, b.op, b.right) }; }));
}
async function platz(c: Kontext): Promise<{ mapId?: Id; x?: number; y?: number }> {
  const p = c.payload, mapId = p.mapId ?? (await lade(p.combatId))?.data?.mapId, m = (await lade(mapId))?.data;
  if (Array.isArray(p.to)) return { mapId, x: p.to[0], y: p.to[1] };
  if (typeof p.x === 'number') return { mapId, x: p.x, y: p.y };
  const w = m?.walls?.find((x: any) => x.id === p.wallId); if (w) return { mapId, x: (w.a[0] + w.b[0]) / 2, y: (w.a[1] + w.b[1]) / 2 };
  const o = m?.objects?.find((x: any) => x.id === p.objectId) ?? m?.tokens?.find((x: any) => x.id === p.tokenId || (p.entityId && x.entityId === p.entityId));
  return { mapId, x: o?.x ?? (m ? m.w / 2 : undefined), y: o?.y ?? (m ? m.h / 2 : undefined) };
}
const EREIGNISWORTE: Record<string, string> = { runde: 'round', wurf: 'total', schaden: 'amount', stufe: 'level', zustand: 'status', text: 'text', schwelle: 'at', kraft: 'power', rest: 'left' };
/** '$wesen' becomes the thing itself or what belongs to it: the faction of a person, the place of a quest. undefined = nothing fits. */
function fuerWen(c: Kontext, kinds: string[] = []): Id | undefined {
  const w = c.wesen; if (!w) return undefined;
  if (kinds.includes(w.kind)) return w.id;
  if (kinds.includes('faction')) return fraktionenVon(w)[0] ?? w.links.find((l) => /fraktion|gehört|mitglied/i.test(l.rel))?.to;
  if (kinds.includes('place')) return w.data?.placeId ?? c.campaign?.data.locationId ?? undefined;
  if (kinds.includes('npc')) return w.data?.giverId ?? w.data?.leaderId ?? undefined;
  return undefined;
}
/** Turns the actions of a rule into concrete lines: ids instead of '$wesen', filled texts, sentences. Changes nothing. */
export async function plane(d: Pick<AutomationData, 'actions'>, c: Kontext): Promise<(Aktionszeile & { delay?: number })[]> {
  const ort = await platz(c), place = await lade(c.campaign?.data.locationId), time = c.campaign?.data.time ?? 0;
  const worte: Record<string, any> = { name: c.payload.name ?? c.wesen?.name ?? 'Jemand', ort: place?.name ?? 'unterwegs', datum: formatDate(time, c.cal), uhrzeit: formatTime(time, c.cal), stand: c.payload.value ?? c.payload.reputation ?? c.payload.attitude };
  for (const [k, v] of Object.entries(EREIGNISWORTE)) worte[k] = c.payload[v];
  const roh: { type: string; params: Record<string, any>; on: boolean; delay?: number }[] = [];
  for (const a of d.actions ?? []) if (a.type === 'kette') roh.push(...(await kette(c, a.params?.teile))); else roh.push({ type: a.type, params: { ...a.params }, on: true, delay: a.delay });
  const out: typeof roh = [];
  for (const a of roh) {
    const def = aktion(a.type); if (!def) continue;
    let passt = true;
    for (const p of def.params) {
      const v = a.params[p.id];
      if (v === '$wesen') { const id = fuerWen(c, p.kinds); if (id) a.params[p.id] = id; else passt = false; }
      else if (typeof v === 'string' && (p.typ === 'text' || p.typ === 'lang')) a.params[p.id] = fuelle(v, worte);
    }
    if (a.type === 'figur.zeigen') { a.params.mapId ||= ort.mapId; Object.assign(a.params, { x: ort.x, y: ort.y }); passt &&= !!a.params.mapId; }
    if (a.type === 'effekt') Object.assign(a.params, { mapId: ort.mapId, to: ort.x === undefined ? undefined : [ort.x, ort.y] });
    if (a.type === 'rettungswurf' && a.params.wer === 'ausloeser') a.params.characterId = c.payload.characterId ?? c.payload.entityId ?? (await lade(ort.mapId))?.data?.tokens?.find((t: any) => t.id === c.payload.tokenId)?.entityId;
    if ((a.type === 'schaden' || a.type === 'kraft') && a.params.wer === 'ausloeser') { const { characterId, entityId, combatId, combatantId, tokenId } = c.payload; Object.assign(a.params, { characterId, entityId, combatId, combatantId, tokenId, mapId: ort.mapId }); passt &&= !!(characterId ?? entityId ?? combatantId ?? tokenId); }
    if (a.type === 'phase') { const pct = c.payload.maxHp ? (c.payload.hp / c.payload.maxHp) * 100 : 50, ph = [...(c.wesen?.data?.phases ?? [])].sort((x: any, y: any) => x.atHpPercent - y.atHpPercent).find((x: any) => pct <= x.atHpPercent); if (ph) a.params.text = `${ph.name}: ${ph.text}`; }
    if (a.type === 'quest.status' && a.params.status === 'erledigt' && !a.params.lohn) { const r = (await lade(a.params.id))?.data?.reward; a.params.lohn = { xp: r?.xp, gold: r?.gold }; }
    if (passt) out.push(a);
  }
  const n = await namenFuer(out.map((a) => a.params));
  return out.map((a) => ({ ...a, text: aktionSatz(a, n) }));
}
export async function namenFuer(params: any[]): Promise<Namen> {
  const ids = new Set<string>(); const geh = (v: any) => { if (typeof v === 'string' && v.length > 5 && v.length < 60 && !v.includes(' ')) ids.add(v.includes(':') ? v.slice(v.indexOf(':') + 1) : v); else if (v && typeof v === 'object') Object.values(v).forEach(geh); }; params.forEach(geh);
  const liste = [...ids], rows = await db.entities.bulkGet(liste), map = new Map(liste.map((id, i) => [id, rows[i]?.name]));
  return (id) => (id === '$wesen' ? 'der Auslöser' : (id && map.get(id)) || '…');
}

// ---------------------------------------------------------------- running
const waechter = new Waechter();
let schlange: Promise<unknown> = Promise.resolve();
/** one after the other, so it is always clear what caused an event */
const reihe = <T,>(job: () => Promise<T>): Promise<T> => { const p = schlange.then(job); schlange = p.catch((e) => console.error('automatik', e)); return p; };
let aktiv: Id[] = [], nachhallBis = 0;
/** Reactions of other modules come a moment later (tracker thresholds), they still belong to the same chain. */
const ursache = () => (aktiv.length && (nachhallBis === Infinity || Date.now() < nachhallBis) ? aktiv : []);
async function imPfad<T>(pfad: Id[], job: () => Promise<T>) { aktiv = pfad; nachhallBis = Infinity; try { return await job(); } finally { nachhallBis = Date.now() + 300; } }

export type Ergebnis = 'sofort' | 'brief' | 'nichts' | 'gestoppt' | 'fehler';
const notiere = (campaignId: Id | null, text: string, payload: { automationId?: Id | null; name: string; ergebnis: Ergebnis; anzahl?: number; proposalId?: Id; wenn?: string }) => db.log.add({ at: Date.now(), campaignId, type: 'automatik', text, payload });

async function verarbeite(msg: BusMessage, pfad: Id[], vorher?: number) {
  const s = await getSetting<Schalter>(SCHALTER(msg.campaignId), OFFEN);
  if (s.pause) return;
  const regeln = ((await db.entities.where('kind').equals('automation').toArray()) as Automatik[]).filter((a) => !a.deletedAt && (a.campaignId === null || a.campaignId === msg.campaignId) && ausloeser(a.data.trigger?.event)?.bus === msg.type && istAn(a, s));
  if (!regeln.length) return;
  const c = await kontext(msg.type, msg.payload, msg.campaignId, vorher);
  for (const a of regeln) {
    const def = ausloeser(a.data.trigger.event)!, f = a.data.trigger.filter ?? {};
    try {
      if (luecken(a.data).length || (def.match && !def.match(c, f)) || !(await pruefeBedingungen(a.data, c)).every((b) => b.ok)) continue;
      const g = waechter.pruefe(a.id, pfad, Date.now()), wenn = def.satz(f, await namenFuer([f]));
      if (g === 'ruht') continue;
      if (g !== 'ok') { await notiere(msg.campaignId, g === 'takt' ? 'Zu oft in kurzer Zeit, ruht eine Minute' : g === 'kreis' ? 'Hätte sich selbst ausgelöst, gestoppt' : 'Kette zu lang, gestoppt', { automationId: a.id, name: a.name, ergebnis: 'gestoppt', wenn }); if (g === 'takt') toast(`„${a.name}“ lief zu oft und ruht jetzt eine Minute.`, { tone: 'warnung' }); continue; }
      await starte(a, c, [...pfad, a.id], wenn);
    } catch (e) { console.error(`automatik ${a.name}`, e); await notiere(msg.campaignId, 'Fehler, nichts wurde geändert', { automationId: a.id, name: a.name, ergebnis: 'fehler' }); }
  }
}
async function starte(a: Automatik, c: Kontext, pfad: Id[], wenn: string) {
  const alle = await plane(a.data, c), vorhin = (await offene(c.campaignId)).filter((e) => Date.now() - e.updatedAt < 120_000 && e.data.automationId !== a.id).flatMap((e) => e.data.actions);
  // the living persons suggest changes of standing, too: never the same faction twice for one event
  const zeilen = alle.filter((z) => z.type !== 'ruf' || a.data.actions.some((x) => x.type === 'kette') || !vorhin.some((x) => x.type === 'ruf' && x.params.id === z.params.id)), sofort = a.data.confirm ? [] : zeilen.filter((z) => aktion(z.type)?.fluechtig), brief = zeilen.filter((z) => !sofort.includes(z));
  const lauf = { campaignId: c.campaignId, name: a.name, grund: wenn, protokoll: new Protokoll() };
  for (const z of sofort) if (z.delay) setTimeout(() => void reihe(() => imPfad(pfad, () => fuehreAus(z.type, z.params, lauf))), z.delay * 1000); else await imPfad(pfad, () => fuehreAus(z.type, z.params, lauf));
  let proposalId: Id | undefined;
  // a letter of lines nobody would miss is no letter
  if (brief.some((z) => !['musik', 'ep', 'gold'].includes(z.type) || a.data.actions.every((x) => x.type !== 'kette'))) {
    const grossesEnde = a.data.actions.some((x) => x.type === 'kette') && !!c.wesen;
    proposalId = await legeVor(c.campaignId, { name: grossesEnde ? `${c.wesen!.name} ist gefallen` : a.name, automationId: a.id, zeilen: brief, reason: `Weil ${wenn}${c.payload.name && !wenn.includes(c.payload.name) ? ` (${c.payload.name})` : ''}`, pfad, subjectId: c.wesen?.id, gross: grossesEnde });
  }
  await notiere(c.campaignId, [sofort.length && `${sofort.length} sofort ausgeführt`, proposalId && `${brief.length} ${brief.length === 1 ? 'Vorschlag' : 'Vorschläge'} an dich`].filter(Boolean).join(', ') || 'Nichts zu tun', { automationId: a.id, name: a.name, ergebnis: proposalId ? 'brief' : sofort.length ? 'sofort' : 'nichts', anzahl: zeilen.length, proposalId, wenn });
}
const offene = async (campaignId: Id | null) => ((await db.entities.where('kind').equals('proposal').toArray()) as Vorschlag[]).filter((e) => !e.deletedAt && e.campaignId === campaignId);
async function legeVor(campaignId: Id | null, v: { name: string; automationId: Id; zeilen: (Aktionszeile & { delay?: number })[]; reason: string; pfad: Id[]; subjectId?: Id | null; gross?: boolean }): Promise<Id> {
  const alle = await offene(campaignId), schluessel = v.zeilen.map((z) => z.text).join('|');
  const schon = alle.find((e) => e.data.status === 'offen' && e.data.automationId === v.automationId && e.name === v.name && e.data.actions.map((z) => z.text).join('|') === schluessel);
  if (schon) return schon.id;
  const e = await createEntity('proposal', { name: v.name, campaignId, data: { automationId: v.automationId, actions: v.zeilen.map(({ type, params, text, on: an }) => ({ type, params, text, on: an })), verzoegert: v.zeilen.map((z) => z.delay ?? 0), status: 'offen', reason: v.reason, pfad: v.pfad, subjectId: v.subjectId ?? null, gross: v.gross } });
  const fertig = alle.filter((x) => x.data.status !== 'offen').sort((x, y) => y.updatedAt - x.updatedAt).slice(60);
  for (const x of fertig) { await purgeEntity(x.id); await db.kv.delete(UNDO(x.id)); }
  return e.id;
}

// ---------------------------------------------------------------- the game master answers
const UNDO = (id: Id) => `automatik:undo:${id}`;
interface Rueckweg { vorher: Entity<any>[]; nachher: Entity<any>[]; erstellt: Id[] }
/** Runs the ticked lines. The way back is stored first of all. */
export const nimmAn = (id: Id) => reihe(async () => {
  const v = (await lade(id)) as Vorschlag | undefined;
  if (!v || v.data.status !== 'offen') return 0;
  await updateEntity<'proposal'>(id, { data: { status: 'angenommen', angewendet: Date.now() } });
  const protokoll = new Protokoll(), lauf = { campaignId: v.campaignId, name: v.name, grund: v.data.reason, protokoll }, pfad = v.data.pfad ?? [];
  const sichere = async () => { const ids = [...protokoll.vorher.keys()], nachher = (await db.entities.bulkGet(ids)).filter(Boolean) as Entity<any>[]; await setSetting(UNDO(id), { vorher: [...protokoll.vorher.values()], nachher, erstellt: protokoll.erstellt } satisfies Rueckweg); };
  let n = 0; const fehler: string[] = [];
  for (const [i, a] of v.data.actions.entries()) if (a.on) {
    const los = () => imPfad(pfad, () => fuehreAus(a.type, a.params, lauf)), warte = v.data.verzoegert?.[i] ?? 0;
    if (warte) { setTimeout(() => void reihe(async () => { if (((await lade(id)) as Vorschlag | undefined)?.data.status !== 'angenommen') return; await los(); await sichere(); }), warte * 1000); n++; continue; }
    try { await los(); n++; } catch (e) { console.error('automatik', a.type, e); fehler.push(a.text); }
  }
  await sichere();
  await notiere(v.campaignId, `${n} ${n === 1 ? 'Folge' : 'Folgen'} übernommen${fehler.length ? `, ${fehler.length} nicht möglich` : ''}`, { automationId: v.data.automationId, name: v.name, ergebnis: fehler.length ? 'fehler' : 'sofort', anzahl: n, proposalId: id });
  if (fehler.length) toast(`Das ging nicht: ${fehler.join(', ')}`, { tone: 'warnung' });
  return n;
});
export const lehneAb = (id: Id) => updateEntity<'proposal'>(id, { data: { status: 'abgelehnt' } });
export const legeWiederVor = (id: Id) => updateEntity<'proposal'>(id, { data: { status: 'offen' } });
/** Takes back only what this letter changed. What happened since stays. The letter is open again. */
export const macheRueckgaengig = (id: Id) => reihe(async () => {
  const r = await getSetting<Rueckweg | null>(UNDO(id), null), v = (await lade(id)) as Vorschlag | undefined;
  if (!r || !v || v.data.status !== 'angenommen') return false;
  for (const alt of r.vorher) {
    const neu = r.nachher.find((e) => e.id === alt.id); if (!neu) continue;
    await updateEntity<any>(alt.id, (e) => { e.data = zurueck(e.data, alt.data, neu.data); e.tags = zurueck(e.tags, alt.tags, neu.tags) ?? []; e.visibility = zurueck(e.visibility, alt.visibility, neu.visibility); });
  }
  const at = Date.now(); for (const x of r.erstellt) await db.entities.update(x, { deletedAt: at });
  await db.kv.delete(UNDO(id));
  await legeWiederVor(id);
  await notiere(v.campaignId, 'Zurückgenommen, der Brief liegt wieder offen', { automationId: v.data.automationId, name: v.name, ergebnis: 'sofort', proposalId: id });
  return true;
});

// ---------------------------------------------------------------- trial run
export interface Probe { payload: any; ausloeser: { ok: boolean; text: string }; bedingungen: { ok: boolean; text: string; ist: string }[]; zeilen: (Aktionszeile & { delay?: number; sofort: boolean })[] }
/** What would happen now? Reads only. */
export async function probelauf(d: AutomationData, campaignId: Id | null, wesenId?: Id | null): Promise<Probe | undefined> {
  const def = ausloeser(d.trigger.event); if (!def) return undefined;
  const f = d.trigger.filter ?? {}, campaign = (await lade(campaignId)) as Entity<'campaign'> | undefined, cal = await campaignCalendar(campaign);
  const fest = Object.values(f).find((v) => typeof v === 'string' && v.length > 6) as Id | undefined;
  let wesen = (await lade(wesenId)) ?? (await lade(fest));
  if (!wesen && def.umKinds) { const alle = (await db.entities.where('kind').anyOf(def.umKinds).toArray()).filter((e) => !e.deletedAt && e.campaignId === campaignId); wesen = (f.boss || f.wichtig ? alle.find((e) => istBoss({}, e)) : undefined) ?? alle.find((e) => (def.id === 'npc.status' ? e.data.factionId : true)) ?? alle[0]; }
  const karte = wesen?.kind === 'map' ? wesen : await lade(f.mapId);
  const payload = def.beispiel(f, { wesen, campaign, cal, karte } satisfies Beispiel), c = await kontext(def.id, payload, campaignId, 0);
  c.wesen = (await lade(def.um?.(payload))) ?? wesen;
  const bed = await pruefeBedingungen(d, c), n = await namenFuer([f, d.conditions, ...bed.map((b) => b.ist)]);
  const zeige = (v: any): string => (Array.isArray(v) ? v.map(zeige).join(', ') || 'keine' : v === undefined || v === null || v === '' ? 'unbekannt' : v === true ? 'ja' : v === false ? 'nein' : n(String(v)) !== '…' ? n(String(v)) : String(v));
  return { payload, ausloeser: { ok: !def.match || def.match(c, f), text: `${def.satz(f, n)}${payload.name ? ` (Beispiel: ${payload.name})` : ''}` }, bedingungen: bed.map((b) => ({ ok: b.ok, text: bedingungSatz(b.b, n), ist: zeige(b.ist) })), zeilen: (await plane(d, c)).map((z) => ({ ...z, sofort: !d.confirm && !!aktion(z.type)?.fluechtig })) };
}

// ---------------------------------------------------------------- start
const staende = new Map<Id, number>();
let laeuft = false;
export function startEngine() {
  if (laeuft) return; laeuft = true;
  void db.entities.where('kind').equals('tracker').toArray().then((ts) => { for (const t of ts) if (!staende.has(t.id)) staende.set(t.id, (t.data as any).value); });
  const bekannt = new Set<string>(AUSLOESER.map((a) => a.bus));
  on('*', (payload, msg) => {
    let vorher: number | undefined;
    if (msg.type === 'tracker.changed') { vorher = staende.get(payload.trackerId) ?? 0; staende.set(payload.trackerId, payload.value); }
    if (!bekannt.has(msg.type) || !msg.campaignId || (typeof location !== 'undefined' && location.hash.startsWith('#/spieler'))) return;
    const pfad = ursache();
    void reihe(() => verarbeite(msg, pfad, vorher)).catch(() => undefined);
  });
}
/** Tests: wait until everything that is queued has run. */
export const ruhe = async () => { let p; do { p = schlange; await p; } while (p !== schlange); };
