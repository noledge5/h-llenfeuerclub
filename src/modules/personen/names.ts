import { chance, pick, type Rng, rng } from './seed';

export type Gender = 'weiblich' | 'männlich' | 'divers';
interface Style {
  id: string; title: string; species: string;
  /** syllables: start, optional middle, end per gender */
  start: string[]; mid: string[]; midChance: number;
  w: string[]; m: string[];
  /** family names: two halves, or whole names */
  famA: string[]; famB: string[]; famWhole?: string[]; famChance?: number; join?: string;
}
const w = (s: string) => s.split(' ');

export const NAME_STYLES: Style[] = [
  { id: 'reich', title: 'Kernland (altdeutsch)', species: 'Mensch', start: w('Adal Bert Diet Eber Ger Gott Hein Kon Leut Lud Mark Ot Rein Sieg Ul Wal Wern Wil Fried Ruth'), mid: w('e o'), midChance: 0, w: w('hild gard traud linde heid run burg lind gunde wina'), m: w('rich hard bert mar mund fried win ram her wald'), famA: w('Eschen Birken Hohen Stein Buch Linden Ried Falken Wolfs Dorn Mühl Kron'), famB: w('bach au berg hain feld tal brück horst rode wies'), famWhole: w('Krüger Vogt Scherer Böttcher Zeidler Köhler Kessler Rademacher Schultheiß Gerber Wagner Weidner Pfister Drechsler'), famChance: 0.95 },
  { id: 'nord', title: 'Nordmark (Küstenvolk)', species: 'Mensch', start: w('As Bjar Ey Fro Gud Hal Ing Jor Ket Rag Sig Sko Stein Sva Thor Ulf Vig Yng Arn Hel'), mid: w('i a'), midChance: 0.15, w: w('dis run hild frid veig unn borg gerd laug na'), m: w('mund gar brand geir leif stein vald rik mar ulf'), famA: w('Eis Frost Sturm Wal Wellen Raben Grau Rot Schwarz Salz Breit Schnee'), famB: w('bart faust brecher zahn hand auge mantel ruder axt lied') },
  { id: 'sued', title: 'Südküste (Hafenstädte)', species: 'Mensch', start: w('Al Be Cas Do Emi Fla Gio Lu Mar Ner Ora Pao Ren Sal Se Ti Val Vi'), mid: w('ra le ri na ve li si'), midChance: 0.6, w: w('na ra sa lia tta nda zia dora mina bella'), m: w('no ro so lio tto ndo zio doro mino vio'), famA: w('Bel Cor Fon Mon Ros San Tor Val Mar Alt'), famB: w('tana vino tefiore selva mare rosso amara donna lago franco'), famChance: 1 },
  { id: 'wueste', title: 'Sandreiche (Oasenvolk)', species: 'Mensch', start: w('Az Fa Ha Ja Ka La Na Ra Sa Ta Ya Za Mu Sha Na Dja'), mid: w('di ri li mi hi si'), midChance: 0.45, w: w('ra na ya la iza ima sha neh rit dja'), m: w('rim dir mal hid bir sim qan rek zid mun'), famA: w('Resh Quar Tam Shar Bad Khal Mir Suf Zahr Naj'), famB: w('an ada ira oum esh idi una aq amar ud'), join: ' al-', famChance: 0.9 },
  { id: 'elf', title: 'Elfen (Waldhöfe)', species: 'Elf', start: w('Ae Cae Ela Fae Ili Lia Mir Nae Oria Sil Tha Vae Yla Eri Lae Ith Syl Ana'), mid: w('la ri tha si ne lo re'), midChance: 0.7, w: w('wen riel lith nya sha viel rael thiel nis lia'), m: w('lar rion dir thas nor ven rael thir mir las'), famA: w('Mond Silber Stern Nebel Tau Weiden Dämmer Blatt Quell Morgen'), famB: w('weber blatt sang läufer hüter glanz ruf zweig lied schatten') },
  { id: 'zwerg', title: 'Zwerge (Tiefhallen)', species: 'Zwerg', start: w('Bal Bor Brom Dag Dol Far Gar Grim Hel Kaz Mor Nor Rur Thra Tor Ul Von Zad'), mid: w('a o u'), midChance: 0.2, w: w('dis ga hild runa dra gret na mira bera vi'), m: w('grim dok nar rin bur dan gar mek rik thor'), famA: w('Eisen Stein Tief Gold Kupfer Erz Amboss Funken Fels Granit Stahl'), famB: w('hammer schild bart grund faust ader brand helm schürfer schlag') },
  { id: 'halbling', title: 'Halblinge (Hügelland)', species: 'Halbling', start: w('Bin Cor Fin Lin Mil Nel Pip Ros Sam Tob Wil Ma Lo Per Ted Han'), mid: w('i e'), midChance: 0.35, w: w('a chen la bel ina etta sie da ka mel'), m: w('no kin do bert bus mo rik fred pel to'), famA: w('Butter Apfel Honig Tannen Hasel Pfannen Kessel Gersten Krümel Warm Brombeer'), famB: w('blum wein topf hügel stich pfoten bauch wiese garten keller'), famChance: 1 },
  { id: 'gnom', title: 'Gnome (Werkstätten)', species: 'Gnom', start: w('Bim Diz Fiz Glim Jeb Knub Nib Pim Quil Tik Wiz Zan Fnip Schnor'), mid: w('ze bel ki'), midChance: 0.5, w: w('la lia nette wick bix nia pina dine zi ra'), m: w('wick bert nock ler mek dor pel zel ko rich'), famA: w('Zahn Funken Schrauben Glas Dampf Uhr Kupfer Knall Feder Zirkel'), famB: w('rad ler stieb dreher blitz deckel werk pfeife kessel flick'), famChance: 1 },
  { id: 'ork', title: 'Orks (Steppenklans)', species: 'Ork', start: w('Ag Bra Dur Gar Gor Kra Mag Nar Rog Shar Ug Vra Yar Zog Mur Hak'), mid: w('ru a o'), midChance: 0.35, w: w('ga sha ka zura tha na mog ra vak li'), m: w('rak dush gash mog nak thar zug bul gor tok'), famA: w('Knochen Schädel Sturm Blut Donner Grau Narben Asche Mähnen Stein'), famB: w('brecher faust ruf zahn läufer träger reiter haut trommel herz'), famChance: 0.8 },
  { id: 'teufling', title: 'Tieflinge (Aschekinder)', species: 'Tiefling', start: w('Ak Bel Cali Dam Ek Kal Lev Mal Mor Ny Or Pher Rak Sku Ther Zer'), mid: w('i a e'), midChance: 0.45, w: w('sis neth issa ona eia vyra ista elle rai th'), m: w('mos ros akos ius char men dris zar iron thus'), famA: [], famB: [], famWhole: w('Hoffnung Stille Asche Trotz Sehnsucht Nachtigall Glut Zweifel Morgen Rauch Gnade Wagnis Scherbe Fernweh'), famChance: 0.8 },
  { id: 'drache', title: 'Drachenblütige (Schuppenclans)', species: 'Drachenblütiger', start: w('Ar Bha Do Gho Ka Kri Me Na Pan Rho Sha Tor Vre Zed'), mid: w('ra shi ri do va'), midChance: 0.55, w: w('ann rasha vith dra zys leth sira nara kess mira'), m: w('rash gar dax sham gorn zar vek rhos jed thax'), famA: w('Glut Bronze Kupfer Schwefel Flammen Fels Sturm Kohlen'), famB: w('schuppe schwinge atem klaue kamm auge horn blick'), famChance: 1 },
  { id: 'goblin', title: 'Goblins (Höhlenbanden)', species: 'Goblin', start: w('Snik Grib Zik Nag Skab Fip Kret Mog Ritz Schlurf Knar Wix'), mid: w('i el a'), midChance: 0.5, w: w('sa la zi ka tte nix bi mi'), m: w('bel zak rik nok wart tz mok le'), famA: w('Rost Dreck Ratten Topf Krumm Schief Schimmel Pilz'), famB: w('nase ohr zahn finger deckel fuß wanst schwanz'), famChance: 0.6 },
];
export const styleById = (id?: string) => NAME_STYLES.find((s) => s.id === id);

