import Aberration from '~icons/game-icons/floating-tentacles';
import Angel from '~icons/game-icons/angel-outfit';
import Bat from '~icons/game-icons/evil-bat';
import Bear from '~icons/game-icons/bear-head';
import Boar from '~icons/game-icons/boar';
import Cat from '~icons/game-icons/tiger-head';
import Centaur from '~icons/game-icons/centaur';
import Crab from '~icons/game-icons/crab';
import Croc from '~icons/game-icons/gecko';
import Cultist from '~icons/game-icons/cultist';
import Deer from '~icons/game-icons/deer';
import Devil from '~icons/game-icons/devil-mask';
import Demon from '~icons/game-icons/daemon-skull';
import Dino from '~icons/game-icons/dinosaur-rex';
import Dragon from '~icons/game-icons/spiked-dragon-head';
import DragonYoung from '~icons/game-icons/dragon-head';
import Eagle from '~icons/game-icons/eagle-head';
import Elephant from '~icons/game-icons/elephant';
import Fairy from '~icons/game-icons/fairy';
import Fire from '~icons/game-icons/fire-silhouette';
import Fish from '~icons/game-icons/fish-monster';
import Frog from '~icons/game-icons/frog';
import Gargoyle from '~icons/game-icons/gargoyle';
import Ghost from '~icons/game-icons/ghost';
import Giant from '~icons/game-icons/giant';
import Goblin from '~icons/game-icons/goblin-head';
import Golem from '~icons/game-icons/rock-golem';
import Griffin from '~icons/game-icons/griffin-symbol';
import Harpy from '~icons/game-icons/harpy';
import Horse from '~icons/game-icons/horse-head';
import Hydra from '~icons/game-icons/hydra';
import Imp from '~icons/game-icons/imp';
import Insect from '~icons/game-icons/insect-jaws';
import Knight from '~icons/game-icons/visored-helm';
import Kraken from '~icons/game-icons/kraken-tentacle';
import Lich from '~icons/game-icons/crowned-skull';
import Lion from '~icons/game-icons/lion';
import Lizard from '~icons/game-icons/lizardman';
import Medusa from '~icons/game-icons/medusa-head';
import Mimic from '~icons/game-icons/mimic-chest';
import Minotaur from '~icons/game-icons/minotaur';
import Mummy from '~icons/game-icons/mummy-head';
import Octopus from '~icons/game-icons/octopus';
import Ogre from '~icons/game-icons/ogre';
import Orc from '~icons/game-icons/orc-head';
import Owl from '~icons/game-icons/owl';
import Plant from '~icons/game-icons/carnivorous-plant';
import Rat from '~icons/game-icons/rat';
import Raven from '~icons/game-icons/raven';
import Robe from '~icons/game-icons/cowled';
import Scorpion from '~icons/game-icons/scorpion';
import Serpent from '~icons/game-icons/sea-serpent';
import Shark from '~icons/game-icons/shark-jaws';
import Skeleton from '~icons/game-icons/skeleton';
import Slime from '~icons/game-icons/slime';
import Snake from '~icons/game-icons/snake';
import Spider from '~icons/game-icons/spider-alt';
import Stone from '~icons/game-icons/stone-pile';
import Swords from '~icons/game-icons/winged-sword';
import Tree from '~icons/game-icons/evil-tree';
import Troll from '~icons/game-icons/troll';
import Unicorn from '~icons/game-icons/unicorn';
import Vampire from '~icons/game-icons/vampire-dracula';
import Wave from '~icons/game-icons/wave-crest';
import Were from '~icons/game-icons/werewolf';
import Whirl from '~icons/game-icons/whirlwind';
import Witch from '~icons/game-icons/witch-face';
import Wizard from '~icons/game-icons/wizard-face';
import Wolf from '~icons/game-icons/wolf-head';
import Worm from '~icons/game-icons/worm-mouth';
import Wyvern from '~icons/game-icons/wyvern';
import Zombie from '~icons/game-icons/shambling-zombie';
import Bandit from '~icons/game-icons/bandit';
import type { IconType } from '@/core/registry';
import { crLabel, SIZES } from '@/core/rules';
import type { Entity, MonsterData } from '@/core/types';
import { TYPES } from './parse';

