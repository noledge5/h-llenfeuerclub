import Anvil from '~icons/game-icons/anvil-impact';
import Book from '~icons/game-icons/book-cover';
import Calendar from '~icons/game-icons/aztec-calendar-sun';
import Cards from '~icons/game-icons/wax-seal';
import Castle from '~icons/game-icons/castle';
import Chest from '~icons/game-icons/chest';
import Clock from '~icons/game-icons/clockwork';
import Compass from '~icons/game-icons/compass';
import Dialogue from '~icons/game-icons/conversation';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Dragon from '~icons/game-icons/dragon-head';
import Encounter from '~icons/game-icons/crossed-swords';
import Faction from '~icons/game-icons/vertical-banner';
import Feat from '~icons/game-icons/laurel-crown';
import Fire from '~icons/game-icons/fire-wave';
import Gears from '~icons/game-icons/gears';
import Handout from '~icons/game-icons/tied-scroll';
import Hero from '~icons/game-icons/visored-helm';
import Hourglass from '~icons/game-icons/hourglass';
import Lore from '~icons/game-icons/open-book';
import MapIcon from '~icons/game-icons/treasure-map';
import Music from '~icons/game-icons/musical-notes';
import Npc from '~icons/game-icons/cowled';
import Note from '~icons/game-icons/notebook';
import Place from '~icons/game-icons/village';
import Puzzle from '~icons/game-icons/jigsaw-piece';
import Quest from '~icons/game-icons/flag-objective';
import Rule from '~icons/game-icons/rule-book';
import Scene from '~icons/game-icons/theater-curtains';
import Shop from '~icons/game-icons/shop';
import Skull from '~icons/game-icons/skull-crossed-bones';
import Species from '~icons/game-icons/family-tree';
import Spell from '~icons/game-icons/magic-swirl';
import Sword from '~icons/game-icons/broadsword';
import Todo from '~icons/game-icons/checklist';
import Token from '~icons/game-icons/meeple-king';
import Trap from '~icons/game-icons/wolf-trap';
import Potion from '~icons/game-icons/potion-ball';
import Tome from '~icons/game-icons/spell-book';
import Sail from '~icons/game-icons/galleon';
import Wanted from '~icons/game-icons/wanted-reward';
import type { IconType } from '@/core/registry';
import type { Kind } from '@/core/types';

export interface KindInfo { one: string; many: string; icon: IconType }
const K: Record<Kind, [string, string, any]> = {
  campaign: ['Kampagne', 'Kampagnen', Castle], session: ['Sitzung', 'Sitzungen', Hourglass], todo: ['Aufgabe', 'Aufgaben', Todo], note: ['Notiz', 'Notizen', Note], tracker: ['Tracker', 'Tracker', Clock], layout: ['Layout', 'Layouts', Gears],
  adventure: ['Abenteuer', 'Abenteuer', Lore], scene: ['Szene', 'Szenen', Scene], encounter: ['Begegnung', 'Begegnungen', Encounter], quest: ['Quest', 'Quests', Quest], handout: ['Handout', 'Handouts', Handout], dialogue: ['Dialog', 'Dialoge', Dialogue], puzzle: ['Rätsel', 'Rätsel', Puzzle], trap: ['Falle', 'Fallen', Trap],
  place: ['Ort', 'Orte', Place], faction: ['Fraktion', 'Fraktionen', Faction], lore: ['Wissen', 'Wissen', Book], event: ['Ereignis', 'Ereignisse', Fire], npc: ['Person', 'Personen', Npc], calendar: ['Kalender', 'Kalender', Calendar], journey: ['Reise', 'Reisen', Compass], shop: ['Geschäft', 'Geschäfte', Shop], recipe: ['Rezept', 'Rezepte', Potion], stronghold: ['Festung', 'Festungen', Castle], ship: ['Schiff oder Wagen', 'Schiffe und Wagen', Sail], warrant: ['Steckbrief', 'Steckbriefe', Wanted],
  character: ['Charakter', 'Charaktere', Hero], monster: ['Monster', 'Monster', Dragon], item: ['Gegenstand', 'Gegenstände', Sword], spell: ['Zauber', 'Zauber', Spell], feature: ['Fähigkeit', 'Fähigkeiten', Feat], class: ['Klasse', 'Klassen', Hero], species: ['Spezies', 'Spezies', Species], background: ['Hintergrund', 'Hintergründe', Note], feat: ['Talent', 'Talente', Feat], condition: ['Zustand', 'Zustände', Skull], rule: ['Regel', 'Regeln', Rule],
  map: ['Karte', 'Karten', MapIcon], combat: ['Kampf', 'Kämpfe', Encounter], figure: ['Figur', 'Figuren', Token], effect: ['Effekt', 'Effekte', Fire], playlist: ['Playlist', 'Playlists', Music], sound: ['Klang', 'Klänge', Music], table: ['Zufallstabelle', 'Zufallstabellen', Dice], dicepreset: ['Würfelmakro', 'Würfelmakros', Dice],
  automation: ['Automatik', 'Automatiken', Gears], proposal: ['Vorschlag', 'Vorschläge', Cards], template: ['Vorlage', 'Vorlagen', Tome],
};
void Anvil; void Chest;
export const kindInfo = (k: Kind): KindInfo => { const [one, many, icon] = K[k] ?? ['Eintrag', 'Einträge', Note]; return { one, many, icon }; };
