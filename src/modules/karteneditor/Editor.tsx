import type { Entity } from '@/core/types';
export default function Editor({ map }: { map: Entity<'map'> }) { return <p>{map.name}</p>; }
