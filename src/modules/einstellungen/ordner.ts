import { on } from '@/core/bus';
import { db, getSetting, setSetting } from '@/core/db';
import { backupName, collect, markBackup, toZip } from './sicherung';

/** Automatic backup into a folder of the computer (File System Access API: Chrome and Edge). */
export const FOLDER = 'sicherung:ordner', FOLDER_LAST = 'sicherung:ordner-zuletzt';
export const folderSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;
type Handle = FileSystemDirectoryHandle & { queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>; requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState> };
export const folder = () => getSetting<Handle | null>(FOLDER, null);
export async function chooseFolder() {
  const h = await (window as any).showDirectoryPicker({ id: 'hfc-sicherung', mode: 'readwrite' });
  await setSetting(FOLDER, h);
  return h as Handle;
}
export const folderState = async (h: Handle) => { try { return await h.queryPermission({ mode: 'readwrite' }); } catch { return 'denied' as PermissionState; } };
/** One file per day. `ask` only inside a click. */
export async function backupToFolder(ask = false): Promise<boolean> {
  const h = await folder();
  if (!h) return false;
  if ((await folderState(h)) !== 'granted' && !(ask && (await h.requestPermission({ mode: 'readwrite' })) === 'granted')) return false;
  const file = await h.getFileHandle(backupName('Höllenfeuerclub', 'zip'), { create: true });
  const w = await file.createWritable();
  await w.write(toZip(await collect(null)) as Uint8Array<ArrayBuffer>);
  await w.close();
  await setSetting(FOLDER_LAST, Date.now());
  await markBackup();
  return true;
}
export function watchFolder() {
  if (!folderSupported()) return;
  const quiet = () => backupToFolder().catch((e) => console.warn('Sicherung in den Ordner', e));
  on('session.ended', () => void quiet());
  setTimeout(async () => { if ((await db.kv.get(FOLDER)) && Date.now() - (await getSetting(FOLDER_LAST, 0)) > 86_400_000) void quiet(); }, 30_000);
}
