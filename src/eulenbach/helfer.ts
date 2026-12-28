import { readProject, type Stand } from './spielstand';

/**
 * Chrome and Edge keep one storage for all pages opened as a file. So this app can see what the old helper
 * saved in the same browser, and nobody has to export anything. It only reads, the helper stays as it is.
 */
const PREFIX = 'eulenbach3-', DB = 'eulenbach-v2';

function saved(): Record<string, string> {
  const ls: Record<string, string> = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(PREFIX)) ls[k] = localStorage.getItem(k) ?? ''; } } catch { /* storage is locked: then there is only the file */ }
  return ls;
}
const project = (ls: Record<string, string>, blobs: unknown[] = []) => readProject({ app: 'eulenbach-dm-helfer', ls, blobs });

/** Just having opened the helper once is no group: there must be a name, an own group or a started evening. */
export function findStand(ls = saved()): Stand | null {
  if (!Object.keys(ls).length) return null;
  const s = project(ls);
  let own = false; try { own = !!JSON.parse(ls[`${PREFIX}roster`] ?? 'null')?.on; } catch { /* broken entry */ }
  return own || s.scene > 0 || s.clues.length > 0 || Object.keys(s.notes).some((k) => s.notes[k].sum || s.notes[k].rest.length) || s.lost.length > 0 || s.heroes.some((h) => h.given || h.player) ? s : null;
}

/** Own pictures and sounds of the helper. A database that is not there is not created. */
async function blobs(): Promise<any[]> {
  try {
    if (!(await indexedDB.databases?.())?.some((d) => d.name === DB)) return [];
    const base = await new Promise<IDBDatabase>((done, fail) => { const r = indexedDB.open(DB); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
    try { return await new Promise((done, fail) => { const r = base.transaction('blobs').objectStore('blobs').getAll(); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); }); } finally { base.close(); }
  } catch { return []; }
}
const dataUrl = (b: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(b); });

/** The whole save as the export file would hold it. */
export async function takeStand(): Promise<Stand | null> {
  const ls = saved(); if (!findStand(ls)) return null;
  const media: unknown[] = [];
  for (const b of await blobs()) if (b?.blob instanceof Blob) try { media.push({ name: b.name, kind: b.kind, size: b.size, data: await dataUrl(b.blob) }); } catch { /* one broken file is no reason to lose the group */ }
  return project(ls, media);
}
