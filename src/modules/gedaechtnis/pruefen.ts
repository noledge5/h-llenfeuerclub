import { DAY, formatDuration as span } from '@/core/clock';
import type { Entity, Id } from '@/core/types';
import { chain, type File, lastSeen, plain, planned, sentences, weightOf } from './akte';

export type FindingKind = 'widerspruch' | 'faden' | 'vergessen';
/** What one tap can put right. Everything else is only a link: the game master decides. */
export type Remedy = { do: 'geschehen' | 'bekannt' | 'zurueckholen'; id: Id; label: string } | { do: 'abhaken'; id: Id; item: Id; label: string };
export interface Finding {
  /** the same as long as the reason is the same, so that "put away" lasts */
  id: string; rule: string; kind: FindingKind; /** 3 = breaks the next session, 1 = good to know */ weight: 1 | 2 | 3;
  title: string; text: string; ids: Id[];
  quote?: { text: string; from: string }; remedy?: Remedy;
}
export const RULES: Record<string, string> = {
  tot: 'Verstorbene, die noch etwas tun', ort: 'An zwei Orten zugleich', frist: 'Verstrichene Fristen', zeit: 'Ereignisse in falscher Zeit', fertig: 'Quests mit falschem Stand', leer: 'Verweise auf Gelöschtes', doppelt: 'Doppelte Namen und Einzelstücke', bekannt: 'Geheimes, das schon bekannt ist',
  liegt: 'Quests, die liegen bleiben', eilig: 'Fristen, die bald enden', folge: 'Folgen aus gespielten Szenen', punkt: 'Offene Punkte in erledigten Szenen', stufe: 'Erreichte Schwellen ohne Folge', versprechen: 'Versprechen und Schulden', frage: 'Offene Fragen aus Berichten', handout: 'Handouts, die niemand bekam', warten: 'Wartende Vorschläge',
  lange: 'Personen, die lange fehlen', nie: 'Personen ohne Auftritt',
};
const PROMISE = /(?<!\p{L})(versproch\p{L}*|versprich\p{L}*|verspreche\p{L}*|versprach\p{L}*|versprechen|schulde[tn]?|geschworen|schwör\p{L}*|schwor\p{L}*|gelobt|zugesagt|ehrenwort|steht in der schuld)(?!\p{L})/iu;
const OPEN = /^(offen geblieben|offen|offene frage|noch offen|ungeklärt|unklar)\s*:\s*/i;
/** "2 Tage 5 Std." already ends with a full stop. */
const formatDuration = (m: number) => span(m).replace(/\.$/, '');
const and = (a: string[]) => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`);
const times = (n: number) => (n === 1 ? 'einer Sitzung' : `${['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'][n] ?? n} Sitzungen`);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** After so many sessions somebody counts as lost from sight: young campaigns are shorter. */
export const patienceOf = (f: File, chosen?: number | null) => chosen || (f.played.length < 5 ? 2 : 3);
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/** Fields that point to another entry, with the word for the message. */
const REFS: Record<string, [string, string][]> = {
  quest: [['giverId', 'Auftraggeber'], ['placeId', 'Ort'], ['factionId', 'Fraktion'], ['characterId', 'Figur']], scene: [['placeId', 'Ort'], ['mapId', 'Karte'], ['encounterId', 'Begegnung'], ['npcIds', 'Person']], npc: [['placeId', 'Wohnort'], ['factionId', 'Fraktion']], faction: [['leaderId', 'Anführung'], ['seatId', 'Sitz']],
  shop: [['ownerId', 'Inhaber'], ['placeId', 'Ort']], event: [['placeId', 'Ort']], place: [['parentId', 'übergeordneter Ort'], ['mapId', 'Karte']], stronghold: [['placeId', 'Ort'], ['factionId', 'Fraktion']], ship: [['captainId', 'Kapitän'], ['placeId', 'Ort']], session: [['sceneIds', 'Szene']], encounter: [['mapId', 'Karte']],
};

export function check(f: File, o: { patience?: number | null; off?: string[] } = {}): Finding[] {
  const out: Finding[] = [], off = new Set(o.off ?? []), { all, by, now } = f, name = (id?: Id | null) => by.get(id ?? '')?.name ?? '';
  const add = (rule: string, kind: FindingKind, weight: 1 | 2 | 3, ids: (Id | null | undefined)[], title: string, text: string, x: Partial<Finding> & { mark?: string } = {}) => { if (off.has(rule)) return; const { mark, ...rest } = x, real = [...new Set(ids.filter((i): i is Id => !!i))]; out.push({ id: [rule, ...real, ...(mark ? [hash(mark)] : [])].join(':'), rule, kind, weight, title, text, ids: real, ...rest }); };
  const of = <K extends Entity['kind']>(k: K) => all.filter((e) => e.kind === k) as Entity<K>[], quests = of('quest'), scenes = of('scene'), npcs = of('npc'), live = quests.filter((q) => ['geruecht', 'offen', 'aktiv'].includes(q.data.status));
  const over = new Set(of('adventure').filter((a) => a.data.status === 'fertig').map((a) => a.id)), open = scenes.filter((s) => !s.data.done && !over.has(s.data.adventureId ?? '')), soon = new Set(f.next?.data.sceneIds ?? []);

  // ---- contradictions
  for (const n of npcs.filter((x) => x.data.status === 'tot')) {
    for (const q of live) if (q.data.giverId === n.id) add('tot', 'widerspruch', 3, [n.id, q.id], `${n.name} ist tot und hat noch einen Auftrag offen`, `„${q.name}“ wartet auf eine Belohnung, die niemand mehr auszahlt. Wer übernimmt?`);
    for (const s of open) if (s.data.npcIds?.includes(n.id)) add('tot', 'widerspruch', soon.has(s.id) ? 3 : 2, [n.id, s.id], `${n.name} ist tot und steht in „${s.name}“`, `Die Szene kommt noch${soon.has(s.id) ? ', sogar in der nächsten Sitzung' : ''}. Als Geist, als Rückblende, oder tritt jemand anders auf?`);
    for (const x of of('faction')) if (x.data.leaderId === n.id) add('tot', 'widerspruch', 2, [n.id, x.id], `${n.name} ist tot und führt weiter „${x.name}“`, 'Wer rückt nach, und wer hätte gern?');
    for (const x of all) { const d = x.data, role = x.kind === 'shop' && d.ownerId === n.id ? 'steht noch im Laden' : x.kind === 'ship' && d.captainId === n.id ? 'steht noch am Steuer von' : x.kind === 'stronghold' && ([...(d.staff ?? []).map((s: any) => s.npcId), ...(d.troops ?? []).map((t: any) => t.commanderId)].includes(n.id)) ? 'dient noch in' : ''; if (role) add('tot', 'widerspruch', 2, [n.id, x.id], `${n.name} ist tot und ${role} „${x.name}“`, 'Wer macht die Arbeit jetzt?'); }
    for (const w of of('warrant')) if ((w.data as any).whoId === n.id && (w.data as any).state === 'offen') add('tot', 'widerspruch', 1, [n.id, w.id], `${n.name} ist tot und wird noch gesucht`, 'Der Steckbrief hängt weiter aus.');
  }
  for (const s of open.filter((x) => soon.has(x.id) && x.data.placeId)) for (const id of s.data.npcIds ?? []) {
    const n = by.get(id) as Entity<'npc'> | undefined; if (!n?.data.placeId || n.data.status === 'tot') continue;
    const home = n.data.placeId, here = chain(f, s.data.placeId), usual = [home, ...(n.data.schedule ?? []).map((x) => x.placeId)];
    if (!usual.some((p) => p && (here.includes(p) || chain(f, p).includes(s.data.placeId!)))) add('ort', 'widerspruch', 1, [n.id, s.id], `${n.name} müsste an zwei Orten sein`, `„${s.name}“ spielt in ${name(s.data.placeId)}, laut Eintrag ist ${n.name} in ${name(home)}. Unterwegs, oder stimmt der Wohnort nicht mehr?`, { mark: home });
  }
  for (const q of live) {
    const need = q.data.goals.filter((g) => !g.optional), left = (q.data.deadline ?? Infinity) - now;
    if (left < 0) add('frist', 'widerspruch', 3, [q.id], `Die Frist von „${q.name}“ ist vorbei`, `Seit ${formatDuration(-left)}. ${q.data.consequence ? `Vorgesehene Folge: ${plain(q.data.consequence)}` : 'Eine Folge steht noch nicht im Auftrag.'}`);
    else if (left < 3 * DAY) add('eilig', 'faden', 3, [q.id], `„${q.name}“ läuft bald ab`, `Noch ${formatDuration(left)}. ${q.data.consequence ? `Sonst: ${plain(q.data.consequence)}` : ''}`.trim());
    if (need.length && need.every((g) => g.done)) add('fertig', 'widerspruch', 2, [q.id], `„${q.name}“ ist geschafft, aber nicht abgeschlossen`, 'Alle nötigen Ziele sind abgehakt. Erfahrung und Belohnung fehlen noch.');
  }
  for (const q of quests) if (q.data.status === 'erledigt') { const rest = q.data.goals.filter((g) => !g.done && !g.optional); if (rest.length) add('fertig', 'widerspruch', 1, [q.id], `„${q.name}“ ist erledigt, ${count(rest.length, 'Ziel fehlt', 'Ziele fehlen')}`, `Nicht abgehakt: ${and(rest.map((g) => `„${g.text}“`))}.`); }
  for (const e of of('event')) {
    if (['geplant', 'feiertag'].includes(e.data.type) && !e.data.done && (e.data.endTime ?? e.data.time) < now) add('zeit', 'widerspruch', 2, [e.id], `„${e.name}“ hätte schon stattfinden müssen`, `Vor ${formatDuration(now - e.data.time)} Spielzeit. Ist es passiert, ausgefallen oder verschoben?`, { remedy: { do: 'geschehen', id: e.id, label: 'Ist geschehen' } });
    if (e.data.done && e.data.time > now) add('zeit', 'widerspruch', 1, [e.id], `„${e.name}“ ist geschehen, liegt aber in der Zukunft`, `Laut Kalender erst in ${formatDuration(e.data.time - now)}.`);
    if (e.data.endTime && e.data.endTime < e.data.time) add('zeit', 'widerspruch', 1, [e.id], `„${e.name}“ endet vor dem Anfang`, 'Anfang und Ende sind vertauscht.');
  }
  for (const e of all) for (const [field, word] of REFS[e.kind] ?? []) for (const id of [e.data[field]].flat()) { const lost = id && f.gone.get(id); if (lost && !(e.kind === 'session' && e.data.status === 'fertig')) add('leer', 'widerspruch', 2, [e.id, lost.id], `„${e.name}“ verweist auf etwas Gelöschtes`, `${word}: „${lost.name}“ liegt im Papierkorb.`, { remedy: { do: 'zurueckholen', id: lost.id, label: 'Zurückholen' } }); }
  const names = new Map<string, Entity<any>[]>(); for (const e of all) if (['npc', 'place', 'faction', 'lore', 'character'].includes(e.kind)) { const k = e.name.trim().toLowerCase(); names.set(k, [...(names.get(k) ?? []), e]); }
  for (const [k, l] of names) if (k && l.length > 1) add('doppelt', 'widerspruch', 1, l.map((e) => e.id), `${count(l.length, 'Eintrag heißt', 'Einträge heißen')} „${l[0].name}“`, 'Verknüpfungen im Text treffen nur einen davon.');
  const holders = new Map<Id, Entity<any>[]>(); for (const c of of('character')) for (const i of c.data.inventory ?? []) if (i.itemId) holders.set(i.itemId, [...new Set([...(holders.get(i.itemId) ?? []), c])]);
  for (const [id, l] of holders) { const it = by.get(id); if (l.length > 1 && it && (['legendaer', 'artefakt'].includes(it.data.rarity) || it.data.category === 'quest')) add('doppelt', 'widerspruch', 2, [id, ...l.map((c) => c.id)], `„${it.name}“ gibt es nur einmal, ${and(l.map((c) => c.name))} tragen es`, 'Wer hat es wirklich?'); }
  // secret by its entry, but already met or named in a text the group reads
  const named = new Map<Id, string[]>();
  for (const e of all) { if (e.visibility !== 'players') continue; const text = e.kind === 'session' ? e.data.recap : e.kind === 'handout' ? e.data.text : e.body; for (const m of String(text ?? '').matchAll(/\[\[([^\]|]+)/g)) for (const id of f.mentions(`[[${m[1]}]]`)) if (id !== e.id && !named.get(id)?.includes(e.name)) named.set(id, [...(named.get(id) ?? []), e.name]); }
  for (const e of all) {
    if (e.visibility !== 'dm' || e.knownBy?.length || !['npc', 'faction', 'place', 'item', 'lore'].includes(e.kind)) continue; const at = e.kind === 'npc' ? lastSeen(f, e.id) : -1, texts = named.get(e.id) ?? []; if (at < 0 && !texts.length) continue;
    add('bekannt', 'widerspruch', texts.length ? 2 : 1, [e.id], at >= 0 ? `Die Gruppe hat ${e.name} schon getroffen` : `${e.name} ist geheim, steht aber in öffentlichem Text`, `${at >= 0 ? `In Sitzung ${f.played[at].data.number}. ` : ''}${texts.length ? `Der Name steht in ${and(texts.slice(0, 3).map((t) => `„${t}“`))}${texts.length > 3 ? ' und mehr' : ''}. ` : ''}Für die Gruppe ist der Eintrag trotzdem gesperrt.`, { remedy: { do: 'bekannt', id: e.id, label: 'Der Gruppe bekannt machen' } });
  }

  // ---- loose threads
  const n = f.played.length, patience = patienceOf(f, o.patience), sessionAt = (t: number) => f.played.filter((s) => (s.data.startedAt ?? s.data.date ?? Infinity) <= t).length;
  for (const q of live) { const touched = Math.max(sessionAt(q.createdAt), q.updatedAt - q.createdAt > 60_000 ? sessionAt(q.updatedAt) : 0, lastSeen(f, q.id) + 1), idle = n - touched; if (idle >= patience) add('liegt', 'faden', q.data.type === 'haupt' ? 3 : 2, [q.id, q.data.giverId], q.data.status === 'geruecht' ? `Dem Gerücht „${q.name}“ ist niemand nachgegangen` : `„${q.name}“ liegt seit ${times(idle)}`, `${q.data.goals.find((g) => !g.done) ? `Als Nächstes: ${q.data.goals.find((g) => !g.done)!.text}.` : ''} Wieder aufgreifen, verfallen lassen, oder erledigt es jemand anders?`.trim(), { mark: String(touched) }); }
  for (const s of scenes.filter((x) => x.data.done && !over.has(x.data.adventureId ?? ''))) {
    for (const c of s.data.checklist ?? []) if (!c.done) add('punkt', 'faden', 2, [s.id], c.text, `Blieb offen, als „${s.name}“ erledigt war.`, { mark: c.id + c.text, remedy: { do: 'abhaken', id: s.id, item: c.id, label: 'Ist erledigt' } });
    const to = s.data.next.map((x) => by.get(x.to)).filter((x) => x && !x.data.done); if (s.data.consequence && to.length) add('folge', 'faden', to.some((x) => soon.has(x!.id)) ? 2 : 1, [s.id, to[0]!.id], plain(s.data.consequence), `Folge aus „${s.name}“, wichtig für „${to[0]!.name}“.`, { mark: s.data.consequence });
    for (const h of of('handout')) if (h.visibility === 'dm' && !h.knownBy?.length && (h.links.some((l) => l.to === s.id) || s.links.some((l) => l.to === h.id))) add('handout', 'faden', 2, [h.id, s.id], `„${h.name}“ hat niemand bekommen`, `Das Handout gehört zu „${s.name}“, und die ist schon gespielt.`);
  }
  for (const t of of('tracker')) for (const x of t.data.thresholds ?? []) if (!x.done && t.data.value >= x.at && t.data.value > 0) add('stufe', 'faden', 3, [t.id], x.text, `„${t.name}“ steht bei ${t.data.value}, diese Folge war für ${x.at} vorgesehen.`, { mark: `${x.at}${x.text}` });
  const told: { text: string; from: string; ids: Id[] }[] = [];
  for (const p of npcs) for (const m of p.data.memories ?? []) told.push(...sentences(m.text).map((text) => ({ text, from: `${p.name} erinnert sich`, ids: [p.id] })));
  for (const s of f.played) told.push(...sentences(s.data.recap).map((text) => ({ text, from: `Bericht zu Sitzung ${s.data.number}`, ids: [s.id, ...[...f.mentions(text)].filter((i) => by.get(i)?.kind === 'npc').slice(0, 2)] })));
  for (const l of f.log) if (l.type === 'note.logged') { const col = f.played.findIndex((s) => l.at >= (s.data.startedAt ?? Infinity) && l.at <= (s.data.endedAt ?? Infinity)), s = f.played[col]; told.push(...sentences(l.text ?? l.payload?.text).map((text) => ({ text, from: s ? `Notiz aus Sitzung ${s.data.number}` : 'Notiz im Protokoll', ids: [...f.mentions(text)].slice(0, 2).concat(s ? [s.id] : []) }))); }
  for (const c of of('character')) for (const j of c.data.journal ?? []) told.push(...sentences(j.text).map((text) => ({ text, from: `Tagebuch von ${c.name}`, ids: [c.id] })));
  for (const t of told) {
    if (OPEN.test(t.text)) { const q = t.text.replace(OPEN, ''); add('frage', 'faden', 2, t.ids, q[0]?.toUpperCase() + q.slice(1), 'Diese Frage hat noch niemand beantwortet.', { mark: q, quote: { text: t.text, from: t.from } }); }
    else if (PROMISE.test(t.text)) { const who = t.ids.map((i) => by.get(i)).find((e) => e?.kind === 'npc'); add('versprechen', 'faden', 2, t.ids, who ? `Ein Versprechen, das ${who.name} nicht vergisst` : 'Ein Versprechen steht im Raum', 'Eingelöst, gebrochen oder noch offen?', { mark: t.text, quote: { text: t.text, from: t.from } }); }
  }
  for (const a of (f.campaign.data.accounts ?? []) as any[]) if (a.kind === 'schuld' && a.amount > 0 && a.due) { const days = a.due - Math.floor(now / DAY); if (days <= 21) add('versprechen', days < 0 ? 'widerspruch' : 'faden', days < 0 ? 3 : 1, [a.withId], days < 0 ? `Die Schuld „${a.name}“ ist überfällig` : `„${a.name}“ will in ${count(days, 'Tag', 'Tagen')} zurückgezahlt sein`, `${a.amount} Gold${a.withId && by.has(a.withId) ? ` an ${name(a.withId)}` : ''}. ${a.note ? `${a.note}.` : ''}`.trim(), { mark: a.id }); }
  const wait = of('proposal').filter((p) => p.data.status === 'offen'); if (wait.length) add('warten', 'faden', 1, [], `${count(wait.length, 'Vorschlag wartet', 'Vorschläge warten')} auf dein Ja`, and(wait.slice(0, 3).map((p) => `„${p.name}“`)) + (wait.length > 3 ? ' und mehr.' : '.'), { mark: wait.map((p) => p.id).sort().join() });

  // ---- lost from sight
  if (n) for (const p of npcs.filter((x) => x.data.status !== 'tot' && !planned(f, x.id)).sort((a, b) => weightOf(f, b.id) - weightOf(f, a.id))) {
    const at = lastSeen(f, p.id), idle = n - 1 - at, inOpen = open.find((s) => s.data.npcIds?.includes(p.id)), strong = [...(p.data.memories ?? [])].sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))[0];
    if (at >= 0 && idle >= patience) add('lange', 'vergessen', weightOf(f, p.id) > 9 ? 2 : 1, [p.id], `${p.name} fehlt seit ${times(idle)}`, `Zuletzt in Sitzung ${f.played[at].data.number}. ${p.data.goals ? `Ziel: ${plain(p.data.goals)}.` : ''} ${inOpen ? `Vorgesehen in „${inOpen.name}“.` : ''}`.replace(/\s+/g, ' ').replace(/\.\./g, '.').trim(), { mark: String(at), quote: strong ? { text: strong.text, from: `${p.name} erinnert sich` } : undefined });
    else if (at < 0 && p.visibility === 'players' && !inOpen && sessionAt(p.createdAt) <= n - patience) add('nie', 'vergessen', 1, [p.id], `${p.name} ist noch nie aufgetreten`, `Die Gruppe kennt den Namen, in keiner Szene ist ein Auftritt vorgesehen. ${p.data.goals ? `Ziel: ${plain(p.data.goals)}.` : ''}`.trim());
  }
  const rank = { widerspruch: 0, faden: 1, vergessen: 2 };
  const seen = new Set<string>(); return out.filter((x) => !seen.has(x.id) && seen.add(x.id)).sort((a, b) => rank[a.kind] - rank[b.kind] || b.weight - a.weight);
}

/** People of the next session, with what one should know about them again. */
export function returning(f: File) {
  if (!f.next) return []; const ids = new Set((f.next.data.sceneIds ?? []).flatMap((s) => by(f, s)?.data.npcIds ?? []) as Id[]);
  return [...ids].map((id) => f.by.get(id) as Entity<'npc'>).filter(Boolean).map((p) => ({ npc: p, at: lastSeen(f, p.id), quote: [...(f.seen.get(p.id) ?? [])].reverse().find((a) => a.how === 'bericht')?.quote, memory: [...(p.data.memories ?? [])].sort((a, b) => b.time - a.time)[0]?.text }));
}
const by = (f: File, id: Id) => f.by.get(id);
