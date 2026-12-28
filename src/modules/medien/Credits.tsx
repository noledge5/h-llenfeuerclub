import type { ReactNode } from 'react';
import { useAssets } from '@/core/assets';
import { LinkButton, Page, PageHead } from '@/ui';
import Quill from '~icons/game-icons/quill-ink';
import Back from '~icons/lucide/arrow-left';

const CC = 'https://creativecommons.org/licenses/by/4.0/';
const A = ({ to, children }: { to: string; children: ReactNode }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;
const ICON_AUTHORS = 'Lorc, Delapouite, John Colburn, Felbrigg, John Redman, Carl Olsen, Sbed, PriorBlue, Willdabeast, Viscious Speed, Lord Berandas, Irongamer, HeavenlyDog, Lucas, Faithtoken, Skoll, Andy Meneely, Cathelineau, Kier Heyl, Aussiesim, Sparker, Zeromancer, Rihlsul, Quoting, Guard13007, DarkZaitzev, SpencerDub, GeneralAce135, Zajkonur, Catsu, Starseeker, Pepijn Poolman, Pierre Leducq, Caro Asercion, SeregaCthtuf';
const MUSIC = ['Village Consort', 'The Path of the Goblin King', 'Frost Waltz', 'Lost Frontier', 'Clash Defiant'];
/** same list as public/klang/CREDITS.md */
const SOUNDS: [string, string, string, number][] = [['Wind', 'Wind through trees (loop)', 'NomadApe', 444921], ['Feuerknistern', 'Hearthfire (Louder)', 'SilverIllusionist', 836535], ['Regen und Sturm', 'rain_thunder_loop.flac', 'Nimlos', 423610], ['Nebelsummen', 'Enchanted cave', 'xkeril', 714699], ['Tropfen', 'Drops in the small cave', 'Selector', 402929], ['Treffer', 'Sword Hit', 'qubodup', 442769], ['Tür knarrt', 'Heavy Door Creaking_05.wav', 'rambler52', 455324], ['Glocke', 'bec low bell solo.wav', 'HMTSCCSound', 554655], ['Donner', 'Thunder Clap OWB KY 441x16.wav by Dave Welsh', 'undefined', 194364], ['Funkeln', 'GLEAM-GLOW-SFX-CHIME.wav', 'newagesoup', 351408], ['Knacken', 'branch breaking forest twig snap crunch.wav', 'kyles', 452570], ['Zischen', 'Basic Fire Whoosh 2', 'LookIMadeAThing', 260555], ['Dumpfer Schlag', 'BODY FALL - V HVY - DIRT', 'leonelmail', 504626], ['Fanfare', 'Success Fanfare Trumpets.mp3', 'FunWithSound', 456966]];

export function Credits() {
  const mine = useAssets((a) => !!(a.license || a.source));
  return <Page>
    <PageHead icon={Quill} title="Quellen und Lizenzen" lead="Diese App steht auf den Schultern vieler Leute. Hier sind sie." actions={<LinkButton href="#/m/medien" icon={Back}>Medien</LinkButton>} />
    <article className="md-urkunde">
      <h2>Regeln</h2>
      <p lang="en">This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at <A to="https://dnd.wizards.com/resources/systems-reference-document">https://dnd.wizards.com/resources/systems-reference-document</A>. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at <A to={`${CC}legalcode`}>{CC}legalcode</A>.</p>
      <p lang="en">This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at <A to="https://www.dndbeyond.com/srd">https://www.dndbeyond.com/srd</A>. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at <A to={`${CC}legalcode`}>{CC}legalcode</A>.</p>
      <p>Die Regeltexte sind übersetzt, gekürzt und auf Meter umgerechnet. Die App ist kein offizielles Produkt und wird von Wizards of the Coast weder unterstützt noch geprüft.</p>
      <h2>Zeichen</h2>
      <p>Inhaltliche Symbole: <A to="https://game-icons.net">game-icons.net</A>, Lizenz <A to="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</A>, in Farbe und Größe angepasst. Gezeichnet von {ICON_AUTHORS}.</p>
      <p>Symbole der Bedienung: <A to="https://lucide.dev">Lucide</A>, ISC-Lizenz, © Lucide Contributors. Teile stammen aus Feather, MIT-Lizenz, © Cole Bemis.</p>
      <h2>Startbildschirm</h2>
      <p>Die beiden Filme (Burg, Taverne) sind mit künstlicher Intelligenz erzeugt: Meta Muse Video über <A to="https://higgsfield.ai">Higgsfield</A>, für die App zur Schleife geschnitten. Die gemalte Zitadelle ist Teil der App.</p>
      <h2>Schriften</h2>
      <p>Alle unter der <A to="https://openfontlicense.org">SIL Open Font License 1.1</A>: Alegreya (© 2011 The Alegreya Project Authors), Alegreya Sans (© 2013 The Alegreya Sans Project Authors), Grenze Gotisch (© 2020 The Grenze Gotisch Project Authors).</p>
      <h2>Musik</h2>
      <p>Musik von Kevin MacLeod (<A to="https://incompetech.com">incompetech.com</A>), Lizenz <A to={CC}>CC BY 4.0</A>. Für die App verkleinert, sonst unverändert.</p>
      <div lang="en" className="md-stuecke">{MUSIC.map((m) => <p key={m}>“{m}” Kevin MacLeod (incompetech.com)<br />Licensed under Creative Commons: By Attribution 4.0 License<br /><A to={CC}>http://creativecommons.org/licenses/by/4.0/</A></p>)}</div>
      <h2>Geräusche</h2>
      <p>Aufnahmen von <A to="https://freesound.org">freesound.org</A> unter <A to="https://creativecommons.org/publicdomain/zero/1.0/">CC0</A>. Eine Nennung wäre nicht nötig, wir danken trotzdem. Geschnitten und im Pegel angeglichen.</p>
      <div className="rollt"><table><thead><tr><th>In der App</th><th>Aufnahme</th><th>Von</th></tr></thead><tbody>{SOUNDS.map(([a, b, c, n]) => <tr key={n}><td>{a}</td><td><A to={`https://freesound.org/s/${n}/`}>{b}</A></td><td>{c}</td></tr>)}</tbody></table></div>
      {!!mine?.length && <><h2>Deine Dateien</h2><ul>{mine.slice(0, 200).map((a) => <li key={a.id}>{a.name}{a.source ? `, ${a.source}` : ''}{a.license ? ` (${a.license})` : ''}</li>)}</ul></>}
    </article>
  </Page>;
}
