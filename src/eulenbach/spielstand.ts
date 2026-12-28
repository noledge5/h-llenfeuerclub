import { saveAsset } from '@/core/assets';
import { createEntity } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import type { Library } from './index';
import { DAWN, make, NOW } from './basis';
import { scaled } from './gegner';
import { LANTERN } from './geschichte';
import { CLASSES, gear, hero, heroFigure, plan, type Plan, sheetText, SPECIES, TEMPLATE_KEY, templatePlan, TEMPLATES } from './helden';

/** Reads the project file of the old helper ("Projekt exportieren"). Pure, the file is never trusted. */
const KEY = 'eulenbach3-', DATA_URL = /^data:(image|audio)\/[\w.+-]+[;,]/;
/** In the words of the helper. `asPlayed` gives the words for the table. */
export interface SavedHero { key: string; given: string; player?: string; male?: boolean; summary: string; plan: Plan; body?: string; gold: number; items: string[]; hp?: number }
/** A name whose class is no longer in the group: the helper keeps names by class and forgets them when the group changes. */
export interface LostName { role: string; given: string; player?: string }
export interface Media { name: string; kind: string; data: string; size: number }
export interface Stand { savedAt?: number; heroes: SavedHero[]; lost: LostName[]; scene: number; clues: string[]; checks: number[]; notes: Record<string, { sum: string; rest: [string, string][] }>; log: { at: number; session: string; text: string }[]; flickers: number; twin: boolean; fighting?: string; media: Media[]; maps: number }

const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown, min: number, max: number, or: number) => { const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN; return Number.isFinite(n) && v !== '' ? Math.min(max, Math.max(min, Math.round(n))) : or; };
/** "Held oder Heldin" of the helper: the same words in the male form. */
const MALE: Record<string, string> = { Kämpferin: 'Kämpfer', Schurkin: 'Schurke', Magierin: 'Magier', Bardin: 'Barde', Waldläuferin: 'Waldläufer', Barbarin: 'Barbar', Druidin: 'Druide', Hexenmeisterin: 'Hexenmeister', Klerikerin: 'Kleriker', Mönchin: 'Mönch', Paladinin: 'Paladin', Zauberin: 'Zauberer', Zwergin: 'Zwerg', Elfin: 'Elf', Hochelfin: 'Hochelf', Gnomin: 'Gnom', Waldgnomin: 'Waldgnom', Orkin: 'Ork', Tieflingin: 'Tiefling', Drachenblütige: 'Drachenblütiger', Soldatin: 'Soldat', Unterhalterin: 'Unterhalter', Bäuerin: 'Bauer', Scharlatanin: 'Scharlatan', Einsiedlerin: 'Einsiedler', Weise: 'Weiser', Vagabundin: 'Vagabund', Adlige: 'Adliger', Kriminelle: 'Krimineller', Händlerin: 'Händler', Akolythin: 'Akolyth' };
export const maleForm = (t: string) => t.replace(/[A-Za-zÄÖÜäöüß]+/g, (w) => MALE[w] ?? w);
const NOTES: [string, string][] = [['loot', 'Beute und Belohnungen'], ['open', 'Offene Spuren und Fragen'], ['fb', 'Was sagen die Kinder?'], ['next', 'Für nächstes Mal']];

