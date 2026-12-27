import { L, P, W, type Pack } from './util';

const F: Record<string, string> = {
  nord: 'Alva,Brynja,Dagny,Eira,Freydis,Gudrun,Hella,Ingrun,Jorid,Katla,Liv,Marit,Ragna,Runa,Sigga,Solveig,Svea,Thora,Tyra,Yrsa',
  kueste: 'Annike,Beeke,Fenja,Gesche,Imke,Jella,Jorinde,Lioba,Maren,Merle,Neele,Oda,Pina,Rieke,Silke,Talea,Tomma,Wiebke',
  wueste: 'Amira,Dunja,Farisa,Hadia,Jamila,Kalila,Lamis,Marjan,Nadira,Nura,Rasha,Safiya,Samira,Tahira,Yasmin,Zahra',
  elfen: 'Aelis,Caldrea,Elaneth,Faelwen,Ilvara,Lirien,Maelis,Nimuel,Orielle,Saelith,Silmaren,Thaliel,Vaelora,Ysmera',
  zwerge: 'Balda,Brunhild,Dagna,Eisa,Gerdra,Grimma,Helja,Kordra,Magna,Orla,Ruda,Thorgard,Torrun,Vistra',
  halblinge: 'Apfela,Betti,Dotti,Fina,Grete,Hanna,Käthe,Lotti,Mina,Nelli,Pippa,Rosi,Tilda,Wanda',
  orks: 'Baga,Drusha,Ghorza,Karga,Murga,Ovra,Ragasha,Shurda,Ugra,Varka,Yazga,Zugra',
  drachen: 'Akrax,Biriva,Daarith,Farideh,Harann,Jheri,Korinna,Mishara,Raiann,Sorash,Thavara,Uadjis',
  gnome: 'Bimpel,Carlinchen,Ellywick,Fidelia,Lumina,Nissel,Orlinda,Pfiffa,Rosette,Tinka,Wilma,Zwirbel',
  hoelle: 'Akta,Bryseis,Damara,Kallista,Lerissa,Mirabel,Nemea,Orianna,Phelaia,Rieta,Trauer,Zuversicht',
};
const M: Record<string, string> = {
  nord: 'Arnulf,Bjarne,Birger,Eirik,Folkmar,Gunnar,Halvar,Ivar,Jorund,Ketil,Leif,Olav,Ragnar,Rurik,Sigurd,Sten,Torben,Ulf,Vidar,Yngvar',
  kueste: 'Arne,Bosse,Crispin,Enno,Fiete,Gero,Hauke,Hinnerk,Jasper,Keno,Lasse,Mattis,Nando,Onno,Piet,Rasmus,Tjark,Volkert',
  wueste: 'Adnan,Basim,Darius,Fahim,Hakim,Idris,Jalil,Karim,Malik,Nasir,Omid,Rafik,Samir,Tarik,Yusuf,Zafir',
  elfen: 'Aerandil,Caelum,Elandor,Faelar,Galion,Ithilas,Laeroth,Myrion,Naeris,Orophin,Saelion,Thalorn,Vaeril,Ylandir',
  zwerge: 'Alrik,Bardin,Borin,Darrok,Durgan,Egil,Fargrim,Gurdis,Harbek,Orsik,Rurikson,Thorek,Ulfgar,Vondal',
  halblinge: 'Alton,Bertel,Corrin,Emmo,Fritz,Hobart,Kaspar,Lindo,Merlo,Osbert,Pomm,Roscoe,Till,Wendel',
  orks: 'Brug,Dench,Gorbak,Grommar,Holg,Krusk,Mogh,Ront,Shump,Thokk,Urzul,Yorg',
  drachen: 'Arjhan,Balasar,Donaar,Ghesh,Heskan,Kriv,Medrash,Nadarr,Patrin,Rhogar,Shamash,Torinn',
  gnome: 'Alston,Boddynock,Dimmel,Eldon,Fonkin,Gimbel,Jebeddo,Namfoodle,Pock,Seebo,Warryn,Zook',
  hoelle: 'Akmenos,Barakas,Damakos,Ekemon,Iados,Kairon,Leucis,Melech,Pelaios,Skamos,Hoffnung,Eid',
};
const S: Record<string, string> = {
  nord: 'Sturmsohn,Eisenbart,Wolfsang,Rabenfeld,Frosthand,Langschwert,Bärentöter,Nebelfahrt,Steinbruch,Wintergrün,Hallgard,Dreiaxt',
  kueste: 'Tiedemann,Hafenschreiber,Möwenstein,Seegras,Brandungsholz,Klüver,Lüttich,Salzmann,Teerjack,Ankerlos,Strandvogt,Windhuk',
  wueste: 'al-Rahim,ben Tariq,vom Roten Brunnen,al-Zahir,Sandläufer,ibn Marwan,von den sieben Zelten,al-Farsi,Dünenkind,vom Salzsee',
  elfen: 'Abendtau,Silberzweig,Mondwasser,Sternenlaub,Nachtglas,Windgesang,Morgenreif,Dornlicht,Quellenruf,Blassblatt',
  zwerge: 'Hammerfest,Eisenquell,Schwarzamboss,Tiefenschacht,Goldader,Kupferkessel,Steinschild,Funkenschlag,Granitfaust,Erzbart',
  halblinge: 'Hügelgrün,Honigtopf,Warmherd,Leichtfuß,Teekessel,Brombeer,Unterhügel,Butterblum,Krumenpfad,Flinkfinger',
  orks: 'Knochenbrecher,Narbengesicht,Blutmond,vom Klan der Geier,Schädelspalter,Rotzahn,vom Schwarzen Fels,Einauge',
  drachen: 'Clethtinthiallor,Daardendrian,Funkenschuppe,Kepeshkmolik,Glutatem,Myastan,Frostkamm,Turnuroth',
  gnome: 'Schraubenschlüssel,Funkelstein,Pfeifenkopf,Zahnradel,Murmelbach,Kesselflick,Doppelknoten,Wurzelwerk',
  hoelle: 'Aschenkind,Dornenkrone,Glutauge,Schattenwurf,von der Schwelle,Rußhand,Mitternacht,Ohneland',
};
const byCulture = (src: Record<string, string>, g?: string) => Object.entries(src).flatMap(([k, v]) => v.split(',').map((text) => ({ text, condition: `kultur=${k}${g ? ` und g=${g}` : ''}` })));

