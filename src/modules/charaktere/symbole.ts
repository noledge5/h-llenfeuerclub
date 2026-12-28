import Barbar from '~icons/game-icons/crossed-axes';
import Barde from '~icons/game-icons/lyre';
import Kleriker from '~icons/game-icons/holy-symbol';
import Druide from '~icons/game-icons/oak-leaf';
import Kaempfer from '~icons/game-icons/swordman';
import Moench from '~icons/game-icons/fist';
import Paladin from '~icons/game-icons/templar-shield';
import Waldlaeufer from '~icons/game-icons/bow-arrow';
import Schurke from '~icons/game-icons/hooded-assassin';
import Zauberer from '~icons/game-icons/fire-spell-cast';
import Hexenmeister from '~icons/game-icons/warlock-eye';
import Magier from '~icons/game-icons/wizard-staff';
import Held from '~icons/game-icons/visored-helm';
import Drache from '~icons/game-icons/spiked-dragon-head';
import Zwerg from '~icons/game-icons/dwarf-face';
import Elf from '~icons/game-icons/woman-elf-face';
import Gnom from '~icons/game-icons/bad-gnome';
import Goliath from '~icons/game-icons/giant';
import Halbling from '~icons/game-icons/footprint';
import Mensch from '~icons/game-icons/person';
import Ork from '~icons/game-icons/orc-head';
import Tiefling from '~icons/game-icons/devil-mask';
import type { IconType } from '@/core/registry';
import { classRule } from './daten/klassen';

const C: Record<string, any> = { barbar: Barbar, barde: Barde, kleriker: Kleriker, druide: Druide, kaempfer: Kaempfer, moench: Moench, paladin: Paladin, waldlaeufer: Waldlaeufer, schurke: Schurke, zauberer: Zauberer, hexenmeister: Hexenmeister, magier: Magier };
const EXTRA: Record<string, any> = { drache: Drache, zwerg: Zwerg, elf: Elf, gnom: Gnom, goliath: Goliath, halbling: Halbling, mensch: Mensch, ork: Ork, tiefling: Tiefling };
/** Symbols to choose from for own classes and species. */
export const SYMBOLS: [string, IconType][] = [...Object.entries(C), ...Object.entries(EXTRA), ['eigen', Held]];
const symbol = (key?: string) => (key ? C[key] ?? EXTRA[key] : undefined);
export const classIcon = (id?: string): IconType => { const r = classRule(id); return C[r?.id ?? ''] ?? symbol(r?.icon) ?? Held; };
/** One colour per class, used for portrait frames and party bars. */
const FARBEN: Record<string, string> = { barbar: '#e2683c', barde: '#d98ad0', kleriker: '#f0d58a', druide: '#8fc06a', kaempfer: '#c9a27a', moench: '#6cc3c0', paladin: '#ffd36b', waldlaeufer: '#6fae7f', schurke: '#a9a3bd', zauberer: '#ff7a5c', hexenmeister: '#b48aff', magier: '#8fb6ff' };
export const COLORS = Object.values(FARBEN);
export const classColor = (id?: string) => { const r = classRule(id); return FARBEN[r?.id ?? ''] ?? r?.color ?? '#e5bd68'; };
export const speciesIcon = (id: string, icon?: string): IconType => { const own = icon && symbol(icon); if (own) return own; if (icon) id = icon; const k: [string, any][] = [['drache', Drache], ['zwerg', Zwerg], ['halbling', Halbling], ['halbelf', Elf], ['halbork', Ork], ['elf', Elf], ['gnom', Gnom], ['goliath', Goliath], ['mensch', Mensch], ['ork', Ork], ['tiefling', Tiefling]]; return (k.find(([x]) => id.includes(x))?.[1] ?? Held) as IconType; };