function heroesOf(get: (k: string) => unknown): SavedHero[] {
  const roster = obj(get('roster')), players = obj(get('players')), inv = obj(get('inv')), fight = arr(obj(get('combat')).list), list = arr(roster.list).filter((e) => CLASSES[e?.cls] && SPECIES[e?.sp]).slice(0, 12);
  const of = (key: string, p: Plan, summary: string, body?: string): SavedHero => {
    const who = obj(players[key]), bag = obj(inv[key]), items = Array.isArray(bag.items) ? bag.items.map((x: unknown) => str(x, 120)).filter(Boolean).slice(0, 80) : p.items, c = fight.find((x) => x?.hero && (x.name === key || x.id === key));
    return { key, given: str(who.hero, 60), player: str(who.player, 60) || undefined, male: who.g === 'm', summary, plan: p, body, gold: num(bag.gold, 0, 1_000_000, p.gold), items, hp: c ? num(c.hp, 0, p.hp, p.hp) : undefined };
  };
  if (roster.on && list.length) {
    const total: Record<string, number> = {}, seen: Record<string, number> = {}; for (const e of list) total[e.cls] = (total[e.cls] ?? 0) + 1;
    return list.map((e) => { seen[e.cls] = (seen[e.cls] ?? 0) + 1; const C = CLASSES[e.cls]; return of(C.name + (total[e.cls] > 1 ? ` ${seen[e.cls]}` : ''), plan(e.cls, e.sp, e.pack === 'B' ? 'B' : 'A')!, `${SPECIES[e.sp].label} · ${C.bg} · ${C.role}`); });
  }
  const only = arr(roster.only), some = TEMPLATES.filter((t) => only.includes(t.n));
  return (!roster.on && some.length >= 3 ? some : TEMPLATES).map((t) => of(t.n, templatePlan(t), t.s, sheetText(t)));
}

export function asPlayed(h: SavedHero) {
  const form = h.male ? maleForm : (t: string) => t, role = form(h.key);
  return { role, name: h.given.trim() || role, summary: form(h.summary), plan: { ...h.plan, background: form(h.plan.background) }, body: h.male ? h.body?.replace(/^- ([^:\n]{1,39}):/gm, (_, a: string) => `- ${maleForm(a)}:`) : h.body };
}
/** Names go back to a hero of the same class ("Magierin" to "Magierin 1"), if nobody stands there yet. The rest is offered. */
function findLost(heroes: SavedHero[], players: Record<string, any>): LostName[] {
  const cls = (k: string) => k.replace(/ \d+$/, ''), keys = new Set(heroes.map((h) => h.key)), lost: LostName[] = [];
  for (const [key, v] of Object.entries(players).slice(0, 60)) {
    const who = obj(v), given = str(who.hero, 60), player = str(who.player, 60) || undefined; if (keys.has(key) || (!given && !player)) continue;
    const h = heroes.find((x) => cls(x.key) === cls(key) && !x.given && !x.player);
    if (h) Object.assign(h, { given, player, male: h.male || who.g === 'm' }); else lost.push({ role: (who.g === 'm' ? maleForm : String)(cls(key)).slice(0, 40), given, player });
  }
  return lost;
}

export function readStand(text: string): Stand {
  let j: unknown; try { j = JSON.parse(text); } catch { throw new Error('Das ist keine Projektdatei aus dem DM-Helfer.'); }
  return readProject(j);
}
export function readProject(raw: unknown): Stand {
  const j = obj(raw);
  if (j.app !== 'eulenbach-dm-helfer') throw new Error('Das ist keine Projektdatei aus dem DM-Helfer. Du bekommst sie dort unter Vorbereiten mit „Projekt exportieren“.');
  const ls = obj(j.ls), get = (k: string): unknown => { try { return JSON.parse(ls[KEY + k]); } catch { return undefined; } };
  const fight = obj(get('combat')), lantern = obj(fight.lantern), clues = obj(get('clues')), checks = obj(get('check')), notes = obj(get('notes'));
  const heroes = heroesOf(get), lost = findLost(heroes, obj(get('players')));
  return {
    savedAt: Date.parse(str(j.saved)) || undefined, heroes, lost, scene: num(get('scene'), 0, 8, 0), clues: Object.keys(clues).filter((k) => clues[k] === true), checks: Object.keys(checks).filter((k) => checks[k] === true).map(Number),
    notes: Object.fromEntries(['1', '2', '3'].map((s) => [s, obj(notes[s])] as const).map(([s, n]) => [s, { sum: str(n.sum), rest: NOTES.map(([k, label]): [string, string] => [label, str(n[k])]).filter(([, t]) => t) }])),
    // older versions kept dice rolls as HTML strings, those say nothing afterwards
    log: arr(get('log')).filter((l) => l && typeof l === 'object' && str(l.x)).map((l) => ({ at: num(l.t, 0, 9e15, 0), session: String(l.s), text: str(l.x, 400) })),
    flickers: num(lantern.out, 0, 4, 0), twin: get('twin') === true || lantern.max === 4,
    fighting: fight.active ? str(fight.name, 80) || 'Kampf' : undefined, maps: Object.values(obj(get('maps'))).filter((m: any) => m?.img).length,
    media: arr(j.blobs).filter((b) => DATA_URL.test(b?.data ?? '')).map((b) => ({ name: str(b.name, 120) || 'Ohne Namen', kind: str(b.kind, 20), data: b.data as string, size: num(b.size, 0, 9e12, 0) })),
  };
}