type M = Pick<Entity<'monster'>, 'id' | 'name' | 'data'>;

/** First hit wins. Matches the English slug of SRD ids and the German name of own monsters. */
const PICTURES: [RegExp, IconType][] = [
  [/werewolf|werwolf|were(bear|boar|rat|tiger)|wer(bär|eber|ratte|tiger)/, Were], [/wyvern|flügeldrache/, Wyvern], [/dragon-turtle|sea-|wasserschlange/, Serpent], [/wyrmling|young-.*dragon|pseudodragon|nestling|junger .*drache/, DragonYoung], [/dragon|drach/, Dragon],
  [/goblin|bugbear|grottenschrat/, Goblin], [/\borc|\bork|half-orc/, Orc], [/troll/, Troll], [/ogre|oger|ettin|\boni/, Ogre], [/mimic|mimik/, Mimic], [/medusa/, Medusa], [/minotau/, Minotaur], [/vampir/, Vampire], [/mummy|mumie/, Mummy], [/lich/, Lich],
  [/skelet/, Skeleton], [/zombie|ghoul|ghul|ghast|wight/, Zombie], [/ghost|geist|specter|wraith|shadow|schatten|will-o|irrlicht/, Ghost], [/hag$|vettel|hexe/, Witch], [/hydra/, Hydra], [/kraken|roper|seiler/, Kraken], [/unicorn|einhorn/, Unicorn], [/harp/, Harpy], [/centaur|zentaur/, Centaur], [/gargoyle|gargyl/, Gargoyle],
  [/griff|hippogr|chimera|manticore|sphinx/, Griffin], [/worm|wurm|remorhaz|behir/, Worm], [/spider|spinne|ettercap|drider/, Spider], [/scorpion|skorpion/, Scorpion], [/insect|wasp|centipede|beetle|ankheg|stirge|käfer|wespe/, Insect], [/crab|krabbe|chuul/, Crab], [/shark|hai$/, Shark], [/octopus|krake/, Octopus], [/whale|quipper|merrow|merfolk|sahuagin|aboleth/, Fish],
  [/bear|bär/, Bear], [/boar|eber/, Boar], [/wolf|worg|hound|dog|mastiff|jackal|hyena|hund/, Wolf], [/tiger|panther|cat$|katze/, Cat], [/\blion|löwe/, Lion], [/elk|deer|hirsch|goat|camel/, Deer], [/horse|pony|mule|pegasus|nightmare|pferd|ross/, Horse], [/elephant|mammoth|rhino|triceratops|mammut/, Elephant], [/tyranno|plesio/, Dino],
  [/snake|schlange|naga|couatl/, Snake], [/crocodile|lizard$|basilisk|krokodil/, Croc], [/lizardfolk|kobold|echsen/, Lizard], [/frog|toad|frosch|kröte/, Frog], [/bats?$|fledermaus|cloaker|darkmantle/, Bat], [/rats?$|ratte|weasel|badger/, Rat], [/owl|eule/, Owl], [/raven|vulture|rabe|geier/, Raven], [/eagle|hawk|roc$|adler/, Eagle],
  [/treant|tree|shrub|baum/, Tree], [/fire|feuer|magm|salamander|azer|efreeti/, Fire], [/water|wasser/, Wave], [/air|luft|djinni|invisible|stalker|mephit/, Whirl], [/earth|erd|xorn/, Stone], [/flying-sword|schwert/, Swords], [/\bimp\b|quasit|dretch|lemure|homunculus/, Imp],
  [/knight|guard$|veteran|gladiator|noble|ritter|wache/, Knight], [/mage|druid|magier/, Wizard], [/cult|kult|priest|acolyte/, Cultist], [/bandit|thug|spy|assassin|scout|räuber/, Bandit],
];
const TYPE_PICTURE: Record<string, IconType> = { Aberration, Drache: Dragon, Elementar: Fire, Feenwesen: Fairy, 'Himmlisches Wesen': Angel, Humanoid: Robe, Konstrukt: Golem, Monstrosität: Griffin, Pflanze: Plant, Riese: Giant, Schlick: Slime, Tier: Wolf, Unhold: Devil, Untoter: Skeleton };
export function pictureOf(m: M): IconType {
  const key = m.id.startsWith('srd-monster-') ? m.id.slice(12) : m.name.toLowerCase();
  return PICTURES.find(([r]) => r.test(key))?.[1] ?? (/Dämon/.test(m.data.subtype ?? '') ? Demon : TYPE_PICTURE[m.data.type] ?? Aberration);
}
/** light behind the silhouette */
export const TYPE_LIGHT: Record<string, string> = { Aberration: '#b58cff', Drache: '#ff6b35', Elementar: '#ffb347', Feenwesen: '#7ee0b0', 'Himmlisches Wesen': '#ffe08a', Humanoid: '#e5bd68', Konstrukt: '#b9c4d0', Monstrosität: '#e07a4a', Pflanze: '#8fd35f', Riese: '#d99a6c', Schlick: '#c7e04a', Tier: '#c9a25f', Unhold: '#f0585c', Untoter: '#8fd0b8' };
export const lightOf = (d: Pick<MonsterData, 'type'>) => TYPE_LIGHT[d.type] ?? '#ff8a3c';

