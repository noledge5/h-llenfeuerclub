import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { emit, on } from '@/core/bus';
import { createEntity, db, getSetting, newId, updateEntity } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { emitPowers } from '@/core/homebrew';
import { openMonsters } from '@/core/library';
import { STAGE_DEFAULT, type StageState } from '@/core/stage';
import { campaignId, toast } from '@/core/store';
import type { CharacterData, Entity, Id, MapData, MapObject, Pt } from '@/core/types';
import { mapForPlayers } from '@/core/visibility';
import { paintFog, readExplored, SAMPLES } from '@/modules/spieltisch/nebel';
import { shinesOf, viewersOf } from '@/modules/spieltisch/tisch';
import { visibleFor } from '@/modules/spieltisch/sicht';
import { pruefeZug, reichweite } from './bewegung';
import { darfBild, legeVor, vergissBilder } from './bildwunsch';
import { ausschnittAus, type Bildwunsch, Empfang } from './portraet';
import { ANTRAEGE, CHAT, PORTRAETS, RUNDE, WUERFE, WURF, ZETTEL } from './boot';
import { fernFuer, fernVon, koppeln, ladeBloecke, neuerSchluessel, type TeilFern } from './fern';
import { fernTat, klangTeil } from './fernTaten';
import { useKlang } from '@/modules/klang/engine';
import { laufenderKampf } from './lokal';
import { heroBid, wish } from '@/modules/handel/aktionen';
import { playPuzzle } from '@/modules/raetsel/store';
import { ladeWelt } from '@/modules/welt/wandel/oeffentlich';
import { loadTable, playMove, type Table } from '@/modules/raetsel/kneipe/tisch';
import { zieheMit } from '@/core/gestalt';
import { wildFrei, wildGrenzen, wildNein } from '@/modules/charaktere/gestaltRegeln';
import { aendereBegleiter, werdeWieder, werdeZu } from '@/modules/charaktere/gestaltTaten';
import { aufRoss, bilderIn, bogenAenderung, gangVon, gefolge, type Quelle, rechteVon, reduceRunde, teileFuer, werte } from './projektion';
import type { Antrag } from './tat';
import { tuTat, ziehNach } from './taten';
import { setzeInitiative, verbrauche } from '@/modules/kampf/logik';
import { tu } from '@/modules/kampf/aktionen';
import { weiter } from '@/modules/kampf/schritt';
import { httpAddress, type Leitung, type Leitungszustand, stuecke, verbinde, wsAddress } from './sync';
import { type Ansage, type ChatMsg, RECHTE, type Runde, type Teile, type Wunsch } from './typen';

/** The game master's side of a round: the only place that applies wishes and the only one that sends projections. */
export const useNetz = create<{ zustand: Leitungszustand | 'aus'; abgeloest: boolean }>(() => ({ zustand: 'aus', abgeloest: false }));
let leitung: Leitung | null = null;

/** Changes the round without losing what another message changed at the same time. */
export const aendereRunde = (fn: (r: Runde) => Runde) => db.transaction('rw', db.kv, async () => { const r = (await db.kv.get(RUNDE))?.value as Runde | undefined; if (!r) return; const n = fn(r); if (n !== r) await db.kv.put({ key: RUNDE, value: n }); });
const sage = (an: string | string[], d: Ansage, merken?: string) => leitung?.send({ t: 'an', an, d, merken }) ?? false;

