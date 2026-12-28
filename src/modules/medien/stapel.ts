import { create } from 'zustand';
import { createEntity, db, deleteEntity } from '@/core/db';
import { listEntities } from '@/core/hooks';
import { type FaceCut, guessCut, ownPicture, setPortrait } from '@/core/portrait';
import { campaignId } from '@/core/store';
import type { Entity, Id, Kind } from '@/core/types';
import type { Found } from './files';
import { matcher, nameFrom, type Treffer, type Wer } from './zuordnen';

/** A pile of portraits on its way to its people. It lives outside the page, so looking something up in between loses nothing. */
export interface Bild {
  id: string; file: File; folder?: string; name: string; thumb: string; w: number; h: number; cut: FaceCut;
  /** what the name of the file said; also the section the card stays in */ treffer: Treffer;
  ziel: Id | null; /** same person under another kind gets it as well */ auch: Id[]; /** all who could */ paar: Id[]; /** somebody new instead of `ziel` */ neu: string | null;
  an: boolean; stand: 'offen' | 'fertig' | 'fehler';
}
export const KINDS: Kind[] = ['character', 'npc', 'monster'];
interface Stapel {
  bilder: Bild[]; /** campaign the pile was matched against */ kampagne: Id | null; liest: [number, number] | null; schreibt: [number, number] | null; halt: boolean; /** files nobody could read */ kaputt: string[];
  /** last round, until it is taken back or the next one starts */ runde: { bilder: number; leute: number; neu: number; zurueck: () => Promise<void> } | null; fehler: string;
}
const EMPTY: Stapel = { bilder: [], kampagne: null, liest: null, schreibt: null, halt: false, kaputt: [], runde: null, fehler: '' };
export const useStapel = create<Stapel>(() => EMPTY);
const set = useStapel.setState, get = useStapel.getState;
const targets = (b: Bild): Id[] => (b.neu !== null ? [] : [b.ziel, ...b.auch].filter((x): x is Id => !!x));
export const ready = (b: Bild) => b.stand !== 'fertig' && b.an && (b.neu !== null ? !!b.neu.trim() : !!b.ziel);

/** Everybody a picture can belong to: this campaign and the library. */
async function everybody(): Promise<Entity<any>[]> { return listEntities(KINDS, campaignId()); }
const asWer = (e: Entity<any>): Wer => ({ id: e.id, kind: e.kind, name: e.name, bibliothek: e.campaignId === null, nickname: e.data.nickname });
export async function hasOwn(id: Id) { const e = await db.entities.get(id); return !!e && !!(await ownPicture(e)); }

async function read(file: File): Promise<Pick<Bild, 'thumb' | 'w' | 'h'>> {
  const img = await createImageBitmap(file), w = img.width, h = img.height, k = Math.min(1, 420 / Math.min(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); img.close();
  const b = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('leer'))), 'image/webp', 0.82)); return { thumb: URL.createObjectURL(b), w, h };
}
const same = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** One picture per person: whoever comes first in the list keeps the tick. */
function onlyOne(list: Bild[], winner?: string): Bild[] {
  const taken = new Set<Id>(), out = new Map<string, Bild>();
  for (const b of [...list].sort((x, y) => Number(y.id === winner) - Number(x.id === winner))) { const t = targets(b), clash = b.stand !== 'fertig' && b.an && t.some((x) => taken.has(x)); if (b.an && !clash && b.stand !== 'fertig') t.forEach((x) => taken.add(x)); out.set(b.id, clash ? { ...b, an: false } : b); }
  return list.map((b) => out.get(b.id)!);
}
async function match(list: Bild[]): Promise<Bild[]> {
  const people = await everybody(), find = matcher(people.map(asWer)), name = new Map(people.map((e) => [e.id, e.name])), own = new Map<Id, boolean>(), out: Bild[] = [];
  for (const b of list) {
    const t = find(b.file.name, b.folder), all = t.ids.slice(0, 1).concat(t.auch); for (const id of all) if (!own.has(id)) own.set(id, await hasOwn(id));
    out.push({ ...b, treffer: t, ziel: t.ids[0] ?? null, auch: t.auch, paar: t.auch, neu: null, an: t.art === 'sicher' && !all.some((id) => own.get(id)) });
  }
  // variants of one person lie next to each other, the newest first
  const key = (b: Bild) => (b.ziel ? name.get(b.ziel) ?? '' : b.name);
  return out.sort((a, b) => key(a).localeCompare(key(b), 'de') || b.file.lastModified - a.file.lastModified || b.name.localeCompare(a.name, 'de', { numeric: true }));
}
export async function addPictures(found: Found[]) {
  if (get().liest || get().schreibt) return;
  const old = get().bilder.filter((b) => b.stand !== 'fertig'), files = found.filter((f) => !f.file.name.startsWith('.') && (f.file.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(f.file.name)) && !old.some((b) => same(b.file, f.file)));
  forget(get().bilder.filter((b) => b.stand === 'fertig')); set({ bilder: old, runde: null, fehler: found.length && !files.length ? 'Darin war kein neues Bild.' : '', kaputt: [], kampagne: campaignId() });
  if (!files.length) return;
  const fresh: Bild[] = [], bad: string[] = []; let next = 0, done = 0; set({ liest: [0, files.length] });
  const lane = async () => { while (next < files.length) { const f = files[next++]; try { const r = await read(f.file); fresh.push({ id: crypto.randomUUID?.() ?? `${Date.now()}-${next}`, file: f.file, folder: f.folder, name: f.file.name, ...r, cut: guessCut(r.w, r.h), treffer: { ids: [], auch: [], art: 'niemand' }, ziel: null, auch: [], paar: [], neu: null, an: false, stand: 'offen' }); } catch { bad.push(f.file.name); } set({ liest: [++done, files.length] }); } };
  try { await Promise.all([lane(), lane()]); const m = await match(fresh); set((s) => ({ bilder: onlyOne([...s.bilder, ...m]), kaputt: bad })); } finally { set({ liest: null }); }
}
/** Another campaign has other people. */
export async function rematch() { const c = campaignId(); if (get().kampagne === c || !get().bilder.length || get().schreibt || get().liest) return; const open = get().bilder.filter((b) => b.stand !== 'fertig'), m = await match(open); set((s) => ({ kampagne: c, runde: null, bilder: onlyOne([...s.bilder.filter((b) => b.stand === 'fertig'), ...m]) })); }