/** ingame time when each scene begins */
const TIMES = [NOW, NOW + 90, NOW + 210, DAWN, DAWN + 120, DAWN + 180, DAWN + 210, DAWN + 240, DAWN + 720];
const SESSION = [1, 1, 1, 2, 2, 3, 3, 3, 3];
/** Puts the save into the fresh adventure. Pure: the same rows with the state of your evenings. */
export function applyStand(rows: Entity<any>[], s: Stand, lib: Library): Entity<any>[] {
  const old = new Set(rows.filter((e) => e.kind === 'character').flatMap((e) => [e.id, e.data.figureId])), party = s.heroes.map((h, i) => {
    const p = asPlayed(h), template = TEMPLATE_KEY[h.key]?.[0], id = template && h.body ? template : `eul-held-${i + 1}`;
    const e = hero(id, p.name, p.plan, { summary: p.summary, body: p.body, player: h.player?.trim() || undefined }, lib);
    e.data.inventory = gear(h.items, lib.ids, h.plan.weapons); e.data.coins = { gm: h.gold, sm: 0, km: 0 }; if (h.hp !== undefined) e.data.hp = h.hp;
    if (h.male) e.data.classes = e.data.classes.map((c) => ({ ...c, name: maleForm(c.name) }));
    return e;
  });
  const n = party.length, begun = s.scene > 0 || s.clues.length > 0, clues = new Set(s.clues), played = (id: string) => { const m = id.match(/^eul-szene-(\d)$/); return !!m && +m[1] < s.scene; }, late = SESSION[s.scene];
  const names = s.heroes.map((h) => h.player?.trim()).filter((x): x is string => !!x);
  const out = rows.filter((e) => !old.has(e.id)).map((e): Entity<any> => {
    const d = (patch: Record<string, any>, more: Partial<Entity<any>> = {}) => ({ ...e, ...more, data: { ...e.data, ...patch } });
    if (e.kind === 'campaign') return d({ party: party.map((h) => h.id), partySize: n, time: TIMES[s.scene], progress: Math.round((s.scene / 8) * 100), ...(begun ? { currentSceneId: `eul-szene-${s.scene}`, locationId: rows.find((x) => x.id === `eul-szene-${s.scene}`)!.data.placeId } : {}) });
    if (e.kind === 'scene') return d({ done: played(e.id), checklist: (e.data.checklist ?? []).map((c: any) => ({ ...c, done: clues.has(c.id) })) });
    if (e.kind === 'adventure') return begun ? d({ status: 'laeuft' }) : e;
    if (e.kind === 'encounter') { const foes = e.data.foes.map((f: any) => ({ ...f, count: scaled(f.count, f.monsterId, n) })); return n === 5 ? e : d({ foes }, { summary: `${e.summary} · angepasst auf ${n} ${n === 1 ? 'Heldin' : 'Heldinnen'}: ${foes.map((f: any) => `${f.count} × ${rows.find((m) => m.id === f.monsterId)!.name}`).join(', ')}` }); }
    if (e.kind === 'session') { const k = e.data.number as number; return d({ status: k < late ? 'fertig' : 'geplant', participants: names, recap: s.notes[k]?.sum ?? '' }); }
    if (e.kind === 'quest') return s.scene >= 2 ? d({ status: 'aktiv', goals: e.data.goals.map((g: any) => ({ ...g, done: g.id === 'spuren' ? s.scene > 2 || clues.size >= 3 : g.id === 'turm' ? s.scene > 3 : false })) }) : e;
    if (e.id === LANTERN) return d({ max: s.twin ? 4 : 3, value: Math.min(s.flickers, s.twin ? 4 : 3) });
    if (e.id === 'eul-tracker-feuerring') return s.scene > 2 ? d({ value: 1, thresholds: e.data.thresholds.map((t: any) => (t.at === 1 ? { ...t, done: true } : t)) }) : e;
    if (e.kind === 'event' && !e.data.done && s.scene > 0) return d({ done: true });
    if (e.kind === 'todo') return s.checks.includes(+e.id.replace('eul-aufgabe-', '')) ? d({ done: true }) : e;
    return e;
  });
  const clock = (t: number) => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const notes = [1, 2, 3].flatMap((k) => {
    const mine = s.notes[k]?.rest ?? [], log = s.log.filter((l) => l.session === String(k)); if (!mine.length && !log.length) return [];
    return [make('note', `eul-notiz-sitzung-${k}`, { name: `Meine Notizen zu Sitzung ${k}`, tags: ['Aus dem DM-Helfer'], body: [...mine.map(([label, t]) => `## ${label}\n\n${t}`), ...(log.length ? [`## Logbuch\n\n${log.map((l) => `- ${l.at ? `${clock(l.at)}: ` : ''}${l.text}`).join('\n')}`] : [])].join('\n\n'), data: {}, links: [{ to: `eul-sitzung-${k}`, rel: 'Zu' }] })];
  });
  return [...out, ...party, ...party.map((h, i) => heroFigure(h, i + 11, s.heroes[i].male)), ...notes];
}