// ------------------------------------------------------------------ actions of the game master
const local = (h: string) => /^(localhost|127\.|\[::1\])/.test(h);
/** Asks the relay whether it is there. Throws a sentence for the user. */
export async function starteRunde(server: string) {
  const base = httpAddress(server);
  let info: any = null;
  try { info = await (await fetch(`${base}/api/status`, { signal: AbortSignal.timeout(4000) })).json(); } catch { /* below */ }
  if (info?.app !== 'hoellenfeuerclub-runde') throw new Error(server ? `Unter ${server} antwortet kein Runden-Server.` : 'Diese Seite kommt nicht vom Runden-Server.');
  const adresse = local(new URL(base).host) ? info.adressen?.[0] ?? base : base, alt = await getSetting<Runde | null>(RUNDE, null), cid = campaignId();
  const same = alt?.campaignId === cid && alt?.code ? alt : null;
  await db.kv.put({ key: RUNDE, value: { aktiv: true, start: Date.now(), code: same?.code ?? '', secret: same?.secret ?? '', server, adresse, campaignId: cid, freieWahl: same?.freieWahl ?? true, rechte: same?.rechte ?? RECHTE, teilnehmer: same?.teilnehmer ?? {}, umfrage: null } satisfies Runde });
}
export async function beendeRunde() { leitung?.send({ t: 'schliessen' }); await aendereRunde((r) => ({ ...r, aktiv: false, code: '', secret: '', teilnehmer: {}, umfrage: null })); await db.kv.bulkDelete([CHAT, ZETTEL, ANTRAEGE]); await vergissBilder(); }
export const beitrittsAdresse = (r: Runde) => `${r.adresse ?? httpAddress(r.server)}/#/spieler/${r.code}`;
/** A fresh key for the QR code. The old one stops working. */
export const zeigeFern = () => aendereRunde((r) => ({ ...r, fernKey: neuerSchluessel() }));
export const verbergeFern = () => aendereRunde((r) => (r.fernKey ? { ...r, fernKey: null } : r));
export const fernAdresse = (r: Runde) => `${r.adresse ?? httpAddress(r.server)}/#/spieler/${r.code}/fern/${r.fernKey}`;
export async function wirfRaus(id: string) { leitung?.send({ t: 'raus', id }); await aendereRunde((r) => { const { [id]: _, ...rest } = r.teilnehmer; return { ...r, teilnehmer: rest }; }); await vergissBilder(id); }
export async function schreibe(text: string, an?: string | null, von = 'leitung', name = 'Spielleitung') {
  const t = text.trim().slice(0, 500);
  if (!t) return;
  await db.transaction('rw', db.kv, async () => { const old = ((await db.kv.get(CHAT))?.value ?? []) as ChatMsg[]; await db.kv.put({ key: CHAT, value: [...old, { id: newId(), at: Date.now(), von, name, an: an || null, text: t }].slice(-300) }); });
}
export const rufeAlle = (text = 'Alle an den Tisch!') => sage('*', { a: 'ruf', id: newId(), text });
/** Shows a handout to one person and lets their hero keep it. */
export async function gibZettel(id: string, handoutId: Id) {
  const r = await getSetting<Runde | null>(RUNDE, null), c = r?.teilnehmer[id]?.characterId;
  if (c) await updateEntity(handoutId, (e) => { e.knownBy = [...new Set([...(e.knownBy ?? []), c])]; });
  await db.kv.put({ key: ZETTEL, value: { ...(await getSetting<Record<string, any>>(ZETTEL, {})), [id]: { id: handoutId, at: Date.now() } } });
}

