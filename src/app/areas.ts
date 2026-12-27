import Throne from '~icons/game-icons/stone-throne';
import Quill from '~icons/game-icons/quill-ink';
import Globe from '~icons/game-icons/globe-ring';
import Anvil from '~icons/game-icons/anvil-impact';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Books from '~icons/game-icons/bookshelf';
import type { IconType } from '@/core/registry';
import type { AreaId } from '@/core/types';

export const AREA_ICONS: Record<AreaId, IconType> = { zentrale: Throne, planen: Quill, welt: Globe, erstellen: Anvil, spielen: Dice, bibliothek: Books };