/** What will be there afterwards, and what stays in the helper. For the preview. */
export function summary(s: Stand, sceneName: string): { yes: string[]; no: string[] } {
  const notes = Object.values(s.notes).filter((n) => n.sum || n.rest.length).length, pics = s.media.filter((m) => m.data.startsWith('data:image')).length, sounds = s.media.length - pics, count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return {
    yes: [`Stand: Szene „${sceneName}“`, ...(s.clues.length ? [`${count(s.clues.length, 'gefundener Hinweis', 'gefundene Hinweise')}`] : []), 'Inventar und Gold jeder Heldin', ...(s.heroes.length !== 5 ? [`Gegnerzahlen, angepasst auf ${count(s.heroes.length, 'Heldin', 'Heldinnen')}`] : []), ...(notes ? [`Notizen zu ${count(notes, 'Sitzung', 'Sitzungen')}`] : []), ...(s.log.length ? [`Logbuch mit ${count(s.log.length, 'Eintrag', 'Einträgen')}`] : []), ...(s.twin ? ['Zwillingslaterne brennt'] : []), ...(pics ? [`${count(pics, 'eigenes Bild', 'eigene Bilder')} (unter Medien)`] : []), ...(sounds ? [`${count(sounds, 'eigener Ton', 'eigene Töne')} (im Klangpult)`] : [])],
    no: [...(s.fighting ? [`Der laufende Kampf „${s.fighting}“. Nur die Trefferpunkte der Heldinnen kommen mit`] : []), ...(s.maps ? ['Eigene Karten als Spielfeld. Ihre Bilder liegen danach unter Medien'] : []), 'Aufgedeckter Nebel und die Plätze der Spielmarken', 'Eigene Einstellungen für Licht und Ton je Szene'],
  };
}
/** Own pictures and sounds. They are kept once, even if the same file is taken over again. */
export async function takeMedia(s: Stand, campaign: Id): Promise<number> {
  let bad = 0;
  for (const m of s.media) try {
    const blob = await (await fetch(m.data)).blob(), image = blob.type.startsWith('image/'), asset = await saveAsset(blob, { name: m.name, tags: ['eulenbach'], folder: 'Aus dem DM-Helfer' });
    if (!image) await createEntity('sound', { name: m.name, campaignId: campaign, source: 'eigen', data: { type: 'datei', assetId: asset.id, channel: m.kind === 'music' ? 'musik' : m.kind === 'atmo' ? 'umgebung' : 'effekt', slot: null, volume: 1 } });
  } catch { bad++; }
  return bad;
}