// ------------------------------------------------------------------ collecting
async function sammle(): Promise<Quelle | null> {
  const runde = await getSetting<Runde | null>(RUNDE, null);
  if (!runde) return null;
  const stage = await getSetting<StageState>('stage', STAGE_DEFAULT), cid = runde.campaignId ?? '';
  const [own, monsters, campaign, stageEntity, map, combat, roll, rolls, chat, zettel, spiel, antraege, vor, portraets] = await Promise.all([
    db.entities.where('campaignId').equals(cid).toArray() as Promise<Entity<any>[]>, openMonsters(cid), db.entities.get(cid), stage.entityId ? db.entities.get(stage.entityId) : undefined, stage.mode === 'karte' && stage.mapId ? db.entities.get(stage.mapId) : undefined,
    laufenderKampf(runde.campaignId, stage.mapId), getSetting(WURF, null), getSetting<any[]>(WUERFE, []), getSetting<ChatMsg[]>(CHAT, []), getSetting<Quelle['zettel']>(ZETTEL, {}), stage.mode === 'spiel' ? loadTable(runde.campaignId) : null, getSetting<Antrag[]>(ANTRAEGE, []), runde.initiative ? db.entities.get(runde.initiative) : undefined, getSetting<Record<string, Bildwunsch>>(PORTRAETS, {}),
  ]);
  const entities: Entity<any>[] = [...own, ...monsters], welt = stage.mode === 'welt' ? await ladeWelt(stage.welt?.mapId, campaign as Entity<'campaign'> | undefined, own) : null;
  const all = entities.filter((e) => e.kind === 'character' && !e.deletedAt), party: Id[] = campaign?.data.party ?? [], characters = party.length ? all.filter((c) => party.includes(c.id)) : all;
  // goods on the counter come from the library: without them the price lacks its category and an unidentified thing would show its real name
  const itemIds = [...new Set([...characters.flatMap((c) => [...(c.data.inventory ?? []), ...(c.data.spells ?? []).map((s: any) => ({ itemId: s.spellId }))]), ...((stageEntity?.kind === 'shop' && (stageEntity as Entity<any>).data.stock) || [])].map((i: any) => i.itemId).filter(Boolean))] as Id[];
  const items = new Map((await db.entities.bulkGet(itemIds)).filter(Boolean).map((e) => [e!.id, e!]));
  const wesenIds = [...new Set([...characters.flatMap((c) => c.data.formen ?? []), ...own.filter((e) => e.kind === 'npc' && e.data.begleiter).map((e) => e.data.statblockId), ...(map?.data.tokens ?? []).filter((t: any) => t.begleiterVon).map((t: any) => t.entityId)].filter(Boolean))] as Id[];
  const wesen = new Map((await db.entities.bulkGet(wesenIds)).filter((e) => e?.kind === 'monster').map((e) => [e!.id, e as Entity<any>]));
  // pictures for figures without an own one
  const bilder = new Map<Id, Id>();
  for (const x of [...(map?.data.tokens ?? []), ...characters]) {
    if (x.image) continue;
    const e = x.entityId ? await db.entities.get(x.entityId) : x.data ? x : undefined, fid = x.figureId ?? e?.data?.figureId, f = fid ? await db.entities.get(fid) : undefined;
    const pic = x.data ? f?.data?.portraitAsset ?? f?.data?.tokenAsset : (!x.figureId || x.figureId === e?.data?.figureId ? e?.data?.face : undefined) ?? f?.data?.tokenAsset ?? e?.image ?? f?.data?.portraitAsset;
    if (pic) bilder.set(x.id, pic);
  }
  const fern = fernVon(runde) ? { runde, campaign, stage, combat, maps: entities.filter((e) => e.kind === 'map' && !e.deletedAt), bloecke: await ladeBloecke(combat) } : undefined;
  const vorbereitung = vor?.kind === 'combat' && !vor.deletedAt && vor.data.status === 'vorbereitung' ? (vor as Entity<'combat'>) : undefined;
  return { antraege, portraets, vorbereitung, fern, runde, stage, campaign, stageEntity, map: map as any, combat, roll, rolls, entities, characters, items, chat, bilder, zettel, spiel, welt, wesen };
}

