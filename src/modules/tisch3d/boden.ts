import type { Id, MapData } from '@/core/types';
import { modelOf } from './dinge';

const done = new Map<Id, Promise<string | undefined>>();
/**
 * The picture of a map without the things that stand on it as bodies, otherwise every table would lie painted under itself.
 * Only for maps of the map editor, which keep their layers. The rest shows its picture as it is.
 */
export function bareGround(m: MapData): Promise<string | undefined> {
  const id = m.background?.assetId; if (!id || m.editor?.v !== 1 || m.editor.backdrop || !m.editor.stamps?.some((s: any) => modelOf(s.t))) return Promise.resolve(undefined);
  let p = done.get(id); if (p) return p;
  p = (async () => {
    const [{ readDoc }, { fontsReady, renderAll }, { makeCanvas }] = await Promise.all([import('@/modules/karteneditor/model'), import('@/modules/karteneditor/render/compose'), import('@/modules/karteneditor/render/ink')]); await fontsReady();
    const d = readDoc(m.editor, m), k = Math.min(72, m.cell || 72, 4096 / Math.max(d.w, d.h)), [c, x] = makeCanvas(d.w * k, d.h * k); renderAll(x, { ...d, stamps: d.stamps.filter((s) => !modelOf(s.t)) }, k);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.92)); c.width = 0; return blob ? URL.createObjectURL(blob) : undefined;
  })().catch(() => undefined);
  done.set(id, p); if (done.size > 6) { const [k, old] = done.entries().next().value!; done.delete(k); void old.then((u) => u && URL.revokeObjectURL(u)); }
  return p;
}
