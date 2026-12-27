import type { ComponentType } from 'react';
import ICrossbow from '~icons/game-icons/crossbow';
import IPocketBow from '~icons/game-icons/pocket-bow';
import ITwoHandedSword from '~icons/game-icons/two-handed-sword';
import IPlainDagger from '~icons/game-icons/plain-dagger';
import ICurvyKnife from '~icons/game-icons/curvy-knife';
import IBroadsword from '~icons/game-icons/broadsword';
import IBattleAxe from '~icons/game-icons/battle-axe';
import IWarhammer from '~icons/game-icons/warhammer';
import IFlatHammer from '~icons/game-icons/flat-hammer';
import IFlangedMace from '~icons/game-icons/flanged-mace';
import IFlail from '~icons/game-icons/flail';
import IWoodClub from '~icons/game-icons/wood-club';
import ITrident from '~icons/game-icons/trident';
import IWizardStaff from '~icons/game-icons/wizard-staff';
import IStoneSpear from '~icons/game-icons/stone-spear';
import IThrownSpear from '~icons/game-icons/thrown-spear';
import IWhip from '~icons/game-icons/whip';
import IHalberd from '~icons/game-icons/halberd';
import ISickle from '~icons/game-icons/sickle';
import ISlingshot from '~icons/game-icons/slingshot';
import IWarPick from '~icons/game-icons/war-pick';
import IMusket from '~icons/game-icons/musket';
import IPistolGun from '~icons/game-icons/pistol-gun';
import ILeatherArmor from '~icons/game-icons/leather-armor';
import IChainMail from '~icons/game-icons/chain-mail';
import IScaleMail from '~icons/game-icons/scale-mail';
import IBreastplate from '~icons/game-icons/breastplate';
import ICheckedShield from '~icons/game-icons/checked-shield';
import IRing from '~icons/game-icons/ring';
import INecklace from '~icons/game-icons/necklace';
import IGemPendant from '~icons/game-icons/gem-pendant';
import IPoisonBottle from '~icons/game-icons/poison-bottle';
import IRoundBottomFlask from '~icons/game-icons/round-bottom-flask';
import IHealthPotion from '~icons/game-icons/health-potion';
import IScrollUnfurled from '~icons/game-icons/scroll-unfurled';
import IGems from '~icons/game-icons/gems';
import IQuiver from '~icons/game-icons/quiver';
import ILockedChest from '~icons/game-icons/locked-chest';
import IBarrel from '~icons/game-icons/barrel';
import IBasket from '~icons/game-icons/basket';
import IKnapsack from '~icons/game-icons/knapsack';
import IAmphora from '~icons/game-icons/amphora';
import ISwapBag from '~icons/game-icons/swap-bag';
import IGoldBar from '~icons/game-icons/gold-bar';
import IOysterPearl from '~icons/game-icons/oyster-pearl';
import IGalleon from '~icons/game-icons/galleon';
import IOldWagon from '~icons/game-icons/old-wagon';
import ISaddle from '~icons/game-icons/saddle';
import IElephant from '~icons/game-icons/elephant';
import ICamelHead from '~icons/game-icons/camel-head';
import IHorseHead from '~icons/game-icons/horse-head';
import IKey from '~icons/game-icons/key';
import ICardAceSpades from '~icons/game-icons/card-ace-spades';
import IRollingDices from '~icons/game-icons/rolling-dices';
import ILyre from '~icons/game-icons/lyre';
import IDrum from '~icons/game-icons/drum';
import IAnvil from '~icons/game-icons/anvil';
import IQuillInk from '~icons/game-icons/quill-ink';
import ICauldron from '~icons/game-icons/cauldron';
import IToolbox from '~icons/game-icons/toolbox';
import IBookCover from '~icons/game-icons/book-cover';
import IBoots from '~icons/game-icons/boots';
import IGauntlet from '~icons/game-icons/gauntlet';
import ICape from '~icons/game-icons/cape';
import IBelt from '~icons/game-icons/belt';
import IVisoredHelm from '~icons/game-icons/visored-helm';
import IRobe from '~icons/game-icons/robe';
import ICrystalBall from '~icons/game-icons/crystal-ball';
import ICrystalCluster from '~icons/game-icons/crystal-cluster';
import ISpectacles from '~icons/game-icons/spectacles';
import IHuntingHorn from '~icons/game-icons/hunting-horn';
import ICrystalWand from '~icons/game-icons/crystal-wand';
import IRopeCoil from '~icons/game-icons/rope-coil';
import ITorch from '~icons/game-icons/torch';
import ILanternFlame from '~icons/game-icons/lantern-flame';
import ICandleLight from '~icons/game-icons/candle-light';
import ICampingTent from '~icons/game-icons/camping-tent';
import IFeather from '~icons/game-icons/feather';
import IHolySymbol from '~icons/game-icons/holy-symbol';
import ISpyglass from '~icons/game-icons/spyglass';
import IMagnifyingGlass from '~icons/game-icons/magnifying-glass';
import IMeat from '~icons/game-icons/meat';
import IFireBottle from '~icons/game-icons/fire-bottle';
import IHolyWater from '~icons/game-icons/holy-water';
import IHourglass from '~icons/game-icons/hourglass';
import IBroom from '~icons/game-icons/broom';
import IRolledCloth from '~icons/game-icons/rolled-cloth';
import IMirrorMirror from '~icons/game-icons/mirror-mirror';
import ILadder from '~icons/game-icons/ladder';
import IWaxSeal from '~icons/game-icons/wax-seal';
import IMagicLamp from '~icons/game-icons/magic-lamp';
import IOpenTreasureChest from '~icons/game-icons/open-treasure-chest';
import IBackpack from '~icons/game-icons/backpack';
import IAbacus from '~icons/game-icons/abacus';
import ICrab from '~icons/game-icons/crab';
import ICrowbar from '~icons/game-icons/crowbar';
import IManacles from '~icons/game-icons/manacles';
import IHorseshoe from '~icons/game-icons/horseshoe';
import IWolfTrap from '~icons/game-icons/wolf-trap';
import IGrapple from '~icons/game-icons/grapple';
import ICaltrops from '~icons/game-icons/caltrops';
import ITreasureMap from '~icons/game-icons/treasure-map';
import IRingingBell from '~icons/game-icons/ringing-bell';
import IFishingNet from '~icons/game-icons/fishing-net';
import ICrown from '~icons/game-icons/crown';
import ISleepingBag from '~icons/game-icons/sleeping-bag';
import IGriffinSymbol from '~icons/game-icons/griffin-symbol';
import IPunch from '~icons/game-icons/punch';
import IScales from '~icons/game-icons/scales';
import ISpade from '~icons/game-icons/spade';
import ICampfire from '~icons/game-icons/campfire';
import type { ItemData } from '@/core/types';