// ------------------------------------------------------------------ picture of the map with the darkness baked in
const hash = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const gebacken = new Map<Id, Blob>();
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
async function backe(e: Entity<'map'>): Promise<{ bild: Id | null; erkundet?: (p: Pt) => boolean }> {
  const m: MapData = e.data, bits = m.vision ? readExplored(m.fog?.explored, m.w, m.h) : null, cols = Math.ceil(m.w) * SAMPLES;
  const erkundet = bits ? (p: Pt) => !!bits[Math.floor(p[1] * SAMPLES) * cols + Math.floor(p[0] * SAMPLES)] : undefined;
  if (!m.background?.assetId && !m.fog?.enabled && !m.vision) return { bild: null };
  const id = `k-${hash(JSON.stringify([e.id, m.background, m.w, m.h, m.fog, m.vision && [m.tokens.filter((t) => t.side === 'held'), m.walls, m.lights, m.ambient]]))}`;
  if (!gebacken.has(id)) {
    const px = Math.min(m.cell || 70, 2048 / Math.max(m.w, m.h)), c = canvas(m.w * px, m.h * px), g = c.getContext('2d')!;
    g.fillStyle = m.background?.color ?? '#2a2433'; g.fillRect(0, 0, c.width, c.height);
    const a = m.background?.assetId ? await db.assets.get(m.background.assetId) : undefined;
    if (a) { const url = URL.createObjectURL(a.blob); try { const img = new Image(); img.src = url; await img.decode(); g.drawImage(img, 0, 0, c.width, c.height); } catch { /* a broken picture stays a plain floor */ } URL.revokeObjectURL(url); }
    if (m.fog?.enabled) { const f = canvas(c.width, c.height), x = f.getContext('2d')!; x.scale(px, px); paintFog(x, m.fog, m.w, m.h); g.drawImage(f, 0, 0); }
    if (bits) {
      const s = canvas(cols, Math.ceil(m.h) * SAMPLES), x = s.getContext('2d')!, im = x.createImageData(s.width, s.height), v = viewersOf(m), l = shinesOf(m);
      for (let i = 0; i < bits.length; i++) im.data[i * 4 + 3] = visibleFor(v, l, m.ambient, ((i % cols) + 0.5) / SAMPLES, (Math.floor(i / cols) + 0.5) / SAMPLES) ? 0 : bits[i] ? 150 : 255;
      x.putImageData(im, 0, 0); g.drawImage(s, 0, 0, s.width / SAMPLES * px, s.height / SAMPLES * px);
    }
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.84));
    if (!blob) return { bild: null, erkundet };
    gebacken.set(id, blob);
    if (gebacken.size > 4) gebacken.delete(gebacken.keys().next().value!);
  }
  return { bild: id, erkundet };
}

