import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import type { Id, Token } from '@/core/types';

/** The picture a token shows: its own, the round one of its figure, or that of the person or monster behind it. */
export async function tokenPicture(t: Pick<Token, 'image' | 'figureId' | 'entityId'>): Promise<Id | null> {
  if (t.image) return t.image;
  const e = t.entityId ? await db.entities.get(t.entityId) : undefined, fid = t.figureId ?? (e?.data as any)?.figureId, f = fid ? await db.entities.get(fid) : undefined;
  // an own picture of somebody wins over the painted figure, unless the token was given another figure
  if (e && (e.data as any).face && (!t.figureId || t.figureId === (e.data as any).figureId)) return (e.data as any).face;
  return (f?.data as any)?.tokenAsset ?? e?.image ?? (f?.data as any)?.portraitAsset ?? null;
}
export const useTokenPicture = (t: Pick<Token, 'image' | 'figureId' | 'entityId'>) => useLiveQuery(() => tokenPicture(t), [t.image, t.figureId, t.entityId]);
