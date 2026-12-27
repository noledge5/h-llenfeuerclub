import { L, P, W, type Pack } from './util';

export const orte: Pack = {
  tables: {
    TavAdj: W('singenden,letzten,rostigen,blinden,tanzenden,goldenen,schlafenden,dreibeinigen,lachenden,verbrannten,stummen,betrunkenen,einäugigen,flüsternden,hungrigen,krummen,silbernen,ertrunkenen,ehrlichen,müden'),
    TavM: W('Greif,Amboss,Eber,Barden,Galgen,Mond,Kessel,Raben,Riesen,Hering,Drachen,Fass,Einhorn,Knochen,Hufeisen,Schwein,Leuchtturm,Mimik,Troll,Esel'),
    TavF: W('Laterne,Krähe,Nixe,Axt,Witwe,Gans,Krone,Mühle,Hexe,Forelle,Glocke,Ziege,Tarnkappe,Spinne,Wildkatze'),
    TaverneName: L(`4x Zum {{TavAdj}} {{TavM}}
      3x Zur {{TavAdj}} {{TavF}}
      Drei Krüge und ein Zahn
      Beim nassen Hund
      Kein Ausgang
      Das vorletzte Bier
      Oma Hildes Keller
      Neun Stufen abwärts
      Morgen wieder nüchtern`),
    Rolle: L(`Wirt ~ g=m
      Wirtin ~ g=w`),
    TavStimmung: L(`Ein Feuer aus Treibholz brennt blau, und alle tun so, als sei das normal.
      Von der Decke hängen Hunderte Schuhe. Jeder gehört jemandem, der nicht zahlen konnte.
      Drei lange Tische, ein Boden voller Stroh, und in der Ecke schläft ein Bär. Er zahlt Miete.
      Es riecht nach Zwiebeln, nassem Leder und frischem Brot. Jemand stimmt eine Fidel, falsch.
      Die Schankstube liegt im Rumpf eines umgedrehten Schiffs. Bei Sturm knarrt sie, als wolle sie los.
      Kerzen in Totenschädeln, aber mit gehäkelten Deckchen darunter.
      So voll, dass man im Stehen isst. Auf dem Tresen wird um ein Huhn gewürfelt.
      Fast leer. Die Stühle stehen noch so, als wären alle gleichzeitig aufgestanden.
      Der ganze Raum neigt sich leicht nach Norden. Suppe wird nur halbvoll serviert.
      An den Wänden hängen Steckbriefe. Einige der Gesuchten sitzen darunter.`),
    TavGast: L(`ein Ritter, der seine Rüstung beim Kartenspiel verloren hat und jetzt ein Fass trägt
      zwei Zwerginnen, die seit gestern schweigend armdrücken
      eine Kartenzeichnerin, die jeden Gast nach dem Weg fragt und mitschreibt
      ein sehr kleiner Mann mit einer sehr großen Kiste, aus der es klopft
      eine Hochzeitsgesellschaft ohne Braut
      ein Barde, der nur ein Lied kann, aber das mit neunzehn Strophen
      eine alte Frau, die gegen sich selbst Schach spielt und betrügt
      vier Söldner, die leise ihr Geld zählen und immer wieder zur Tür sehen
      ein Priester, der heimlich die Zutatenliste der Suppe segnet
      ein Mädchen mit einem Raben, der die Bestellungen aufnimmt
      ein Henker im Urlaub, der es allen erzählt
      eine Gestalt im Kapuzenmantel, die sich über die Klischees anderer Kapuzenträger beschwert
      ein Halbork, der strickt und sehr gute Ratschläge gibt
      ein Gelehrter, der eine Wette sucht: Er weiß, wann der nächste Blitz einschlägt`),
    TavAerger: L(`Heute Nacht wird eingebrochen. Die Einbrecher sitzen schon am Nebentisch und sind nervös.
      Im Keller hat jemand eine zugemauerte Tür freigelegt. Dahinter brennt Licht.
      Der Steuereintreiber kommt um acht. Jemand soll ihn ablenken, bis das zweite Kassenbuch fertig ist.
      Das Bier ist verzaubert: Wer davon trinkt, kann eine Stunde lang nicht lügen.
      Ein Gast ist im Zimmer Nummer vier verschwunden. Die Tür war von innen verriegelt.
      Zwei Banden haben denselben Hinterraum gemietet, zur selben Stunde.
      Der Koch ist fort. Wer bis Mitternacht für vierzig Leute kocht, wohnt eine Woche umsonst.
      Das Haus steht auf einem alten Grab, und dem Bewohner ist es zu laut.
      Ein Kind verkauft Lose. Der Hauptgewinn ist echt, und er lebt.
      Unter dem dritten Tisch klebt eine Nachricht, die für jemand anderen bestimmt war.
      Um Mitternacht betritt eine Person den Raum, die allen Gästen bekannt vorkommt. Jeder hält sie für jemand anderen.`),
    TavPreis: L(`Bett im Saal [[1d4+3]] Kupfer, Kammer [[1d4+4]] Silber, Frühstück inbegriffen
      Kammer [[1d4+4]] Silber, wer schnarcht zahlt doppelt
      Schlafplatz im Heu [[1d3+1]] Kupfer, der Hahn weckt gratis
      Zimmer [[1d2+1]] Gold, dafür mit echtem Glas im Fenster`),
    Gericht: L(`Eintopf „Gestern und Heute“ mit Rüben, Speck und einem Lorbeerblatt aus dem Vorjahr
      Kaninchen in dunkler Biersoße, dazu Klöße so groß wie Fäuste
      geräucherter Flussaal auf Schwarzbrot mit saurem Rahm
      Pilzpfanne aus dem Zwielichtwald, von der man angenehm träumt
      Hammelkeule in Heu gegart, mit verbranntem Honig
      Blutwurst mit Äpfeln und einem Klecks Senf, der Tränen treibt
      eine Pastete, deren Füllung der Wirt nur flüsternd nennt
      gebackener Kürbis mit Ziegenkäse und Walnüssen
      Krebssuppe, in der die Krebse noch eine Meinung haben
      Linsen mit geröstetem Knoblauch und einem halben Laib Brot
      Riesenspinnenbein in Butter, schmeckt nach Krebs, sagt der Koch
      Erbsenbrei mit Speckkruste, seit drei Generationen im selben Topf
      Forelle mit wildem Thymian, heute früh noch im Mühlbach
      Basiliskenei, hart gekocht, Augen beim Pellen bitte schließen
      Zwiebelkuchen, so breit wie der Tisch
      ein ganzes Huhn, gefüllt mit einem kleineren Huhn`),
    Nachspeise: L(`Bratapfel mit Nüssen und heißem Met
      Honigkuchen in Form eines Drachen, den Kopf bekommt das Geburtstagskind
      Pfannkuchen mit Holundermus
      ein Stück Eis vom Gletscher mit Beerensirup
      Mohnkringel, die singen, wenn man hineinbeißt
      gebrannte Mandeln in einer Tüte aus alten Steckbriefen`),
    Getränk: L(`Dunkelbier aus Eichenfässern, schwer wie ein nasser Mantel
      Holundersaft mit Minze, eiskalt aus dem Brunnen
      Drachenschluck, ein Ingwertrunk, bei dem kurz Rauch aus der Nase steigt
      heißer Apfelmost mit Zimt und einer Prise Salz
      Mondmilch, die im Dunkeln schwach leuchtet
      Zwergischer Kellergeist, wird mit einem Warnhinweis serviert
      Brennnesseltee, angeblich gegen alles
      Met mit einer Biene darin, sie gehört so
      Quellwasser, dreimal gesegnet und trotzdem trüb
      Schwarzer Tee mit Butter, wie ihn die Karawanen trinken
      Nebelwein, der nach dem schmeckt, woran man gerade denkt
      Brombeerlimonade nach dem Rezept einer Hexe, sie steht daneben und passt auf`),
    GerichtWirkung: L(`Wärmt so gründlich, dass die nächste Nacht im Freien nicht friert.
      Eine Stunde lang riecht alles nach Zuhause.
      Nichts Magisches. Aber niemand hat je etwas übrig gelassen.
      Die Zunge färbt sich blau, bis zum nächsten Morgen.
      Wer aufisst, darf seinen Namen in den Tisch ritzen.
      Macht mutig: Vorteil auf den nächsten Rettungswurf gegen Furcht.
      Macht so satt, dass eine Ration gespart ist.
      Man versteht für kurze Zeit, was Hunde wollen. Meistens das Essen.`),
    GerichtHaken: L(`Die wichtigste Zutat wächst nur an einem Ort, und dort haust jetzt etwas.
      Das Rezept ist gestohlen, und die Bestohlene sitzt im Raum.
      Es wird nur bei Neumond gekocht. Niemand sagt, warum.
      Jemand am Nachbartisch isst dasselbe und fällt langsam vom Stuhl.
      Der Koch sucht Kostproben aus der Ferne und zahlt gut.
      Im Teller liegt ein Ring.`),
    DorfVorn: W('Eichen,Raben,Mühl,Nebel,Stein,Birken,Kalten,Wolfs,Silber,Dornen,Moor,Hirsch,Asch,Winter,Glocken,Krähen,Linden,Salz,Otter,Hollen'),
    DorfHinten: W('brunn,furt,hain,feld,grund,wied,moos,bruck,hall,rode,stein,au,winkel,tal,heim,quell'),
    DorfName: L(`6x {{DorfVorn}}{{DorfHinten}}
      Hinter{{DorfHinten}}
      Drei{{eichen|brunnen|kreuzen|weiler}}
      Unter {{DorfVorn}}{{hall|stein|au}}`),
    DorfLage: L(`an einer Furt, die im Frühjahr zum reißenden Strom wird
      auf einem Hügel, der bei genauem Hinsehen zu gleichmäßig ist
      am Rand eines Waldes, dessen erste Baumreihe weiß gestrichen wurde
      rund um einen Brunnen, an dem niemand nach Sonnenuntergang schöpft
      in einem Tal, in dem es immer ein wenig nach Schwefel riecht
      auf Pfählen über einem See, die Kinder können schwimmen, bevor sie laufen
      an einer Kreuzung, deren vierter Wegweiser abgesägt wurde
      im Schatten einer Burgruine, aus der alle Häuser gebaut sind
      zwischen Weinbergen, in denen nachts Laternen wandern`),
    DorfLebt: L(`Schafe und den besten Käse weit und breit
      Torf, Aale und gelegentlich eine Moorleiche
      Honig, denn hier gibt es mehr Bienenkörbe als Menschen
      ein Sägewerk, das Tag und Nacht läuft
      Pilger, die ein Wunder sehen wollen
      eine Silbermine, die fast erschöpft ist
      Glocken, die im ganzen Reich läuten
      Schmuggel, was alle abstreiten, auffallend gleichzeitig`),
    DorfBesonders: L(`Alle Türen sind rot gestrichen. Eine nicht.
      Die Dorfglocke läutet von selbst, immer einen Tag vor einem Todesfall.
      Hier wird nie gestritten. Es wird abgestimmt, mit schwarzen und weißen Steinen.
      Kinder lernen zuerst schweigen, dann sprechen.
      In jedem Fenster steht eine Puppe, die nach draußen schaut.
      Das Dorf hat zwei Bürgermeister, die einander nicht anerkennen.
      Auf dem Friedhof gibt es ein offenes Grab, das nie zufällt.
      Katzen haben Vorfahrt. Das steht so im Dorfrecht.
      Einmal im Jahr tauschen alle für einen Tag den Beruf.`),
    DorfNot: L(`Seit drei Nächten fehlt jeden Morgen ein Tier. Heute fehlte ein Hirtenjunge.
      Der Fluss führt schwarzes Wasser, und flussaufwärts antwortet niemand mehr.
      Ein Fremder hat das halbe Dorf gekauft und verlangt, dass es bis zum Vollmond leer steht.
      Die Ernte ist reif, zwei Monate zu früh, und niemand traut sich, davon zu essen.
      Räuber fordern Schutzgeld. Ihre Anführerin ist hier aufgewachsen.
      Ein Fieber lässt die Kranken dieselbe Sprache sprechen, die keiner kennt.
      Das Dorf versteckt jemanden, und der Suchtrupp steht vor der Brücke.
      Die Toten vom alten Schlachtfeld sind aufgestanden und bestellen friedlich die Felder.`),
    Herrschaft: L(`ein Ältestenrat aus fünf Frauen, die sich seit der Kindheit streiten
      ein junger Baron, der lieber Vögel malt
      eine Bürgermeisterin, die jedes Jahr neu ausgelost wird
      ein pensionierter Hauptmann mit Holzbein und klaren Regeln
      die reichste Familie, und das lässt sie alle spüren
      die Priesterin, weil sonst niemand lesen kann
      ein Rat der Zünfte, der hinter verschlossenen Türen tagt
      niemand, und bisher ging das gut`),
    StadtVorn: W('Greifen,Königs,Schwarz,Löwen,Sturm,Eisen,Sonnen,Drachen,Hohen,Kron,Rosen,Falken,Alt,Marmor'),
    StadtHinten: W('burg,hafen,wacht,tor,berg,stadt,mark,fels,markt'),
    StadtBild: L(`Sieben Brücken übereinander, auf jeder ein eigener Markt
      Weiße Mauern, dahinter so viele Türme, dass die Straßen nie Sonne sehen
      In den Rippen eines toten Riesen gebaut, der Dom sitzt im Schädel
      Eine Hafenstadt aus Backstein, deren Kräne nachts wie Reiher aussehen
      In Terrassen in den Berg gehauen: unten Rauch, oben Rosengärten
      Kanäle statt Straßen, Laternenboote statt Kutschen
      Die eine Hälfte brannte vor zehn Jahren ab. Sie wird nie wieder aufgebaut, und keiner sagt, warum
      Eine Ringstadt um einen See, in dessen Mitte ein Turm ohne Tür steht`),
    StadtViertel: L(`das Glockenviertel, in dem jede Gasse einen eigenen Klang hat
      der Lumpenhof, wo man alles bekommt und nichts gekauft hat
      die Tintengasse mit Schreibern, Fälschern und einem Verlag für Flüche
      das Ofenquartier, warm im Winter und voller Funken
      die Hohen Gärten, in die man nur mit Einladung kommt
      der Unterhafen, halb überflutet, bewohnt von Leuten, die offiziell nicht existieren
      das Nadelöhr, eine Gasse, so eng, dass sich dort alle Feinde begegnen
      der Tiermarkt, auf dem seit gestern ein Käfig leer steht`),
    StadtMacht: L(`der Rat der Zwölf, von denen seit Jahren nur elf gesehen werden
      eine Fürstin, die das Volk liebt und dem Adel nicht traut
      die Händlergilde, der Bürgermeister unterschreibt nur
      drei Familien, die sich die Stadt nach Wochentagen teilen
      ein Orden von Magiern, der versprochen hat, sich nie einzumischen
      ein Kind von neun Jahren und seine sehr freundliche Tante`),
    StadtNot: L(`In einer Woche wird gewählt, und zwei der drei Kandidaten sind verschwunden.
      Das Korn reicht noch neun Tage. In den Speichern des Adels reicht es für neun Monate.
      Jede Nacht verschwindet ein Haus. Am Morgen ist da nur glattes Pflaster.
      Die Wache streikt, und die Diebesgilde sorgt nun für Ordnung. Sie macht es besser.
      Ein Drache hat höflich um einen Termin beim Rat gebeten.
      Unter der Stadt ist etwas aufgewacht, und die Brunnen singen.
      Eine Prinzessin aus dem Nachbarreich ist hier untergetaucht, und drei Seiten suchen sie.`),
    StadtOrt: L(`die Bibliothek der verbotenen Kochbücher
      eine Arena, in der nur mit Worten gekämpft wird
      der Galgenbaum, der jeden Frühling blüht
      das Uhrenhaus, dessen Uhr rückwärts bis zu einem Datum zählt
      ein Bad mit Wasser, das Narben verblassen lässt
      der Markt der letzten Dinge, geöffnet nur zwischen zwei Glockenschlägen
      das Grab der Stadtgründerin, vor dem jeden Tag frische Tinte steht`),
    ReichName: L(`3x {{Alt|Hoch|Nieder|West|Ost|Schwarz|Silber|Sturm}}{{mark|land|gard|heim|reich|wald}}
      Das Königreich {{Varland|Ostrien|Kaledor|Merowin|Thalassa|Brannoch|Isgard|Velmora}}
      Die {{Sieben|Neun|Freien|Verbrannten|Vereinten}} {{Täler|Inseln|Marken|Städte}}`),
    ReichHerr: L(`Königin {{Kurzname}}, die Unbeugsame, regiert seit vierzig Jahren und hat keine Erben
      Zwei Geschwister teilen sich den Thron, jede Stunde wechselt die Krone
      Ein Regent herrscht für einen König, der seit elf Jahren schläft
      Der König ist alt und gütig. Seine Berater sind weder das eine noch das andere
      Eine Kaiserin, die niemand ohne Maske gesehen hat
      Der Thron ist leer. Regiert wird nach den Büchern der letzten Königin, Seite für Seite`),
    ReichLand: L(`endlose Weizenebenen, durchzogen von Kanälen
      schwarze Nadelwälder und Seen, so klar wie Glas
      Felsküsten mit tausend Buchten und genauso vielen Schmugglern
      Hochebenen, über die der Wind ganze Schafherden treibt
      rote Wüste im Süden, ewiger Schnee im Norden, und alles dazwischen
      Vulkaninseln, die durch Hängebrücken verbunden sind`),
    ReichStark: L(`Pferde, für die andere Länder Kriege führen würden
      eine Flotte aus schwarzen Segeln
      Gesetze, an die sich sogar der Adel hält
      Schulen, die auch Bauernkinder aufnehmen
      Eisen, Kohle und Schmiede mit Geheimnissen
      ein Bündnis mit Riesen, das seit neun Generationen hält`),
    ReichRiss: L(`Die Provinzen im Osten zahlen seit dem Frühjahr keine Steuern mehr.
      Magie ist verboten, seit ein Zauberer den Mond verdunkelte. Der Hof hält sich nicht daran.
      Zwei Religionen streiten um denselben Berg.
      Der Friedensvertrag mit dem Nachbarn läuft in hundert Tagen ab. Das Original ist verschwunden.
      Die Krone ist eine Fälschung, und drei Menschen wissen davon.
      An den Grenzsteinen wächst etwas, das nach und nach das Land versetzt.`),
    ReichBrauch: L(`Wer ein Haus betritt, nennt zuerst eine Lüge und dann den Namen.
      Hochzeiten werden im Winter gefeiert, weil dann niemand weglaufen kann.
      Verträge gelten erst, wenn ein Kind sie laut vorgelesen hat.
      Am längsten Tag schweigt das ganze Land bis zum Abend.
      Schulden erben nur die Fröhlichen.
      Jeder trägt eine Kordel, deren Knoten die eigenen Taten zählen.`),
    Gottheit: L(`{{Kurzname}}, Herrin der Türen und Schwellen
      der Lampenträger, der die Verirrten zählt
      die Drei Schwestern: Saat, Sichel und Schnee
      der Schweigende König unter dem Meer
      Mutter Ambossklang, Schutz der Handwerker
      der Blinde Fuchs, Gott der Diebe und der gerechten Strafe
      die Graue Weberin, die jedes Leben einmal verknotet
      der Junge Sturm, ein Gott, der erst dreihundert Jahre alt ist`),
    RelGebot: L(`Lösche nie ein Licht, das du nicht selbst entzündet hast.
      Teile das erste Stück Brot mit einem Fremden.
      Sprich über die Toten nur im Stehen.
      Repariere, was du findest, bevor du es weitergibst.
      Gib jedem Feind genau eine zweite Gelegenheit.
      Betritt kein Haus mit einer unbezahlten Schuld.`),
    RelRitus: L(`Bei Vollmond tragen alle Kerzen auf dem Kopf in den Fluss.
      Neugeborene bekommen zwei Namen. Einer wird vergraben.
      Einmal im Jahr wird der Tempel zerlegt und an anderer Stelle neu gebaut.
      Beichten werden in Krüge geflüstert, die Krüge versiegelt und eingelagert.
      Priester würfeln vor jeder Predigt, ob sie überhaupt stattfindet.
      Am Feiertag dient die Älteste dem Jüngsten.`),
    RelZeichen: W('eine offene Hand mit einem Auge darin,ein Schlüssel ohne Bart,drei ineinandergelegte Ringe,eine Feder und ein Nagel gekreuzt,eine halbe Sonne,ein Knoten ohne Anfang'),
    RelRiss: L(`Ein Teil der Gläubigen meint, der Gott sei längst tot und jemand anderes antworte.
      Die Krüge mit den Beichten wurden gestohlen, und die ersten Erpresserbriefe sind da.
      Zwei Kinder in zwei Städten gelten beide als der wiedergeborene Prophet.
      Der Hohepriester glaubt nicht mehr und wirkt trotzdem Wunder.
      Die heilige Quelle ist seit Neumond trocken. Verkauft wird das Wasser weiterhin.`),
    FrakVorn: W('Graue,Eiserne,Stille,Rote,Gläserne,Neunte,Verlorene,Goldene,Letzte'),
    FrakName: L(`3x Die {{FrakVorn}} {{Hand|Laterne|Feder|Krone|Schwelle|Glocke|Klinge}}
      Der Bund der {{Nachtfalter|Fährleute|leeren Stühle|sieben Schlüssel|Aschekinder}}
      Haus {{Rabenfels|Morgenstern|Dornwald|Eisenherz|Silbergrund}}`),
    FrakArt: W('Diebesgilde,Ritterorden,Geheimbund,Händlerbund,Magierzirkel,Söldnertruppe,Widerstand,Tempelwache,Schmugglerring,Adelshaus'),
    FrakZiel: L(`will den leeren Thron besetzen, mit jemandem, der nichts davon weiß
      sammelt gefährliche Gegenstände und schließt sie für immer weg
      will jede Schuld im Land aufkaufen
      sucht die sieben Teile einer Karte zu einem Ort, der umzieht
      will die Magie abschaffen, notfalls mit Magie
      beschützt ein einziges Kind und verrät niemandem, vor wem
      will den Krieg verhindern, indem sie einen kleineren anzettelt`),
    FrakMittel: L(`Briefe, die immer eine Stunde vor dem Unglück ankommen
      ein Netz aus Straßenkindern, die alles hören
      Gefälligkeiten, die nie als Schuld bezeichnet werden
      Gold, sehr viel Gold, und ein ungeduldiger Schatzmeister
      Masken: Niemand kennt mehr als zwei andere Mitglieder
      offene Gewalt, aber immer mit vorheriger Ankündigung`),
    FrakZeichen: L(`eine Münze mit einem Loch
      ein grauer Handschuh, nur links getragen
      drei Klopfzeichen, Pause, eins
      ein getrocknetes Lindenblatt im Knopfloch
      der Gruß „Es wird spät“
      eine Tätowierung, die nur im Mondlicht sichtbar ist`),
    FrakBraucht: L(`jemanden, den in der Stadt keiner kennt
      einen Zeugen, der die Wahrheit sagt, egal wie sie ausfällt
      Hilfe bei einem Einbruch ins eigene Hauptquartier
      eine Eskorte für eine Kiste, die nicht geöffnet werden darf
      den Namen des Verräters in den eigenen Reihen`),
    LadenName: L(`{{Kurzname}}s {{Kramkiste|Fundgrube|Truhe|gute Stube}}
      Schwertarm und Söhne ~ laden=schmiede
      Zum glühenden Nagel ~ laden=schmiede
      Funkenflug ~ laden=schmiede
      Die blubbernde Kanne ~ laden=alchemie
      Ein Tropfen genügt ~ laden=alchemie
      Phiole und Pulver ~ laden=alchemie
      Kerze, Kreide, Krötenbein ~ laden=magie
      Das dritte Auge ~ laden=magie
      Vorsicht, Stufe ~ laden=magie
      Der Wagen mit den blauen Rädern ~ laden=fahrend
      Heute hier ~ laden=fahrend
      Alles außer Fisch ~ laden=gemischt
      Seile, Säcke und Seife ~ laden=gemischt`),
    LadenBild: L(`Ein Glockenspiel an der Tür spielt für jeden Kunden eine andere Melodie.
      Alles ist beschriftet, sogar die Katze: „unverkäuflich“.
      So eng, dass man rückwärts wieder hinausgehen muss.
      Hinter dem Tresen hängt eine Tafel mit Leuten, die hier nicht mehr einkaufen dürfen.
      Es riecht nach Bohnerwachs, und jemand poliert dieselbe Stelle, seit ihr eingetreten seid.
      Die Preise stehen in Kreide da und ändern sich, wenn man wegschaut.`),
    Ware: L(`Langschwert mit frischem Lederband (15 Goldmünzen) ~ laden=schmiede
      Kettenhemd, ein Ring wurde ersetzt (50 Goldmünzen) ~ laden=schmiede
      Schild mit fremdem Wappen, übermalt (10 Goldmünzen) ~ laden=schmiede
      [[1d3+1]] Wurfäxte (je 5 Goldmünzen) ~ laden=schmiede
      Dolch mit versilberter Klinge (102 Goldmünzen) ~ laden=schmiede
      Brecheisen, viel gebraucht (2 Goldmünzen) ~ laden=schmiede
      Bärenfalle mit Kette (5 Goldmünzen) ~ laden=schmiede
      [[1d4]] Heiltränke (je 50 Goldmünzen) ~ laden=alchemie
      Gegengift (50 Goldmünzen) ~ laden=alchemie
      Alchemistenfeuer in dickem Glas (50 Goldmünzen) ~ laden=alchemie
      Phiole Säure (25 Goldmünzen) ~ laden=alchemie
      Rauchpulver, ein Beutel (8 Goldmünzen) ~ laden=alchemie
      Salbe gegen Verbrennungen (5 Goldmünzen) ~ laden=alchemie
      Tinte, die nach einer Stunde verschwindet (10 Goldmünzen) ~ laden=alchemie
      Schriftrolle: Licht (25 Goldmünzen) ~ laden=magie
      Schriftrolle: Magie entdecken (50 Goldmünzen) ~ laden=magie
      Perle für einen Identifizierungszauber (100 Goldmünzen) ~ laden=magie
      Kristallfokus (10 Goldmünzen) ~ laden=magie
      Beutel mit getrockneten Fledermausflügeln (1 Goldmünze) ~ laden=magie
      Kreide, die unter Wasser schreibt (3 Goldmünzen) ~ laden=magie
      Vertrautenfutter, dreißig Sorten (1 Silbermünze) ~ laden=magie
      Seidenseil, 15 Meter (10 Goldmünzen) ~ laden!=alchemie und laden!=magie
      Laterne mit Klappe (5 Goldmünzen) ~ laden!=magie
      [[2d6]] Fackeln (je 1 Kupfermünze) ~ laden=gemischt
      Zelt für zwei, passt für drei Freunde (2 Goldmünzen) ~ laden=gemischt
      Kompass, zeigt meistens nach Norden (12 Goldmünzen) ~ laden=fahrend
      Gewürze aus sieben Ländern (2 Goldmünzen je Beutel) ~ laden=fahrend
      ein Käfig mit einem sprechenden Star, er flucht (15 Goldmünzen) ~ laden=fahrend
      Landkarte der Gegend mit einem Dorf zu viel (6 Goldmünzen) ~ laden=fahrend
      Winterstiefel, kaum getragen, ein Besitzer (3 Goldmünzen) ~ laden=fahrend
      Eimer, Nägel, Seife und Angelhaken (je ein paar Kupfermünzen) ~ laden=gemischt
      Wurfhaken mit 10 Meter Seil (3 Goldmünzen) ~ laden=gemischt
      Rucksack mit geheimem Fach (4 Goldmünzen) ~ laden=gemischt`),
    WareBesonders: L(`eine Kiste ohne Deckel, Scharnier oder Schloss. „Ihr müsst sie nur freundlich fragen.“ ([[2d6*10]] Goldmünzen)
      ein Spiegel, der alles eine Sekunde zu spät zeigt ([[3d6*10]] Goldmünzen)
      eine Schneekugel, in der gerade jemand winkt ([[2d4*10]] Goldmünzen)
      ein Kochlöffel, der immer weiß, was fehlt ([[2d6*5]] Goldmünzen)
      eine Brosche, die warm wird, wenn jemand lügt. Sie ist jetzt gerade warm ([[4d6*10]] Goldmünzen)
      ein Paar Würfel aus Drachenknochen ([[2d6*4]] Goldmünzen)
      der Schlüssel zu einem Haus, das noch gebaut wird ([[1d6*25]] Goldmünzen)
      eine Flasche mit dem Gewitter vom letzten Herbst ([[3d6*10]] Goldmünzen)`),
    HandelnTrick: L(`Geht auf die Hälfte herunter, wenn jemand eine wirklich gute Geschichte erzählt.
      Feilscht nie. Wer es versucht, zahlt zehn Prozent mehr.
      Nimmt statt Gold auch Nachrichten aus der Ferne.
      Gibt Rabatt für jeden, der den Papagei zum Schweigen bringt.
      Verlangt ein Pfand und führt genau Buch über alle, die es nicht abholen.
      Schenkt Kindern immer etwas. Es ist nie wertlos.`),
    HandelnGeheim: L(`Die Hälfte der Ware ist gestohlen, und die Gruppe erkennt ein Stück wieder.
      Wird erpresst und würde für Hilfe das Hinterzimmer öffnen.
      Kauft heimlich alles auf, was aus einem bestimmten Grab stammt.
      Ist nur Strohmann. Der wahre Besitzer kommt immer nachts.
      Verkauft jedem Käufer etwas, das er in drei Tagen brauchen wird. Weiß selbst nicht, woher dieses Gefühl kommt.`),
    SchiffName: L(`Die {{Letzte Ausrede|Salzige Witwe|Morgenröte|Dritte Chance|Silberne Möwe|Nasse Katze|Ungeduld}}
      Der {{Fliegende Hering|Schwarze Schwan|Heulende Hans|Eiserne Wal}}
      {{Kurzname}}s Rache`),
    SchiffArt: L(`eine bauchige Kogge, die mehr Fracht trägt, als sie zugibt
      ein schlanker Schoner mit geflickten roten Segeln
      eine alte Kriegsgaleere, aus deren Geschützluken Blumen wachsen
      ein Flussschiff mit Schaufelrad, das von einem Golem getreten wird
      ein Walfänger, der nie einen Wal getötet hat
      ein Eisbrecher mit Kupferbug und sehr warmer Kombüse`),
    SchiffCrew: L(`[[2d6+8]] Leute, die alle denselben Nachnamen angeben
      [[3d6+10]] erfahrene Seeleute und ein Schiffsjunge, der heimlich eine Prinzessin ist
      [[2d6+6]] Matrosen, die nur singend arbeiten
      [[2d8+5]] ehemalige Piraten, Betonung auf ehemalig
      genau 13 Leute. Wird jemand Neues angeheuert, geht noch am selben Tag jemand von Bord`),
    SchiffLadung: L(`Fässer voller Pökelfisch, eines ist deutlich zu leicht
      hundert Glocken, alle in Stroh gewickelt, damit sie schweigen
      Orangen, Seide und ein Sarg mit Luftlöchern
      Bücher für eine Universität, die vor Jahren abgebrannt ist
      nichts. Der Kapitän bezahlt trotzdem doppelte Wache vor dem Laderaum`),
    SchiffHaken: L(`Seit drei Tagen folgt in der Ferne ein Schiff ohne Segel.
      Der Kompass zeigt auf einen Passagier.
      Unter Deck klopft es, von außen.
      Die Mannschaft plant eine Meuterei, und der Kapitän hilft heimlich mit.
      Das Schiff fährt ein Rennen, von dem die Passagiere nichts wissen.`),
  },
  specs: {
    taverne: { pre: '{{#wirtname=Wer}}', title: '{{$haus}}', parts: P(`haus:Name={{TaverneName}}
      wirt:Hinter dem Tresen={{$wirtname}}, {{Rolle}}, {{Aussehen}}
      stimmung:Beim Eintreten={{TavStimmung}}
      essen:Heute auf dem Herd={{^Gericht}}. Dazu {{Getränk}}.
      preis:Übernachten={{TavPreis}}
      gast:Am Nebentisch={{TavGast}}
      gast2:In der Ecke={{TavGast}}
      geruecht:Gerücht={{GeruechtWas}}
      !aerger:Ärger liegt in der Luft={{TavAerger}}`) },
    speisekarte: { title: '{{TaverneName}}', parts: P(`eins:Aus dem Kessel={{Gericht}}, [[1d4+2]] Kupfermünzen
      zwei:Vom Feuer={{Gericht}}, [[1d4]] Silbermünzen
      drei:Empfehlung des Hauses={{Gericht}}, [[1d4+2]] Silbermünzen
      suess:Zum Schluss={{Nachspeise}}, [[1d4+1]] Kupfermünzen
      trank:Im Krug={{Getränk}}, [[1d4+1]] Kupfermünzen
      trank2:Im kleinen Becher={{Getränk}}, [[1d3]] Silbermünzen
      hinweis:Unten steht={{Anschreiben nur für Tote.|Waffen an der Garderobe, Magie bitte draußen.|Wer singt, bekommt Rabatt. Wer gut singt, bekommt mehr.|Der Bär wird nicht gefüttert.|Geschirr, das spricht, bitte melden.}}`) },
    gericht: { title: '{{Frisch aus der Küche|Tellerweise Glück|Eine Spezialität der Gegend}}', parts: P(`speise:Speise={{Gericht}}
      trank:Trank={{Getränk}}
      wirkung:Danach={{GerichtWirkung}}
      !haken:Der Haken={{GerichtHaken}}`) },
    dorf: { title: '{{$ort}}', parts: P(`ort:Name={{DorfName}}
      lage:Lage={{DorfLage}}
      einwohner:Einwohner=[[3d8*10]]
      lebt:Lebt von={{DorfLebt}}
      herrschaft:Das Sagen hat={{Herrschaft}}
      besonders:Eigenheit={{DorfBesonders}}
      person:Wen man trifft={{Wer}}, {{Beruf}}, {{Aussehen}}
      geruecht:Gerücht={{GeruechtWas}}
      !not:Die Not={{DorfNot}}
      !geheim:Unter der Oberfläche={{GeheimnisWer}} {{GeheimnisWas}}`) },
    stadt: { title: '{{$ort}}', parts: P(`ort:Name={{StadtVorn}}{{StadtHinten}}
      bild:Der erste Anblick={{StadtBild}}.
      einwohner:Einwohner=[[4d10*1000]]
      herrschaft:Die Macht hat={{StadtMacht}}
      viertel:Ein Viertel={{StadtViertel}}
      viertel2:Noch eins={{StadtViertel}}
      sehens:Sehenswert={{StadtOrt}}
      taverne:Gute Adresse={{TaverneName}}
      geruecht:Gerücht={{GeruechtWas}}
      !not:Was gärt={{StadtNot}}`) },
    koenigreich: { title: '{{$ort}}', parts: P(`ort:Name={{ReichName}}
      herrschaft:Auf dem Thron={{ReichHerr}}.
      land:Landschaft={{ReichLand}}
      stark:Berühmt für={{ReichStark}}
      stadt:Hauptstadt={{StadtVorn}}{{StadtHinten}}. {{StadtBild}}.
      brauch:Brauch={{ReichBrauch}}
      !riss:Der Riss={{ReichRiss}}`) },
    religion: { title: '{{Der Glaube an|Im Namen von|Der Tempel von}} {{Morgenlicht und Asche|Salz und Stille|Fluss und Feder|Schwelle und Schlüssel|den drei Kerzen|der tiefen Glocke}}', parts: P(`gott:Verehrt wird={{Gottheit}}
      zeichen:Zeichen={{RelZeichen}}
      gebot:Wichtigstes Gebot={{RelGebot}}
      zweites:Zweites Gebot={{RelGebot}}
      ritus:Ritus={{RelRitus}}
      person:Stimme des Glaubens={{Wer}}, {{Aussehen}}
      !riss:Der Riss={{RelRiss}}`) },
    fraktion: { title: '{{$bund}}', parts: P(`bund:Name={{FrakName}}
      art:Art={{FrakArt}}
      zeichen:Erkennungszeichen={{FrakZeichen}}
      kopf:An der Spitze={{Wer}}, {{Aussehen}}
      mittel:Arbeitet mit={{FrakMittel}}
      braucht:Sucht gerade={{FrakBraucht}}
      !ziel:Wahres Ziel={{FrakZiel}}
      !geheim:Schwachstelle={{Die Kasse ist leer, seit Monaten.|Der zweitmächtigste Kopf arbeitet für die Gegenseite.|Ein altes Gründungsdokument würde alles widerlegen, wofür sie stehen.|Alle Befehle kommen von jemandem, der längst tot ist.}}`) },
    haendler: { title: '{{$laden_name}}', pre: '{{#laden_name=LadenName}}', parts: P(`person:Hinter der Theke={{Wer}}, {{Aussehen}}
      bild:Der Laden={{LadenBild}}
      w1:Im Angebot={{Ware}}
      w2:Außerdem={{Ware}}
      w3:Im Regal={{Ware}}
      w4:Unter dem Tisch={{Ware}}
      extra:Das besondere Stück={{WareBesonders}}
      trick:Beim Feilschen={{HandelnTrick}}
      !geheim:Geheimnis={{HandelnGeheim}}`) },
    schiff: { title: '{{$schiff}}', parts: P(`schiff:Name={{SchiffName}}
      typ:Bauart={{SchiffArt}}
      kapitaen:Am Steuer={{Wer}}, {{Aussehen}}
      crew:Mannschaft={{SchiffCrew}}
      ladung:Im Laderaum={{SchiffLadung}}
      geruecht:In der Hafenkneipe heißt es={{GeruechtWas}}
      !haken:Der Haken={{SchiffHaken}}`) },
  },
};
