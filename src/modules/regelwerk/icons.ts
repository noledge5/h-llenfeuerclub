import Auge from '~icons/game-icons/sunken-eye';
import Aura from '~icons/game-icons/aura';
import Betaeubt from '~icons/game-icons/knocked-out-stars';
import Bewusstlos from '~icons/game-icons/coma';
import Bezaubert from '~icons/game-icons/charm';
import Blind from '~icons/game-icons/blindfold';
import Blut from '~icons/game-icons/bleeding-wound';
import Dolch from '~icons/game-icons/dripping-blade';
import Eis from '~icons/game-icons/ice-cube';
import Erschoepft from '~icons/game-icons/tired-eye';
import Fee from '~icons/game-icons/fairy-wings';
import Festgesetzt from '~icons/game-icons/spider-web';
import Flamme from '~icons/game-icons/fluffy-flame';
import Fluch from '~icons/game-icons/cursed-star';
import Frosch from '~icons/game-icons/frog-foot';
import Gelaehmt from '~icons/game-icons/imprisoned';
import Gepackt from '~icons/game-icons/grab';
import Gewicht from '~icons/game-icons/weight-crush';
import Kampfunfaehig from '~icons/game-icons/internal-injury';
import Liegend from '~icons/game-icons/falling';
import Schaedel from '~icons/game-icons/broken-skull';
import Schatten from '~icons/game-icons/ghost';
import Schild from '~icons/game-icons/shield-disabled';
import Schleim from '~icons/game-icons/slime';
import Taub from '~icons/game-icons/hearing-disabled';
import Unsichtbar from '~icons/game-icons/invisible';
import Veraengstigt from '~icons/game-icons/terror';
import Vergiftet from '~icons/game-icons/poison-bottle';
import Versteinert from '~icons/game-icons/stone-bust';
import Wahn from '~icons/game-icons/paranoia';
import Buch from '~icons/game-icons/spell-book';
import Wuerfel from '~icons/game-icons/dice-twenty-faces-twenty';
import Probe from '~icons/game-icons/muscle-up';
import Kampf from '~icons/game-icons/crossed-swords';
import Aktion from '~icons/game-icons/sprint';
import Tod from '~icons/game-icons/broken-heart';
import Zustand from '~icons/game-icons/oppression';
import Magie from '~icons/game-icons/magic-swirl';
import Reise from '~icons/game-icons/compass';
import Rast from '~icons/game-icons/campfire';
import Reden from '~icons/game-icons/conversation';
import Pack from '~icons/game-icons/backpack';
import Thron from '~icons/game-icons/stone-throne';
import Irrtum from '~icons/game-icons/misdirection';
import type { IconType } from '@/core/registry';
import type { ChapterId } from './types';

export const CONDITION_ICONS: Record<string, IconType> = {
  betaeubt: Betaeubt, bewusstlos: Bewusstlos, bezaubert: Bezaubert, blind: Blind, erschoepft: Erschoepft, festgesetzt: Festgesetzt, gelaehmt: Gelaehmt, gepackt: Gepackt,
  kampfunfaehig: Kampfunfaehig, liegend: Liegend, taub: Taub, unsichtbar: Unsichtbar, veraengstigt: Veraengstigt, vergiftet: Vergiftet, versteinert: Versteinert,
};
/** Choice for homebrew conditions. */
export const OWN_ICONS: Record<string, { label: string; icon: IconType }> = {
  augen: { label: 'Auge', icon: Auge }, aura: { label: 'Aura', icon: Aura }, blut: { label: 'Blutung', icon: Blut }, klinge: { label: 'Klinge', icon: Dolch }, eis: { label: 'Eis', icon: Eis }, fee: { label: 'Feenflügel', icon: Fee },
  flamme: { label: 'Flamme', icon: Flamme }, fluch: { label: 'Fluch', icon: Fluch }, frosch: { label: 'Froschfuß', icon: Frosch }, last: { label: 'Last', icon: Gewicht }, schaedel: { label: 'Schädel', icon: Schaedel }, geist: { label: 'Geist', icon: Schatten },
  schild: { label: 'Schild', icon: Schild }, schleim: { label: 'Schleim', icon: Schleim }, wahn: { label: 'Wahn', icon: Wahn }, gift: { label: 'Gift', icon: Vergiftet },
};
export const CHAPTER_ICONS: Record<ChapterId, IconType> = {
  grundlagen: Wuerfel, proben: Probe, kampf: Kampf, aktionen: Aktion, schaden: Tod, zustaende: Zustand, magie: Magie, erkundung: Reise, gefahren: Rast, soziales: Reden, ausruestung: Pack, leitung: Thron, irrtuemer: Irrtum,
};
export const BookIcon = Buch;