type Icon = ComponentType<any>;
/** German name parts to pictures, first hit wins. The last row of each group is its fallback. */
type Rule = [RegExp, Icon];
const ANY: Rule[] = [[/krabbe/, ICrab], [/brechstange/, ICrowbar], [/hammer|rammbock|brunnen/, IFlatHammer], [/handschellen|bänder/, IManacles], [/hufeisen/, IHorseshoe], [/jagdfalle/, IWolfTrap], [/haken|eisenstachel/, IGrapple], [/krähenfüße/, ICaltrops], [/landkarte/, ITreasureMap], [/leitfaden/, IBookCover], [/glocke|signalpfeife/, IRingingBell], [/netz/, IFishingNet], [/stirnband/, ICrown], [/schlafsack/, ISleepingBag], [/kristall$/, ICrystalCluster], [/schnur|geschirr/, IRopeCoil], [/kostüm/, IRobe], [/leim|salbe|parfüm|lösungsmittel|fläschchen|wunderfarben|^öl|schlauch|staub/, IRoundBottomFlask], [/wunderfigur/, IGriffinSymbol], [/waffenloser/, IPunch], [/waage/, IScales], [/reliquie|totem/, IHolySymbol], [/kügelchen/, IGems], [/sphäre/, ICrystalBall], [/schaufel/, ISpade], [/zunder/, ICampfire], [/abakus/, IAbacus], [/amulett|talisman/, IGemPendant], [/buch|handbuch|foliant/, IBookCover], [/stiefel|pantoffel|schuhe/, IBoots], [/handschuh|panzerhand|armschien|stulpen/, IGauntlet], [/umhang|mantel|kapuze/, ICape], [/gürtel/, IBelt], [/helm|krone|diadem|stirnreif|hut|kappe/, IVisoredHelm], [/robe|gewand|kleidung/, IRobe], [/kristallkugel|kugel/, ICrystalBall], [/ionenstein|edelstein|stein|elementar/, ICrystalCluster], [/augen|brille|linse/, ISpectacles], [/horn/, IHuntingHorn], [/beutel|tasche|loch/, ISwapBag], [/rucksack|ausrüstung$/, IKnapsack], [/zauberstab|zepter|rute/, ICrystalWand], [/stab/, IWizardStaff], [/seil|fessel|kette|strick/, IRopeCoil], [/fackel/, ITorch], [/laterne|lampe/, ILanternFlame], [/kerze|kerzenhalter/, ICandleLight], [/zelt|decke/, ICampingTent], [/würfel/, IRollingDices], [/karten/, ICardAceSpades], [/tinte|feder$|papier|pergament|schreib/, IQuillInk], [/feder|flügel|fächer/, IFeather], [/symbol|mistel|emblem|reliquiar/, IHolySymbol], [/schlüssel|schloss/, IKey], [/fernglas|fernrohr/, ISpyglass], [/lupe|vergrößerung/, IMagnifyingGlass], [/ration|nahrung/, IMeat], [/gift|säure/, IPoisonBottle], [/feuer|bombe/, IFireBottle], [/weihwasser/, IHolyWater], [/sanduhr/, IHourglass], [/kessel|topf|schale/, ICauldron], [/besen/, IBroom], [/teppich/, IRolledCloth], [/spiegel/, IMirrorMirror], [/leiter/, ILadder], [/flasche|krug|phiole|karaffe|amphore/, IAmphora], [/siegel/, IWaxSeal], [/leier|laute|flöte|instrument/, ILyre], [/spitzhacke/, IWarPick], [/schiff|boot/, IGalleon], [/perle/, IOysterPearl], [/truhe|festung/, ILockedChest], [/^/, IToolbox]];
const RULES: Partial<Record<ItemData['category'], Rule[]>> = {
  waffe: [[/armbrust/, ICrossbow], [/langbogen|kurzbogen|bogen/, IPocketBow], [/zweihänd(er|ig)|zweihandschwert|großschwert/, ITwoHandedSword], [/dolch|sica/, IPlainDagger], [/krummsäbel|säbel|scimitar/, ICurvyKnife], [/schwert|rapier|klinge|töter|zunge|rächer|sonnen/, IBroadsword], [/axt|beil/, IBattleAxe], [/kriegshammer|zweihandhammer|donner|zwergenwerfer/, IWarhammer], [/hammer/, IFlatHammer], [/streitkolben|kolben|morgenstern/, IFlangedMace], [/flegel/, IFlail], [/knüppel|keule/, IWoodClub], [/dreizack/, ITrident], [/stab/, IWizardStaff], [/speer|pike|lanze/, IStoneSpear], [/wurfpfeil|blasrohr/, IThrownSpear], [/peitsche/, IWhip], [/hellebarde/, IHalberd], [/glefe/, IHalberd], [/sichel/, ISickle], [/schleuder/, ISlingshot], [/kriegspicke|spitzhacke/, IWarPick], [/muskete/, IMusket], [/pistole/, IPistolGun], [/^/, IBroadsword]],
  ruestung: [[/leder|fell|wams|gepolstert/, ILeatherArmor], [/ketten/, IChainMail], [/schuppen|drachen/, IScaleMail], [/^/, IBreastplate]],
  schild: [[/^/, ICheckedShield]],
  schmuck: [[/^ring/, IRing], [/halskette|kette|perlen/, INecklace], [/^/, IGemPendant]],
  trank: [[/gift/, IPoisonBottle], [/öl|elixier/, IRoundBottomFlask], [/^/, IHealthPotion]],
  schriftrolle: [[/^/, IScrollUnfurled]],
  munition: [[/kugel/, IGems], [/^/, IQuiver]],
  behaelter: [[/truhe/, ILockedChest], [/fass|eimer/, IBarrel], [/korb/, IBasket], [/köcher|armbrustbolzen/, IQuiver], [/rucksack/, IKnapsack], [/flasche|krug|phiole|kessel/, IAmphora], [/^/, ISwapBag]],
  material: [[/gold|silber|kupfer|platin|eisen/, IGoldBar], [/perle/, IOysterPearl], [/^/, IGems]],
  reittier: [[/schiff|boot|galeere/, IGalleon], [/karren|wagen|kutsche|streitwagen|schlitten/, IOldWagon], [/sattel|gebiss|futter/, ISaddle], [/elefant/, IElephant], [/kamel/, ICamelHead], [/^/, IHorseHead]],
  quest: [[/^/, IKey]],
  werkzeug: [[/karten|poker/, ICardAceSpades], [/würfel|schach/, IRollingDices], [/leier|laute|flöte|horn|dudelsack|zimbal|schalmei|viole/, ILyre], [/trommel/, IDrum], [/schmied/, IAnvil], [/kalligra|fälsch|karto/, IQuillInk], [/alchem|gift|kräuter|brau/, IRoundBottomFlask], [/koch/, ICauldron], [/dieb/, IKey], [/^/, IToolbox]],
};
export const CATEGORY_ICONS: Record<ItemData['category'], Icon> = { waffe: IBroadsword, ruestung: IBreastplate, schild: ICheckedShield, schmuck: IRing, trank: IHealthPotion, schriftrolle: IScrollUnfurled, magisch: ICrystalBall, ausruestung: IRopeCoil, werkzeug: IToolbox, munition: IQuiver, behaelter: ISwapBag, material: IGems, reittier: IHorseHead, quest: IKey };
export const Chest = IOpenTreasureChest, Pack = IBackpack;
export function iconOf(name: string, d?: Pick<ItemData, 'category'>): Icon {
  const n = name.toLowerCase().replace(/ \(.*/, (x) => (/bolzen|hand/.test(x) ? x : '')), list = (d && RULES[d.category]) ?? ANY;
  return list.find(([r]) => r.test(n))![1];
}