export const leute: Pack = {
  tables: {
    GWahl: [{ text: 'w', condition: 'geschlecht=w' }, { text: 'm', condition: 'geschlecht=m' }, { text: 'w', condition: 'geschlecht!=m' }, { text: 'm', condition: 'geschlecht!=w' }],
    Kulturwahl: [{ text: 'nord', weight: 4 }, { text: 'kueste', weight: 4 }, { text: 'wueste', weight: 2 }, 'elfen', { text: 'zwerge', weight: 2 }, { text: 'halblinge', weight: 2 }, 'orks', 'gnome', 'hoelle', 'drachen'],
    Vorname: [...byCulture(F, 'w'), ...byCulture(M, 'm')],
    Nachname: byCulture(S),
    Wer: ['{{#kultur=Kulturwahl}}{{#g=GWahl}}{{Vorname}} {{Nachname}}'],
    Kurzname: ['{{#kultur=Kulturwahl}}{{#g=GWahl}}{{Vorname}}'],
    Volk: L(`Mensch ~ kultur=nord
      Mensch ~ kultur=kueste
      Mensch ~ kultur=wueste
      Elfe ~ kultur=elfen und g=w
      Elf ~ kultur=elfen und g=m
      Zwergin ~ kultur=zwerge und g=w
      Zwerg ~ kultur=zwerge und g=m
      Halblingsfrau ~ kultur=halblinge und g=w
      Halbling ~ kultur=halblinge und g=m
      Orkin ~ kultur=orks und g=w
      Ork ~ kultur=orks und g=m
      Drachenblütige ~ kultur=drachen und g=w
      Drachenblütiger ~ kultur=drachen und g=m
      Gnomin ~ kultur=gnome und g=w
      Gnom ~ kultur=gnome und g=m
      Tiefling ~ kultur=hoelle`),
    Beruf: ['Schmied', 'Kartenzeichner', 'Fährmann', 'Kräuterkundler', 'Nachtwächter', 'Totengräber', 'Müller', 'Schreiber', 'Pferdehändler', 'Falkner', 'Glasbläser', 'Zöllner', 'Schmuggler', 'Heiler', 'Puppenspieler', 'Uhrmacher', 'Jäger', 'Bäcker', 'Fischer', 'Archivar', 'Köhler', 'Gerber', 'Wirt', 'Imker', 'Söldner'].map((t) => ({ text: t, condition: 'g=m' }))
      .concat(['Schmiedin', 'Kartenzeichnerin', 'Fährfrau', 'Kräuterkundige', 'Nachtwächterin', 'Totengräberin', 'Müllerin', 'Schreiberin', 'Pferdehändlerin', 'Falknerin', 'Glasbläserin', 'Zöllnerin', 'Schmugglerin', 'Heilerin', 'Puppenspielerin', 'Uhrmacherin', 'Jägerin', 'Bäckerin', 'Fischerin', 'Archivarin', 'Köhlerin', 'Gerberin', 'Wirtin', 'Imkerin', 'Söldnerin'].map((t) => ({ text: t, condition: 'g=w' }))),
    Alter: W('blutjung,Anfang zwanzig,Mitte dreißig,in den besten Jahren,um die fünfzig,grauhaarig und zäh,uralt,schwer zu schätzen'),
    Aussehen: L(`Brandnarben an beiden Händen und ein Lächeln, das schief sitzt
      Augen in zwei Farben, eins grün, eins wie Bernstein
      riecht immer nach Rauch und Pfefferminze
      trägt einen Mantel, der für jemand Größeren gemacht wurde
      ein Zopf bis zum Gürtel, mit kleinen Glocken darin
      die Nase wurde mehr als einmal gebrochen
      Tintenflecken bis zu den Ellbogen
      ein Holzbein, in das Städtenamen geschnitzt sind
      bewegt sich lautlos, auch auf Kies
      viel zu schöne Stiefel für die übrige Kleidung
      Sommersprossen und ein fehlender Schneidezahn
      eine tätowierte Schlange, die am Handgelenk beginnt und irgendwo im Kragen endet
      hält sich so gerade, als stünde eine Kompanie dahinter
      ständig Mehl, Staub oder Sägespäne im Haar
      ein Auge aus Glas, das nicht immer in dieselbe Richtung schaut
      Finger voller billiger Ringe, einer davon ist echt
      trägt ein Huhn unter dem Arm und erklärt das nicht
      kahl geschoren, mit einer frischen Naht über dem Ohr`),
    Stimme: L(`flüstert, sobald es wichtig wird
      redet in halben Sätzen und lässt die andere Hälfte
      lacht vor der Pointe
      eine tiefe, langsame Stimme wie ein Mühlstein
      spricht von sich selbst in der dritten Person
      stellt nach jedem Satz eine Frage, oder?
      näselt und betont jedes Wort falsch
      summt, wenn niemand antwortet
      zählt beim Reden an den Fingern mit
      benutzt Seemannswörter, war aber nie auf See
      wiederholt das letzte Wort, das letzte Wort
      spricht sehr höflich, je wütender, desto höflicher`),
    Wesen: L(`großzügig, solange jemand zusieht
      misstrauisch gegen alle, die zu nett sind
      neugierig bis zur Dummheit
      stur wie ein Esel, aber auf seine Art gerecht
      immer hungrig und nie peinlich berührt
      schwermütig, mit plötzlichen Anfällen guter Laune
      liebt Ordnung und leidet an der Welt
      prahlt mit Taten, die andere vollbracht haben
      vergisst Namen, aber niemals Schulden
      tapfer in Worten, bleich in Taten
      mütterlich zu Fremden, streng zur Familie
      wettet auf alles, auch auf das Wetter
      glaubt an Vorzeichen und findet überall welche
      hört besser zu, als es den Anschein hat
      kann keinen Streit ungelöst stehen lassen
      hält Versprechen auch dann, wenn es weh tut`),
    Will: L(`will die Werkstatt der Eltern zurückkaufen
      sucht einen Bruder, der sich vor Jahren zur Armee gemeldet hat
      möchte einmal im Leben das Meer sehen
      braucht bis Neumond [[3d6*10]] Goldmünzen
      will, dass endlich jemand die Wahrheit über den Brand aufschreibt
      sammelt Beweise gegen den eigenen Herrn
      träumt von einem Lokal mit genau vier Tischen
      will einen Schwur loswerden, der im Rausch geschworen wurde
      möchte in die Gilde aufgenommen werden, die ihn schon zweimal abgelehnt hat ~ g=m
      möchte in die Gilde aufgenommen werden, die sie schon zweimal abgelehnt hat ~ g=w
      will das letzte Rezept der Großmutter entschlüsseln
      sucht einen würdigen Gegner im Brettspiel
      will fort, bevor die Vergangenheit eintrifft`),
    Angst: L(`fürchtet tiefes Wasser
      fürchtet den Tag, an dem jemand nach dem alten Namen fragt
      hat Angst vor Raben, seit einer gesprochen hat
      fürchtet, so zu werden wie der eigene Vater
      kann geschlossene Räume nicht ertragen
      fürchtet sich vor Spiegeln in dunklen Zimmern
      hat Angst, vergessen zu werden
      fürchtet Magie, auch die nützliche
      fürchtet den Winter und hortet Vorräte
      hat Angst vor dem eigenen Zorn`),
    Geheim: L(`arbeitet für {{Auftraggeber}}, und zwar nicht freiwillig
      hat den Schlüssel zu einer Tür, die offiziell nicht existiert
      ist seit drei Jahren tot gemeldet und findet das praktisch
      versteckt {{Versteckt}} unter den Dielen
      hat einen Mord gesehen und den Täter zum Essen eingeladen
      kann nicht lesen und tut alles, damit es niemand merkt
      ist mit der meistgesuchten Person der Gegend verwandt
      zahlt jeden Monat Schweigegeld an {{Wer}}
      hat das Amt mit gefälschten Papieren bekommen
      hört nachts eine Stimme, die immer recht behält
      hat einmal einen Freund verraten und trägt dessen Ring
      wird bei Vollmond zu etwas, das Hühner mag
      kennt den zweiten Eingang zum Grab der Gründer
      hat eine Prophezeiung gekauft und sie ist eingetroffen
      ist gar nicht {{$beruf}}, sondern auf der Flucht ~ beruf!=x
      züchtet im Keller etwas, das nicht mehr in den Keller passt`),
    Auftraggeber: L(`eine Schmugglerbande
      den Baron
      eine Hexe aus dem Moor
      die Diebesgilde
      einen Orden, der sich nie vorstellt
      einen Drachen in Menschengestalt
      die eigene Großmutter, die eigentlich tot ist
      jemanden, der nur Briefe schickt`),
    Versteckt: L(`eine Kiste mit fremden Zähnen
      eine halbe Schatzkarte
      die Krone eines Landes, das es nicht mehr gibt
      ein schlafendes Drachenei
      [[4d6*10]] Goldmünzen mit falscher Prägung
      ein Buch, das leise atmet
      Briefe einer Königin
      eine Uniform der Gegenseite`),
    Gefallen: L(`Weiß, wer nachts die Brücke benutzt.
      Kann die Gruppe ungesehen durch das Nordtor bringen.
      Kennt einen Heiler, der keine Fragen stellt.
      Besitzt eine Karte, auf der ein Weg mehr eingezeichnet ist.
      Leiht der Gruppe einen Esel. Der Esel heißt {{Kurzname}}.
      Hat noch einen Gefallen beim Hauptmann der Wache offen.
      Weiß, welches Fass keinen Wein enthält.
      Schreibt jede Handschrift nach.`),
    Kindheit: L(`wuchs als jüngstes von neun Kindern über einer Gerberei auf
      wurde als Säugling in einem Boot gefunden, zusammen mit einem fremden Wappen
      lernte lesen von einem Gefangenen, dem jeden Tag das Essen zu bringen war
      verbrachte die Kindheit auf der Straße, im Wagen einer Schauspieltruppe
      kam aus einem reichen Haus, das in einer einzigen Nacht arm wurde
      wuchs in einem Kloster auf, dessen Glocke man nie läuten durfte
      hütete Ziegen auf einem Berg, der manchmal antwortete
      war das Lehrkind einer Hexe und musste die Spinnen zählen`),
    Wendepunkt: L(`Dann kam der Winter, in dem der Fluss nicht mehr auftaute, und alle mussten gehen.
      Mit sechzehn wurde ein Diebstahl angehängt. Der wahre Dieb trägt heute ein Amt.
      Bei einem Grubenunglück überlebte nur eine Person, und die redet nicht gern darüber.
      Ein Fremder bezahlte die Schulden der Familie und verlangte dafür nichts. Noch nicht.
      In der Schlacht an der Aschenfurt lief die eigene Einheit davon, eine blieb stehen.
      Ein Fund im Acker, eine Hand aus Metall, änderte alles.
      Die große Liebe heiratete den Feind. Es gab ein Fest, dann ein Feuer.
      Ein Geist gab einen Auftrag, der bis heute nicht erfüllt ist.`),
    Heute: L(`Heute lebt sie von kleinen Aufträgen und schläft mit dem Rücken zur Wand. ~ g=w
      Heute lebt er von kleinen Aufträgen und schläft mit dem Rücken zur Wand. ~ g=m
      Heute kennt fast jeder in der Gegend den Namen, aber kaum jemand die Geschichte.
      Seitdem führt jeder Weg zurück an diesen Ort, egal wie weit die Reise geht.
      Geblieben sind eine Narbe, ein Lied und eine offene Rechnung.
      Seitdem gilt eine Regel: niemals ein Versprechen geben, das man nicht halten kann.
      Der Neuanfang steht kurz bevor. Es fehlt nur jemand, der hilft.`),
    Andenken: L(`ein halbes Medaillon, die andere Hälfte trägt jemand anderes
      ein Schlüssel ohne Schloss
      ein Kinderschuh aus Silber
      ein Messer mit fremden Initialen
      eine Feder, die nicht nass wird
      ein Würfel, der immer die Drei zeigt
      ein verkohltes Stück Geigenholz
      ein Brief, der nie abgeschickt wurde`),
    Verflossen: L(`{{Wer}}, einst engste Verbündete, heute die Rivalin
      {{Wer}}, der noch immer jeden Herbst schreibt
      ein Hauptmann der Wache, der den Fall nie abgeschlossen hat
      die eigene Schwester, die auf der anderen Seite steht
      ein Lehrmeister, der spurlos verschwand
      eine Diebin, die etwas Wertvolles zurückgeben will`),
    GeruechtWer: L(`der Bürgermeister
      die alte Müllerin
      der neue Priester
      das Mädchen mit den Raben
      der Hauptmann der Wache
      die Witwe vom Hügel
      der stumme Totengräber
      ein Händler aus dem Süden
      der Lehrling des Alchemisten
      die Baronin`),
    GeruechtWas: L(`{{^GeruechtWer}} kauft seit Wochen Salz, viel mehr, als ein Mensch essen kann.
      Im Brunnen spiegelt sich nachts ein Mond zu viel.
      {{^GeruechtWer}} ist im letzten Winter gestorben. Trotzdem steht jeden Morgen Rauch über dem Haus.
      Unter der Kirche gibt es eine zweite Kirche.
      Die Wölfe im Wald tragen Halsbänder.
      Wer um Mitternacht dreimal an die Mühle klopft, bekommt Antwort.
      {{^GeruechtWer}} bezahlt mit Münzen, die noch nicht geprägt wurden: Das Datum liegt in der Zukunft.
      Der Drache in den Bergen ist gar nicht tot, er hat nur geheiratet.
      Drei Kinder haben denselben Traum geträumt, und jetzt zeichnen alle dieselbe Tür.
      In der Mine graben sie nicht mehr nach Eisen, sondern nach einer Stimme.
      {{^GeruechtWer}} hat kein Spiegelbild. Der Barbier hat es gesehen und ist abgereist.
      Das Schiff, das gestern einlief, hatte niemanden an Bord, aber eine warme Suppe auf dem Herd.
      Die Statue auf dem Marktplatz hat die Hand gewechselt.
      Jemand kauft alle Karten der Gegend auf und verbrennt sie.
      Die Raben sprechen seit Neuestem mit dem Akzent der Hauptstadt.
      Im alten Turm brennt Licht, obwohl es keine Treppe mehr gibt.
      {{^GeruechtWer}} hat einen Zwilling, und einer von beiden ist eingesperrt.
      Der letzte Steuereintreiber kam an, trank ein Bier und wurde zu Laub.
      Das Vieh weigert sich, über die neue Brücke zu gehen.
      Wer im Teich badet, vergisst seinen zweiten Vornamen.`),
    GeruechtWahr: L(`Wahr: Es ist genau so, und jemand möchte, dass die Gruppe es erfährt.
      Wahr, aber schon ein Jahr her. Die Folgen kommen erst jetzt.
      Halb wahr: Die Sache stimmt, aber es war jemand ganz anderes.
      Halb wahr: Es gibt eine harmlose Erklärung und dahinter eine schlimme.
      Falsch: {{GeruechtWer}} hat es erfunden, um von etwas anderem abzulenken.
      Falsch, aber jemand hat daran geglaubt und ist deshalb in Gefahr.`),
    GeruechtQuelle: L(`ein betrunkener Fuhrmann, der es von seiner Schwester weiß
      zwei Kinder, die für eine Kupfermünze alles erzählen
      an der Wand der Latrine eingeritzt
      die Wirtin, aber nur flüsternd
      ein Barde, der noch einen Reim auf „Leiche“ sucht
      ein Zettel, eingewickelt um einen Hering
      eine Waschfrau, die die Flecken gesehen hat
      der Nachtwächter, kreidebleich`),
    GeheimnisWer: L(`Der Orden der Lampenträger
      Der Rat der Stadt
      Die Familie des Barons
      Der freundliche Bäcker
      Die Gilde der Fährleute
      Der Tempel am Markt
      Die Heldin des letzten Krieges
      Das älteste Kind des Dorfes`),
    GeheimnisWas: L(`hat den Krieg nicht gewonnen, sondern gekauft.
      füttert seit hundert Jahren etwas unter der Erde, damit es schläft.
      hat das Testament gefälscht. Der wahre Erbe putzt im selben Haus die Stiefel.
      kennt das Datum, an dem die Stadt untergehen wird, und hat schon gepackt.
      hat einen Pakt geschlossen, und die erste Rate ist fällig.
      hat die Quelle vergiftet, um eine schlimmere Seuche aufzuhalten.
      besteht aus nur einer einzigen Person mit sehr vielen Masken.
      hält einen Gott gefangen, der sich für einen Hund hält.
      hat den Drachen nie getötet, sondern adoptiert.
      hat die Landkarten geändert, damit niemand mehr das alte Dorf findet.`),
    GeheimnisSpur: L(`ein Kassenbuch, in dem jeden Monat dieselbe Summe fehlt
      ein Gemälde, auf dem eine Person übermalt wurde
      ein Kinderreim, der genau beschreibt, was geschah
      ein Grab ohne Sarg
      ein Siegelring in einem Fischbauch
      ein Papagei, der noch die alten Passwörter kennt
      frische Kratzer an einer alten Tür
      ein Zeuge, der jeden Tag Blumen an eine leere Mauer legt`),
    GeheimnisFolge: L(`Kommt es heraus, gibt es noch in derselben Nacht einen Aufstand.
      Wer es weiß, wird entweder reich oder verschwindet.
      Zwei Fraktionen würden alles dafür geben, eine dritte dafür töten.
      Die Betroffenen würden der Gruppe danken. Alle anderen nicht.
      Das Schweigen hat einen Preis, und der steigt seit gestern.`),
    Beschimpfung: L(`Du bist so nützlich wie ein Sieb im Seenot.
      Deine Klinge ist stumpf, aber gegen deinen Verstand ist sie ein Rasiermesser.
      Ich habe Trolle gesehen, die sich nach deinem Anblick die Augen gewaschen haben.
      Du kämpfst, als hättest du beide Hände am falschen Arm.
      Selbst dein Schatten geht lieber hinter dir.
      Wenn Dummheit leuchten würde, bräuchten wir keine Fackeln.
      Deine Ahnen drehen sich im Grab, man könnte Mühlen damit antreiben.
      Dich hat man als Kind wohl zu nah am Kobold gestillt.
      Du riechst wie der Traum einer Kanalratte.
      Ich würde dich ja beleidigen, aber die Natur war schneller.
      Mein Großvater kämpft besser. Er ist seit zehn Jahren tot.
      Du hast den Mut eines Löwen und den Verstand seines Mittagessens.
      Geh zurück in die Suppe, aus der du gekrochen bist, du Knödel!
      Sogar der Gallertwürfel hätte dich wieder ausgespuckt.
      Dein Plan hat mehr Löcher als deine Stiefel, und die sind Sandalen.
      Man sagt, du hättest ein Gesicht für dunkle Verliese.
      Hast du das Schwert gestohlen, oder hat es dich verloren?
      Nimm den Helm ab. Ach so, das ist dein Kopf.
      Ein Mimik hat sich mal in dich verwandelt. Er hat sich bis heute nicht erholt.
      Du bist das beste Argument für Fallgruben.
      Wenn du denkst, hört man die Zahnräder rosten.
      Deine Zaubersprüche klingen wie ein Esel mit Schluckauf.
      Ich habe schon tapferere Pilze gegessen.
      Du würdest beim Versteckspielen gegen einen Baum verlieren.`),
    BeleidigungTon: L(`trocken, ohne aufzusehen
      brüllend quer über den Marktplatz
      zuckersüß, mit einem Knicks
      als Reim zur Laute
      flüsternd, direkt vor dem ersten Hieb
      auf Zwergisch, mit Übersetzung hinterher`),
    Konter: L(`„Schön. Und jetzt noch einmal mit Zähnen.“
      „Das hat deine Mutter auch gesagt, bevor sie dich ausgesetzt hat. Bei den Kobolden. Die haben dich zurückgebracht.“
      Schweigen, dann langsames Klatschen.
      „Ich schreibe mir das auf. Wie buchstabiert man ‚Verlierer‘?“
      „Ist das ein Zauber oder nur dein Atem?“
      „Endlich jemand, der sich selbst so ehrlich beschreibt.“`),
  },
  specs: {
    name: { pre: '{{#g=GWahl}}', title: '{{$n1}}', parts: P(`n1:Erster Vorschlag={{Vorname}} {{Nachname}}
      n2:Zweiter Vorschlag={{Vorname}} {{Nachname}}
      n3:Dritter Vorschlag={{Vorname}} {{Nachname}}
      n4:Rufname={{Vorname}}, genannt „{{der Rabe|die Nadel|Halbmond|der dritte Versuch|Glückspilz|Zweimalgestorben|Rostfuß|die leise Post|Sturmkind|Achtfinger|Pfennigfuchser|Morgenrot}}“`) },
    npc: { pre: '{{#g=GWahl}}{{#beruf=Beruf}}{{#volk=Volk}}', title: '{{$name}}', parts: P(`name:Name={{Vorname}} {{Nachname}}
      rolle:Wer das ist={{$volk}}, {{Alter}}, {{$beruf}}
      aussehen:Auf den ersten Blick={{Aussehen}}
      stimme:So spricht die Person={{Stimme}}
      wesen:Wesen={{Wesen}}
      !will:Antrieb={{Will}}
      !angst:Furcht={{Angst}}
      !geheim:Geheimnis={{Geheim}}
      !nutzen:Nützlich für die Gruppe={{Gefallen}}`) },
    persoenlichkeit: { title: '{{Schwarz auf Weiß|Ein Mensch aus Widersprüchen|Kein einfacher Charakter|Nach außen, nach innen}}', pre: '{{#g=GWahl}}', parts: P(`wesen:Grundzug={{Wesen}}
      zweites:Und zugleich={{Wesen}}
      stimme:Stimme={{Stimme}}
      angewohnheit:Angewohnheit={{Aussehen}}
      will:Antrieb={{Will}}
      angst:Furcht={{Angst}}`) },
    hintergrund: { title: 'Die Geschichte von {{$wer}}', pre: '{{#g=GWahl}}{{#wer=Wer}}', parts: P(`kindheit:Herkunft={{$wer}} {{Kindheit}}.
      wende:Der Wendepunkt={{Wendepunkt}}
      heute:Heute={{Heute}}
      andenken:Geblieben ist={{Andenken}}
      person:Noch nicht vorbei={{Verflossen}}
      !geheim:Was niemand weiß={{Geheim}}`) },
    geruecht: { title: '{{Man erzählt sich|Hast du schon gehört|Unter uns gesagt|Beim dritten Bier}}', parts: P(`was:Das Gerücht={{GeruechtWas}}
      quelle:Woher es kommt={{GeruechtQuelle}}
      !wahr:Was daran stimmt={{GeruechtWahr}}
      zweites:Und außerdem={{GeruechtWas}}`) },
    geheimnis: { title: '{{Hinter verschlossener Tür|Unter dem Siegel|Was keiner sagt|Das Schweigen}}', parts: P(`!was:Das Geheimnis={{GeheimnisWer}} {{GeheimnisWas}}
      spur:Erste Spur={{GeheimnisSpur}}
      zweite:Zweite Spur={{GeheimnisSpur}}
      !wer:Wer es bewacht={{Wer}}, {{Aussehen}}
      !folge:Wenn es herauskommt={{GeheimnisFolge}}`) },
    beleidigung: { title: '{{Mit Verlaub|Ein freundliches Wort|Zunge statt Klinge}}', parts: P(`eins:Die Beleidigung={{Beschimpfung}}
      ton:So vorgetragen={{BeleidigungTon}}
      konter:Die Antwort={{Konter}}
      zwei:Zum Nachlegen={{Beschimpfung}}`) },
  },
};
