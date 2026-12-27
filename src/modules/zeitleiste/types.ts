import type { IconType } from '@/core/registry';
import type { Entity, WorldEventData } from '@/core/types';
import Scroll from '~icons/game-icons/scroll-unfurled';
import Swords from '~icons/game-icons/crossed-swords';
import Volcano from '~icons/game-icons/volcano';
import Camp from '~icons/game-icons/campfire';
import Glass from '~icons/game-icons/hourglass';
import Feast from '~icons/game-icons/party-popper';
import Era from '~icons/game-icons/sands-of-time';

export interface TypeInfo { id: WorldEventData['type']; one: string; icon: IconType; color: string }
export const TYPES: TypeInfo[] = [
  { id: 'geschichte', one: 'Geschichte', icon: Scroll, color: 'var(--gold)' }, { id: 'krieg', one: 'Krieg', icon: Swords, color: 'var(--blut)' }, { id: 'katastrophe', one: 'Katastrophe', icon: Volcano, color: 'var(--glut)' },
  { id: 'gruppe', one: 'Tat der Gruppe', icon: Camp, color: 'var(--gruenspan)' }, { id: 'geplant', one: 'Geplant', icon: Glass, color: 'var(--amethyst)' }, { id: 'feiertag', one: 'Fest', icon: Feast, color: 'var(--arkan)' },
];
export const typeInfo = (e: Entity<'event'>): TypeInfo => (e.data.era ? { id: 'geschichte', one: 'Epoche', icon: Era, color: e.data.color ?? 'var(--gold)' } : TYPES.find((t) => t.id === e.data.type) ?? TYPES[0]);
export const ERA_COLORS = [{ value: 'var(--gold)', label: 'Gold' }, { value: 'var(--blut)', label: 'Blut' }, { value: 'var(--gruenspan)', label: 'Grünspan' }, { value: 'var(--arkan)', label: 'Eis' }, { value: 'var(--amethyst)', label: 'Amethyst' }, { value: 'var(--glut)', label: 'Glut' }];