const tidy = (s: string) => { const t = s.replace(/([a-zäöü])\1\1+/gi, '$1$1').replace(/([aeiou])([aeiou])\2/g, '$1$2').replace(/aa|uu|ii/g, (x) => x[0]); return t[0].toUpperCase() + t.slice(1); };

export interface MadeName { first: string; last: string; full: string; style: string; species: string; gender: Gender }
/** A name out of syllables that fits the culture. */
export function makeName(o: { culture?: string; gender?: Gender | ''; seed?: number | string; random?: Rng } = {}): MadeName {
  const r = o.random ?? rng(o.seed ?? Math.floor(Math.random() * 2 ** 32));
  const s = styleById(o.culture) ?? pick(NAME_STYLES, r);
  const gender: Gender = o.gender || (chance(0.5, r) ? 'weiblich' : 'männlich');
  const ends = gender === 'weiblich' ? s.w : gender === 'männlich' ? s.m : [...s.w, ...s.m];
  const first = tidy(pick(s.start, r) + (chance(s.midChance, r) ? pick(s.mid, r) : '') + pick(ends, r));
  let last = '';
  if (chance(s.famChance ?? 0.85, r)) {
    const whole = !s.famA.length || (s.famWhole && chance(0.5, r));
    last = whole ? pick(s.famWhole!, r) : pick(s.famA, r) + pick(s.famB, r);
    if (!whole && s.id === 'reich' && chance(0.45, r)) last = `von ${last}`;
  }
  return { first, last, full: last ? `${first}${s.join ?? ' '}${last}` : first, style: s.id, species: s.species, gender };
}