const change = (id: string, p: Partial<Bild>) => set((s) => ({ bilder: onlyOne(s.bilder.map((b) => (b.id === id ? { ...b, ...p } : b)), id) }));
export const tick = (id: string, an: boolean) => change(id, { an });
export const recut = (id: string, cut: FaceCut) => change(id, { cut });
export const setNew = (id: string, neu: string | null) => change(id, { neu, an: neu !== null, ...(neu !== null ? { auch: [], paar: [] } : {}) });
export const startNew = (b: Bild) => setNew(b.id, nameFrom(b.name));
export const setAlso = (id: string, auch: Id[]) => change(id, { auch });
/** Chosen by hand counts, also when somebody has a picture already. */
export async function setTarget(id: string, ziel: Id | null) {
  const e = ziel ? await db.entities.get(ziel) : undefined, auch = e?.campaignId ? (await everybody()).filter((x) => x.id !== ziel && x.campaignId === e.campaignId && x.kind !== e.kind && x.name.trim().toLowerCase() === e.name.trim().toLowerCase()).map((x) => x.id) : [];
  change(id, { ziel, auch, paar: auch, neu: null, an: !!ziel });
}
function forget(l: Bild[]) { for (const b of l) URL.revokeObjectURL(b.thumb); }
export function drop(id: string) { forget(get().bilder.filter((b) => b.id === id)); set((s) => ({ bilder: s.bilder.filter((b) => b.id !== id) })); }
export function clearAll() { if (get().liest || get().schreibt) return; forget(get().bilder); set(EMPTY); }
export const stop = () => set({ halt: true });

/** Ticked pictures go to their people, one after the other. One broken picture does not stop the rest, a full disk does. */
export async function assign() {
  const todo = get().bilder.filter(ready); if (!todo.length || get().schreibt || get().liest) return;
  const undo: (() => Promise<unknown>)[] = [], done: string[] = []; let people = 0, fresh = 0;
  set({ schreibt: [0, todo.length], halt: false, runde: null, fehler: '' });
  const mark = (id: string, stand: Bild['stand']) => set((s) => ({ bilder: s.bilder.map((b) => (b.id === id ? { ...b, stand } : b)) }));
  for (const [i, b] of todo.entries()) {
    if (get().halt) break;
    const mine: (() => Promise<unknown>)[] = [];
    try {
      let ids = targets(b);
      if (b.neu !== null) { const e = await createEntity('npc', { name: b.neu.trim(), campaignId: get().kampagne }); mine.push(() => deleteEntity(e.id)); ids = [e.id]; }
      for (const id of ids) mine.push(await setPortrait(id, b.file, b.cut));
      undo.push(...mine); done.push(b.id); people += ids.length; if (b.neu !== null) fresh++; mark(b.id, 'fertig');
    } catch (x) {
      for (const u of mine.reverse()) await u().catch(() => {}); mark(b.id, 'fehler'); // half a job is worse than none
      if (/quota/i.test(`${(x as Error)?.name} ${(x as Error)?.message}`)) { set({ fehler: 'Der Speicher des Browsers ist voll. Unter Medien kannst du Unbenutztes löschen und dann hier weitermachen.' }); break; }
      set({ fehler: 'Einige Bilder ließen sich nicht speichern. Sie liegen noch hier.' });
    }
    set({ schreibt: [i + 1, todo.length] });
  }
  const zurueck = async () => { for (const u of undo.reverse()) await u(); set((s) => ({ runde: null, bilder: s.bilder.map((b) => (done.includes(b.id) ? { ...b, stand: 'offen' as const } : b)) })); };
  set({ schreibt: null, halt: false, runde: done.length ? { bilder: done.length, leute: people, neu: fresh, zurueck } : null });
}