// ------------------------------------------------------------------ the running round
export function starteLeitung(runde: Runde): () => void {
  let cur: Runde = runde, last: Quelle | null = null, timer: any = 0, over = false, queue: Promise<unknown> = Promise.resolve();
  let wurf: TeilFern['wurf'] = null;
  const sent = new Map<string, Map<string, string>>(), darf = new Map<string, Set<Id>>();

  const push = async () => {
    const q = last;
    if (!q || over) return;
    if (q.map && q.stage.mode === 'karte') { const b = await backe(q.map); q.kartenbild = b.bild; q.erkundet = b.erkundet; }
    for (const t of Object.values(q.runde.teilnehmer)) {
      if (!t.online) continue;
      const teile: Partial<Teile> = t.fern ? (q.fern ? { fern: fernFuer(q.fern, klangTeil(), wurf), fernwerte: q.fern.bloecke } : {}) : teileFuer(t.id, q), old = sent.get(t.id) ?? new Map<string, string>();
      sent.set(t.id, old); darf.set(t.id, t.fern ? new Set() : bilderIn(teile as Teile));
      for (const [key, v] of Object.entries(teile)) { const text = JSON.stringify(v); if (old.get(key) !== text && sage(t.id, { a: 'teil', key: key as any, v }, key)) old.set(key, text); }
    }
  };
  // browsers slow down timers of a hidden tab to one per minute, the group must not wait for that
  const jetzt = () => { queue = queue.then(push).catch((e) => console.error('Runde', e)); };
  const bald = () => { clearTimeout(timer); if (document.hidden) jetzt(); else timer = setTimeout(jetzt, 60); };
  const sub = liveQuery(sammle).subscribe({ next: (q) => { if (!q) return; last = q; cur = q.runde; bald(); }, error: (e) => console.error('Runde', e) });

  const schicke = async (id: string, ids: unknown) => {
    for (const a of (Array.isArray(ids) ? ids : []).slice(0, 60)) {
      if (typeof a !== 'string' || !darf.get(id)?.has(a)) continue;
      const blob = gebacken.get(a) ?? (await verkleinert(a));
      if (!blob) continue;
      const parts = await stuecke(blob);
      for (let i = 0; i < parts.length; i++) { while ((leitung?.backlog() ?? 0) > 2_000_000 && !over) await new Promise((r) => setTimeout(r, 40)); sage(id, { a: 'asset', id: a, type: blob.type, i, n: parts.length, b: parts[i] }); }
    }
  };
  const empfang = new Empfang();
  const nein = (id: string, text: string) => sage(id, { a: 'nein', text });
  const wunsch = async (von: string, w: Wunsch) => {
    const r = await getSetting<Runde | null>(RUNDE, null), t = r?.teilnehmer[von];
    if (!r || !t || !w || typeof w !== 'object') return;
    const rechte = rechteVon(r, t), held = t.characterId ? ((await db.entities.get(t.characterId)) as Entity<'character'> | undefined) : undefined, name = held?.name ?? t.name;
    if (w.a === 'fern') {
      if (!t.fern) { const alt = fernVon(r); await aendereRunde((x) => koppeln(x, von, w.key)); if (!fernVon(await getSetting<Runde | null>(RUNDE, null)) || !(await getSetting<Runde | null>(RUNDE, null))?.teilnehmer[von]?.fern) return void nein(von, 'Dieser Code gilt nicht mehr. Zeig am Rechner einen neuen.'); if (alt && alt.id !== von) leitung?.send({ t: 'raus', id: alt.id }); toast('Dein Handy ist jetzt die Fernbedienung.', { tone: 'gut' }); }
      sent.delete(von); bald(); return;
    }
    // the remote control asks for its own things only, and nobody else may
    if (t.fern) {
      if (w.a !== 'f' || !w.d) return;
      if (w.d.k === 'ruf') { rufeAlle(); return; }
      if (w.d.k === 'hand') { const id = String(w.d.id); await aendereRunde((x) => (x.teilnehmer[id] ? { ...x, teilnehmer: { ...x.teilnehmer, [id]: { ...x.teilnehmer[id], hand: null } } } : x)); return; }
      const no = await fernTat(r.campaignId, w.d, (x) => { wurf = x; bald(); }); if (no) nein(von, no);
      return;
    }
    switch (w.a) {
      case 'f': return;
      case 'hallo': sent.delete(von); bald(); return;
      case 'asset': void schicke(von, w.ids); return;
      case 'chat': await schreibe(String(w.text ?? ''), w.an === 'leitung' ? 'leitung' : null, von, t.name); return;
      case 'wurf': {
        if (!rechte.wuerfeln) return void nein(von, 'Gerade würfelt die Spielleitung.');
        const expr = String(w.expr ?? '');
        if (expr.length > 40 || !isDice(expr) || (expr.match(/\d+(?=[dw])/gi) ?? []).some((n) => Number(n) > 60)) return void nein(von, 'Diese Würfel kenne ich nicht.');
        roll(expr, { label: w.label ? String(w.label).slice(0, 60) : undefined, mode: w.mode === 'vorteil' || w.mode === 'nachteil' ? w.mode : 'normal', by: name, characterId: held?.id }); return;
      }
      case 'ping': case 'zug': {
        const stage = await getSetting<StageState>('stage', STAGE_DEFAULT), e = stage.mode === 'karte' && stage.mapId === w.mapId ? ((await db.entities.get(w.mapId)) as Entity<'map'> | undefined) : undefined;
        if (!e || typeof w.x !== 'number' || typeof w.y !== 'number') return;
        if (w.a === 'ping') { const p = { mapId: e.id, x: w.x, y: w.y, by: name }; emit('map.ping', p); if (typeof BroadcastChannel !== 'undefined') { const c = new BroadcastChannel('hfc-ping'); c.postMessage({ ...p, id: newId() }); c.close(); } return; }
        const folge = held && last ? gefolge(held.id, last, e) : [], mein = folge.find((f) => f.token?.id === w.tokenId);
        const tok = e.data.tokens.find((x) => x.id === w.tokenId && !!held && (x.entityId === held.id || !!mein)), kampf = await laufenderKampf(r.campaignId, e.id);
        const zurueck = (text: string) => { sent.get(von)?.delete('karte'); bald(); nein(von, text); };
        if (!tok || !held || !rechte.bewegen) return void zurueck('Diese Figur kannst du nicht bewegen.');
        const reach = mein ? reichweite(e.data, tok, gangVon(mein), kampf, true) : reichweite(e.data, tok, aufRoss(tok, held.data, folge), kampf), step = reach.max ? pruefeZug(mapForPlayers(e.data), [tok.x, tok.y], [w.x, w.y], reach.max) : null;
        if (!step) return void zurueck(reach.grund ?? 'So weit kommst du nicht.');
        await updateEntity<'map'>(e.id, (m) => { const x = m.data.tokens.find((y) => y.id === tok.id); if (x) { x.x = step.x; x.y = step.y; zieheMit(m.data.tokens, [x.id]); } }, { version: false });
        const f = kampf?.data.status === 'laeuft' ? kampf.data.combatants.find((c) => c.tokenId === tok.id || (!mein && c.entityId === held.id)) : undefined;
        if (kampf && f) await updateEntity<'combat'>(kampf.id, (k) => { const c = k.data.combatants.find((y) => y.id === f.id); if (c) c.used = { ...c.used, bewegung: (c.used?.bewegung ?? 0) + step.d * (e.data.grid.unit || 1.5) }; });
        emit('map.entered', { mapId: e.id, tokenId: tok.id, name: tok.name, x: step.x, y: step.y });
        const trap = (e.data.objects as MapObject[] | undefined)?.find((o) => o.type === 'falle' && (o.state ?? 'scharf') === 'scharf' && Math.hypot(o.x - step.x, o.y - step.y) < 0.9);
        if (trap) toast(`${tok.name} steht auf: ${trap.name}`, { tone: 'gefahr' });
        return;
      }
      case 'bogen': {
        if (!held || !rechte.bogen) return void nein(von, 'Deinen Bogen ändert gerade die Spielleitung.');
        const slots = werte(held, new Map())?.slots ?? [];
        let before = held.data.hp, old = held.data, after: CharacterData | undefined;
        await updateEntity<'character'>(held.id, (c) => { before = c.data.hp; old = structuredClone(c.data); const p = bogenAenderung(c.data, w.d, (l) => slots.find((s) => s.level === l)?.max ?? 0); if (p) Object.assign(c.data, p); after = c.data; });
        if (after) emitPowers(held, old, after);
        if (after && after.hp !== before) { const p = { entityId: held.id, name: held.name, amount: Math.abs(after.hp - before), hp: after.hp, maxHp: after.maxHp }; if (after.hp < before) emit('creature.damaged', p); else emit('creature.healed', p); }
        if (after) await ziehNach(held.id);
        return;
      }
      case 'tat': {
        if (!held || !rechte.kaempfen) return void nein(von, held ? 'Gerade kämpft die Spielleitung für dich.' : 'Wähle zuerst deine Figur.');
        // seen is what the last projection showed this player, nothing else can be aimed at
        const q = last, sicht = q ? teileFuer(von, q) : null, map = sicht?.karte ? ((await db.entities.get(sicht.karte.id)) as Entity<'map'> | undefined) : undefined, live = await laufenderKampf(r.campaignId, map?.id), kampf = map && live?.data.mapId && live.data.mapId !== map.id ? undefined : live, wuerde = werte(held, new Map([...(q?.items ?? [])]));
        const no = await tuTat(w, { von, held, werte: wuerde, kampf, map, sichtbar: new Set([...(sicht?.karte?.karte.data.tokens ?? []).map((k) => k.id), ...(sicht?.karte ? [] : (sicht?.buehne.combat?.order ?? []).map((c) => c.id))]) });
        if (no) nein(von, no); return;
      }
      case 'zugende': case 'vorrat': {
        if (!held || !rechte.kaempfen) return void nein(von, 'Gerade kämpft die Spielleitung für dich.');
        const stage = await getSetting<StageState>('stage', STAGE_DEFAULT), kampf = await laufenderKampf(r.campaignId, stage.mapId), ich = kampf?.data.combatants.find((c) => c.entityId === held.id);
        if (!kampf || !ich) return;
        if (w.a === 'vorrat') { if (['aktion', 'bonus', 'reaktion'].includes(w.was)) await tu(kampf.id, (s) => verbrauche(s, ich.id, w.was, !!w.an), { undo: false }); return; }
        if (kampf.data.status !== 'laeuft' || kampf.data.combatants[kampf.data.turn]?.id !== ich.id) return void nein(von, 'Du bist gerade nicht dran.');
        await weiter(kampf.data.mapId, kampf.id); return;
      }
      case 'initiative': {
        const kampf = held && r.initiative ? ((await db.entities.get(r.initiative)) as Entity<'combat'> | undefined) : undefined, ich = kampf?.data.status === 'vorbereitung' ? kampf.data.combatants.find((c) => c.entityId === held!.id) : undefined;
        if (!kampf || !held || !ich || ich.initiative !== null) return;
        const n = werte(held, last?.items ?? new Map())?.initiative ?? 0, wurf = roll(`1d20${n < 0 ? n : `+${n}`}`, { label: 'Initiative', by: held.name, characterId: held.id });
        await tu(kampf.id, (s) => setzeInitiative(s, ich.id, wurf.total), { undo: false }); return;
      }
      case 'bild': {
        // one word is enough, not one for each of thirty pieces
        const e = rechte.portraet ? await darfBild(held, String(w.fuer)) : null; if (!e) { if (w.i === 0) nein(von, rechte.portraet ? 'Wähle zuerst deine Figur.' : 'Bilder nimmt die Spielleitung gerade nicht an.'); return; }
        const fertig = empfang.add(von, w); if (!fertig || fertig.fuer !== e.id) return;
        const no = await legeVor({ id: fertig.id, von, spieler: t.name, fuer: e.id, name: e.name, cut: ausschnittAus(w.cut) }, fertig.blob); if (no) nein(von, no); return;
      }
      case 'gestalt': {
        if (!held || !rechte.bogen) return void nein(von, 'Deinen Bogen ändert gerade die Spielleitung.');
        if (w.id === null) { await werdeWieder(held.id); return; }
        const g = wildGrenzen(held.data), m = typeof w.id === 'string' && held.data.formen?.includes(w.id) ? ((await db.entities.get(w.id)) as Entity<'monster'> | undefined) : undefined;
        if (!g || m?.kind !== 'monster' || wildNein(m, g)) return void nein(von, 'Diese Gestalt kannst du nicht annehmen.');
        if (wildFrei(held.data) <= 0) return void nein(von, 'Du hast gerade keine Wilde Gestalt mehr übrig.');
        await werdeZu(held.id, m, { art: 'wild', stunden: g.stunden }); return;
      }
      case 'begleiter': {
        if (!held || !rechte.bogen) return void nein(von, 'Deinen Bogen ändert gerade die Spielleitung.');
        const e = (await db.entities.get(String(w.id))) as Entity<'npc'> | undefined, b = e?.kind === 'npc' && e.data.begleiter?.von === held.id ? e.data.begleiter : null, zahl = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(999, Math.round(v))) : 0);
        if (b) await aendereBegleiter(e!.id, { hp: Math.max(0, Math.min(b.maxHp, b.hp - zahl(w.schaden) + zahl(w.heilung))) });
        return;
      }
      case 'raetsel': {
        if (!rechte.raetseln) return void nein(von, 'Gerade löst jemand anderes das Rätsel.');
        const stage = await getSetting<StageState>('stage', STAGE_DEFAULT);
        if (stage.mode !== 'raetsel' || stage.entityId !== w.id) return;
        if (await playPuzzle(w.id, w.zug, name)) toast(`Die Gruppe hat das Rätsel gelöst, die letzte Hand hatte ${name}.`, { tone: 'gut' });
        return;
      }
      case 'spiel': {
        if (!rechte.spielen) return void nein(von, 'Gerade spielt die Spielleitung für dich.');
        const stage = await getSetting<StageState>('stage', STAGE_DEFAULT), t = stage.mode === 'spiel' ? await loadTable(r.campaignId) : null, platz = held && t?.id === w.id ? t.seats.find((x) => x.entityId === held.id) : undefined;
        if (t && platz && !(await playMove(r.campaignId, t.id, platz.id, w.zug))) nein(von, 'Das geht gerade nicht.');
        return;
      }
      case 'kauf': case 'gebot': {
        if (!rechte.handeln) return void nein(von, 'Gerade kauft jemand anderes ein.');
        if (!held) return void nein(von, 'Wähle zuerst deine Figur.');
        const stage = await getSetting<StageState>('stage', STAGE_DEFAULT);
        if (stage.mode !== 'laden' || stage.entityId !== w.id) return;
        if (w.a === 'gebot') { const no = typeof w.betrag === 'number' ? await heroBid(w.id, held, w.betrag) : 'Das ist kein Gebot.'; if (no) nein(von, no); return; }
        const x = await wish(w.id, w.ware, w.qty, held);
        if (x.no) nein(von, x.no); else if (x.bought) toast(`${held.name} kauft ${x.bought}.`, { tone: 'gut' });
        else if (x.asked) toast(`${held.name} möchte kaufen: ${x.asked}.`, { action: { label: 'Zum Laden', run: () => { location.hash = `#/m/handel/${w.id}`; } } });
        return;
      }
      case 'notiz': {
        if (!rechte.notizen) return void nein(von, 'Gemeinsame Notizen sind gerade gesperrt.');
        const text = String(w.text ?? '').trim().slice(0, 6000), titel = String(w.titel ?? '').trim().slice(0, 80) || text.slice(0, 40);
        if (text || titel) await createEntity('note', { name: titel, body: `${text}\n\n*Notiert von ${t.name}*`, campaignId: r.campaignId, visibility: 'players', tags: ['Spielernotiz'] });
        return;
      }
      default: {
        const party = last?.characters.map((c) => c.id) ?? [];
        await aendereRunde((x) => reduceRunde(x, von, w, party));
        if (w.a === 'hand' && w.an) toast(`${t.name} meldet sich.`);
      }
    }
  };

  const klang = useKlang.subscribe(() => { if (last?.fern) bald(); });
  const off = on('map.ping', (p) => { if (last?.stage.mode === 'karte' && last.stage.mapId === p.mapId) sage('*', { a: 'ping', mapId: p.mapId, x: p.x, y: p.y, by: p.by }); });
  const mine = verbinde({
    url: wsAddress(runde.server), hello: () => ({ t: 'raum', code: cur.code || undefined, secret: cur.secret || undefined }),
    onState: (zustand, ende) => useNetz.setState(ende ? { zustand: 'getrennt', abgeloest: true } : { zustand, abgeloest: false }),
    onMessage: (m) => {
      if (m.t === 'raum') { cur = { ...cur, code: m.code, secret: m.secret }; sent.clear(); void aendereRunde((r) => ({ ...r, code: m.code, secret: m.secret })); }
      else if (m.t === 'von') queue = queue.then(() => wunsch(m.von, m.d)).catch((e) => console.error('Wunsch', e));
      else if (m.t === 'spieler') void aendereRunde((r) => {
        const next = { ...r.teilnehmer };
        for (const t of Object.values(next)) next[t.id] = { ...t, online: false };
        for (const p of m.liste) { if (!p.online || !cur.teilnehmer[p.id]?.online) sent.delete(p.id); next[p.id] = { ...(next[p.id] ?? { characterId: null, bereit: false, hand: null, seit: Date.now() }), id: p.id, name: p.name, online: p.online }; }
        return { ...r, teilnehmer: next };
      });
    },
  });
  leitung = mine;
  return () => { over = true; clearTimeout(timer); sub.unsubscribe(); klang(); off(); mine.close(); if (leitung === mine) leitung = null; useNetz.setState({ zustand: 'aus', abgeloest: false }); };
}
/** Phones do not need the original of a 4000 px picture. */
async function verkleinert(id: Id, max = 1280): Promise<Blob | null> {
  const a = await db.assets.get(id);
  if (!a?.type.startsWith('image/')) return null;
  if (a.type === 'image/svg+xml' || a.blob.size < 160_000) return a.blob;
  try { const b = await createImageBitmap(a.blob), k = Math.min(1, max / Math.max(b.width, b.height)), c = canvas(b.width * k, b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); return await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.84)); } catch { return a.blob; }
}
