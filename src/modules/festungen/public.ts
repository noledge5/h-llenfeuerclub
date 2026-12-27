import type { Entity } from '@/core/types';
import type { PublicStronghold } from '@/core/visibility';
/** What anybody sees from the road. */
export function publicStronghold(e: Entity<any> | undefined): PublicStronghold | undefined { if (e?.kind !== 'stronghold' || e.deletedAt) return undefined; const d = e.data; return { id: e.id, name: e.name, type: d.type, motto: d.motto, color: d.color, besieged: !!d.siege, buildings: (d.buildings ?? []).filter((b: any) => b.level > 0).map((b: any) => ({ type: b.type, level: b.level, damage: b.damage || undefined })) }; }