export const HABITATS: Record<string, string> = { wald: 'Wald', gebirge: 'Gebirge', huegel: 'Hügel', grasland: 'Grasland', sumpf: 'Sumpf', dschungel: 'Dschungel', wueste: 'Wüste', arktis: 'Eis und Schnee', kueste: 'Küste', wasser: 'Wasser', hoehle: 'Höhle', unterreich: 'Tiefen der Erde', ruine: 'Ruine', dungeon: 'Dungeon', stadt: 'Stadt', vulkan: 'Vulkan', ebenen: 'Andere Ebenen', wildnis: 'Wildnis' };
export const BEHAVIOURS: Record<NonNullable<MonsterData['behaviour']>, { name: string; text: string }> = {
  aggressiv: { name: 'Aggressiv', text: 'Stürzt sich auf das nächste Ziel und bleibt dran.' }, defensiv: { name: 'Defensiv', text: 'Hält Abstand und greift nur an, wer zu nahe kommt.' }, taktisch: { name: 'Taktisch', text: 'Nutzt Deckung, wechselt Ziele, schaltet Zaubernde zuerst aus.' },
  aengstlich: { name: 'Ängstlich', text: 'Flieht, sobald es Schaden nimmt.' }, beschuetzend: { name: 'Beschützend', text: 'Stellt sich vor seinen Schatz, Ort oder Schützling.' }, hinterhaeltig: { name: 'Hinterhältig', text: 'Lauert, trifft die Schwächsten und verschwindet wieder.' },
};
const ADJ: Record<string, [string, string, string]> = { winzig: ['Winziger', 'Winzige', 'Winziges'], klein: ['Kleiner', 'Kleine', 'Kleines'], mittel: ['Mittelgroßer', 'Mittelgroße', 'Mittelgroßes'], gross: ['Großer', 'Große', 'Großes'], riesig: ['Riesiger', 'Riesige', 'Riesiges'], gigantisch: ['Gigantischer', 'Gigantische', 'Gigantisches'] };
/** "Kleiner Humanoid (Goblinoid)" */
export function typeLine(d: MonsterData): string {
  if (d.swarm) return `Schwarm winziger ${TYPES.find((t) => t.id === d.type)?.plural ?? 'Kreaturen'}`;
  const g = TYPES.find((t) => t.id === d.type)?.genus;
  const size = g ? ADJ[d.size]?.[{ m: 0, f: 1, n: 2 }[g]] : SIZES.find((s) => s.id === d.size)?.name;
  return `${size ?? ''} ${d.type}${d.subtype ? ` (${d.subtype})` : ''}`.trim();
}
export const summaryOf = (d: MonsterData) => `${typeLine(d)}, HG ${crLabel(d.cr)}`;
export const isSrd = (e: Pick<Entity, 'source'>) => !!e.source?.startsWith('srd');
export const num = (n: number) => n.toLocaleString('de-DE');
/** summary of generated monsters follows the numbers, a text of your own stays */
export const keepsSummary = (e: Pick<Entity<'monster'>, 'summary'>) => !e.summary || /, HG [\d/]+$/.test(e.summary);
