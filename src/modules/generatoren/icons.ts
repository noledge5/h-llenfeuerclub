import type { IconType } from '@/core/registry';
import type { Group } from './meta';
import Ages from '~icons/game-icons/ages';
import Backpack from '~icons/game-icons/knapsack';
import Beer from '~icons/game-icons/beer-stein';
import Boss from '~icons/game-icons/daemon-skull';
import Brain from '~icons/game-icons/brain';
import Castle from '~icons/game-icons/castle';
import Conflict from '~icons/game-icons/crossed-swords';
import Crown from '~icons/game-icons/crown';
import Curse from '~icons/game-icons/evil-eyes';
import Dream from '~icons/game-icons/night-sleep';
import Door from '~icons/game-icons/door';
import Dungeon from '~icons/game-icons/dungeon-gate';
import Envelope from '~icons/game-icons/envelope';
import Eyes from '~icons/game-icons/hooded-figure';
import Faction from '~icons/game-icons/vertical-banner';
import Holy from '~icons/game-icons/holy-symbol';
import Jigsaw from '~icons/game-icons/jigsaw-piece';
import Masks from '~icons/game-icons/drama-masks';
import Meal from '~icons/game-icons/meal';
import Pendant from '~icons/game-icons/gem-pendant';
import Person from '~icons/game-icons/person';
import Plague from '~icons/game-icons/plague-doctor-profile';
import Quill from '~icons/game-icons/quill-ink';
import Scroll from '~icons/game-icons/tied-scroll';
import SecretBook from '~icons/game-icons/secret-book';
import Ship from '~icons/game-icons/galleon';
import Shop from '~icons/game-icons/trade';
import Shout from '~icons/game-icons/shouting';
import Star from '~icons/game-icons/cursed-star';
import Sun from '~icons/game-icons/sun-cloud';
import Swirl from '~icons/game-icons/magic-swirl';
import Talk from '~icons/game-icons/talk';
import Tavern from '~icons/game-icons/tavern-sign';
import Tome from '~icons/game-icons/book-cover';
import TreasureMap from '~icons/game-icons/treasure-map';
import Treasure from '~icons/game-icons/open-treasure-chest';
import Trap from '~icons/game-icons/wolf-trap';
import Village from '~icons/game-icons/village';
import Volcano from '~icons/game-icons/volcano';
import Wolf from '~icons/game-icons/wolf-head';

export const GEN_ICON: Record<string, IconType> = {
  npc: Person, name: Quill, persoenlichkeit: Masks, hintergrund: Ages, geruecht: Talk, geheimnis: SecretBook, beleidigung: Shout,
  taverne: Tavern, speisekarte: Meal, gericht: Beer, dorf: Village, stadt: Castle, koenigreich: Crown, religion: Holy, fraktion: Faction, haendler: Shop, schiff: Ship,
  abenteuer: TreasureMap, quest: Scroll, dungeon: Dungeon, raum: Door, boss: Boss, begegnung: Wolf, hinterhalt: Eyes, falle: Trap, raetsel: Jigsaw, konflikt: Conflict,
  schatz: Treasure, gegenstand: Pendant, taschen: Backpack, buch: Tome, brief: Envelope,
  wildmagie: Swirl, 'magie-ereignis': Star, fluch: Curse, traum: Dream, wetter: Sun, naturereignis: Volcano, krankheit: Plague,
};
export const GROUP_COLOR: Record<Group, string> = { Leute: 'var(--glut-hell)', Orte: 'var(--gruenspan)', Abenteuer: 'var(--blut)', Schätze: 'var(--gold)', Magie: 'var(--amethyst)', Wildnis: 'var(--gut)' };
void Brain;
